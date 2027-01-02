// A morning by a paper window, for 随心剪: the wooden table the sheet is cut
// on, the window the flower ends up on, and what stands outside in the sun.
// Only still pictures are drawn here. The moving paper is in cut-paper.js.

// ---- What stands outside ---------------------------------------------------

// All measured from the lower right corner of the window, 390 units wide.
// They are drawn in solid black and turned into soft shadows afterwards.
function branch(c, points, from, to) {
  c.lineCap = c.lineJoin = 'round'
  const last = points.length - 1, at = i => points[Math.min(last, Math.max(0, i))]
  // Follow a smooth line through all the points, thinner from step to step.
  for (let i = 0; i < last; i++) {
    const [p, q, r, s] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    for (let k = 0; k < 6; k++) {
      c.beginPath()
      for (const t of [k / 6, (k + 1) / 6]) {
        const point = [0, 1].map(d => .5 * (2 * q[d] + (r[d] - p[d]) * t + (2 * p[d] - 5 * q[d] + 4 * r[d] - s[d]) * t * t +
          (3 * q[d] - p[d] - 3 * r[d] + s[d]) * t * t * t))
        c.lineTo(...point)
      }
      c.lineWidth = from + (to - from) * (i + k / 6) / last
      c.stroke()
    }
  }
}

function blossom(c, x, y, r, turn) {
  for (let i = 0; i < 5; i++) {
    const angle = turn + i * 2 * Math.PI / 5
    c.beginPath()
    c.arc(x + r * .78 * Math.cos(angle), y + r * .78 * Math.sin(angle), r * .56, 0, 2 * Math.PI)
    c.fill()
  }
  c.beginPath()
  c.arc(x, y, r * .5, 0, 2 * Math.PI)
  c.fill()
}

function plum(c) {
  c.scale(1.5, 1.5)
  branch(c, [[170, 96], [90, 44], [6, 4], [-34, -16], [-62, -44], [-104, -58], [-140, -88], [-186, -98], [-226, -124]], 10, 2)
  for (const twig of [
    [[-62, -44], [-74, -84], [-98, -150]], [[-104, -58], [-140, -46], [-184, -30]],
    [[-140, -88], [-156, -116], [-178, -146]], [[-34, -16], [-60, -6], [-92, -8]],
  ]) branch(c, twig, 4, 1.4)
  ;[[-98, -152, 7], [-77, -98, 6], [-186, -29, 7], [-146, -42, 5.5], [-180, -149, 6.5], [-152, -112, 5], [-230, -126, 6.5],
    [-198, -106, 6], [-118, -70, 6.5], [-94, -10, 6], [-50, -26, 5.5]].forEach(([x, y, r], i) => blossom(c, x, y, r, i * 1.3))
  for (const [x, y] of [[-88, -128], [-166, -38], [-168, -130], [-212, -112], [-72, -5]]) {
    c.beginPath()
    c.arc(x, y - 3, 2.6, 0, 2 * Math.PI)
    c.fill()
  }
}

function leaf(c, x, y, angle, length) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.beginPath()
  c.moveTo(0, 0)
  c.bezierCurveTo(length * .2, -length * .13, length * .6, -length * .1, length, 0)
  c.bezierCurveTo(length * .6, length * .07, length * .2, length * .1, 0, 0)
  c.fill()
  c.restore()
}

