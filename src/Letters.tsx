import { useState, type ReactNode } from 'react'
import { Check, Gift as GiftIcon, LockKeyhole, Mail, Plus, Trash2 } from 'lucide-react'
import { type Calendar, type Card, type Gift, type Reply, addReply, newLetters } from './data'
import { dateRange, dayLabel, themes } from './festival'
import { PacketArt, Ornament, Unseal } from './CalendarView'
import { linkFor } from './Compose'
import { prints } from '../mini/shared/prints.js'
import { playOpen } from './sound'

export function Letter({ sender, message, title, motif, heading: Heading = 'h2', close, done = '收下祝福', remove }: {
  sender: string, message: string, title: string, motif: number, heading?: 'h1' | 'h2', close: () => void, done?: string, remove?: () => void
}) {
  return <div className="letter">
    <Ornament>{title}</Ornament>
    <Heading><span className={'seal ' + prints[motif].art} aria-hidden="true" />新春快乐</Heading>
    <div className="writing">{message}</div>
    <p className="signed">—— {sender}</p>
    <button className="primary wide" onClick={close}><Check />{done}</button>
    {remove && <button className="text-link" onClick={remove}>删除这封祝福</button>}
  </div>
}

export function Confirm({ title, children, cancel, confirm }: {
  title: string, children: ReactNode, cancel: () => void, confirm: () => void
}) {
  return <>
    <h2>{title}</h2>
    <p>{children}</p>
    <div className="actions">
      <button className="secondary" onClick={cancel}>取消</button>
      <button className="primary" onClick={confirm}>确认删除</button>
    </div>
  </>
}

