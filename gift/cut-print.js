import { clusters, wrap } from '../mini/fold/layout.js'
import { lettered, lettering } from './cut-ink.js'
import { verses } from './cut-verses.js'
import { dice } from './cut-window.js'

// Editor and PNG use the same 500-unit page. Only the lower edge moves.
const width = 420, margin = 40, w = width + margin * 2
const flower = { size: width * .91, y: 255 }
const stamp = { x: 113, y: 151, size: 84 }
const inset = 28, messageTop = 632, leading = 48
const device = '"Kaiti SC", STKaiti, KaiTi, "Songti SC", serif'
// Each text is drawn in one face. Brush lettering with gaps in it looks
// worse than the device's own.
export const hand = (words, brush = lettered(words)) => (brush ? 'Ink, ' : '') + device

// How far the middle of a line lies above its baseline, as a part of its size.
// While only the first characters are there, Chromium would take the measure
// of another font, and the reader's letter would not look like the writer's.
const middle = .38

function inscription(c, verse) {
  c.textAlign = 'center'
  c.fillStyle = '#30231c'
  const columns = verse.map(clusters)
  const step = Math.min(38, 190 / Math.max(...columns.map(line => line.length)))
  // The prepared verses are complete in the small face of the whole site.
  const words = verse.join('')
  const brush = verses.some(pair => pair.join('') === words) || lettered(words)
  const size = Math.round(step * .92)
  c.font = size + 'px ' + (brush ? 'Brush, Ink, ' : '') + device
  columns.forEach((line, column) => {
    const start = 131 + column * 30 - (line.length - 1) * step / 2
    line.forEach((char, row) =>
      c.fillText(char, 319 - column * 56, start + row * step + size * middle, 46))
  })
}

// Centre a name in the impression. Three-character names read down the
// right column first. Longer signatures wrap without adding or losing text.
export function impression(c, name, brush, cutOut = false) {
  const chars = clusters(name)
  const rim = new Path2D('M-35 -41L35 -40Q41 -40 41 -35L40 35Q40 41 34 41L-36 40Q-41 40 -41 35L-40 -35Q-40 -41 -35 -41Z')
  c.save()
  c.fillStyle = '#b43623'
  c.fill(rim)
  // The carver uses just the negative space of the inscription.
  if (cutOut) c.globalCompositeOperation = 'destination-out'
  c.scale(.92, .92)
  c.strokeStyle = '#fff3da'
  c.lineWidth = 1.4
  c.stroke(rim)
  c.textAlign = 'center'
  c.fillStyle = '#fff9e9'
  const family = hand(name, brush)
  function write(text, x, y, size, maxWidth) {
    c.font = size + 'px ' + family
    c.fillText(text, x, y + size * middle, maxWidth)
  }
  if (!chars.length) {
    const petal = new Path2D('M0 -7 C-16 -14 -12 -35 0 -30 C12 -35 16 -14 0 -7 M0 -11 C-8 -28 8 -28 0 -11')
    for (let i = 0; i < 5; i++) {
      c.fill(petal, 'evenodd')
      c.rotate(Math.PI * 2 / 5)
    }
    c.beginPath()
    c.arc(0, 0, 4, 0, Math.PI * 2)
    c.fill()
  } else if (chars.length === 1) write(name, 0, 0, 57, 68)
  else if (chars.length <= 3 && /^[\u3400-\u9fff]+$/.test(name)) {
    const pair = chars.length === 2
    if (!pair) write(chars.shift(), 18, 0, 36, 35)
    chars.forEach((char, i) => write(char, pair ? 0 : -18, i ? 18 : -18, 35, 35))
  } else {
    const rows = Math.ceil(Math.sqrt(chars.length * .8))
    const columns = Math.ceil(chars.length / rows)
    const size = Math.min(36, 70 / columns)
    for (let i = 0; i < rows; i++) {
      const line = chars.slice(i * columns, (i + 1) * columns).join('')
      write(line, 0, (i - (rows - 1) / 2) * size, size, 70)
    }
  }
  c.restore()
}