function bamboo(c) {
  // Two stems that lean a little, with a gap at each joint.
  for (const [x, lean, wide, joints] of [[-44, -.05, 9, [-150, -76, 0, 74, 152, 234, 320, 412]], [-104, .045, 6.5, [-130, -62, 0, 58, 122, 190, 264, 344, 430]]]) {
    for (let i = 1; i < joints.length; i++) {
      c.beginPath()
      c.moveTo(x + lean * joints[i - 1], -joints[i - 1] - 1.5)
      c.lineTo(x + lean * joints[i], -joints[i] + 1.5)
      c.lineWidth = wide
      c.lineCap = 'butt'
      c.stroke()
      c.beginPath()
      c.moveTo(x + lean * joints[i] - wide * .68, -joints[i])
      c.lineTo(x + lean * joints[i] + wide * .68, -joints[i])
      c.lineWidth = 2
      c.stroke()
    }
  }
  // Leaves hang from thin twigs in groups of three to five.
  for (const [x, y, u, v, leaves] of [
    [-103, -58, -146, -92, [[2.5, 52], [2.02, 58], [1.55, 46], [2.95, 44]]],
    [-48, -74, -76, -112, [[2.7, 46], [2.15, 52], [1.6, 44]]],
    [-95, -190, -152, -226, [[2.75, 56], [2.3, 62], [1.8, 50], [3.2, 46]]],
    [-54, -152, -16, -190, [[.3, 46], [.85, 52], [1.4, 44]]],
    [-58, -234, -98, -284, [[2.6, 58], [2.1, 54], [1.6, 46], [3.1, 50]]],
    [-90, -344, -150, -372, [[2.85, 60], [2.35, 60], [1.85, 48]]],
    [-102, -112, -204, -92, [[2.9, 54], [2.4, 62], [1.9, 50], [3.35, 44]]],
  ]) {
    branch(c, [[x, y], [(x + u) / 2 + 2, (y + v) / 2 - 6], [u, v]], 2.4, 1.2)
    for (const [angle, length] of leaves) leaf(c, u, v, angle, length)
  }
}

function cat(c) {
  c.translate(-72, 0)
  c.scale(1.25, 1.25)
  c.beginPath()
  c.moveTo(-26, 0)
  c.bezierCurveTo(-34, -26, -24, -46, -13, -58)
  c.bezierCurveTo(-22, -66, -21, -80, -18, -94)
  c.lineTo(-8, -85)
  c.quadraticCurveTo(0, -88, 7, -85)
  c.lineTo(17, -94)
  c.bezierCurveTo(20, -80, 21, -66, 12, -58)
  c.bezierCurveTo(25, -44, 30, -24, 26, 0)
  c.closePath()
  c.fill()
  c.beginPath()
  c.moveTo(20, -5)
  c.bezierCurveTo(52, -2, 60, -22, 50, -40)
  c.lineWidth = 8
  c.lineCap = 'round'
  c.stroke()
}

export const shadows = [
  { name: '梅枝', draw: plum },
  { name: '竹影', draw: bamboo },
  // It shrinks a little where the sill is close below the flower.
  { name: '小猫', draw: cat, tall: 122 },
]

// ---- Light and wood --------------------------------------------------------

// A mask reaches over the page on every side, so that softening it leaves no
// pale rim along the edges.
const over = 20
function cover(w, h) {
  const page = document.createElement('canvas')
  page.width = Math.ceil(w) + 2 * over
  page.height = Math.ceil(h) + 2 * over
  const c = page.getContext('2d')
  c.translate(over, over)
  c.fillStyle = c.strokeStyle = '#000'
  return [page, c]
}

// Lay a soft image of `mask` on the page. Canvas filters are missing in
// WebKit, so this draws the mask out of sight and keeps only its shadow.
// Nothing soft needs every pixel, so that is done on a coarser canvas.
function soften(c, mask, { scale, color, blur, mode = 'source-over' }) {
  const { width, height } = mask, dense = Math.min(scale, 3.2 / blur)
  const page = document.createElement('canvas')
  page.width = width * dense
  page.height = height * dense
  const s = page.getContext('2d')
  s.scale(dense, dense)
  s.shadowColor = color
  s.shadowBlur = blur * dense
  s.shadowOffsetX = 2 * width * dense
  s.drawImage(mask, -2 * width, 0)
  c.save()
  c.globalCompositeOperation = mode
  c.drawImage(page, -over, -over, width, height)
  c.restore()
}

export function dice(seed) {
  return () => {
    seed = seed * 16807 % 2147483647
    return seed / 2147483647
  }
}

// The bars of the window. The middle stays open for the flower, and short
// bars tie its frame to the outer one. `board` is the square of 280 units
// that the flower is drawn in.
function bars({ w, h, board, frame }) {
  const { x, y, size } = board, thin = size * .021
  const near = size * .05, far = size * .95, ties = [.27, .73].map(t => size * t)
  const left = x + near, right = x + far, top = y + near, bottom = y + far
  const list = [
    [left - thin, top - thin, right + thin, top], [left - thin, bottom, right + thin, bottom + thin],
    [left - thin, top, left, bottom], [right, top, right + thin, bottom],
  ]
  for (const t of ties) {
    list.push(
      [x + t - thin / 2, frame, x + t + thin / 2, top - thin], [x + t - thin / 2, bottom + thin, x + t + thin / 2, h - frame],
      [frame, y + t - thin / 2, left - thin, y + t + thin / 2], [right + thin, y + t - thin / 2, w - frame, y + t + thin / 2],
    )
  }
  return list.filter(([a, b, c, d]) => c > a && d > b)
}

