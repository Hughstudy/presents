import { useLayoutEffect, useRef, useState } from 'react'
import { stories } from '../gift/stories.js'
import { art } from '../gift/art.js'
import { CutScene } from './CutScene'
import { dayDate } from './data'
import { dayLabel, festival } from './festival'
import './home.css'

// Public letters are examples only. They never call the book-opening logic.
function openSample(kind: string, from: object | null) {
  history.replaceState(from, '', location.href)
  history.pushState({ fromLetters: true }, '', location.pathname + '#little=' + kind)
  location.reload()
}

export function Home({ onCut, onWrite, onCreate, onCompose }: {
  onCut: () => Promise<void>
  /** Opens the little-thing letter on its writing page. */
  onWrite: () => void
  onCreate: () => void
  onCompose: () => void
}) {
  // Back from the letter opened by "先拆一封看看": the reader is where they left off.
  const look = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (!history.state?.look) return
    look.current!.focus()
    history.replaceState(null, '', location.href)
  }, [])
  // The browser's own top bar continues the colour of the first screen.
  useLayoutEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!
    const before = meta.content
    meta.content = '#eee4d1'
    document.body.classList.add('at-home')
    return () => {
      meta.content = before
      document.body.classList.remove('at-home')
    }
  }, [])

  return <main className="home">
    <CutScene onCut={onCut} />
    <section className="ask">
      <div>
        <h2>这一刻，你想起了谁？</h2>
      </div>
      <div className="go">
        <button className="primary" onClick={onWrite}>给 TA 写一句</button>
        <a className="fold-link" href="#fold"><span aria-hidden="true" />折纸送心意</a>
        <button className="look" ref={look} onClick={() => openSample('noodle', { look: true })}>先拆一封看看</button>
      </div>
    </section>
    <YearLetters />
    <section className="others" aria-label="其他做法">
      <p><a className="cut-link" href="#cut">剪窗花</a><span>跟着虚线剪，从六个位置开始</span></p>
      <p><button onClick={onCreate}>做一本十五天祝福历</button><span>从初一到元宵，一封也能送</span></p>
      <p><button onClick={onCompose}>写张新春贺卡</button><span>选好封面，定个日子打开</span></p>
    </section>
  </main>
}

const firstFew = 3

function YearLetters() {
  const section = useRef<HTMLElement>(null)
  // Three letters are enough to get the idea. Show them all to someone coming back to a
  // later one, or arriving at the list itself.
  const [all, setAll] = useState(() => {
    const { letterKind, allLetters, showLetters } = history.state ?? {}
    return !!(allLetters || showLetters || stories.findIndex(s => s.kind === letterKind) >= firstFew)
  })
  const [asked, setAsked] = useState(false)
  useLayoutEffect(() => {
    // The button has gone: carry on from the first letter it revealed.
    if (asked) section.current!.querySelectorAll<HTMLElement>('[data-sample]')[firstFew].focus({ preventScroll: true })
  }, [asked])
  useLayoutEffect(() => {
    const { letterKind, letterTop, showLetters } = history.state ?? {}
    if (!letterKind && !showLetters) return
    const target = Array.from(section.current!.querySelectorAll('button')).find(b => b.dataset.sample === letterKind)
    if (target) {
      if (Number.isFinite(letterTop)) window.scrollBy(0, target.getBoundingClientRect().top - letterTop)
      else target.scrollIntoView({ block: 'center' })
      target.focus({ preventScroll: true })
    } else {
      section.current!.scrollIntoView()
      section.current!.focus({ preventScroll: true })
    }
    history.replaceState(null, '', location.href)
  }, [])

  return <section className="year-letters" aria-labelledby="year-title" tabIndex={-1} ref={section}>
    <h2 id="year-title">别人还记得这些</h2>
    <p>都是示例，随便拆。</p>
    <ol>
      {stories.map(({ kind, hook, from, to }, index) => {
        const day = index + 1
        return <li key={kind} hidden={!all && index >= firstFew}><button type="button" data-sample={kind}
          onClick={event => openSample(kind, { letterKind: kind, allLetters: all, letterTop: event.currentTarget.getBoundingClientRect().top })}>
          <img src={art[kind]} alt="" loading={day > firstFew ? 'lazy' : 'eager'} width="52" height="52" />
          <span><strong>{hook.join('')}</strong><small>{from}写给{to}</small></span>
          <time dateTime={dayDate(festival, day)}>{day === 15 ? '元宵' : dayLabel(festival, day)}</time>
        </button></li>
      })}
    </ol>
    {!all && <button type="button" className="all" onClick={() => { setAll(true); setAsked(true) }}>看全部 15 封</button>}
  </section>
}
