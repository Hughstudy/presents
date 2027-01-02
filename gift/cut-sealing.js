import { carve, chisel } from './cut-carve.js'
import { drawInkDish, drawWood } from './cut-wood.js'

function progress(ms, start, end) {
  const t = Math.max(0, Math.min(1, (ms - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

function shadow(c, height) {
  c.shadowColor = '#70422241'
  c.shadowBlur = 4 + height * 18
  c.shadowOffsetX = 2 + height * 5
  c.shadowOffsetY = 3 + height * 15
}

// Rotate around the long edge of the foot. At the midpoint all that
// faces the reader is the wooden side separating the two faces.
function turn(c, angle, width, face, cut, knife) {
  const front = Math.cos(angle), depth = Math.sin(angle) * width * .55
  const side = Math.abs(front) * width
  const edge = front > 0 ? -1 : 1
  const x = edge * (side - depth) / 2
  const grain = c.createLinearGradient(x, -width / 2, x, width / 2)
  grain.addColorStop(0, '#e0bf8e')
  grain.addColorStop(1, '#b4824d')
  c.fillStyle = grain
  shadow(c, .6)
  c.fillRect(x, -width / 2, edge * depth, width)
  c.translate(-edge * depth / 2, 0)
  if (front > 0) {
    c.scale(side / 82, width / 82)
    const tip = face(c, cut)
    if (knife > 0) {
      c.globalAlpha = knife
      c.translate(13 * (1 - knife), -13 * (1 - knife))
      chisel(c, tip, cut)
    }
  } else {
    c.scale(side / 56, width / 56)
    c.translate(0, -18)
    drawWood(c)
  }
}

const names = { carve: '刻一方印', ink: '轻蘸朱泥', sign: '落款', fold: '折好', close: '封信' }

// The seal is cut and inked, signs the open sheet, and goes back to its ink
// while that folds. Then it closes the letter. All of it takes as long as
// folding and sealing did one after the other. A letter without a name stays
// blank inside, and its plum blossom only closes it.
//   brush           whether the letter has the name in the brush face
//   places()        where the open and the folded letter lie on the page
//   step(phase, words)   as each part begins. Tells where the folded letter lies, once it does
//   crease()        just before the sheet folds
//   print(place)    when the seal touches the paper: 'signed', then 'sealed'
export function sealLetter({ main, name, brush, places, step, crease, print, finished }) {
  // Two small layers, the ink at rest and the seal that moves. Only the
  // second one is drawn again, and it is no larger than it has to be.
  const scene = document.createElement('div')
  scene.className = 'sealing-scene'
  scene.setAttribute('aria-hidden', 'true')
  scene.innerHTML = '<canvas></canvas><canvas></canvas>'
  const [dish, seal] = scene.children, c = seal.getContext('2d')
  const face = carve(name, brush)
  const later = name ? 0 : -700, folds = 3300 + later, end = 5040 + later
  // When the foot comes down on the paper, and lies on it for a moment.
  const inside = 2820, outside = 4710 + later, lies = 130
  const due = [...name ? [['signed', inside]] : [], ['sealed', outside]]
  const parts = [['carve', 0], ['ink', 1650], ...name ? [['sign', 2560]] : [], ['fold', folds], ['close', 4410 + later]]
  const ratio = Math.min(2, devicePixelRatio || 1)
  function fit(canvas, w, h) {
    canvas.width = Math.ceil(w * ratio)
    canvas.height = Math.ceil(h * ratio)
    canvas.style.width = canvas.width / ratio + 'px'
    canvas.style.height = canvas.height / ratio + 'px'
  }
  let k, ink, corner, middle, way, block
  // Again after every change of the screen, such as a keyboard that closes.
  function measure() {
    const { sheet, closed } = places(), unit = sheet.width / 500
    k = sheet.width / 600
    corner = { x: sheet.left + 153 * unit, y: sheet.top + 191 * unit, size: 82 * unit }
    middle = { x: sheet.left + sheet.width / 2, y: sheet.top + 262 * unit }
    // The ink stands on the desk. On a phone half of it is out of sight, but
    // nothing stands on the paper while that folds.
    ink = { x: Math.max(0, Math.min(sheet.left + 40 * unit, closed.left) - 78 * k), y: sheet.top + 286 * unit }
    fit(dish, 220 * k, 220 * k)
    const d = dish.getContext('2d')
    d.scale(ratio, ratio)
    d.translate(110 * k, 110 * k)
    d.scale(2.1 * k, 2.1 * k)
    shadow(d, .18)
    drawInkDish(d)
    aim(closed)
  }
  // When, where, how wide the foot is, and how high it is above the paper.
  function aim(closed) {
    const seam = { x: closed.left + closed.width / 2, y: closed.top + closed.height * .53, size: closed.width * .164 }
    block = Math.max(124 * k, seam.size * 1.25)
    const press = (ms, { x, y, size }) => [
      [ms - 120, x, y - 20 * k, size * 1.2, .8], [ms, x, y, size, 0], [ms + 60, x, y, size * .97, 0], [ms + lies, x, y, size, 0],
    ]
    way = [
      [0, middle.x, middle.y, 198 * k, .6], [1640, middle.x, middle.y, 198 * k, .6],
      [2060, ink.x, ink.y - 26 * k, 124 * k, .7], [2190, ink.x, ink.y, 106 * k, 0],
      ...name ? [
        [2290, ink.x, ink.y, 106 * k, 0], [2440, ink.x + 4, ink.y - 34 * k, 122 * k, .7],
        ...press(inside, corner),
        [3060, corner.x - 4, corner.y - 30 * k, 112 * k, .8], [3260, ink.x, ink.y - 26 * k, 112 * k, .6], [3360, ink.x, ink.y, 106 * k, 0],
      ] : [],
      [4290 + later, ink.x, ink.y, 106 * k, 0], [4410 + later, ink.x + 8, ink.y - 34 * k, 116 * k, .8],
      ...press(outside, seam),
      [end, seam.x + 46, seam.y - 40, seam.size * 1.25, 1],
    ]
  }
  function at(ms) {
    let i = 1
    while (i < way.length - 1 && way[i][0] < ms) i++
    const [a, b] = [way[i - 1], way[i]], t = progress(ms, a[0], b[0])
    return a.slice(1).map((v, n) => v + (b[n + 1] - v) * t)
  }

  let creased
  function paint(ms) {
    // Every part begins, even one of which a slow phone shows nothing.
    while (parts.length && ms >= parts[0][1]) {
      const [phase] = parts.shift(), closed = step(phase, names[phase])
      // The scroll bar of a wide screen may have gone with the open sheet.
      if (closed) aim(closed)
    }
    if (!creased && ms > folds - 140 && ms < folds) creased = crease() ?? true
    const shown = progress(ms, 1570, 1950) - progress(ms, 4480 + later, 4800 + later)
    dish.style.opacity = shown
    dish.style.transform = 'translate3d(' + (ink.x - 110 * k) + 'px,' + (ink.y - 110 * k + 14 * k * (1 - shown)) + 'px,0)'
    const [x, y, size, lift] = at(ms), flip = progress(ms, 1640, 2060), appears = progress(ms, 0, 200)
    // Room around the middle of the foot, with its shadow. While it is cut, the
    // knife reaches out to the upper right. Later the block stands above it.
    const turning = flip < 1, edge = 34 / ratio
    const [wide, right, top] = turning ? [198 * k, 1.32, 1.3] : [block, .74, 1.2]
    const across = wide * (.5 + right) + 2 * edge
    if (Math.ceil(across * ratio) !== seal.width) fit(seal, across, wide * (top + .5) + 2 * edge)
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, seal.width, seal.height)
    const atX = Math.round(x - wide * .5 - edge), atY = Math.round(y - wide * top - edge)
    seal.style.transform = 'translate3d(' + atX + 'px,' + atY + 'px,0)'
    c.scale(ratio, ratio)
    c.save()
    c.translate(x - atX, y - atY)
    c.globalAlpha = appears * (1 - progress(ms, end - 210, end))
    if (turning) {
      const knife = progress(ms, 100, 260) - progress(ms, 1420, 1580)
      turn(c, flip * Math.PI, size * (.82 + .18 * appears), face, progress(ms, 230, 1470), knife)
    } else {
      shadow(c, Math.max(.03, lift))
      c.scale(size / 56, size / 56)
      c.translate(0, -18)
      drawWood(c)
    }
    c.restore()
    // A print only exists once the foot has touched the paper.
    if (due.length && ms >= due[0][1] - 5) print(due.shift()[0])
  }
  let frame, start
  function stop() {
    cancelAnimationFrame(frame)
    removeEventListener('resize', measure)
    scene.remove()
    finished()
  }
  function tick(time) {
    start ??= time
    // A slow phone may miss the moment when the foot lies on the paper. Then
    // its next picture shows that, and the one after it catches up.
    const ms = Math.min(time - start, due.length ? due[0][1] + lies : end)
    try {
      if (ms === end) return stop()
      paint(ms)
      frame = requestAnimationFrame(tick)
    } catch {
      // No fault of the animation may keep the letter from being sent.
      stop()
    }
  }
  measure()
  paint(0)
  addEventListener('resize', measure)
  main.append(scene)
  // The first frame brings the sheet that will fold, and takes longer. The
  // movement begins after it, so that none of it is skipped.
  frame = requestAnimationFrame(() => { frame = requestAnimationFrame(tick) })
  return stop
}
