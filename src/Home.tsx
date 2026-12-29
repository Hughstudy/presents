import { useLayoutEffect, useRef, useState } from 'react'
import { stories } from '../gift/stories.js'
import { art } from '../gift/art.js'
import desk from './desk.webp'
import { dayDate } from './data'
import { dayLabel, festival } from './festival'
import './home.css'

// Public letters are examples only. They never call the book-opening logic.
function openSample(kind: string, from: object | null) {
  history.replaceState(from, '', location.href)
  history.pushState({ fromLetters: true }, '', location.pathname + '#little=' + kind)
  location.reload()
}

/** One remembered line first, then the invitation to write your own. */
export function Home({ onWrite, onCreate, onCompose }: {
  /** Opens the little-thing letter on its writing page. */
  onWrite: () => void
  onCreate: () => void
  onCompose: () => void
}) {
  // Back from the letter opened by "先拆一封看看": the reader is where they left off.
  const look = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (!history.state?.look) return
    look.current!.focus({ preventScroll: true })
    history.replaceState(null, '', location.href)
  }, [])
  // The browser's own top bar continues the colour of the first screen.
  useLayoutEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!
    const before = meta.content
    meta.content = '#bfe6cf'
    document.body.classList.add('at-home')
    return () => {
      meta.content = before
      document.body.classList.remove('at-home')
    }
  }, [])

  return <main className="home">
    <figure className="line">
      <div className="said">
        <figcaption>哥，过年好！<span>示例</span></figcaption>
        {/* The words of the 剥好的橘子 letter, broken by phrase for large type. */}
        <blockquote>
          <span>你把橘子</span>
          <span>剥成一瓣<wbr />一瓣，</span>
          <span>排在我的<wbr />键盘<wbr />旁边。</span>
        </blockquote>
        <p>—— 小七</p>
      </div>
      <img src={desk} width="1440" height="562" alt="桌角上，四瓣剥好的橘子在键盘旁边排成一排，旁边还有一小段橘子皮" />
    </figure>
    <section className="ask">
      <div>
        <h1>这一刻，你想起了谁？</h1>
      </div>
      <div className="go">
        <button className="primary" onClick={onWrite}>给 TA 写一句</button>
        <a className="fold-link" href="#fold"><span aria-hidden="true" />折纸送心意</a>
        <button className="look" ref={look} onClick={() => openSample('noodle', { look: true })}>先拆一封看看</button>
      </div>
    </section>
    <YearLetters />
    <section className="others" aria-label="其他做法">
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
