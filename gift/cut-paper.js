// A folded eighth of the square. All measurements refer to the actual paper,
// including the guides and the pieces that fall off. The work area is 280².
const side = 200
export const tilt = -Math.PI / 24
const diagonal = Math.SQRT1_2
const creases = [[diagonal, -diagonal], [1, 0], [0, 1]]

export const blades = ['花瓣', '月牙', '菱形']
export const papers = [
  { name: '朱红', light: '#e94b2e', dark: '#a1221d', edge: '#751d15' },
  { name: '青碧', light: '#328d80', dark: '#135052', edge: '#103b42' },
]

// Each site faces along a clockwise edge. Keeping the cuts smaller than
// the spaces between them leaves a bridge, even when every spot is used.
export const sites = [
  [66, 0, 0, 29, '上边靠左'],
  [134, 0, 0, 29, '上边靠右'],
  [200, 66, Math.PI / 2, 29, '右边靠上'],
  [200, 134, Math.PI / 2, 29, '右边靠下'],
  [134, 134, -3 * Math.PI / 4, 39, '斜边靠右'],
  [66, 66, -3 * Math.PI / 4, 36, '斜边靠左'],
].map(([x, y, angle, radius, label]) => ({
  x, y, angle, radius, label, outer: x === side,
  left: 50 + ((x - 100) * Math.cos(tilt) - (y - 100) * Math.sin(tilt)) / 2.8,
  top: 50 + ((x - 100) * Math.sin(tilt) + (y - 100) * Math.cos(tilt)) / 2.8,
}))

// Trace the bite as part of the silhouette. The crescent doubles back,
// leaving a little tongue of paper attached to one end.
function bite(c, site, blade, separate = false) {
  c.save()
  c.translate(site.x, site.y)
  c.rotate(site.angle)
  c.scale(site.radius, site.radius)
  if (separate) c.moveTo(-1, 0)
  else c.lineTo(-1, 0)
  if (blade === 1) {
    c.bezierCurveTo(-.72, .12, -.51, .88, .10, .72)
    c.bezierCurveTo(.42, .63, .77, .14, 1, 0)
  } else if (blade === 2) {
    c.bezierCurveTo(-.95, .98, .44, 1.12, 1, .15)
    c.bezierCurveTo(.55, .48, -.13, .57, -.51, 0)
  } else {
    c.lineTo(0, .84)
    c.lineTo(1, 0)
  }
  c.restore()
}

function wedge(c, cuts) {
  c.beginPath()
  c.moveTo(0, 0)
  for (let i = 0; i < sites.length; i++) {
    if (cuts[i]) bite(c, sites[i], cuts[i])
    // Scalloped edges of the stock lie outside the playable sites.
    if (i === 1) {
      c.lineTo(187, 0)
      c.bezierCurveTo(187, 15, side, 14, side, 33)
    }
    if (i === 3) {
      c.lineTo(side, 166)
      c.bezierCurveTo(side, 180, 193, 190, 181, 181)
    }
  }
  c.closePath()
}

// Orthographic projection of a turn around a crease through the origin.
// A point on the crease never moves. The very same turn projects its shadow
// onto the table, with the light coming from above left.
export function hinge(step, turn, shadow = false) {
  const [x, y] = creases[step]
  const across = Math.cos(Math.PI * turn) - 1
  const lift = Math.sin(Math.PI * turn)
  const u = across * x + lift * (shadow ? .16 : .04)
  const v = across * y + lift * (shadow ? .23 : -.14)
  return [1 + u * x, v * x, u * y, 1 + v * y, 0, 0]
}

// A turn carries every layer from the preceding turn with it.
function stack(c, depth, paint, reverse = false) {
  if (!depth) return paint(reverse)
  stack(c, depth - 1, paint, reverse)
  c.save()
  c.transform(...hinge(depth - 1, 1))
  stack(c, depth - 1, paint, !reverse)
  c.restore()
}

const ease = t => t * t * (3 - 2 * t)

