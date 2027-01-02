import './cut-desk.css'
import { drawDesk } from './cut-window.js'

// The desk that a letter is written, folded and read on: one still picture
// below the page, in the light of the window with the chosen shadow. The page
// gets longer and shorter above it, and only ever shows a part of it. So the
// desk lies still, and only another screen or shadow needs a new picture. An
// opened picture or larger writing can need a longer one: that goes on below
// the old one, which stays as it is.
//   shadow()   what stands outside the window, if anything
//   middle(w)  where the letter lies, from the left
export function layDesk(host, shadow, middle = w => w / 2) {
  const desk = document.createElement('div'), canvas = document.createElement('canvas')
  desk.className = 'desk'
  desk.setAttribute('aria-hidden', 'true')
  desk.append(canvas)
  host.prepend(desk)
  let drawn = {}, resizing
  function draw() {
    const w = desk.clientWidth, name = shadow()?.name, longer = w === drawn.w && name === drawn.name
    // A keyboard that opens makes the page shorter, and moves nothing here.
    if (!w || longer && desk.clientHeight <= drawn.h) return
    const view = longer ? drawn.view : innerHeight
    // Long enough for the longest letter with everything below it.
    const long = Math.max(view, 2.9 * Math.min(w, 560))
    const h = Math.max(long, desk.clientHeight + (longer ? view / 2 : 0))
    drawn = { w, h, name, view }
    // The picture is soft. More pixels than this would only weigh more.
    const scale = Math.min(1, Math.sqrt(2e6 / (w * h)))
    canvas.width = Math.ceil(w * scale)
    canvas.height = Math.ceil(h * scale)
    canvas.style.width = w + 'px'
    canvas.style.height = h + 'px'
    const c = canvas.getContext('2d'), size = Math.min(w * 1.12, view * .9, 680), x = middle(w) - size / 2
    c.scale(scale, scale)
    // The chosen shadow falls where no letter lies, at the foot of the screen.
    drawDesk(c, { w, h, long }, { x, y: view * .44 - size / 2, size }, { x: Math.min(w * .96, x + size * .95), y: view * .97 }, shadow(), scale)
    desk.classList.add('lit')
  }
  if (window.ResizeObserver) new ResizeObserver(() => { if (drawn.w === desk.clientWidth) draw() }).observe(desk)
  addEventListener('resize', () => {
    clearTimeout(resizing)
    if (drawn.w) resizing = setTimeout(draw, 150)
  })
  return { draw, drawn: () => !!drawn.w }
}
