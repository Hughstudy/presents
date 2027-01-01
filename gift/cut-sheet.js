// The paper of the advanced mode, as plain arithmetic without a canvas.
//
// The folded eighth has its corners at (0,0), (200,0) and (200,200). Folds
// lie on y=0 and y=x, the free edge on x=200. It is kept as scan lines, each
// a flat list of where paper starts and stops. Cuts hold rounded numbers
// only, so a saved design gives exactly the same paper on any device.
export const side = 200
const step = .25
const count = side / step
const mid = j => (j + .5) * step
// A part below one square unit is dust. It vanishes without a word.
const dust = 1
export const whole = side * side / 2
// Paper narrower than this on the opened sheet tears easily.
export const least = 5

// Bezier outline: a start, then two handles and an end for each curve.
function curve(start, ...rest) {
  const points = []
  let from = start
  for (let i = 0; i < rest.length; i += 3) {
    const [a, b, to] = rest.slice(i, i + 3)
    for (let k = 0; k < 14; k++) {
      const t = k / 14, s = 1 - t
      points.push([0, 1].map(d =>
        s * s * s * from[d] + 3 * s * s * t * a[d] + 3 * s * t * t * b[d] + t * t * t * to[d]))
    }
    from = to
  }
  return points
}

// Straight sides, with points along them as on a curve.
const sides = (...corners) => corners.flatMap(([a, b], i) => {
  const [u, v] = corners[(i + 1) % corners.length]
  return Array.from({ length: 8 }, (_, k) => [a + (u - a) * k / 8, b + (v - b) * k / 8])
})

// Each fits a circle of radius 1. `along` is the turn that lays the shape's
// own axis on the flat fold, so that its two halves open as one figure.
export const shapes = [
  { name: '花瓣', along: 0, points: curve([-1, 0], [-.5, -.66], [.5, -.66], [1, 0], [.5, .66], [-.5, .66], [-1, 0]) },
  { name: '月牙', along: 90, points: curve([-1, -.5], [-.86, .62], [.86, .62], [1, -.5], [.5, .1], [-.5, .1], [-1, -.5]) },
  { name: '菱形', along: 0, points: sides([1, 0], [0, .64], [-1, 0], [0, -.64]) },
  { name: '圆点', along: 0, points: curve([1, 0], [1, .5523], [.5523, 1], [0, 1], [-.5523, 1], [-1, .5523], [-1, 0],
    [-1, -.5523], [-.5523, -1], [0, -1], [.5523, -1], [1, -.5523], [1, 0]) },
  { name: '水滴', along: 0, points: curve([-1, 0], [-.45, -.16], [-.2, -.62], [.38, -.62], [.74, -.62], [1, -.34], [1, 0],
    [1, .34], [.74, .62], [.38, .62], [-.2, .62], [-.45, .16], [-1, 0]) },
  { name: '爱心', along: 0, points: curve([-.95, 0], [-.5, -.34], [-.1, -.98], [.42, -.9], [.94, -.82], [.9, -.14], [.46, 0],
    [.9, .14], [.94, .82], [.42, .9], [-.1, .98], [-.5, .34], [-.95, 0]) },
]

// Engines may differ in the last digit of a sine. Rounding removes that.
const rough = n => Math.round(n * 1048576) / 1048576

/**
 * A cut is [shape, x, y, size, turn], in units and whole degrees.
 * @param {number[]} cut
 * @returns {number[][]}
 */
export function place(cut) {
  const [shape, x, y, size, turn] = cut
  const angle = turn * Math.PI / 180
  const c = rough(Math.cos(angle)), s = rough(Math.sin(angle))
  return shapes[shape].points.map(([u, v]) => [x + size * (u * c - v * s), y + size * (u * s + v * c)])
}

export const blank = () => Array.from({ length: count }, (_, j) => [mid(j), side])

// What is left of one line of paper after taking other intervals away.
function without(row, gone) {
  const left = []
  for (let k = 0; k < row.length; k += 2) {
    let from = row[k]
    const to = row[k + 1]
    for (let g = 0; g < gone.length; g += 2) {
      if (gone[g + 1] <= from || gone[g] >= to) continue
      if (gone[g] > from) left.push(from, gone[g])
      from = gone[g + 1]
    }
    if (from < to) left.push(from, to)
  }
  return left
}
export const difference = (rows, others) => rows.map((row, j) => without(row, others[j]))