// Ink never lies evenly under a seal. It is thin in a few places, and the
// fibres of the paper nick its edges. All copies are the same print.
let pressed
export function stampPrint(c, name, brush = lettered(name)) {
  const key = brush + name
  if (pressed?.key !== key) pressed = { key, page: press(name, brush) }
  c.drawImage(pressed.page, -50, -50, 100, 100)
}
function press(name, brush) {
  const page = document.createElement('canvas'), next = dice(23)
  page.width = page.height = 400
  const ink = page.getContext('2d')
  ink.setTransform(4, 0, 0, 4, 200, 200)
  impression(ink, name, brush)
  ink.globalCompositeOperation = 'destination-out'
  const dot = (x, y, r, strength) => {
    ink.fillStyle = `rgb(0 0 0 / ${strength})`
    ink.beginPath()
    ink.ellipse(x, y, r, r * (.5 + next() * .5), next() * 3, 0, 2 * Math.PI)
    ink.fill()
  }
  // Three places with less ink, and most of the pinholes around them.
  const spots = [[-24, 27, 26], [29, -21, 22], [20, 34, 18]]
  for (const [x, y, r] of spots) {
    const fade = ink.createRadialGradient(x, y, 0, x, y, r)
    fade.addColorStop(0, 'rgb(0 0 0 / .12)')
    fade.addColorStop(1, 'rgb(0 0 0 / 0)')
    ink.fillStyle = fade
    ink.fillRect(-50, -50, 100, 100)
  }
  for (let i = 0; i < 420; i++) {
    const way = next() * 2 * Math.PI, [x, y, r] = spots[i % 4] || [0, 0, 58], far = r * 1.2 * next()
    dot(x + far * Math.cos(way), y + far * Math.sin(way), .16 + next() ** 3 * .62, .25 + next() * .6)
  }
  for (let i = 0; i < 46; i++) {
    const at = next() * 82 - 41, out = 40.2 + next() * 1.4, [x, y] = [[at, out], [at, -out], [out, at], [-out, at]][i % 4]
    dot(x, y, .4 + next() * 1.1, .5 + next() * .5)
  }
  return page
}

// Xuan paper: a little uneven, with long fibres that are slightly lighter or
// darker than the sheet. One tile of 200 units, in the pixels of the picture.
// No external images or SVG filters are needed when saving offline.
const fine = 2.4, side = 200 * fine
let tile
function paperTile() {
  const page = document.createElement('canvas'), cloud = document.createElement('canvas')
  page.width = page.height = side
  cloud.width = cloud.height = 12
  const ink = page.getContext('2d'), spots = cloud.getContext('2d'), next = dice(37)
  for (let i = 0; i < 144; i++) {
    spots.fillStyle = `rgb(122 78 34 / ${next()})`
    spots.fillRect(i % 12, Math.floor(i / 12), 1, 1)
  }
  // Four copies, half a spot apart, have no corners. Then they fade.
  ink.globalAlpha = .3
  ink.fillStyle = ink.createPattern(cloud, 'repeat')
  for (const x of [0, .5]) for (const y of [0, .5]) {
    ink.setTransform(side / 12, 0, 0, side / 12, x * side / 12, y * side / 12)
    ink.fillRect(-1, -1, 13, 13)
  }
  ink.globalAlpha = .05
  ink.globalCompositeOperation = 'destination-in'
  ink.fillRect(-1, -1, 13, 13)
  ink.globalAlpha = 1
  ink.globalCompositeOperation = 'source-over'
  ink.lineCap = 'round'
  for (const [color, width, count, longest] of [['#ffffff8c', 1.1, 210, 120], ['#8a5f2c1c', .9, 60, 70]]) {
    const path = new Path2D()
    for (let i = 0; i < count; i++) {
      const x = next() * side, y = next() * side, way = next() * 2 * Math.PI, far = 14 + next() * next() * longest, bend = (next() - .5) * far * .34
      const along = Math.cos(way) * far, down = Math.sin(way) * far
      path.moveTo(x, y)
      path.quadraticCurveTo(x + along / 2 - down / far * bend, y + down / 2 + along / far * bend, x + along, y + down)
    }
    ink.strokeStyle = color
    ink.lineWidth = width
    // What leaves the tile on one side comes back on the other.
    for (const x of [-side, 0, side]) for (const y of [-side, 0, side]) {
      ink.setTransform(1, 0, 0, 1, x, y)
      ink.stroke(path)
    }
  }
  return page
}
function fibres(c, x, y, w, h) {
  tile ||= paperTile()
  c.save()
  c.translate(x, y)
  c.scale(1 / fine, 1 / fine)
  c.fillStyle = c.createPattern(tile, 'repeat')
  c.fillRect(0, 0, w * fine, h * fine)
  c.restore()
}

function measure(c, text) {
  const font = c.font = '28px ' + hand(text)
  // Thirteen characters fill a line exactly. Browsers differ in the last digits
  // of a width, and the reader's letter has to break like the writer's.
  const lines = wrap(text, width - 2 * inset + .05, line => c.measureText(line).width)
  const height = messageTop + lines.length * leading + 35
  return { font, lines, center: lines.length <= 3, height, h: height + margin + 68 }
}