// Paint the paper fibres and gold ink once at display resolution. Reuse
// this tile on both stocks and on each moving face, clipped by its cuts.
const detail = 3
export function decoration(tile, gold = true) {
  tile.width = tile.height = side * detail
  const c = tile.getContext('2d')
  if (!c) return null
  c.scale(detail, detail)
  let seed = 76
  function next() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let i = 0; i < 8400; i++) {
    const x = next() * side, y = next() * side
    if (x < y) continue
    c.fillStyle = i % 2 ? '#fff5d526' : '#410b0c1a'
    c.fillRect(x, y, i % 12 ? .8 : 1 + next() * 4, .4 + next())
  }
  if (gold) gild(c)
  return tile
}

// Fine gold ink sits between the cut sites. A single petal at the tip of
// the folded sheet becomes a small rosette when all eight faces meet.
function gild(c) {
  c.beginPath()
  c.moveTo(8, 3)
  c.bezierCurveTo(18, 3, 27, 2, 34, 14)
  c.bezierCurveTo(20, 18, 14, 12, 8, 3)
  c.moveTo(178, 10)
  c.bezierCurveTo(165, 58, 117, 33, 103, 84)
  c.moveTo(129, 50)
  c.bezierCurveTo(135, 36, 144, 34, 153, 33)
  c.bezierCurveTo(148, 42, 143, 45, 129, 50)
  c.moveTo(111, 66)
  c.bezierCurveTo(126, 66, 130, 59, 138, 60)
  c.bezierCurveTo(131, 70, 120, 75, 111, 66)
  c.moveTo(158, 45)
  c.bezierCurveTo(161, 59, 150, 71, 142, 75)
  c.moveTo(173, 172)
  c.quadraticCurveTo(187, 180, 191, 166)
  c.strokeStyle = '#ffe09cba'
  c.lineWidth = 1.25
  c.stroke()
  c.beginPath()
  for (const [x, y, r] of [[18, 7, 2.4], [47, 22, 1.6], [109, 46, 2],
    [115, 39, 1.1], [126, 85, 3], [135, 80, 1.5], [158, 67, 1.2], [183, 167, 2.4]]) {
    c.moveTo(x + r, y)
    c.arc(x, y, r, 0, 2 * Math.PI)
  }
  c.fillStyle = '#ffe3a9c9'
  c.fill()
}

function face(c, trace, paper, grain, reverse, lifting) {
  trace(c)
  const ink = c.createLinearGradient(48, 0, side, side)
  ink.addColorStop(0, paper.light)
  ink.addColorStop(1, paper.dark)
  c.fillStyle = ink
  c.fill()
  if (reverse || lifting) {
    c.fillStyle = 'rgba(69, 15, 7, ' + ((reverse ? .095 : 0) + lifting * .28) + ')'
    c.fill()
  }
  if (grain) {
    c.save()
    c.scale(1 / detail, 1 / detail)
    c.fillStyle = grain
    c.fill()
    c.restore()
  }
  c.lineWidth = .8
  c.strokeStyle = reverse ? '#631c1338' : '#ffdbac70'
  c.stroke()
}

// Pictures of the folded stack, for a sheet with many holes. A turn then
// moves these, instead of filling every outline again for each layer. They
// are made when a turn first needs them, and only while the paper moves.
export function flatten(trace, paper, grain) {
  // With this rim every picture is a whole number of pixels wide.
  const made = {}, rim = 2.5
  return (c, depth, kind) => {
    const left = depth > 1 ? -side : 0
    made[depth + kind] ||= (() => {
      // By the last turn the sheet is drawn at just over half of its size.
      const dense = depth > 1 ? 1.2 : 2, page = document.createElement('canvas')
      page.width = (side - left + 2 * rim) * dense
      page.height = (side + 2 * rim) * dense
      const ink = page.getContext('2d', { willReadFrequently: true })
      ink.scale(dense, dense)
      ink.translate(rim - left, rim)
      if (kind === 'front' || kind === 'back') {
        stack(ink, depth, back => face(ink, trace, paper, grain, back, 0), kind === 'back')
      } else {
        ink.fillStyle = kind === 'dark' ? '#552314' : paper[kind]
        stack(ink, depth, () => { trace(ink); ink.fill() })
      }
      return page
    })()
    c.drawImage(made[depth + kind], left - rim, -rim, side - left + 2 * rim, side + 2 * rim)
  }
}