function cutOut(rows, points) {
  const ys = points.map(p => p[1])
  const last = Math.min(count, Math.max(...ys) / step)
  const next = rows.slice()
  for (let j = Math.max(0, Math.floor(Math.min(...ys) / step)); j < last; j++) {
    const y = mid(j), hits = []
    points.forEach(([x1, y1], i) => {
      const [x2, y2] = points[(i + 1) % points.length]
      if (y1 <= y !== y2 <= y) hits.push(Math.round((x1 + (y - y1) * (x2 - x1) / (y2 - y1)) * 64) / 64)
    })
    next[j] = without(rows[j], hits.sort((a, b) => a - b))
  }
  return next
}

export function area(rows) {
  let sum = 0
  for (const row of rows) for (let k = 0; k < row.length; k += 2) sum += row[k + 1] - row[k]
  return sum * step
}

// Connected parts, biggest first. On the opened sheet a part that reaches
// both folds is one piece. With one fold it is four, with none eight.
export function parts(rows) {
  const root = [], first = []
  const find = i => {
    while (root[i] !== i) i = root[i] = root[root[i]]
    return i
  }
  rows.forEach((row, j) => {
    first.push(root.length)
    for (let k = 0; k < row.length; k += 2) root.push(root.length)
    const above = j ? rows[j - 1] : []
    for (let m = 0, k = 0; m < above.length && k < row.length;) {
      if (Math.min(above[m + 1], row[k + 1]) > Math.max(above[m], row[k])) {
        const a = find(first[j - 1] + m / 2), b = find(first[j] + k / 2)
        root[Math.max(a, b)] = Math.min(a, b)
      }
      if (above[m + 1] < row[k + 1]) m += 2
      else k += 2
    }
  })
  const found = new Map()
  function each(visit) {
    rows.forEach((row, j) => {
      for (let k = 0; k < row.length; k += 2) visit(find(first[j] + k / 2), row[k], row[k + 1], j)
    })
  }
  each((id, from, to, j) => {
    if (!found.has(id)) found.set(id, { area: 0, flat: false, slant: false, edge: false })
    const part = found.get(id)
    part.area += (to - from) * step
    if (!j) part.flat = true
    if (from === mid(j)) part.slant = true
    if (to === side) part.edge = true
  })
  for (const [id, part] of found) {
    if (part.area < dust) found.delete(id)
    else {
      part.pieces = part.flat && part.slant ? 1 : part.flat || part.slant ? 4 : 8
      part.rows = rows.map(() => [])
    }
  }
  each((id, from, to, j) => found.get(id)?.rows[j].push(from, to))
  return [...found.values()].sort((a, b) => b.area - a.area)
}

// One step: a cut, or a group from the random button. `keep` is the place of
// the part that stays, in order of size. Returns null if nothing was cut, or
// if less than a hundredth of the sheet would stay.
export function snip(rows, { cuts, keep = 0 }) {
  const before = area(rows)
  const found = parts(cuts.reduce((paper, cut) => cutOut(paper, place(cut)), rows))
  const kept = found[keep]
  if (!kept || kept.area < whole / 100) return null
  if (before - found.reduce((sum, part) => sum + part.area, 0) < dust) return null
  return { ...kept, fallen: found.filter(part => part !== kept), found }
}

/**
 * Closed outlines of the paper, so that the picture shows what was worked
 * out here. `bleed` carries the paper a little past the folds. Neighbouring
 * layers then leave no hairline between them.
 * @param {number[][]} rows
 * @returns {number[][][]}
 */
