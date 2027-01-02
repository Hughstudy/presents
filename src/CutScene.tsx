import { useLayoutEffect, useRef, useState } from 'react'
import { Scissors } from 'lucide-react'
import { carryBloom, drawBloom, randomBloom } from '../gift/cut-bloom.js'
import { readDraft } from '../gift/cut-draft.js'
import { randomVerse } from '../gift/cut-verses.js'

type Enter = () => Promise<void>

// The two views have separate roots and styles. Keep just the travelling
// sheet above them while the desk loads, then land on its measured canvas.
async function approach(sheet: HTMLCanvasElement, cuts: number[][], verse: string[], enter: Enter) {
  const keep = cuts.length > 0
  const instant = () => {
    carryBloom(cuts, verse)
    return enter()
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !sheet.animate) return instant()

  const layer = document.createElement('div')
  layer.className = 'paper-flight'
  layer.setAttribute('aria-hidden', 'true')
  const light = document.createElement('div')
  const paper = document.createElement('canvas')
  paper.width = paper.height = sheet.width
  if (keep) paper.getContext('2d')?.drawImage(sheet, 0, 0)
  else if (!drawBloom([], paper)) return instant()
  const box = sheet.getBoundingClientRect()
  const size = sheet.offsetWidth
  paper.style.width = paper.style.height = size + 'px'
  const pose = (x: number, y: number, width: number, angle: string, pitch = 0) =>
    `translate3d(${x - size / 2}px,${y - size / 2}px,0) perspective(980px) rotateX(${pitch}deg) rotateZ(${angle}) scale(${width / size})`
  const angle = getComputedStyle(sheet).getPropertyValue('--slant')
  const start = keep
    ? pose(box.x + box.width / 2, box.y + box.height / 2, size, angle)
    : pose(innerWidth + size * .72, innerHeight * .74, size, '21deg', 23)
  const lifted = pose(innerWidth * .5, innerHeight * .47, Math.min(innerWidth * .98, innerHeight * .73, 610), keep ? '-3deg' : '-7deg', 8)
  const rise = { duration: keep ? 360 : 530, easing: 'cubic-bezier(.28,.05,.2,1)', fill: 'forwards' } as const
  layer.append(light, paper)
  document.body.append(layer)
  if (keep) sheet.style.visibility = 'hidden'
  let target: HTMLCanvasElement | null = null
  try {
    light.animate([{ opacity: 0, offset: .12 }, { opacity: 1 }], rise)
    await paper.animate([
      { transform: start, filter: keep ? getComputedStyle(sheet).filter : 'none' },
      { transform: lifted, filter: getComputedStyle(paper).filter },
    ], rise).finished
    if (!sheet.isConnected) return
    const settle = { duration: 410, easing: 'cubic-bezier(.35,0,.17,1)', fill: 'forwards' } as const
    carryBloom(cuts, verse, settle.duration)
    await enter()
    target = document.querySelector('.table > canvas:not([id])')
    if (!target || document.hidden || document.querySelector('#root.reduced')) return
    const dest = target.getBoundingClientRect()
    const end = pose(dest.x + dest.width / 2, dest.y + dest.height / 2, dest.width, '0deg')
    target.style.visibility = 'hidden'
    light.animate([{ opacity: 1 }, { opacity: 0 }], settle)
    await paper.animate([{ transform: lifted }, { transform: end, filter: 'none' }], settle).finished
  } finally {
    layer.remove()
    sheet.style.visibility = ''
    if (target) target.style.visibility = ''
  }
}

export function CutScene({ onCut }: { onCut: Enter }) {
  const paper = useRef<HTMLCanvasElement>(null)
  const gauge = useRef<HTMLElement>(null)
  const leaving = useRef(false)
  const [cuts] = useState(() => randomBloom())
  const [verse] = useState(() => randomVerse())
  const [resume, setResume] = useState(() => Boolean(readDraft()))
  useLayoutEffect(() => {
    drawBloom(cuts, paper.current!)
    const update = () => setResume(Boolean(readDraft()))
    window.addEventListener('storage', update)
    return () => window.removeEventListener('storage', update)
  }, [cuts])
  // WeChat can enlarge the text of every page. What stands on the sheet belongs
  // to its picture, and keeps its size.
  useLayoutEffect(() => {
    const box = gauge.current!
    const fit = () => box.parentElement!.style.setProperty('--enlarged', String(Math.max(1, box.offsetHeight / 100)))
    fit()
    if (!window.ResizeObserver) return
    const watch = new ResizeObserver(fit)
    watch.observe(box)
    return () => watch.disconnect()
  }, [])

  function begin(keep: boolean) {
    if (leaving.current) return
    if (readDraft() && !window.confirm('这会替换上次的剪纸和留言。要开始新的一张吗？')) return
    leaving.current = true
    void approach(paper.current!, keep ? cuts : [], verse, onCut)
  }

  return <section className="home-scene" data-open="">
    <button className="new-paper" type="button" aria-label="开始随心剪" onClick={() => begin(false)} />
    <div className="xuan-paper">
      <i ref={gauge} className="gauge" aria-hidden="true">x</i>
      <h1>{verse.map(line => <span key={line}>{line}</span>)}</h1>
      <canvas ref={paper} width="840" height="840" aria-hidden="true" />
      <button className="use-flower" type="button" aria-label="就这一张" aria-describedby="seal-help"
        onClick={() => begin(true)}>
        <span>就这<br />一张</span>
        <small id="seal-help">点印写祝福</small>
      </button>
    </div>
    <div className="start-cut"><Scissors aria-hidden="true" /><span>轻点画面，</span><span>随心剪一张</span></div>
    {resume && <a className="resume-cut" href="#cut-free">继续上次</a>}
  </section>
}