// The folded triangle fills the upper part of its square. Enlarged, it sits
// a little lower, so that it stays in the middle of the board.
export const middle = zoom => 140 + 90 * (zoom - 1)

// Draw a sheet somewhere between folded (0) and open (3). `trace` lays down
// the outline of the folded eighth, and `over` paints on top of it. `zoom`
// enlarges the folded paper only. `flat` comes from flatten().
export function drawSheet(c, trace, paper, grain, progress, over, zoom = 1, flat = null) {
  const step = Math.min(2, Math.floor(progress))
  const turn = ease(Math.min(1, (progress - step) / .92))
  const openX = step === 0 ? 0 : step === 1 ? turn : 1
  const openY = step === 2 ? turn : 0
  // Ease back to make room for the sheet as it doubles in width, then height.
  const size = zoom - (zoom - .6) * openX
  c.save()
  c.translate(140, 140 + (middle(zoom) - 140) * (1 - openX))
  c.rotate(step === 0 ? tilt * (1 - turn) : 0)
  c.scale(size, size)
  c.translate(-100 * (1 - openX), -100 * (1 - openY))

  function shade() {
    trace(c)
    c.fill()
  }
  function shadow() {
    c.fillStyle = '#5523142e'
    if (!flat) return stack(c, step, shade)
    c.globalAlpha = .18
    flat(c, step, 'dark')
  }
  c.save()
  c.translate(2, 4)
  shadow()
  c.restore()
  // The rim of the folded stack sits below the cutting surface.
  if (step === 0 && turn < 1) {
    for (let i = 3; i >= 1; i--) {
      c.save()
      c.translate(-i * (1 - turn), i * 1.5 * (1 - turn))
      const kind = i % 2 ? 'edge' : 'light'
      if (flat) flat(c, step, kind)
      else {
        c.fillStyle = paper[kind]
        shade()
      }
      c.restore()
    }
  }
  if (turn > 0) {
    c.save()
    c.translate(2, 4)
    c.transform(...hinge(step, turn, true))
    shadow()
    c.restore()
  }
  function layers(lift, back) {
    if (!flat) return stack(c, step, reverse => face(c, trace, paper, grain, reverse, lift), back)
    flat(c, step, back ? 'back' : 'front')
    if (!lift) return
    c.globalAlpha = lift * .28
    flat(c, step, 'dark')
  }
  layers(0, false)
  if (turn > 0) {
    c.save()
    c.transform(...hinge(step, turn))
    layers(Math.sin(turn * Math.PI), turn > .5)
    c.restore()
  }
  if (over) over()
  c.restore()
}

export function drawPaper(c, cuts, paper, grain, progress, blade, scrap) {
  drawSheet(c, () => wedge(c, cuts), paper, grain, progress, blade && (() => {
    c.beginPath()
    sites.forEach((site, i) => { if (!cuts[i]) bite(c, site, blade, true) })
    c.strokeStyle = '#fff4d7'
    c.lineWidth = 1.8
    c.setLineDash([3, 3])
    c.stroke()
    if (scrap) {
      const { site, t } = scrap
      c.translate(site.x, site.y)
      c.translate(-14 * t, 96 * t * t - 16 * Math.sin(Math.PI * t))
      c.rotate(-t * 1.45)
      c.scale(1, Math.cos(4 * t))
      c.translate(-site.x, -site.y)
      c.globalAlpha = 1 - t * t
      c.beginPath()
      bite(c, site, blade, true)
      c.fillStyle = paper.light
      c.fill()
    }
  }))
}