export function outline(rows, bleed = 0) {
  const points = [], links = [], ends = new Set()
  function node(x, y) {
    links.push([])
    return points.push([x, y]) - 1
  }
  function link(a, b) {
    links[a].push(b)
    links[b].push(a)
  }
  function close(a, b, y) {
    const tip = node((points[a][0] + points[b][0]) / 2, y)
    link(a, tip)
    link(tip, b)
  }
  let above = []
  for (let j = 0; j <= count; j++) {
    const row = rows[j] || [], below = []
    for (let k = 0; k < row.length; k += 2) {
      const from = row[k] - (row[k] === mid(j) ? bleed * Math.SQRT2 : 0)
      const start = node(from, mid(j)), end = node(row[k + 1], mid(j))
      below.push({ from: row[k], to: row[k + 1], start, end })
      ends.add(end)
    }
    if (!j) for (const run of below) {
      const a = node(points[run.start][0], -bleed), b = node(run.to, -bleed)
      link(run.start, a)
      link(a, b)
      link(b, run.end)
    }
    // Runs that touch across this line form a group. Its outer sides go on,
    // and every gap inside it closes here.
    else for (let m = 0, k = 0; m < above.length || k < below.length;) {
      const upper = [], lower = []
      const reach = runs => runs.length ? runs[runs.length - 1].to : -Infinity
      if (k === below.length || m < above.length && above[m].from <= below[k].from) upper.push(above[m++])
      else lower.push(below[k++])
      for (let more = true; more;) {
        more = false
        for (; m < above.length && above[m].from < reach(lower); more = true) upper.push(above[m++])
        for (; k < below.length && below[k].from < reach(upper); more = true) lower.push(below[k++])
      }
      for (const runs of [upper, lower]) {
        for (let i = 1; i < runs.length; i++) close(runs[i - 1].end, runs[i].start, j * step)
      }
      if (upper.length && lower.length) {
        link(upper[0].start, lower[0].start)
        link(upper[upper.length - 1].end, lower[lower.length - 1].end)
      } else for (const run of [...upper, ...lower]) close(run.start, run.end, j * step)
    }
    above = below
  }
  // The link to the line above always comes first. An outline starts at the
  // left end of a run and a hole at a right end, so the two turn opposite
  // ways and a plain fill leaves the holes open.
  const loops = [], seen = new Uint8Array(points.length)
  points.forEach((_, first) => {
    const loop = []
    for (let at = first, next = links[first][+ends.has(first)]; !seen[at];) {
      const from = at
      seen[at] = 1
      loop.push(points[at])
      at = next
      next = links[at][links[at][0] === from ? 1 : 0]
    }
    if (loop.length) loops.push(simplify(loop))
  })
  return loops
}

// Leave out points that lie on the line between their neighbours.
function simplify(loop) {
  const keep = new Uint8Array(loop.length), half = loop.length >> 1
  keep[0] = keep[half] = 1
  const todo = [[0, half], [half, loop.length]]
  while (todo.length) {
    const [a, b] = todo.pop()
    const [x, y] = loop[a], [u, v] = loop[b % loop.length]
    const long = Math.hypot(u - x, v - y)
    let worst = .03, at = 0
    for (let i = a + 1; i < b; i++) {
      const [p, q] = loop[i]
      const off = long ? Math.abs((p - x) * (v - y) - (q - y) * (u - x)) / long : Math.hypot(p - x, q - y)
      if (off > worst) {
        worst = off
        at = i
      }
    }
    if (at) {
      keep[at] = 1
      todo.push([a, at], [at, b])
    }
  }
  return loop.filter((_, i) => keep[i])
}

// Distances for thin spots and for the random button, two cells to a unit,
// with one ring of cells around the eighth. A fold is not an edge, as the
// paper goes on behind it. The mirror image of an edge is never nearer than
// the edge itself, so this eighth has the distances of the opened sheet.
const fine = 2
const wide = side * fine + 2
const far = 1e9
const cell = (x, y) => (Math.floor(y * fine) + 1) * wide + Math.floor(x * fine) + 1

// 1 where there is paper, 0 where there is none, 2 behind a fold.
function cells(rows) {
  const grid = new Uint8Array(wide * wide).fill(2)
  for (let j = 0; j < side * fine; j++) {
    const row = rows[j * (count / side / fine)]
    for (let i = j, k = 0; i < side * fine; i++) {
      const x = (i + .5) / fine
      while (k < row.length && row[k + 1] <= x) k += 2
      grid[(j + 1) * wide + i + 1] = +(k < row.length && row[k] <= x)
    }
  }
  return grid
}

