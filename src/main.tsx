import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BookHeart, CircleHelp, LockKeyhole, Music2, X } from 'lucide-react'
import { CalendarView, Unseal } from './CalendarView'
import { Home } from './Home'
import { Compose, ImportReply, Share } from './Compose'
import { Keepsake } from './Keepsake'
import { Confirm, GiftBox, Greeting, Help, Letter, Library, Receive } from './Letters'
import {
  acceptGift, addReply, blankFor, dayDate, fromHash, isAvailable, makeGift, makeInvite, newLetters, today, toHash,
  type Calendar, type Entry, type Invite, type Payload, type Reply,
} from './data'
import { dayLabel, festival, themes } from './festival'
import { library, readBook, removeBook, saveBook } from './storage'
import { playOpen, startMusic, stopMusic } from './sound'
import fan from '../mini/art/fan.png'
// The calendar and the cutting desk have different page-wide styles.
// Keep this sheet mounted for the lifetime of the calendar only.
import calendarCSS from './style.css?inline'

type Panel =
  | { kind: 'library' | 'help' | 'import' | 'keepsake' }
  | { kind: 'create' }
  | { kind: 'card' }
  | { kind: 'reply', day: number, invite: Invite, own?: boolean }
  | { kind: 'share', payload: Payload }
  | { kind: 'letter', title: string, sender: string, message: string, motif: number, entry?: Entry }
  | { kind: 'delete', entry: Entry }
  | { kind: 'notice', text: string, locked?: Entry }

function Modal({ children, close, motif }: { children: ReactNode, close: () => void, motif?: number }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} aria-label="岁岁有你" className={motif !== undefined ? 'reveal' : ''}
    onCancel={close} onClick={e => { if (e.target === e.currentTarget) close() }}>
    {motif !== undefined && <Unseal motif={motif} />}
    <div className="paper">
      <button type="button" className="close" aria-label="关闭" onClick={close}><X size={20} /></button>
      {children}
    </div>
  </dialog>
}

// The button sits in the header or at the foot of the home page; what is playing outlives both.
function useMusic() {
  const [music, setMusic] = useState(false)
  const [failed, setFailed] = useState(false)
  async function toggleMusic() {
    if (music) {
      stopMusic()
      setMusic(false)
    } else {
      const playing = await startMusic()
      setMusic(playing)
      setFailed(!playing)
    }
  }
  return (label = '') => <>
    <button className={'music' + (music ? ' playing' : '')} onClick={toggleMusic}
      title={music ? '关闭音乐' : '开启音乐'} aria-label="背景音乐" aria-pressed={music}><Music2 />{label}</button>
    {failed && <span className="audio-alert" role="alert">浏览器无法播放音乐</span>}
  </>
}

// On the home page, music and help move to the foot.
function Header({ atHome, music, home, help, books }: { atHome: boolean, music: ReactNode, home: () => void, help: () => void, books: () => void }) {
  return <header className={atHome ? 'on-paper' : undefined}><nav aria-label="主菜单">
    {atHome ? <span className="brand" aria-current="page">岁岁有你</span>
      : <button className="brand" onClick={home} aria-label="岁岁有你 首页"><img src={fan} alt="" />岁岁有你</button>}
    {!atHome && <>
      {music}
      <button className="how" onClick={help} aria-label="玩法说明"><CircleHelp /><span>玩法说明</span></button>
    </>}
    <button className="my-books" onClick={books}>{!atHome && <BookHeart />}我的祝福历</button>
  </nav></header>
}