function wood(c, [a, b, d, e]) {
  const flat = d - a > e - b
  const ink = flat ? c.createLinearGradient(0, b, 0, e) : c.createLinearGradient(a, 0, d, 0)
  ink.addColorStop(0, '#b98350')
  ink.addColorStop(.3, '#a06a3b')
  ink.addColorStop(1, '#7c4d28')
  c.fillStyle = ink
  c.fillRect(a, b, d - a, e - b)
}

/**
 * The window with its paper and a shadow on it. `view` has the size `w` by
 * `h`, the square `board` that the flower is drawn in, and the width of the
 * outer `frame`. `scale` is the number of pixels to a unit.
 */
export function drawWindow(c, view, shadow, scale) {
  const { w, h, board, frame } = view
  const unit = board.size / 298
  const sun = c.createRadialGradient(w * .36, h * .3, 0, w * .42, h * .42, Math.hypot(w, h) * .62)
  sun.addColorStop(0, '#fffdf6')
  sun.addColorStop(.5, '#fdefd2')
  sun.addColorStop(1, '#efd3a2')
  c.fillStyle = sun
  c.fillRect(0, 0, w, h)
  // Long fibres in the paper, some lighter and some darker than it.
  const next = dice(19)
  c.lineWidth = .55 * unit
  c.lineCap = 'round'
  for (let i = 0; i < 260; i++) {
    const x = next() * w, y = next() * h, angle = next() * Math.PI, far = (7 + next() * 20) * unit, bend = (next() - .5) * 9 * unit
    c.strokeStyle = i % 3 ? '#b98a4a26' : '#ffffffa6'
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(x + far * Math.cos(angle) / 2 + bend, y + far * Math.sin(angle) / 2 - bend, x + far * Math.cos(angle), y + far * Math.sin(angle))
    c.stroke()
  }
  const [mask, m] = cover(w, h)
  m.translate(w - frame, h - frame)
  const room = h - frame - board.y - board.size * .971
  m.scale(...Array(2).fill(shadow.tall ? Math.min(unit, Math.max(room / shadow.tall, unit * .55)) : unit))
  shadow.draw(m)
  soften(c, mask, { scale, color: '#b9783f80', blur: 2.4 * unit, mode: 'multiply' })

  // The bars stand a little off the paper and throw a shadow of their own.
  const lattice = bars(view)
  c.fillStyle = '#8a582a38'
  for (const [a, b, d, e] of lattice) c.fillRect(a + 2.5 * unit, b + 3.5 * unit, d - a, e - b)
  for (const bar of lattice) wood(c, bar)
  c.fillStyle = '#8a582a42'
  c.fillRect(frame, frame, w - 2 * frame, 5 * unit)
  c.fillRect(frame, frame, 4 * unit, h - 2 * frame)
  for (const bar of [[0, 0, w, frame], [0, 0, frame, h], [w - frame, 0, w, h], [0, h - frame, w, h]]) wood(c, bar)
}

// `long` is the length that the boards are made for. They can go on below it.
function planks(c, w, h, long = h) {
  const plank = c.createLinearGradient(0, 0, w * .5, long)
  plank.addColorStop(0, '#e6c08c')
  plank.addColorStop(.55, '#d9ae76')
  plank.addColorStop(1, '#cfa069')
  c.fillStyle = plank
  c.fillRect(0, 0, w, h)
  const next = dice(7)
  const wide = Math.max(120, long / 6)
  for (let top = 0; top < h; top += wide) {
    c.fillStyle = ['#ffffff12', '#8a55240f', '#ffffff08'][Math.floor(next() * 3)]
    c.fillRect(0, top, w, wide)
    for (let i = 0; i < wide / 3.4; i++) {
      const y = top + next() * wide, x = next() * w * .7 - w * .2, far = w * (.25 + next() * .8), bend = (next() - .5) * 9
      c.strokeStyle = i % 4 ? '#8d57251c' : '#fff3d52e'
      c.lineWidth = .5 + next() * 1.3
      c.beginPath()
      c.moveTo(x, y)
      c.bezierCurveTo(x + far * .3, y + bend, x + far * .7, y - bend, x + far, y + bend / 2)
      c.stroke()
    }
    c.fillStyle = '#7a481d40'
    c.fillRect(0, top + wide - 1, w, 1)
    c.fillStyle = '#fff3d54d'
    c.fillRect(0, top + wide, w, 1)
  }
}