export function Greeting({ card, now, onCompose, share }: {
  card: Card, now: string, onCompose: () => void, share: () => void
}) {
  const [open, setOpen] = useState(false)
  const ready = now >= card.date
  return <main className="single">
    {open ? <>
      <Unseal motif={themes[card.theme].pattern[0]} />
      <Letter heading="h1" motif={themes[card.theme].pattern[0]} sender={card.sender} message={card.message} title={'致 ' + card.recipient} close={() => setOpen(false)} />
    </> : <>
      <Ornament>新春贺卡</Ornament>
      <h1>给 {card.recipient}</h1>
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

// `book` is the calendar in this browser or, when `lost`, an empty one rebuilt from the reply.
export function Receive({ book, lost, reply, collect, home }: {
  book?: Calendar, lost: boolean, reply: Reply, collect: () => void, home: () => void
}) {
  const owner = reply.cover?.maker ?? reply.recipient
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
    <h1>给 {reply.recipient} 的红包</h1>
    <PacketArt motif={book ? themes[book.theme].pattern[0] : 0}>
      <span className="day-label">岁岁平安</span>
    </PacketArt>
    <p>来自 {reply.entry.sender}</p>
    {lost && <>
      <p className="field-tip">这个浏览器里没有{owner}的祝福历。{book
        ? '如果你就是' + owner + '，可以在这里重建一本并收下这封祝福，其他回信再打开一次也能收回来。想用原来的浏览器，就复制下面的链接过去打开。'
        : '请复制链接，用当初创建祝福历的浏览器打开，或到「我的祝福历」中导入回信。'}</p>
      <input aria-label="回信链接" value={linkFor(reply)} readOnly onClick={e => e.currentTarget.select()} />
    </>}
    {book && lost && <button className="primary" onClick={collect}>我是{owner}，收进祝福历</button>}
    {book && !lost && (issue ? <p role="alert">{issue}</p> : <>
      <p>{duplicate ? '这份祝福已收好' : day !== reply.entry.day ? '原日期已满，将顺延到空位' : '等待你收下'}
        {day && ' · ' + dayLabel(book.start, day)}
      </p>
      <button className="primary" onClick={collect}>{duplicate ? '查看祝福历' : '收进祝福历'}</button>
    </>)}
    <button className="text-link" onClick={home}>回到首页</button>
  </main>
}

export function GiftBox({ gift, book, accept, visit, share }: {
  gift: Gift, book?: Calendar, accept: () => void, visit: () => void, share: () => void
}) {
  return <main className="single">
    <Ornament>新春礼物</Ornament>
    <h1>给 {gift.recipient} 的祝福历</h1>
    <PacketArt motif={themes[gift.theme].pattern[0]}><span className="day-label">岁岁平安</span></PacketArt>
    {book?.maker ? <>
      <p>这是 {gift.recipient} 会看到的样子，里面有 {gift.letters.length} 封祝福。</p>
      <button className="primary" onClick={share}><GiftIcon />把它送出去</button>
      <button className="text-link" onClick={visit}>返回继续写</button>
    </> : <>
      <p>{book ? '这个链接里还有 ' + newLetters(gift, book).length + ' 封祝福没有收进来'
        : gift.maker + ' 为你准备了 ' + gift.letters.length + ' 封祝福'}</p>
      <button className="primary" onClick={accept}><GiftIcon />收下祝福{!book && '历'}</button>
      <p className="field-tip">从 {gift.start} 起，每天零点可以拆开一封（北京时间）。祝福历会保存在这个浏览器里，之后点开同一个链接就能回来。</p>
      {book && <button className="text-link" onClick={visit}>直接打开祝福历</button>}
    </>}
  </main>
}

export function Library({ books, create, remove, visit }: {
  books: Calendar[], create: () => void, remove: (id: string) => void, visit: (id: string) => void
}) {
  const [deleting, setDeleting] = useState('')
  const book = books.find(b => b.id === deleting)
  if (book) return <Confirm title="删除这本祝福历？" cancel={() => setDeleting('')}
    confirm={() => { remove(deleting); setDeleting('') }}>
    「{book.recipient}」的 {book.entries.length} 份祝福将从此浏览器中删除。{book.maker
      ? '你直接写下的祝福无法恢复。' : '只有重新打开当初的链接，才能再收回来。'}
  </Confirm>
  return <>
    <h2>我的祝福历</h2>
    {books.length === 0 && <p className="summary">还没有祝福历，来收集第一份祝福吧。</p>}
    {books.map(b => <div key={b.id} className="book-row">
      <button onClick={() => visit(b.id)}>
        <PacketArt motif={themes[b.theme].pattern[0]} />
        <span>{b.maker && '送给 '}<strong>{b.recipient}</strong> · {b.entries.length} / 15<small>{dateRange(b.start)}</small></span>
      </button>
      <button aria-label={'删除' + b.recipient + '的祝福历'} onClick={() => setDeleting(b.id)}><Trash2 size={17} /></button>
    </div>)}
    <p className="field-tip">祝福历只保存在这个浏览器里。换了手机或清除过网站数据，把亲友的回信链接再打开一次就能重建，所以请留好聊天记录。</p>
    <button className="primary wide" onClick={create}><Plus />创建祝福历</button>
  </>
}

export function Help({ close }: { close: () => void }) {
  return <>
    <h2>怎么玩？</h2>
    <div className="help">
      <h3>一 · 创建祝福历</h3>
      <p>选「给自己」，把邀请链接或二维码发给亲友，收集他们的祝福。选「送给家人」，由你来写，也可以邀亲友一起写，写好后用一个链接送出。想先体验？首页列出的信都是示例，随时可以拆开，也可以用喜欢的插画写一封。</p>
      <h3>二 · 亲友写祝福</h3>
      <p>亲友选一天写祝福，生成回信链接，单独发回给你。这里的红包只装祝福，没有金钱交易。</p>
      <h3>三 · 收下红包</h3>
      <p>在创建祝福历的浏览器里打开或导入回信，确认收下。连续十五天，每天北京时间零点可拆一封。拆开的祝福可以做成一张新春纪念图。</p>
      <h3>也可以写张新春贺卡</h3>
      <p>一对一分享，对方点开链接就能在指定日期查看，无需创建祝福历。</p>
    </div>
    <p className="field-tip">试用版使用本机时间，祝福历仅存在此浏览器，无云端同步。贺卡、回信和礼物链接未经加密，拿到链接的人可以提前读取。请勿填写敏感信息。</p>
    <button className="primary wide" onClick={close}>知道了</button>
  </>
}
