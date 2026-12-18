import { useRef, useState, type FormEvent } from 'react'
import { Check, Copy, Mail, Send, Share2 } from 'lucide-react'
import { QRCodeCanvas } from 'qrcode.react'
import {
  fromHash, makeInvite, newId, today, toHash,
  type Calendar, type Invite, type Payload, type Reply, type Theme,
} from './data'
import { dayLabel, festival, themes } from './festival'
import { PacketArt } from './CalendarView'

type Composition = { kind: 'create' } | { kind: 'card' } | { kind: 'reply', invite: Invite, day: number }

function Designs({ value, change }: { value: Theme, change: (theme: Theme) => void }) {
  return <fieldset>
    <legend>选择封面</legend>
    <div className="designs">
      {(Object.keys(themes) as Theme[]).map(key => <button key={key} type="button" aria-pressed={value === key}
        onClick={() => change(key)}>
        <PacketArt motif={themes[key].pattern[0]} />
        {themes[key].name}
      </button>)}
    </div>
  </fieldset>
}

function TextField({ name, label, hint }: { name: string, label: string, hint: string }) {
  return <label>{label}<input name={name} placeholder={hint} maxLength={16} required autoComplete="off" /></label>
}

export function Compose({ mode, onReady }: {
  mode: Composition, onReady: (payload: Payload, book?: Calendar) => void
}) {
  const [theme, setTheme] = useState<Theme>('plum')
  const [error, setError] = useState('')
  const [length, setLength] = useState(0)
  const creating = mode.kind === 'create'
  const replying = mode.kind === 'reply'
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const field = (key: string) => String(data.get(key) ?? '').trim()
    const recipient = field('recipient'), date = field('date')
    const sender = field('sender'), message = field('message')
    try {
      if (creating) {
        const book = { id: newId(), recipient, start: date, theme, entries: [] }
        onReady(makeInvite(book), book)
      } else if (replying) {
        onReady({ kind: 'reply', recipient: mode.invite.recipient, calendarId: mode.invite.id,
          entry: { id: newId(), sender, message, day: mode.day, opened: false } })
      } else {
        onReady({ kind: 'card', recipient, sender, message, theme, date })
      }
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return <form onSubmit={submit}>
    <h2>{creating ? '创建祝福历' : replying ? '写一份祝福' : '写张贺卡'}</h2>
    {replying && <p className="summary">送给 {mode.invite.recipient} · {dayLabel(mode.invite.start, mode.day)}</p>}
    <div className="names">
      {!replying && <TextField name="recipient" label={creating ? '我的昵称' : '收件人'} hint={creating ? '亲友会看到这个名字' : '送给谁'} />}
      {!creating && <TextField name="sender" label="你的署名" hint="怎么称呼你" />}
    </div>
    {!creating && <label>祝福内容 <span aria-hidden="true" className="limit">{length} / 180</span>
      <textarea aria-label="祝福内容" rows={3} name="message" placeholder="写下一个新年愿望，或一段共同的回忆…" maxLength={180}
        onChange={e => setLength(e.target.value.length)} required />
    </label>}
    {!replying && <>
      <label>{creating ? '开始日期' : '开启日期'}
        <input type="date" name="date" required min="1900-01-01" max="9999-12-17" defaultValue={creating ? festival : today()} />
      </label>
      {creating && <p className="field-tip">从这天起连续 15 天，每天零点开启一封（北京时间）。想试拆，可将日期改为今天。</p>}
      <Designs value={theme} change={setTheme} />
    </>}
    <p className="field-tip">{creating ? '祝福历只保存在此浏览器。亲友需将回信链接单独发给你。' : '内容保存在链接里，未加密。请私发给对方，避免填写敏感信息。'}</p>
    {error && <p role="alert">{error}</p>}
    <button type="submit" className="primary wide">{creating ? <Share2 /> : <Mail />}
      {creating ? '创建并邀请' : replying ? '生成回信链接' : '生成贺卡'}
    </button>
  </form>
}

export function linkFor(payload: Payload) {
  return new URL('./', location.href).href + toHash(payload)
}

export function Share({ payload, close }: { payload: Payload, close: () => void }) {
  const link = linkFor(payload)
  const [copied, setCopied] = useState('')
  const input = useRef<HTMLInputElement>(null)
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied('已复制链接')
    } catch {
      input.current?.select()
      input.current?.setSelectionRange(0, link.length)
      setCopied('请长按链接复制')
    }
  }
  const invite = payload.kind === 'invite', reply = payload.kind === 'reply'
  return <div className="share">
    <h2>{invite ? '邀请亲友送祝福' : reply ? '红包封好啦' : '贺卡写好啦'}</h2>
    <p>{invite ? '将链接或二维码发给亲友。收到回信后，用创建祝福历的浏览器打开回信链接，收进祝福历。'
      : reply ? '还差一步！把回信链接私发给 ' + payload.recipient + '，对方打开后就能收进祝福历。'
      : '将链接或二维码私发给 ' + payload.recipient + '，对方可以在 ' + payload.date + ' 起拆开贺卡。'}</p>
    <QRCodeCanvas className="qr" value={link} size={660} level="M" marginSize={4} title="分享二维码" />
    <input ref={input} aria-label="分享链接" readOnly value={link} onClick={e => e.currentTarget.select()} />
    <button className="primary wide" onClick={copy}>{copied ? <Check /> : <Copy />}<span aria-live="polite">{copied || '复制链接'}</span></button>
    {payload.kind === 'card' ? <button className="text-link" onClick={() => {
      if (location.href === link) close()
      else location.href = link
    }}>预览贺卡</button>
      : <button className="text-link" onClick={close}>{invite ? '查看我的祝福历' : '完成'}</button>}
  </div>
}

export function ImportReply({ book, onReply }: { book: Calendar, onReply: (r: Reply) => void }) {
  const [error, setError] = useState('')
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const text = String(new FormData(e.currentTarget).get('link')).trim()
    const payload = fromHash(text.slice(text.indexOf('#')))
    if (payload?.kind !== 'reply') setError('请粘贴完整的回信链接')
    else if (payload.calendarId !== book.id) setError('这封回信属于另一本祝福历')
    else onReply(payload)
  }
  return <form onSubmit={submit}>
    <h2>导入回信</h2>
    <label>回信链接<textarea name="link" rows={4} required placeholder="粘贴亲友发回的链接" /></label>
    {error && <p role="alert">{error}</p>}
    <button className="primary wide"><Send />查看回信</button>
  </form>
}