// The light is a window lying on the table, without its bars.
function panes({ x, y, size }, tall = 1.72) {
  const view = { w: size * 1.3, h: size * tall, board: { x: size * .15, y: size * .1, size }, frame: 0 }
  return m => {
    m.save()
    m.transform(1, .1, -.3, 1, x + size * .16, y - size * .34)
    m.fillRect(0, 0, view.w, view.h)
    m.globalCompositeOperation = 'destination-out'
    for (const [a, b, d, e] of bars(view)) m.fillRect(a - 2, b - 2, d - a + 4, e - b + 4)
    m.restore()
  }
}

/** The table in the morning sun, which falls through the same window. */
export function drawTable(c, w, h, board, shadow, scale) {
  planks(c, w, h)
  const { x, y, size } = board, [mask, m] = cover(w, h)
  panes(board)(m)
  // Whatever stands outside is missing from the light. The folded paper
  // leaves the lower left of the board free.
  m.globalCompositeOperation = 'destination-out'
  m.transform(1, .1, -.3, 1, x + size * .56, y + size * .96)
  m.scale(size / 340, size / 340)
  shadow.draw(m)
  // Keep the shadows faint where the title and the hint stand above the board.
  if (y > size * .3) {
    m.setTransform(1, 0, 0, 1, over, over)
    m.globalCompositeOperation = 'source-over'
    const calm = m.createLinearGradient(0, y - 12, 0, y + size * .16)
    calm.addColorStop(0, '#000000c0')
    calm.addColorStop(1, '#00000000')
    m.fillStyle = calm
    m.fillRect(-over, -over, w + 2 * over, y + size * .16 + over)
  }
  soften(c, mask, { scale, color: '#fff4d9a8', blur: 5 })
}

/**
 * The same table in paler wood, for a letter that is written, folded and read
 * on it. Nothing there may draw the eye from the words: the bars of the window
 * are hardly seen, and only the chosen shadow keeps its shape.
 */
export function drawDesk(c, { w, h, long }, board, foot, shadow, scale) {
  planks(c, w, h, long)
  c.fillStyle = '#fbf2e0a8'
  c.fillRect(0, 0, w, h)
  // All that the window does not light is a little darker.
  const shade = document.createElement('canvas'), dense = .5
  shade.width = Math.ceil(w * dense)
  shade.height = Math.ceil(h * dense)
  const s = shade.getContext('2d'), [light, l] = cover(w, h)
  s.scale(dense, dense)
  s.fillStyle = '#7d4f2412'
  s.fillRect(0, 0, w, h)
  panes(board, Math.max(1.72, h / board.size + .7))(l)
  soften(s, light, { scale: dense, color: '#000', blur: 12, mode: 'destination-out' })
  c.drawImage(shade, 0, 0, w, h)
  if (!shadow) return
  const [shape, m] = cover(w, h)
  m.transform(1, .1, -.3, 1, foot.x, foot.y)
  m.scale(board.size / 340, board.size / 340)
  shadow.draw(m)
  soften(c, shape, { scale, color: '#7d4f241a', blur: 6 })
}

// The gift keeps the chosen silhouette in the margin, without the window frame.
export function printShadow(c, w, h, scale, shadow) {
  const [mask, m] = cover(w, h)
  // Leave both ears and the tail clear of the lower corner of the sheet.
  const size = shadow.tall ? .5 : .62
  m.translate(w + (shadow.tall ? -20 : 4), h)
  m.scale(size, size)
  shadow.draw(m)
  soften(c, mask, { scale, color: '#92562542', blur: 2.5, mode: 'multiply' })
}
