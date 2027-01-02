// The brush face has an outline point every few units of its 1000-unit
// square. Nearly all of the file is such points, and most cannot be seen even
// in the finished picture. Draw the same outlines with as few points as stay
// within `tolerance` units.
import { Blob, Face, Font } from 'harfbuzzjs'

const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const on = (a, c, b, t) => [0, 1].map(k => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * b[k])

// Every closed outline of a glyph as a list of close points.
function trace(commands) {
  const loops = []
  let from, start
  for (const { type, values } of commands) {
    const to = type === 'Z' ? start : values.slice(-2)
    if (type === 'M') {
      loops.push([])
      start = to
    } else {
      const control = type === 'Q' ? values : [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
      const n = Math.ceil((apart(from, control) + apart(control, to)) / 8)
      for (let i = 0; i < n; i++) loops[loops.length - 1].push(on(from, control, to, i / n).map(Math.round))
    }
    from = to
  }
  return loops
}

// Whether a straight line passes all points between p[i] and p[j].
function line(p, i, j, limit) {
  const [ax, ay] = p[i], dx = p[j][0] - ax, dy = p[j][1] - ay, length = dx * dx + dy * dy
  for (let k = i + 1; k < j; k++) {
    const x = p[k][0] - ax, y = p[k][1] - ay
    const t = length && Math.max(0, Math.min(1, (x * dx + y * dy) / length))
    if ((x - t * dx) ** 2 + (y - t * dy) ** 2 > limit) return false
  }
  return true
}

// The control point of one curve that does, or nothing. Least squares give
// the control point, and then each point looks for its nearest place on the
// curve. Three rounds settle it.
function curve(p, i, j, limit) {
  const [ax, ay] = p[i], [bx, by] = p[j], places = [0]
  for (let k = i; k < j; k++) places.push(places[k - i] + apart(p[k], p[k + 1]))
  const total = places[j - i]
  if (!total) return null
  places.forEach((length, k) => { places[k] = length / total })
  for (let round = 0; round < 3; round++) {
    let x = 0, y = 0, sum = 0, worst = 0
    for (let k = 1; k < j - i; k++) {
      const t = places[k], s = 1 - t, weight = 2 * s * t
      x += weight * (p[i + k][0] - s * s * ax - t * t * bx)
      y += weight * (p[i + k][1] - s * s * ay - t * t * by)
      sum += weight * weight
    }
    const cx = Math.round(x / sum), cy = Math.round(y / sum)
    for (let k = 1; k < j - i; k++) {
      let t = places[k], far
      for (let steps = 0; steps < 3; steps++) {
        const s = 1 - t
        const u = s * s * ax + 2 * s * t * cx + t * t * bx - p[i + k][0], du = 2 * (s * (cx - ax) + t * (bx - cx))
        const v = s * s * ay + 2 * s * t * cy + t * t * by - p[i + k][1], dv = 2 * (s * (cy - ay) + t * (by - cy))
        const bend = du * du + dv * dv + 2 * (u * (ax - 2 * cx + bx) + v * (ay - 2 * cy + by))
        far = u * u + v * v
        if (steps < 2 && bend > 0) t = Math.max(0, Math.min(1, t - (u * du + v * dv) / bend))
      }
      places[k] = t
      worst = Math.max(worst, far)
    }
    if (worst <= limit) return [cx, cy]
    if (worst > limit * 6) return null
  }
  return null
}

// The last point that one piece starting at `from` can reach.
function reach(from, last, fits) {
  let good = from + 1, step = 1
  for (; good + step <= last && fits(good + step); step *= 2) good += step
  for (; step >= 1; step /= 2) if (good + step <= last && fits(good + step)) good += step
  return good
}

// The fewest points for one outline. A line costs one and a curve two.
function slimmer(loop, limit) {
  const n = loop.length
  // Start at the sharpest corner, which has to stay.
  const corner = loop.map((b, i) => {
    const a = loop[(i + n - 2) % n], c = loop[(i + 2) % n]
    return ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / (apart(a, b) * apart(b, c) || 1)
  })
  const at = corner.indexOf(Math.min(...corner))
  const p = [...loop.slice(at), ...loop.slice(0, at + 1)]
  const best = p.map((_, i) => ({ cost: i ? Infinity : 0 }))
  const offer = (from, to, price, control) => {
    const cost = best[from].cost + price
    if (cost < best[to].cost) best[to] = { cost, from, control }
  }
  for (let i = 0; i < n; i++) {
    if (best[i].cost === Infinity) continue
    const straight = reach(i, n, j => line(p, i, j, limit))
    offer(i, straight, 1)
    const bent = reach(i, n, j => curve(p, i, j, limit))
    if (bent > straight) offer(i, bent, 2, curve(p, i, bent, limit))
  }
  const points = []
  for (let i = n; i > 0; i = best[i].from) {
    const { from, control } = best[i]
    if (control) points.unshift([...control, 0])
    points.unshift([...p[from], 1])
  }
  return points
}

// One glyph of the glyf table: the ends of its outlines, flags, then the
// steps from point to point, in one byte where that is enough.
function encode(loops) {
  const points = loops.flat(), bytes = [], flags = [], steps = [[], []]
  const word = n => bytes.push(n >> 8 & 255, n & 255)
  const box = [0, 1].map(k => points.map(p => p[k]))
  word(loops.length)
  for (const edge of [Math.min, Math.max]) for (const values of box) word(edge(...values))
  loops.reduce((end, loop) => (word(end + loop.length), end + loop.length), -1)
  word(0)
  points.forEach((point, i) => {
    let flag = point[2]
    for (const k of [0, 1]) {
      const step = point[k] - (i && points[i - 1][k]), short = 2 << k, same = 16 << k
      if (!step) flag |= same
      else if (Math.abs(step) < 256) {
        flag |= short | (step > 0 && same)
        steps[k].push(Math.abs(step))
      } else steps[k].push(step >> 8 & 255, step & 255)
    }
    flags.push(flag)
  })
  bytes.push(...flags, ...steps[0], ...steps[1])
  while (bytes.length % 4) bytes.push(0)
  return Buffer.from(bytes)
}

export function slim(sfnt, tolerance) {
  const tables = new Map()
  for (let at = 12; at < 12 + sfnt.readUInt16BE(4) * 16; at += 16) {
    const from = sfnt.readUInt32BE(at + 8)
    tables.set(sfnt.toString('latin1', at, at + 4), Buffer.from(sfnt.subarray(from, from + sfnt.readUInt32BE(at + 12))))
  }
  const font = new Font(new Face(new Blob(sfnt), 0))
  const count = tables.get('maxp').readUInt16BE(4), loca = Buffer.alloc(count * 4 + 4)
  const wide = tables.get('hhea').readUInt16BE(34), hmtx = tables.get('hmtx')
  let size = 0
  const glyphs = Array.from({ length: count }, (_, id) => {
    // A speck of two points has no area.
    const loops = trace(font.glyphToJson(id)).filter(loop => loop.length > 2)
      .map(loop => slimmer(loop, tolerance * tolerance)).filter(loop => loop.length > 2)
    const glyph = loops.length ? encode(loops) : Buffer.alloc(0)
    // A glyph is placed by its left edge, which may have moved a little.
    if (glyph.length) hmtx.writeInt16BE(glyph.readInt16BE(2), id < wide ? id * 4 + 2 : wide * 2 + id * 2)
    loca.writeUInt32BE(size += glyph.length, id * 4 + 4)
    return glyph
  })
  tables.get('head').writeInt16BE(1, 50)
  tables.set('loca', loca).set('glyf', Buffer.concat(glyphs))

  const header = Buffer.alloc(12 + tables.size * 16), body = []
  sfnt.copy(header, 0, 0, 12)
  header.writeUInt16BE(tables.size, 4)
  let at = header.length
  ;[...tables].forEach(([name, data], i) => {
    header.write(name, 12 + i * 16, 'latin1')
    header.writeUInt32BE(at, 20 + i * 16)
    header.writeUInt32BE(data.length, 24 + i * 16)
    body.push(data, Buffer.alloc(-data.length & 3))
    at += data.length + (-data.length & 3)
  })
  return Buffer.concat([header, ...body])
}
