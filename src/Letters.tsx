import { useState } from 'react'
import { Check, LockKeyhole, Mail, Plus, Trash2 } from 'lucide-react'
import { type Calendar, type Card, type Reply, addReply } from './data'
import { dateRange, dayLabel, themes } from './festival'
import { PacketArt, Ornament, Unseal } from './CalendarView'
import { linkFor } from './Compose'
import { playOpen } from './sound'

export function Letter({ sender, message, title, close }: {
  sender: string, message: string, title: string, close: () => void
}) {
  return <div className="letter">
    <Ornament>{title}</Ornament>
    <h2>新春快乐</h2>
    <div className="writing">{message}</div>
    <p className="signed">—— {sender}</p>
    <button className="primary wide" onClick={close}><Check />收下祝福</button>
  </div>
}

export function Greeting({ card, now, onCompose, share }: {
  card: Card, now: string, onCompose: () => void, share: () => void
}) {
  const [open, setOpen] = useState(false)
  const ready = now >= card.date
  return <main className="single">
    {open ? <>
      <Unseal motif={themes[card.theme].pattern[0]} />
      <Letter sender={card.sender} message={card.message} title={'致 ' + card.recipient} close={() => setOpen(false)} />
    </> : <>
      <Ornament>新春贺卡</Ornament>
      <h2>给 {card.recipient}</h2>
      <PacketArt motif={themes[card.theme].pattern[0]}><span className="day-label">新年快乐</span></PacketArt>
      <p>来自 {card.sender} 的祝福</p>
      <button className="primary" disabled={!ready} onClick={() => { playOpen(); setOpen(true) }}>
        {ready ? <><Mail />拆开贺卡</> : <><LockKeyhole />{card.date} 开启</>}
      </button>
      {!ready && <p className="field-tip">按北京时间零点开启</p>}
    </>}
    <button className="text-link" onClick={share}>分享贺卡</button>
    <button className="text-link" onClick={onCompose}>我也写一张</button>
  </main>
}

export function Receive({ book, reply, collect, home }: {
  book?: Calendar, reply: Reply, collect: () => void, home: () => void
}) {
  let issue = ''
  let next = book
  if (book) {
    try {
      next = addReply(book, reply)
    } catch (error) {
      issue = (error as Error).message
    }
  }
  const duplicate = next === book && !!book
  const day = next?.entries.find(e => e.id === reply.entry.id)?.day
  return <main className="single">
    <Ornament>新春来信</Ornament>
    <h2>给 {reply.recipient} 的红包</h2>
    <PacketArt motif={book ? themes[book.theme].pattern[0] : 0}>
      <span className="day-label">岁岁平安</span>
    </PacketArt>
    <p>来自 {reply.entry.sender}</p>
    {!book ? <>
      <p className="field-tip">此处没有对应的祝福历。请复制链接，用当初创建祝福历的浏览器打开，或到「我的祝福历」中导入回信。</p>
      <input aria-label="回信链接" value={linkFor(reply)} readOnly onClick={e => e.currentTarget.select()} />
    </> : issue ? <p role="alert">{issue}</p> : <>
      <p>{duplicate ? '这份祝福已收好' : day !== reply.entry.day ? '原日期已满，将顺延到空位' : '等待你收下'}
        {day && ' · ' + dayLabel(book.start, day)}
      </p>
      <button className="primary" onClick={collect}>{duplicate ? '查看祝福历' : '收进祝福历'}</button>
    </>}
    <button className="text-link" onClick={home}>回到首页</button>
  </main>
}

export function Library({ books, create, remove, visit }: {
  books: Calendar[], create: () => void, remove: (id: string) => void, visit: (id: string) => void
}) {
  const [deleting, setDeleting] = useState('')
  const book = books.find(b => b.id === deleting)
  if (book) return <>
    <h2>删除这本祝福历？</h2>
    <p>「{book.recipient}」的 {book.entries.length} 份祝福将从此浏览器中删除，无法恢复。</p>
    <div className="actions">
      <button className="secondary" onClick={() => setDeleting('')}>取消</button>
      <button className="primary" onClick={() => { remove(deleting); setDeleting('') }}>确认删除</button>
    </div>
  </>
  return <>
    <h2>我的祝福历</h2>
    {books.length === 0 && <p className="summary">还没有祝福历，来收集第一份祝福吧。</p>}
    {books.map(b => <div key={b.id} className="book-row">
      <button onClick={() => visit(b.id)}>
        <PacketArt motif={themes[b.theme].pattern[0]} />
        <span><strong>{b.recipient}</strong> · {b.entries.length} / 15<small>{dateRange(b.start)}</small></span>
      </button>
      <button aria-label={'删除' + b.recipient + '的祝福历'} onClick={() => setDeleting(b.id)}><Trash2 size={17} /></button>
    </div>)}
    <p className="field-tip">祝福历只保存在这个浏览器里。清除网站数据后无法恢复，原来的回信也无法再次导入。</p>
    <button className="primary wide" onClick={create}><Plus />创建祝福历</button>
  </>
}

export function Help({ close }: { close: () => void }) {
  return <>
    <h2>怎么玩？</h2>
    <div className="help">
      <h3>一 · 创建祝福历</h3>
      <p>填上昵称，选好开始日期，把邀请链接或二维码发给亲友。想先体验？首页的十五封示例红包都可以直接拆开。</p>
      <h3>二 · 亲友写祝福</h3>
      <p>亲友选一天写祝福，生成回信链接，单独发回给你。这里的红包只装祝福，没有金钱交易。</p>
      <h3>三 · 收下红包</h3>
      <p>在创建祝福历的浏览器里打开或导入回信，确认收下。连续十五天，每天北京时间零点可拆一封。新邀请会标记已选日期。</p>
      <h3>也可以写张贺卡</h3>
      <p>一对一分享，对方点开链接就能在指定日期查看，无需创建祝福历。</p>
    </div>
    <p className="field-tip">试用版使用本机时间，祝福历仅存在此浏览器，无云端同步。贺卡和回信链接未经加密，拿到链接的人可以提前读取。请勿填写敏感信息。</p>
    <button className="primary wide" onClick={close}>知道了</button>
  </>
}