// Squared distance from every cell to the nearest one that is `zero`. This
// is the exact method of Felzenszwalb and Huttenlocher, down the columns and
// then along the rows.
function distances(zero) {
  const f = new Float64Array(wide * wide)
  for (let p = 0; p < f.length; p++) f[p] = zero(p) ? 0 : far
  const at = new Int32Array(wide), from = new Float64Array(wide + 1), line = new Float64Array(wide)
  for (const [along, across] of [[wide, 1], [1, wide]]) {
    for (let o = 0; o < wide * across; o += across) {
      for (let i = 0; i < wide; i++) line[i] = f[o + i * along]
      let k = 0
      from[0] = -Infinity
      from[1] = Infinity
      at[0] = 0
      for (let q = 1; q < wide; q++) {
        let cross
        do {
          const p = at[k]
          cross = (line[q] + q * q - line[p] - p * p) / (2 * q - 2 * p)
        } while (cross <= from[k] && k--)
        at[++k] = q
        from[k] = cross
        from[k + 1] = Infinity
      }
      k = 0
      for (let q = 0; q < wide; q++) {
        while (from[k + 1] < q) k++
        f[o + q * along] = (q - at[k]) ** 2 + line[at[k]]
      }
    }
  }
  return f
}

// How far a point of the opened sheet is from the nearest opening.
export function clearance(rows) {
  const grid = cells(rows)
  const d = distances(p => !grid[p])
  return (x, y) => {
    x = Math.abs(x)
    y = Math.abs(y)
    if (Math.max(x, y) >= side) return far
    return Math.max(0, Math.sqrt(d[y > x ? cell(y, x) : cell(x, y)]) - .5) / fine
  }
}

// Places where the opened sheet is narrower than `least`, narrowest first.
//
// Take away the paper near an edge. Strips that are too narrow are then gone
// altogether. Such a strip is a neck if it joins two places of what is left,
// or one place to its own mirror image behind a fold. The tip of a point
// joins one place only. Following a strip from its widest cells down, the
// cell that makes the join is its narrowest place.
export function necks(rows) {
  const grid = cells(rows), limit = least * fine / 2
  const edge = distances(p => !grid[p] || p % wide === wide - 1)
  const core = distances(p => grid[p] === 1 && edge[p] > limit * limit)
  const near = (limit + 1.2) ** 2
  const around = [-wide - 1, -wide, -wide + 1, -1, 1, wide - 1, wide, wide + 1]
  const foldsAt = p => (p < 2 * wide ? 1 : 0) | (p % (wide + 1) ? 0 : 2)

  // Groups of cells. Each knows whether it includes solid paper, which folds
  // that solid paper reaches, and which folds the strip itself reaches.
  const root = new Int32Array(grid.length).fill(-1)
  const solid = new Uint8Array(grid.length), held = new Uint8Array(grid.length), met = new Uint8Array(grid.length)
  function find(p) {
    while (root[p] !== p) p = root[p] = root[root[p]]
    return p
  }
  function join(a, b) {
    root[b] = a
    solid[a] |= solid[b]
    held[a] |= held[b]
    met[a] |= met[b]
  }
  const strip = [], banks = []
  for (let p = wide; p < grid.length - wide; p++) {
    if (grid[p] !== 1 || core[p] <= near) continue
    strip.push(p)
    for (const s of around) {
      const q = p + s
      if (root[q] >= 0 || grid[q] !== 1 || core[q] > near) continue
      root[q] = q
      solid[q] = 1
      held[q] = foldsAt(q)
      banks.push(q)
    }
  }
  for (const p of banks) for (const s of around) {
    if (root[p + s] < 0) continue
    const a = find(p), b = find(p + s)
    if (a !== b) join(a, b)
  }
  const found = []
  for (const p of strip.sort((a, b) => edge[b] - edge[a])) {
    let joins = 0
    root[p] = p
    met[p] = foldsAt(p)
    for (const s of around) {
      if (root[p + s] < 0) continue
      const a = find(p), b = find(p + s)
      if (a === b) continue
      if (solid[a] && solid[b]) joins++
      join(a, b)
    }
    const a = find(p)
    if (solid[a] && met[a] & ~held[a]) {
      joins++
      held[a] |= met[a]
    }
    const x = (p % wide - .5) / fine, y = (Math.floor(p / wide) - .5) / fine
    if (joins && !found.some(n => Math.hypot(n.x - x, n.y - y) < least)) {
      found.push({ x, y, width: (2 * Math.sqrt(edge[p]) - 1) / fine })
    }
  }
  return found.reverse()
}
