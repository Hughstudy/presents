import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BookHeart, CircleHelp, LockKeyhole, Music2, X } from 'lucide-react'
import { CalendarView, Unseal } from './CalendarView'
import { Compose, ImportReply, Share } from './Compose'
import { Greeting, Help, Letter, Library, Receive } from './Letters'
import {
  addReply, dayDate, fromHash, isAvailable, makeInvite, today, toHash,
  type Calendar, type Invite, type Payload, type Reply,
} from './data'
import { dayLabel, festival, samples, themes } from './festival'
import { library, readBook, removeBook, saveBook } from './storage'
import { playOpen, startMusic, stopMusic } from './sound'
import './style.css'

type Panel =
  | { kind: 'library' | 'help' | 'import' }
  | { kind: 'create' }
  | { kind: 'card' }
  | { kind: 'reply', day: number, invite: Invite }
  | { kind: 'share', payload: Payload }
  | { kind: 'letter', title: string, sender: string, message: string, motif: number }
  | { kind: 'notice', text: string, locked?: boolean }

function Modal({ children, close, motif }: { children: ReactNode, close: () => void, motif?: number }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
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

function Header({ home, help, books }: { home: () => void, help: () => void, books: () => void }) {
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
  return <header><nav aria-label="主菜单">
    <button className="brand" onClick={home} aria-label="岁岁有你 首页"><img src="./knot.svg" alt="" />岁岁有你</button>
    <button className={'music' + (music ? ' playing' : '')} onClick={toggleMusic}
      title={music ? '关闭音乐' : '开启音乐'} aria-label="背景音乐" aria-pressed={music}><Music2 /></button>
    {failed && <span className="audio-alert" role="alert">浏览器无法播放音乐</span>}
    <button className="how" onClick={help} aria-label="玩法说明"><CircleHelp /><span>玩法说明</span></button>
    <button className="my-books" onClick={books}><BookHeart />我的祝福历</button>
  </nav></header>
}

function App() {
  const [hash, setHash] = useState(location.hash)
  const [panel, show] = useState<Panel | null>(null)
  const [books, setBooks] = useState(library)
  const [now, setNow] = useState(today)
  const payload = fromHash(hash)
  const invite = payload?.kind === 'invite' ? payload : undefined
  const reply = payload?.kind === 'reply' ? payload : undefined
  const book = hash.startsWith('#book=') ? books.find(b => b.id === hash.slice(6)) : undefined
  const close = () => show(null)
  const create = () => show({ kind: 'create' })
  const compose = () => show({ kind: 'card' })
  const notice = (text: string) => show({ kind: 'notice', text })

  useEffect(() => {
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
    }
    show({ kind: 'share', payload: data })
  }
  function update(id: string, modify: (current: Calendar) => Calendar) {
    const current = readBook(id)
    if (!current) throw new Error('未找到这本祝福历，请使用创建时的浏览器。')
    const next = modify(current)
    if (next !== current) {
      saveBook(next)
      setBooks(library())
    }
  }
  function collect(data: Reply) {
    try {
      update(data.calendarId, current => addReply(current, data))
      go('#book=' + data.calendarId, true)
    } catch (e) {
      notice((e as Error).message)
    }
  }
  function shareInvite() {
    if (book) ready(makeInvite(book))
  }
  function openDay(day: number) {
    if (invite) return show({ kind: 'reply', day, invite })
    const label = dayLabel(book?.start ?? festival, day)
    const pattern = themes[book?.theme ?? 'plum'].pattern
    const motif = pattern[(day - 1) % pattern.length]
    if (book) {
      const entry = book.entries.find(e => e.day === day)
      if (!entry) return shareInvite()
      if (!entry.opened && !isAvailable(book.start, day)) {
        return show({ kind: 'notice', locked: true, text: entry.sender + ' 的祝福将在 ' + dayDate(book.start, day) + ' 北京时间零点开启。' })
      }
      try {
        if (!entry.opened) update(book.id, current => ({ ...current, entries: current.entries.map(e =>
          e.id === entry.id ? { ...e, opened: true } : e) }))
      } catch (e) {
        return notice((e as Error).message)
      }
      show({ kind: 'letter', title: label + ' · 新春来信', sender: entry.sender, message: entry.message, motif })
    } else {
      const [sender, message] = samples[day - 1]
      show({ kind: 'letter', title: '正月' + label + ' · 示例', sender, message, motif })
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
      case 'share': return <Share payload={panel.payload} close={close} />
      case 'letter': return <Letter {...panel} close={close} />
      case 'import': return book ? <ImportReply book={book} onReply={r => go(toHash(r))} /> : <p>找不到这本祝福历。</p>
      case 'notice': return <>
        {panel.locked && <LockKeyhole className="notice-icon" />}
        <h2>{panel.locked ? '还没到拆信的日子' : '温馨提示'}</h2>
        <p>{panel.text}</p>
        <button className="primary wide" onClick={close}>知道了</button>
      </>
    }
  }

  return <>
    <Header home={home} help={() => show({ kind: 'help' })} books={() => show({ kind: 'library' })} />
    <div className="landscape" aria-hidden="true" />
    {payload?.kind === 'card' ? <Greeting key={hash} card={payload} now={now} onCompose={compose} share={() => ready(payload)} />
      : reply ? <Receive book={books.find(b => b.id === reply.calendarId)} reply={reply} collect={() => collect(reply)} home={home} />
      : hash && !book && !invite ? <main className="single">
        <h2>{hash.startsWith('#book=') ? '找不到这本祝福历' : '链接无法打开'}</h2>
        <p>{hash.startsWith('#book=') ? '请使用创建时的设备和浏览器。' : '请检查是否复制了完整的链接。'}</p>
        <button className="primary" onClick={home}>回到首页</button>
      </main>
      : <CalendarView key={hash} book={book} invite={invite} onCreate={create} onCompose={compose}
        onInvite={shareInvite} onImport={() => show({ kind: 'import' })} onDay={openDay} currentDay={now} />}
    <footer><span>岁岁有你</span> · 愿年年皆胜意</footer>
    {panel && <Modal key={panel.kind} close={close} motif={panel.kind === 'letter' ? panel.motif : undefined}>{dialog()}</Modal>}
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
