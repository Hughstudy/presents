import './cut-desk.css'
import { drawDesk } from './cut-window.js'

// The desk that a letter is written, folded and read on: one still picture
// below the page, in the light of the window with the chosen shadow. The page
// gets longer and shorter above it, and only ever shows a part of it. So the
// desk lies still, and only another screen or shadow needs a new picture.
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
    const w = desk.clientWidth, name = shadow()?.name, view = innerHeight
    // A keyboard that opens makes the page shorter, and moves nothing here.
    if (!w || w === drawn.w && name === drawn.name && desk.clientHeight <= drawn.h) return
    // Long enough for the longest letter with everything below it.
    const h = Math.max(view, desk.clientHeight, 2.9 * Math.min(w, 560))
    drawn = { w, h, name }
    // The picture is soft. More pixels than this would only weigh more.
    const scale = Math.min(1, Math.sqrt(2e6 / (w * h)))
    canvas.width = Math.ceil(w * scale)
    canvas.height = Math.ceil(h * scale)
    canvas.style.width = w + 'px'
    canvas.style.height = h + 'px'
    const c = canvas.getContext('2d'), size = Math.min(w * 1.12, view * .9, 680), x = middle(w) - size / 2
    c.scale(scale, scale)
    // The chosen shadow falls where no letter lies, at the foot of the screen.
    drawDesk(c, w, h, { x, y: view * .44 - size / 2, size }, { x: Math.min(w * .96, x + size * .95), y: view * .97 }, shadow(), scale)
    desk.classList.add('lit')
  }
  addEventListener('resize', () => {
    clearTimeout(resizing)
    if (drawn.w) resizing = setTimeout(draw, 150)
  })
  return { draw, drawn: () => !!drawn.w }
}
