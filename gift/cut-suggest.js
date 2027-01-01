// Suggestions for the random button. Scattered shapes look like an accident,
// so this follows how window flowers are built: an even rim, big shapes on
// the folds, small ones in the widest gaps, and paper around all of them.
import { clearance, necks, place, shapes, side, snip } from './cut-sheet.js'

const space = 6
const [petal, crescent, diamond, dot, drop, heart] = shapes.keys()
const half = n => Math.round(n * 2) / 2
const slope = Math.SQRT1_2

// Distance from a point to an outline, or 0 inside it.
function away(points, x, y) {
  let odd = false, d = Infinity
  for (let i = 0, k = points.length - 1; i < points.length; k = i++) {
    const [a, b] = points[i], [u, v] = points[k]
    if (b > y !== v > y && x < (u - a) * (y - b) / (v - b) + a) odd = !odd
    const p = u - a, q = v - b
    const t = Math.max(0, Math.min(1, ((x - a) * p + (y - b) * q) / (p * p + q * q)))
    d = Math.min(d, (a + t * p - x) ** 2 + (b + t * q - y) ** 2)
  }
  return odd ? 0 : Math.sqrt(d)
}

// Cuts that leave the paper in one piece with no new thin spot, or null if
// there is no room left. `random` is Math.random, or a fixed row in tests.
// `weak` is the number of thin spots, if it is known already.
export function suggest(rows, random = Math.random, weak = necks(rows).length) {
  const pick = list => list[Math.floor(random() * list.length)]
  const between = (a, b) => a + random() * (b - a)
  const opening = clearance(rows)

  function compose() {
    const cuts = [], taken = []
    // Distance on the opened sheet to the nearest opening, old or suggested.
    function gap(x, y, enough = Infinity) {
      let d = opening(x, y)
      for (const { points, x: u, y: v, size } of taken) {
        for (const [a, b] of [[x, y], [x, -y], [y, x], [-y, x]]) {
          if (Math.hypot(a - u, b - v) - size * 1.001 < Math.min(d, enough)) d = Math.min(d, away(points, a, b))
        }
      }
      return d
    }
    function fits([x, y], on) {
      if (on === 'edge' ? x > side : side - x < space) return on === 'edge'
      // A shape beside a fold meets its own image there. One that lies on
      // the fold is its own image, so only its half on the paper counts.
      const flat = y, slant = (x - y) * slope
      if (on !== 'flat' && flat < space / 2) return on === 'slant' && slant < 0 && x >= space
      if (on !== 'slant' && slant < space / 2) return on === 'flat' && flat < 0 && x >= space
      return on === 'flat' && flat < 0 || on === 'slant' && slant < 0 || gap(x, y, space) >= space
    }
    function add(shape, x, y, most, turn, on) {
      for (let size = half(most); size >= 5; size = half(size * .85)) {
        const cut = [shape, half(x), half(y), size, Math.round(turn)], points = place(cut)
        if (!points.every(p => fits(p, on))) continue
        cuts.push(cut)
        taken.push({ points, x: cut[1], y: cut[2], size })
        return
      }
    }
    // Only these look different the other way round.
    const flip = shape => [crescent, drop, heart].includes(shape) && random() < .5 ? 180 : 0

    const rim = pick([dot, diamond, petal]), n = pick([3, 4, 4, 5])
    for (let i = 0; i < n; i++) add(rim, side, side * (i + .5) / n, side / n * .3, rim === petal ? 90 : 0, 'edge')

    const folds = [
      ['flat', pick([petal, drop, heart, diamond]), 0, side, pick([1, 2, 2])],
      // A crescent keeps its own axis on the fold. Along it, it leaves slivers.
      ['slant', pick([petal, heart, drop, dot, crescent]), 45, side / slope, pick([2, 2, 3])],
    ]
    if (random() < .5) folds.reverse()
    for (const [on, shape, angle, long, many] of folds) {
      const start = between(16, 32), each = (long - 18 - start) / many, turn = angle + shapes[shape].along + flip(shape)
      for (let i = 0; i < many; i++) {
        const along = start + each * (i + .5), x = half(angle ? along * slope : along)
        add(shape, x, angle ? x : 0, Math.min(34, each * .42), turn, on)
      }
    }

    const small = pick([dot, dot, drop, petal, diamond]), turn = pick([0, 0, 90]) + flip(small)
    for (let k = pick([2, 3, 4]); k; k--) {
      let best = [0]
      for (let i = 0; i < 50; i++) {
        const x = between(20, side - 12), y = between(8, x - 8)
        const room = Math.min(side - x, y + space / 2, (x - y) * slope + space / 2, gap(x, y))
        if (room > best[0]) best = [room, x, y]
      }
      const [room, x, y] = best
      if (room < space + 5) break
      add(small, x, y, Math.min(14, room - space), Math.atan2(y, x) * 180 / Math.PI + turn)
    }
    return cuts
  }

  for (let attempt = 0; attempt < 8; attempt++) {
    const cuts = compose()
    if (!cuts.length) return null
    const after = snip(rows, { cuts })
    if (after && !after.fallen.length && necks(after.rows).length <= weak) return cuts
  }
  return null
}
