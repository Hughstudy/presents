import { useRef, useState, type FormEvent } from 'react'
import { Check, Copy, Gift, Mail, PenLine, Send, Share2, Smile } from 'lucide-react'
import { QRCodeCanvas } from 'qrcode.react'
import {
  firstLetterDate, fromHash, makeInvite, newId, today, toHash,
  type Calendar, type Invite, type Payload, type Reply, type Theme,
} from './data'
import { dayLabel, festival, themes } from './festival'
import { PacketArt } from './CalendarView'

// `own` marks a maker writing straight into the gift they are preparing.
type Composition = { kind: 'create' } | { kind: 'card' } | { kind: 'reply', invite: Invite, day: number, own?: boolean }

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

function TextField({ name, label, hint, value }: { name: string, label: string, hint: string, value?: string }) {
  return <label>{label}<input name={name} placeholder={hint} defaultValue={value} maxLength={16} required autoComplete="off" /></label>
}

export function Compose({ mode, onReady }: {
  mode: Composition, onReady: (payload: Payload, book?: Calendar) => void
}) {
  const [theme, setTheme] = useState<Theme>('plum')
  const [error, setError] = useState('')
  const [length, setLength] = useState(0)
  const [gifting, setGifting] = useState(false)
  const creating = mode.kind === 'create'
  const replying = mode.kind === 'reply'
  const own = replying && mode.own
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const field = (key: string) => String(data.get(key) ?? '').trim()
    const recipient = field('recipient'), date = field('date')
    const sender = field('sender'), message = field('message')
    try {
      if (creating) {
        const book: Calendar = { id: newId(), recipient, start: date, theme, entries: [], ...(gifting && { maker: sender }) }
        onReady(makeInvite(book), book)
      } else if (replying) {
        const { kind, id, recipient, taken, ...cover } = mode.invite
        onReady({ kind: 'reply', recipient, calendarId: id, cover,
          entry: { id: newId(), sender, message, day: mode.day, opened: false } })
      } else {
        onReady({ kind: 'card', recipient, sender, message, theme, date })
      }
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return <form onSubmit={submit}>
    <h2>{creating ? '创建祝福历' : replying ? '写一份祝福' : '写张新春贺卡'}</h2>
    {replying && <p className="summary">送给 {mode.invite.recipient} · {dayLabel(mode.invite.start, mode.day)}</p>}
    {creating && <fieldset>
      <legend>这本祝福历给谁？</legend>
      <div className="choices">
        <button type="button" aria-pressed={!gifting} onClick={() => setGifting(false)}>
          <Smile /><span>给自己<small>亲友写，我来拆</small></span>
        </button>
        <button type="button" aria-pressed={gifting} onClick={() => setGifting(true)}>
          <Gift /><span>送给家人<small>我来写，TA 来拆</small></span>
        </button>
      </div>
    </fieldset>}
    <div className="names" key={String(gifting)}>
      {!replying && <TextField name="recipient" label={creating && !gifting ? '我的昵称' : '收件人'} hint={creating && !gifting ? '亲友会看到这个名字' : '送给谁'} />}
      {(!creating || gifting) && <TextField name="sender" label="你的署名" hint="怎么称呼你" value={own ? mode.invite.maker : undefined} />}
    </div>
    {!creating && <label>祝福内容 <span aria-hidden="true" className="limit">{length} / 180</span>
      <textarea aria-label="祝福内容" rows={3} name="message" placeholder="写下一个新年愿望，或一段共同的回忆…" maxLength={180}
        onChange={e => setLength(e.target.value.length)} required />
    </label>}
    {!replying && <>
      <label>{creating ? '开始日期' : '开启日期'}
        <input type="date" name="date" required min="1900-01-01" max="9999-12-17" defaultValue={creating ? festival : today()} />
      </label>
      {creating && <p className="field-tip">连续 15 天，每天可放一封。写好的祝福从当天零点起可拆（北京时间）。</p>}
      <Designs value={theme} change={setTheme} />
    </>}
    {!own && <p className="field-tip">{gifting ? '草稿只保存在此浏览器。写好后生成一个链接，私发给对方就能收下。'
      : creating ? '祝福历只保存在此浏览器。亲友需将回信链接单独发给你。'
      : '内容保存在链接里，未加密。请私发给对方，避免填写敏感信息。'
        + (replying && mode.invite.maker ? '负责整理的 ' + mode.invite.maker + ' 也会看到。' : '')}</p>}
    {error && <p role="alert">{error}</p>}
    <button type="submit" className="primary wide">{gifting ? <PenLine /> : creating ? <Share2 /> : <Mail />}
      {gifting ? '开始写祝福' : creating ? '创建并邀请' : own ? '放进红包' : replying ? '生成回信链接' : '生成贺卡'}
    </button>
  </form>
}

export function linkFor(payload: Payload) {
  return new URL('./', location.href).href + toHash(payload)
}

// What the sender reads on screen, and the line that goes into the chat above the link.
function wording(payload: Payload) {
  const { recipient } = payload
  switch (payload.kind) {
    case 'invite': return payload.maker ? {
      title: '邀请亲友一起写',
      guide: '将链接或二维码发给亲友，一起给 ' + recipient + ' 写祝福。收到回信后，在这个浏览器里打开就能收进来。',
      chat: '我在给' + recipient + '准备一本新春祝福历，选一天，也写下你的祝福吧：',
    } : {
      title: '邀请亲友送祝福',
      guide: '将链接或二维码发给亲友。收到回信后，用创建祝福历的浏览器打开回信链接，收进祝福历。',
      chat: '新年快乐！我在收集新春祝福，选一天写给我吧，到那天我再拆开：',
    }
    case 'reply': return {
      title: '红包封好啦',
      guide: '还差一步！把回信链接私发给 ' + (payload.cover?.maker ?? recipient) + '，对方打开后就能收进祝福历。',
      chat: '给' + recipient + '的新春红包写好啦，点开收下：',
    }
    case 'card': return {
      title: '贺卡写好啦',
      guide: '将链接或二维码私发给 ' + recipient + '，对方可以在 ' + payload.date + ' 起拆开贺卡。',
      chat: recipient + '，送你一张新春贺卡：',
    }
    case 'gift': return {
      title: '祝福历包好啦',
      guide: '第一封从 ' + firstLetterDate(payload) + ' 零点起可拆（北京时间）。链接里有全部 ' + payload.letters.length + ' 封祝福，请只发给 ' + recipient + '。',
      chat: recipient + '，给你准备了一本新春祝福历，里面有 ' + payload.letters.length + ' 封祝福：',
    }
  }
}

export function Share({ payload, close, create }: { payload: Payload, close: () => void, create: () => void }) {
  const link = linkFor(payload)
  const { title, guide, chat } = wording(payload)
  const [copied, setCopied] = useState<boolean>()
  const input = useRef<HTMLInputElement>(null)
  async function copy() {
    const text = chat + '\n' + link
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      // Web views inside Android apps may refuse the Clipboard API yet accept this.
      const area = document.createElement('textarea')
      area.value = text
      area.readOnly = true
      input.current!.after(area)
      area.select()
      let done = false
      try {
        done = document.execCommand('copy')
      } catch {
        // Some embedded browsers disable both clipboard methods.
      } finally {
        area.remove()
      }
      if (!done) input.current!.select()
      setCopied(done)
    }
  }
  const invite = payload.kind === 'invite', reply = payload.kind === 'reply'
  return <div className="share">
    <h2>{title}</h2>
    <p>{guide}</p>
    {/* Past this length the code is too dense to scan from another phone, and then too long to draw. */}
    {link.length <= 1000 ? <QRCodeCanvas className="qr" value={link} size={660} level="M" marginSize={4} title="分享二维码" />
      : <p className="field-tip">全部祝福都装在链接里，所以链接比较长。发出后，请自己先点开检查一遍。</p>}
    <input ref={input} aria-label="分享链接" readOnly value={link} onClick={e => e.currentTarget.select()} onCopy={() => setCopied(true)} />
    <button className="primary wide" onClick={copy}>{copied ? <Check /> : <Copy />}<span aria-live="polite">{copied ? '已复制，去聊天里粘贴' : copied === false ? '请长按上面的链接复制' : '复制文案和链接'}</span></button>
    {invite || reply ? <button className="text-link" onClick={close}>{payload.kind === 'invite' && payload.maker ? '返回继续写' : invite ? '查看我的祝福历' : '完成'}</button>
      : <button className="text-link" onClick={() => {
        if (location.href === link) close()
        else location.href = link
      }}>{payload.kind === 'gift' ? '预览礼物' : '预览贺卡'}</button>}
    {/* Offered only after copying, because leaving this panel discards the reply. */}
    {reply && copied && <button className="text-link" onClick={create}>我也做一本祝福历</button>}
  </div>
}

export function ImportReply({ book, onReplies }: { book: Calendar, onReplies: (replies: Reply[]) => void }) {
  const [error, setError] = useState('')
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    // Pasted chat messages carry text around the link, and may hold several replies.
    const links = String(new FormData(e.currentTarget).get('link')).match(/#v1=[\w-]*/g) ?? []
    const replies = links.map(fromHash).filter(payload => payload?.kind === 'reply')
    try {
      if (!replies.length || replies.length < links.length) throw new Error('请粘贴完整的回信链接')
      if (replies.some(reply => reply.calendarId !== book.id)) throw new Error('这封回信属于另一本祝福历')
      onReplies(replies)
    } catch (error) {
      setError((links.length > 1 ? '本次没有导入任何回信。' : '') + (error as Error).message)
    }
  }
  return <form onSubmit={submit}>
    <h2>导入回信</h2>
    <label>回信链接<textarea name="link" rows={4} required placeholder="粘贴亲友发回的消息，可以一次粘贴几条" /></label>
    {error && <p role="alert">{error}</p>}
    <button className="primary wide"><Send />收进祝福历</button>
  </form>
}