function App() {
  const [hash, setHash] = useState(location.hash)
  const [panel, show] = useState<Panel | null>(null)
  const [books, setBooks] = useState(library)
  const [now, setNow] = useState(today)
  const music = useMusic()
  const payload = fromHash(hash)
  const invite = payload?.kind === 'invite' ? payload : undefined
  const reply = payload?.kind === 'reply' ? payload : undefined
  const gift = payload?.kind === 'gift' ? payload : undefined
  const find = (id?: string) => books.find(b => b.id === id)
  const given = find(gift?.id)
  const accepted = gift && given && !given.maker && !newLetters(gift, given).length ? given : undefined
  const book = accepted ?? (hash.startsWith('#book=') ? find(hash.slice(6)) : undefined)
  const close = () => show(null)
  const create = () => show({ kind: 'create' })
  // The letter app is a separate page; return to this entry the way the sample letters do.
  const writeLittle = () => {
    history.pushState({ fromLetters: true }, '', location.pathname + '#write')
    location.reload()
  }
  const compose = () => show({ kind: 'card' })
  const notice = (text: string) => show({ kind: 'notice', text })

  // A return visit from chat should never leave the letters in the calendar's address bar.
  useLayoutEffect(() => {
    if (accepted && location.hash === hash) go('#book=' + accepted.id, true)
  }, [accepted, hash])

  useLayoutEffect(() => {
    function change() {
      setHash(location.hash)
      setBooks(library())
      show(null)
    }
    const reload = () => {
      setNow(today())
      setBooks(library())
    }
    const timer = window.setInterval(() => setNow(today()), 15000)
    window.addEventListener('hashchange', change)
    // A chat link may replace the fragment while React is rendering the first screen.
    setHash(location.hash)
    window.addEventListener('storage', reload)
    window.addEventListener('pageshow', reload)
    document.addEventListener('visibilitychange', reload)
    return () => {
      window.removeEventListener('hashchange', change)
      window.removeEventListener('storage', reload)
      window.removeEventListener('pageshow', reload)
      document.removeEventListener('visibilitychange', reload)
      window.clearInterval(timer)
    }
  }, [])

  function go(next = '', replace = false) {
    if (location.hash !== next) {
      const url = location.pathname + next
      if (replace) history.replaceState(null, '', url)
      else history.pushState(null, '', url)
    }
    setHash(next)
    setBooks(library())
    close()
    window.scrollTo(0, 0)
  }
  const home = () => go()
  const visit = (id: string) => go('#book=' + id)
  function ready(data: Payload, created?: Calendar) {
    toHash(data)
    if (created) {
      saveBook(created)
      visit(created.id)
      if (created.maker) return
    }
    // A maker's own letter goes straight into the gift, with no link to send.
    if (data.kind === 'reply' && book) {
      collect([data])
      return close()
    }
    show({ kind: 'share', payload: data })
  }
  function update(id: string, modify: (current: Calendar) => Calendar, blank?: Calendar) {
    const current = readBook(id) ?? blank
    if (!current) throw new Error('未找到这本祝福历，请使用创建时的浏览器。')
    const next = modify(current)
    if (next !== current) {
      saveBook(next)
      setBooks(library())
    }
    return next.entries.length - current.entries.length
  }
  function collect(replies: Reply[]) {
    const first = replies[0]
    if (!first) return 0
    // Apply the whole batch in memory. A rejected reply must leave storage untouched.
    return update(first.calendarId, current => replies.reduce(addReply, current), blankFor(first))
  }
  // Show the calendar once a change is stored, or say why the browser didn't keep it.
  function keep(save: () => void, next: string) {
    try {
      save()
      go(next, true)
    } catch (e) {
      notice((e as Error).message)
    }
  }
  function shareInvite() {
    if (book) ready(makeInvite(book))
  }
  function openDay(day: number) {
    if (invite) return show({ kind: 'reply', day, invite })
    const entry = book?.entries.find(e => e.day === day)
    if (book && !entry) return book.maker ? show({ kind: 'reply', day, invite: makeInvite(book), own: true }) : shareInvite()
    const label = dayLabel(book?.start ?? festival, day)
    const pattern = themes[book?.theme ?? 'plum'].pattern
    const motif = pattern[(day - 1) % pattern.length]
    if (book?.maker && entry) {
      show({ kind: 'letter', title: label + ' · 写给 ' + book.recipient, sender: entry.sender, message: entry.message, motif, entry })
    } else if (book && entry) {
      if (!entry.opened && !isAvailable(book.start, day)) {
        return show({ kind: 'notice', locked: entry, text: entry.sender + ' 的祝福将在 ' + dayDate(book.start, day) + ' 北京时间零点开启。' })
      }
      try {
        if (!entry.opened) update(book.id, current => ({ ...current, entries: current.entries.map(e =>
          e.id === entry.id ? { ...e, opened: true } : e) }))
      } catch (e) {
        return notice((e as Error).message)
      }
      show({ kind: 'letter', title: label + ' · 新春来信', sender: entry.sender, message: entry.message, motif, entry })
    }
    playOpen()
  }

  function dialog() {
    switch (panel?.kind) {
      case 'help': return <Help close={close} />
      case 'library': return <Library books={books} create={create} visit={visit} remove={id => {
        try {
          removeBook(id)
          setBooks(library())
          if (book?.id === id) go('', true)
        } catch { notice('删除失败，请检查浏览器的存储权限。') }
      }} />
      case 'card': case 'create': case 'reply': return <Compose mode={panel} onReady={ready} />
      case 'share': return <Share payload={panel.payload} close={close} create={create} />
      case 'letter': {
        const { entry, ...letter } = panel
        return <Letter {...letter} close={close} done={book?.maker && '写好了'}
          remove={entry && (() => show({ kind: 'delete', entry }))} />
      }
      case 'delete': return book && <Confirm title={'删除' + panel.entry.sender + '的祝福？'} cancel={close}
        confirm={() => keep(() => update(book.id, current => ({
          ...current, entries: current.entries.filter(e => e.id !== panel.entry.id),
        })), '#book=' + book.id)}>这一天会重新空出来。{book.maker ? '你直接写下的内容无法恢复。' : '只有重新打开当初的链接，才能再收回来。'}</Confirm>
      case 'import': return book ? <ImportReply book={book} onReplies={replies => {
        const added = collect(replies)
        notice(added ? '收下 ' + added + ' 封新祝福。' : '这封祝福之前已经收好了。')
      }} /> : <p>找不到这本祝福历。</p>
      case 'keepsake': return book ? <Keepsake book={book} /> : <p role="status">找不到这本祝福历。</p>
      case 'notice': return <>
        {panel.locked && <LockKeyhole className="notice-icon" />}
        <h2>{panel.locked ? '还没到拆信的日子' : '温馨提示'}</h2>
        <p>{panel.text}</p>
        <button className="primary wide" onClick={close}>知道了</button>
        {panel.locked && <button className="text-link" onClick={() => show({ kind: 'delete', entry: panel.locked! })}>删除这封祝福</button>}
      </>
    }
  }

  const atHome = !payload && !book && !hash
  return <>
    <style>{calendarCSS}</style>
    <Header atHome={atHome} music={!atHome && music()} home={home} help={() => show({ kind: 'help' })} books={() => show({ kind: 'library' })} />
    {payload?.kind === 'card' ? <Greeting key={hash} card={payload} now={now} onCompose={compose} share={() => ready(payload)} />
      : reply ? <Receive book={find(reply.calendarId) ?? blankFor(reply)} lost={!find(reply.calendarId)} reply={reply}
        collect={() => keep(() => collect([reply]), '#book=' + reply.calendarId)} home={home} />
      : gift && !accepted ? <GiftBox gift={gift} book={given} visit={() => visit(gift.id)} share={() => ready(gift)}
        accept={() => keep(() => saveBook(acceptGift(gift, readBook(gift.id))), '#book=' + gift.id)} />
      : hash && !book && !invite ? <main className="single">
        <h1>{hash.startsWith('#book=') ? '找不到这本祝福历' : '链接无法打开'}</h1>
        <p>{hash.startsWith('#book=') ? '请使用创建时的设备和浏览器。' : '请检查是否复制了完整的链接。'}</p>
        <button className="primary" onClick={home}>回到首页</button>
      </main>
      : atHome ? <Home onCut={openCut} onWrite={writeLittle} onCreate={create} onCompose={compose} />
      : <CalendarView key={hash} book={book} invite={invite} onCompose={compose}
        onInvite={shareInvite} onImport={() => show({ kind: 'import' })} onGive={() => { if (book) ready(makeGift(book)) }}
        onKeepsake={() => show({ kind: 'keepsake' })} onOwn={find(invite?.id) && (() => visit(invite!.id))}
        onDay={openDay} currentDay={now} />}
    <footer>{atHome
      ? <><button onClick={() => show({ kind: 'help' })}>玩法说明</button>{music('背景音乐')}</>
      : <span>岁岁有你</span>}</footer>
    {panel && <Modal key={panel.kind} close={close} motif={panel.kind === 'letter' ? panel.motif : undefined}>{dialog()}</Modal>}
  </>
}

const app = createRoot(document.getElementById('root')!)
app.render(<App />)

// carryBloom() has already put the desk's address and the flower into the history.
function openCut() {
  stopMusic()
  app.unmount()
  return window.onItsWay(import('../gift/cut-free.js'))
}

declare global {
  // In index.html.
  interface Window { onItsWay(page: Promise<unknown>): Promise<void> }
}
