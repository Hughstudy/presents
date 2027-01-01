import { clusters } from '../mini/fold/layout.js'

const ink = 'Ink, "Kaiti SC", STKaiti, KaiTi, "Songti SC", serif'
const tau = 2 * Math.PI
const bell = n => Math.exp(-n * n)

// A puddle of warm wax, pressed with a round die. Only the outside is
// irregular. The lip and the two fine rings were left by the same die.
function relief(r, angle, edge) {
  if (r < 27) return 1.6
  if (r < 34) return 1.6 + .75 * bell((r - 29.8) / .7) - .5 * bell((r - 30.8) / .7)
    + .9 * bell((r - 32.4) / .72)
  const t = (r - 34) / (edge - 34)
  const rise = 3.6 + .88 * Math.cos(4 * angle + 1) + .56 * Math.sin(9 * angle) + .14 * Math.cos(17 * angle)
  return 1.6 * (1 - t) + rise * Math.sqrt(4 * t * (1 - t)) * (1 + .28 * (t - .5))
}

// Shade the curved wax once. A soft light strikes from the top left.
// The inscription is drawn separately at the actual display resolution.
let wax
function cast() {
  const n = 320, scale = n / 100
  const tile = document.createElement('canvas')
  tile.width = tile.height = n
  const c = tile.getContext('2d')
  const image = c.createImageData(n, n)
  const h = new Float32Array(n * n)
  let seed = 71
  for (let k = 0; k < h.length; k++) {
    const x = (k % n + .5) / scale - 50, y = (Math.floor(k / n) + .5) / scale - 50
    const r = Math.sqrt(x * x + y * y)
    if (r > 48) continue
    const a = r < 34 ? 0 : Math.atan2(y, x)
    const edge = r < 34 ? 34 : 42.3 + 2.12 * Math.cos(3 * a - .5) + 1.65 * Math.cos(5 * a + 1.1)
      + .85 * Math.sin(8 * a) + .62 * Math.cos(11 * a + .9) + .32 * Math.sin(16 * a) + .1 * Math.sin(29 * a)
    const cover = (edge - r) * scale + .5
    if (cover <= 0) continue
    image.data[k * 4 + 3] = 255 * Math.min(1, cover)
    seed = seed * 16807 % 2147483647
    h[k] = relief(Math.min(r, edge - .05), a, edge) + seed / 2147483647 * .038
      + .06 * Math.sin(x * .62 + y * .34) * Math.sin(y * .24 - x * .21 + r * .33)
  }
  const rgba = image.data
  // The slope between neighbouring heights gives the surface normal.
  // The two reflection widths give wax a soft sheen with a bright glint.
  for (let k = 0; k < h.length; k++) {
    if (!h[k]) continue
    const x = (k % n + .5) / scale - 50, y = (Math.floor(k / n) + .5) / scale - 50
    const r = Math.sqrt(x * x + y * y)
    const dx = (h[k - 1] - h[k + 1]) * scale / 2, dy = (h[k - n] - h[k + n]) * scale / 2
    const normal = 1 / Math.sqrt(1 + dx * dx + dy * dy)
    const sun = (.6 - .48 * dx - .64 * dy) * normal
    const reflection = Math.max(0, (.894 - .268 * dx - .358 * dy) * normal)
    const glow = reflection ** 12, glint = glow * glow * glow
    const shine = 43 * glow + 185 * glint * glint
    const shade = (x + y) / 65
    const field = r < 34 ? 1 - .24 * bell((r - 29.6) / 2.7) * (1 - shade) : .92
    const red = (85 + 110 * sun - 21 * shade + (r < 34 ? 0 : 10)) * field
    const i = k * 4
    rgba[i] = red + shine
    rgba[i + 1] = 8 + red * .085 + shine * .87
    rgba[i + 2] = 15 + red * .04 + shine * .7
  }
  c.putImageData(image, 0, 0)
  // Cache the contact shadow too, within the same logical square.
  const stamp = document.createElement('canvas')
  stamp.width = stamp.height = n
  const face = stamp.getContext('2d')
  face.shadowColor = '#360d07a0'
  face.shadowOffsetX = 1.1 * scale
  face.shadowOffsetY = 2.4 * scale
  face.shadowBlur = 3 * scale
  face.drawImage(tile, 0, 0)
  return stamp
}

// A plum blossom for an unsigned envelope.
function plum(c) {
  const petal = new Path2D('M0 -5 C-12 -11 -10 -24 0 -22 C10 -24 12 -11 0 -5 M0 -8 C-6 -19 6 -19 0 -8')
  petal.moveTo(14.3, -18)
  petal.arc(13, -18, 1.3, 0, tau)
  for (let i = 0; i < 5; i++) {
    c.fill(petal, 'evenodd')
    c.rotate(tau / 5)
  }
  const centre = new Path2D()
  centre.arc(0, 0, 3, 0, tau)
  c.fill(centre)
}

function write(c, name) {
  const letters = clusters(name)
  function glyph(text, x, y, size, width) {
    c.font = size + 'px ' + ink
    const m = c.measureText(text)
    const centre = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
    c.fillText(text, x, y + (Number.isFinite(centre) ? centre : size * .35), width)
  }
  if (!letters.length) return plum(c)
  if (letters.length === 1) return glyph(name, 0, 0, 42, 42)
  if (letters.length <= 4 && /^[\u3400-\u9fff]+$/.test(name)) {
    if (letters.length === 2) {
      letters.forEach((letter, i) => glyph(letter, 0, i ? 12.5 : -12.5, 27, 28))
    } else {
      if (letters.length === 3) glyph(letters.shift(), 11.5, 0, 29, 24)
      letters.forEach((letter, i) => glyph(letter, i < letters.length - 2 ? 11 : -11, i % 2 ? 11 : -11, 22, 22))
    }
    return
  }
  // Keep short words together. Balance long signatures across the circle,
  // allowing a wider line at its centre and preserving whole graphemes.
  c.font = '20px ' + ink
  let lines = name.split(/\s+/)
  if (lines.length > 4 || lines.some(word => c.measureText(word).width > 78)) {
    const rows = Math.min(4, Math.ceil(Math.sqrt(letters.length * .65)))
    lines = []
    for (let i = rows; i; i--) lines.push(letters.splice(0, Math.round(letters.length / i)).join('').trim())
  }
  const size = Math.min(27, 41 / lines.length)
  lines.forEach((line, i) => {
    const y = (i - (lines.length - 1) / 2) * size
    glyph(line, 0, y, size, 2 * Math.sqrt(29 ** 2 - (Math.abs(y) + size * .45) ** 2))
  })
}

// Logical bounds, including the shadow, are -50 to 50 on both axes.
export function drawWax(c, name = '') {
  c.save()
  const { a, b } = c.getTransform()
  const scale = Math.hypot(a, b)
  c.shadowColor = 'transparent'
  wax ||= cast()
  c.drawImage(wax, -50, -50, 100, 100)
  c.shadowColor = '#420c0a'
  c.shadowOffsetX = .5 * scale
  c.shadowOffsetY = 1 * scale
  c.shadowBlur = .95 * scale
  const gold = c.createLinearGradient(-8, -24, 8, 24)
  gold.addColorStop(0, '#ffe498')
  gold.addColorStop(.32, '#fff8c0')
  gold.addColorStop(.63, '#edbd6b')
  gold.addColorStop(.9, '#ffe8a4')
  gold.addColorStop(1, '#dfae59')
  c.fillStyle = gold
  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  write(c, name.trim())
  c.restore()
}
