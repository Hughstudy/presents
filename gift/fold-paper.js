import { frame } from '../mini/fold/art.js'
import { layout } from '../mini/fold/layout.js'

// One live canvas and one frame loop, owned by the current view.
export function paperView(box, work, settled) {
  const canvas = box.querySelector('canvas')
  const context = canvas.getContext('2d')
  const words = box.querySelector('p')
  let sheet, raf, target = false, failed = !context

  function fit() {
    if (failed) return
    try {
      const width = box.clientWidth
      const size = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16
      sheet = layout(context, work.text, width + (width < 328 ? 32 : 44), Math.max(1, Math.min(1.5, size)))
      const ratio = Math.min(3, window.devicePixelRatio || 1)
      canvas.width = Math.round(sheet.width * ratio)
      canvas.height = Math.round(sheet.height * ratio)
      context.scale(ratio, ratio)
    } catch {
      failed = true
    }
  }

  function draw(position) {
    try {
      frame(context, sheet, work.fold, position)
    } catch {
      failed = true
    }
  }

  function stop() {
    cancelAnimationFrame(raf)
    raf = 0
  }

  function finish() {
    stop()
    if (!failed) draw(target ? 1 : 0)
    box.classList.toggle('flat', target)
    box.classList.toggle('fallback', failed)
    words.textContent = target ? work.text : failed ? '有一句话，折起来给你' : ''
    settled(target, failed ? null : sheet)
  }

  function turn(open, instant = false) {
    stop()
    target = open
    if (!sheet) fit()
    if (instant || failed) return finish()
    words.textContent = ''
    // Stay at sealed height during the turn so the skip control stays put.
    if (!open) box.classList.add('flat')
    const duration = open ? (work.fold === 'boat' ? 3400 : 3200) : 2600
    const start = performance.now()
    function tick(now) {
      const t = Math.max(0, (now - start) / duration)
      if (t >= 1) return finish()
      draw(open ? t : 1 - t)
      if (failed) return finish()
      raf = requestAnimationFrame(tick)
    }
    tick(start)
  }

  return {
    turn, stop,
    resize() { fit(); finish() },
    settle() { if (raf) finish() },
  }
}