// The finished picture has a mat around the sheet. While the letter is being
// written and read, the sheet lies on the desk instead.
function paper(page, { height, h }, verse, mat) {
  const c = page.getContext('2d')
  const scale = page.width / w
  page.height = Math.ceil(h * scale)
  c.scale(scale, scale)
  mat?.(c, scale, h)
  c.translate(margin, margin)
  const sheet = c.createLinearGradient(0, 0, width, height)
  sheet.addColorStop(0, '#fffcf3')
  sheet.addColorStop(.48, '#fffef8')
  sheet.addColorStop(1, '#fcf5e6')
  c.fillStyle = sheet
  // A soft shadow beside the sheet, and a narrow one where it touches.
  for (const [x, y, blur, color] of [[2, 5, 9, '#5c351740'], [.5, 1, 1.6, '#4f2a1266']]) {
    c.shadowOffsetX = x * scale
    c.shadowOffsetY = y * scale
    c.shadowBlur = blur * scale
    c.shadowColor = color
    c.fillRect(0, 0, width, height)
  }
  c.shadowColor = 'transparent'
  fibres(c, 0, 0, width, height)
  inscription(c, verse)
  return c
}
function mount(shade) {
  return (c, scale, h) => {
    const light = c.createRadialGradient(w * .4, h * .31, 0, w * .4, h * .31, h * .8)
    light.addColorStop(0, '#fffaf0')
    light.addColorStop(.65, '#efe6d3')
    light.addColorStop(1, '#e7d9c1')
    c.fillStyle = light
    c.fillRect(0, 0, w, h + 1)
    fibres(c, 0, 0, w, h + 1)
    shade(c, w, h, scale)
  }
}

function greeting(c, { font, lines, center }) {
  c.fillStyle = '#39281d'
  c.textAlign = center ? 'center' : 'left'
  c.font = font
  lines.forEach((line, i) => c.fillText(line, center ? width / 2 : inset, messageTop + (i + .5) * leading + 28 * middle))
}

export function printGift(text, name, verse, shade, draw) {
  const page = document.createElement('canvas')
  page.width = 1200
  const layout = measure(page.getContext('2d'), text)
  const c = paper(page, layout, verse, mount(shade))
  greeting(c, layout)
  if (name) {
    c.save()
    c.translate(stamp.x, stamp.y)
    stampPrint(c, name)
    c.restore()
  }
  c.translate((width - flower.size) / 2, flower.y)
  c.scale(flower.size / 280, flower.size / 280)
  draw(c)
  return page
}

// Chromium can defer PNG work on a static page. Keep requesting frames
// while either the seal or the reader is waiting for this particular print.
export async function encodePrint(page, current = () => true) {
  let pending
  function tick() {
    if (current()) pending = requestAnimationFrame(tick)
  }
  tick()
  try {
    const blob = await new Promise(resolve => page.toBlob(resolve, 'image/png'))
    if (!blob) throw Error('PNG unavailable')
    return blob
  } finally {
    cancelAnimationFrame(pending)
  }
}

// While writing, keep the live flower and the editable greeting on the
// stationary sheet. The browser owns the caret, selection and IME. On blur
// the same typesetting used by printGift takes over, including line breaks.
export function writingDesk(table, getVerse) {
  const page = table.querySelector('#stationery')
  const field = table.querySelector('textarea')
  const invitation = field.placeholder
  const ctx = page.getContext('2d')
  const set = (key, value) => table.style.setProperty('--' + key, String(value))
  set('flower-size', flower.size)
  set('flower-y', margin + flower.y)
  set('message-width', width - 2 * inset)
  set('message-top', margin + messageTop)
  set('leading', leading)

  // Older in-app browsers need a measured unit instead of container units.
  if (!CSS.supports('width', '1cqw')) {
    const resize = () => set('u', table.clientWidth / w + 'px')
    if (window.ResizeObserver) new ResizeObserver(resize).observe(table)
    else window.addEventListener('resize', resize)
    resize()
  }
  let lastHeight, lastGreeting, awaited
  function refresh(force = false) {
    // Keep an invalid paste fully editable in the native, scrollable field.
    // Bound the sheet size even when the pasted message is many pages long.
    const invalid = field.getAttribute('aria-invalid') === 'true'
    const editing = document.activeElement === field || invalid
    const text = invalid ? field.value.slice(0, 160).split('\n', 4).join('\n') : field.value
    const layout = measure(ctx, text)
    const visible = editing ? '' : text
    if (force || layout.height !== lastHeight || lastGreeting !== visible) {
      const c = paper(page, layout, getVerse())
      if (visible) greeting(c, layout)
      lastHeight = layout.height
      lastGreeting = visible
      const words = visible + getVerse().join('')
      if (words !== awaited && !lettered(words)) {
        awaited = words
        // Nothing changes on a sheet that is just being sealed.
        lettering(words).then(() => { if (!table.closest('[data-sealing]')) refresh(true) })
      }
    }
    const scrolled = field.scrollTop
    set('message-lines', layout.lines.length)
    field.style.textAlign = layout.center ? 'center' : 'left'
    // With enlarged text only the end of the invitation fits on a line.
    if (!field.value) {
      field.placeholder = invitation
      if (field.scrollHeight > field.clientHeight + 2) field.placeholder = invitation.split('，').pop()
    }
    // Enlarged text scrolls within the field. A field that grows pushes its
    // last line down, after the browser has brought that into view.
    if (scrolled) window.scrollBy(0, scrolled - field.scrollTop)
  }
  field.addEventListener('focus', () => refresh())
  field.addEventListener('blur', () => refresh())
  return refresh
}
