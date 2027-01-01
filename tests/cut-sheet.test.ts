import test from 'node:test'
import assert from 'node:assert/strict'
import { area, blank, difference, least, necks, outline, parts, place, shapes, side, snip, whole } from '../gift/cut-sheet.js'
import { apart, imagesOf } from './cut-tools.ts'

type Cut = number[]
type Step = { cuts: Cut[], keep?: number }
type Rows = number[][]
const [petal, moon, diamond, dot] = shapes.keys()
const slope = Math.SQRT1_2

function play(steps: Step[]) {
  let rows: Rows = blank()
  for (const step of steps) {
    const next = snip(rows, step)
    assert.ok(next, 'refused ' + JSON.stringify(step))
    rows = next.rows
  }
  return rows
}
const cut = (...cuts: Cut[]) => play(cuts.map(c => ({ cuts: [c] })))
const openings = (rows: Rows) => parts(difference(blank(), rows))

// Take away a band, to get strips of an exact width. `along` and `off` are
// measured along a fold and away from it.
function band(fold: 'flat' | 'slant', from: number, to: number, off: number) {
  const rows: Rows = blank()
  return rows.map((row, j) => {
    const y = (j + .5) / 4, left: number[] = []
    for (let x = row[0]; x < side; x += .25) {
      const along = fold === 'flat' ? x : (x + y) * slope
      const away = fold === 'flat' ? y : (x - y) * slope
      if (along > from && along < to && away > off) continue
      if (left[left.length - 1] === x) left[left.length - 1] = x + .25
      else left.push(x, x + .25)
    }
    return left
  })
}

test('a plain sheet opens as one piece without thin spots', () => {
  const [sheet, ...rest] = parts(blank())
  assert.equal(rest.length, 0)
  assert.equal(sheet.pieces, 1)
  assert.ok(Math.abs(area(blank()) - whole) < 60)
  assert.deepEqual(necks(blank()), [])
})

test('a cut opens by the folds it touches', () => {
  for (const [name, c, pieces, edge] of [
    ['on the flat fold', [dot, 100, 0, 20, 0], 4, false],
    ['on the slanted fold', [dot, 100, 100, 20, 0], 4, false],
    ['across both folds at the tip', [dot, 0, 0, 20, 0], 1, false],
    ['across both folds beside the tip', [petal, 40, 20, 40, 90], 1, false],
    ['between the folds', [dot, 130, 60, 20, 0], 8, false],
    ['on the free edge', [dot, 200, 100, 20, 0], 8, true],
    ['on the edge and a fold', [dot, 200, 0, 20, 0], 4, true],
    ['on the far corner', [diamond, 200, 200, 20, 45], 4, true],
  ] as [string, Cut, number, boolean][]) {
    const rows = cut(c)
    const [hole, ...rest] = openings(rows)
    assert.equal(rest.length, 0, name)
    assert.equal(hole.pieces, pieces, name)
    assert.equal(hole.edge, edge, name)
    assert.equal(parts(rows).length, 1, name)
    assert.equal(parts(rows)[0].pieces, 1, name)
  }
  // Half of a circle lies on the paper, whichever fold or edge it is on.
  for (const at of [[100, 0], [100, 100], [200, 100]]) {
    const gone = area(blank()) - area(cut([dot, ...at, 20, 0]))
    assert.ok(Math.abs(gone - Math.PI * 200) < 4, String(gone))
  }
})

test('overlapping cuts merge in any order, and an empty cut is refused', () => {
  const a = [dot, 100, 50, 20, 0], b = [petal, 120, 50, 24, 30], c = [dot, 130, 60, 16, 0]
  const rows = cut(a, b, c)
  assert.deepEqual(cut(c, a, b), rows)
  assert.deepEqual(play([{ cuts: [b, c, a] }]), rows)
  assert.equal(openings(rows).length, 1)
  assert.equal(snip(rows, { cuts: [a] }), null)
  assert.equal(snip(rows, { cuts: [[dot, 110, 50, 5, 0]] }), null)
})

test('paper inside a ring of cuts falls through all eight layers', () => {
  const ring = Array.from({ length: 12 }, (_, i) =>
    [dot, Math.round(140 + 24 * Math.cos(i * Math.PI / 6)), Math.round(60 + 24 * Math.sin(i * Math.PI / 6)), 8, 0])
  const rows = cut(...ring.slice(0, 11))
  const last = snip(rows, { cuts: [ring[11]] })!
  assert.equal(last.fallen.length, 1)
  assert.equal(last.fallen[0].pieces, 8)
  assert.ok(last.fallen[0].area > 400)
  assert.equal(openings(last.rows).length, 1)
  assert.equal(parts(last.rows).length, 1)
})

test('a split keeps the bigger part, or the other one on request', () => {
  // A row of cuts from fold to fold takes the tip of the paper off.
  const row = [[dot, 90, 0, 14, 0], [dot, 90, 22, 14, 0], [dot, 90, 44, 14, 0], [dot, 90, 66, 14, 0]]
  const before = play(row.map(c => ({ cuts: [c] })))
  const big = snip(before, { cuts: [[dot, 90, 88, 16, 0]] })!
  const tip = snip(before, { cuts: [[dot, 90, 88, 16, 0]], keep: 1 })!
  assert.equal(big.fallen.length, 1)
  assert.ok(big.area > tip.area && tip.area >= whole / 100)
  assert.deepEqual(big.fallen[0].rows, tip.rows)
  assert.deepEqual(tip.fallen[0].rows, big.rows)
  assert.equal(big.pieces, 1)
  assert.equal(tip.pieces, 1)
  assert.equal(snip(before, { cuts: [[dot, 90, 88, 16, 0]], keep: 2 }), null)
  // The choice decides where the next cut finds paper.
  assert.ok(snip(tip.rows, { cuts: [[dot, 40, 10, 8, 0]] }))
  assert.equal(snip(big.rows, { cuts: [[dot, 40, 10, 8, 0]] }), null)
})

test('paper that misses a fold opens in loose pieces, and a cut never leaves almost nothing', () => {
  const flat = Array.from({ length: 11 }, (_, i) => [dot, i * 20, 0, 14, 0])
  const sheet = parts(play([{ cuts: flat }]))[0]
  assert.equal(sheet.pieces, 4)
  const slant = Array.from({ length: 11 }, (_, i) => [dot, i * 20, i * 20, 18, 0])
  assert.equal(parts(play([{ cuts: [...flat, ...slant] }]))[0].pieces, 8)
  const all = Array.from({ length: 121 }, (_, i) => [dot, i % 11 * 20, Math.floor(i / 11) * 20, 18, 0])
  assert.equal(snip(blank(), { cuts: all }), null)
})

test('a strip is thin below five units on the opened sheet, along and across each fold', () => {
  for (const fold of ['flat', 'slant'] as const) {
    // Half of the strip lies on this side of its fold.
    for (const [wide, thin] of [[1.5, true], [2, true], [2.25, true], [3, false], [4, false]] as [number, boolean][]) {
      const rows = band(fold, 90, 150, wide)
      assert.equal(parts(rows).length, 1)
      const found = necks(rows)
      assert.equal(found.length, +thin, `${fold} ${wide}: ` + JSON.stringify(found))
      if (thin) assert.ok(Math.abs(found[0].width - 2 * wide) <= 1, String(found[0].width))
    }
  }
  const gap = (space: number) => [[dot, 100, 40, 15, 0], [dot, 130 + space, 40, 15, 0]]
  for (const [name, near, apart] of [
    ['between two cuts', gap(3), gap(7)],
    ['beside the free edge', [[dot, 182, 90, 15, 0]], [[dot, 178, 90, 15, 0]]],
    ['across the flat fold', [[dot, 110, 16.5, 15, 0]], [[dot, 110, 18.5, 15, 0]]],
    ['across the slanted fold', [[dot, 122, 99, 15, 0]], [[dot, 124, 97, 15, 0]]],
    ['between two cuts on a fold', [[dot, 80, 0, 15, 0], [dot, 113, 0, 15, 0]], [[dot, 80, 0, 15, 0], [dot, 117, 0, 15, 0]]],
  ] as [string, Cut[], Cut[]][]) {
    const [found] = necks(cut(...near))
    assert.ok(found?.width > 1.9 && found.width < least, name + JSON.stringify(found))
    assert.deepEqual(necks(cut(...apart)), [], name)
  }
})

test('almost cut through holds by a neck, and a little more lets it fall', () => {
  const across = (size: number) => [[dot, 120, 0, 26, 0], [dot, 120, 50, 23, 0], [dot, 120, 97, size, 0]]
  const held = cut(...across(22.5))
  assert.equal(parts(held).length, 1)
  assert.ok(necks(held).length >= 2)
  const apart = [[dot, 120, 0, 28, 0], [dot, 120, 50, 23, 0], [dot, 120, 97, 26, 0]]
  const last = snip(cut(...apart.slice(0, 2)), { cuts: [apart[2]] })!
  assert.equal(last.fallen.length, 1)
  assert.deepEqual(necks(last.rows), [])
  // The point of a shape on a fold is sharp, but nothing hangs on it.
  assert.deepEqual(necks(cut([diamond, 100, 0, 30, 90], [diamond, 110, 110, 26, 45])), [])
})

test('a short bridge between points counts, and so does a gate to a tongue', () => {
  for (const [name, cuts, width] of [
    ['two points', [[diamond, 80, 50, 15, 0], [diamond, 113, 50, 15, 0]], 3],
    ['a point at a fold', [[diamond, 100, 11.5, 15, 0]], 3.8],
    ['a point at the free edge', [[diamond, 182, 90, 15, 0]], 3],
  ] as [string, Cut[], number][]) {
    const found = necks(cut(...cuts))
    assert.equal(found.length, 1, name)
    assert.ok(Math.abs(found[0].width - width) <= .75, name + found[0].width)
  }
  assert.deepEqual(necks(cut([diamond, 80, 50, 15, 0], [diamond, 117, 50, 15, 0])), [])
  // The ends of a crescent are far thinner than a cell of the distance map.
  for (const [size, turn] of [[20, 0], [30, 0], [40, 0], [26, 20], [34, -25], [30, 75]]) {
    for (const space of [1, 2, 3, 4, 6, 7]) {
      const tip = Math.min(...place([moon, 0, 0, size, turn]).map(p => p[1]))
      const found = necks(cut([moon, 110, space / 2 - tip, size, turn]))
      assert.equal(found.length > 0, space < least, `crescent ${size} ${turn}, ${space} apart: ` + JSON.stringify(found))
    }
  }
  // One single opening goes almost all the way around a tongue of paper.
  const ring = (gate: number) => Array.from({ length: 11 }, (_, i) =>
    [dot, Math.round(140 + 24 * Math.cos(i * Math.PI / 6)), Math.round(60 + 24 * Math.sin(i * Math.PI / 6)), i % 10 ? 8 : gate, 0])
  assert.equal(openings(cut(...ring(11))).length, 1)
  assert.equal(necks(cut(...ring(11))).length, 1)
  assert.deepEqual(necks(cut(...ring(8))), [])
})

test('every shape fits the circle that its size promises', () => {
  for (const { name, points } of shapes) {
    const size = Math.max(...points.map((p: number[]) => Math.hypot(p[0], p[1])))
    assert.ok(size > .9 && size < 1.001, name + size)
  }
})

let seed = 20270101
function random() {
  seed = seed * 48271 % 2147483647
  return seed / 2147483647
}
function scatter(many: number) {
  return Array.from({ length: many }, () => {
    const on = random(), x = random() * side, y = random() * x
    const [u, v] = on < .25 ? [x, 0] : on < .5 ? [x, x] : on < .65 ? [side, y] : [x, y]
    return [Math.floor(random() * shapes.length), Math.round(u * 2) / 2, Math.round(v * 2) / 2,
      Math.round(8 + random() * 36), Math.round(random() * 360)]
  })
}

// A separate count: fold every point of the opened sheet back, test it
// against the shapes, and flood the picture. Nothing here uses the module's
// scan lines or its rule of 1, 4 and 8.
function flood(cuts: Cut[]) {
  // Two cells to a unit, with an empty border.
  const half = side * 2, n = half * 2 + 2, gone = new Uint8Array(half * half), paper = new Uint8Array(n * n)
  for (const c of cuts) {
    const points = place(c), xs = points.map(p => p[0]), ys = points.map(p => p[1])
    for (let j = Math.max(0, Math.floor(Math.min(...ys) * 2)); j < Math.min(half, Math.max(...ys) * 2); j++) {
      for (let i = Math.max(j, Math.floor(Math.min(...xs) * 2)); i < Math.min(half, Math.max(...xs) * 2); i++) {
        const x = (i + .5) / 2, y = (j + .5) / 2
        let odd = false
        for (let k = 0, m = points.length - 1; k < points.length; m = k++) {
          const [a, b] = points[k], [u, v] = points[m]
          if (b > y !== v > y && x < (u - a) * (y - b) / (v - b) + a) odd = !odd
        }
        if (odd) gone[j * half + i] = 1
      }
    }
  }
  for (let j = 0; j < half; j++) for (let i = j; i < half; i++) {
    if (gone[j * half + i]) continue
    const right = half + 1 + i, left = half - i, low = half + 1 + j, high = half - j
    paper[low * n + right] = paper[low * n + left] = paper[high * n + right] = paper[high * n + left] = 1
    paper[right * n + low] = paper[left * n + low] = paper[right * n + high] = paper[left * n + high] = 1
  }
  const sizes: number[] = [], queue = new Int32Array(n * n)
  for (let start = 0; start < paper.length; start++) {
    if (!paper[start]) continue
    let end = 1
    queue[0] = start
    paper[start] = 0
    const visit = (p: number) => {
      if (!paper[p]) return
      paper[p] = 0
      queue[end++] = p
    }
    for (let at = 0; at < end; at++) {
      visit(queue[at] - 1)
      visit(queue[at] + 1)
      visit(queue[at] - n)
      visit(queue[at] + n)
    }
    sizes.push(end / 4)
  }
  return sizes
}

test('the pieces of random sheets match a separate count on the opened sheet', () => {
  const pieces = (cuts: Cut[]): [number, number][] | undefined => snip(blank(), { cuts })?.found
    .map((part: { pieces: number, area: number }) => [part.pieces, part.area * 8 / part.pieces])
    .filter(([, size]: number[]) => size > 20)
  let checked = 0, split = 0
  for (let i = 0; i < 150; i++) {
    const cuts = scatter(1 + Math.floor(random() * 6))
    const found = pieces(cuts)
    // Leave out sheets that hang together by less than half a unit, and
    // crumbs near the limit of 20. There the grid decides and not the rule.
    const around = [-.5, .5].map(more => pieces(cuts.map(([s, x, y, size, turn]) => [s, x, y, size + more, turn])))
    const kinds = (list: typeof found) => list?.map(([n]) => n).join()
    if (!found || found.some(([, size]) => size < 30) || around.some(other => kinds(other) !== kinds(found))) continue
    const sizes = flood(cuts).filter(size => size > 20)
    assert.equal(sizes.length, found.reduce((sum, [n]) => sum + n, 0), JSON.stringify(cuts))
    checked++
    if (found.length > 1) split++
  }
  assert.ok(checked > 90 && split > 20, `${checked} sheets, ${split} split`)
})

test('thin spots agree with the true distances between random shapes', () => {
  let thin = 0, fine = 0
  for (let i = 0; i < 500 && thin + fine < 160; i++) {
    const turn = random() * 2 * Math.PI, sizes = [7 + random() * 14, 7 + random() * 14].map(Math.round)
    const x = 70 + random() * 110, y = 8 + random() * (x - 16), far = sizes[0] + sizes[1] + random() * 9 - 4
    const cuts = [[x, y], [x + far * Math.cos(turn), y + far * Math.sin(turn)]].map(([u, v], k) =>
      [Math.floor(random() * shapes.length), Math.round(u * 2) / 2, Math.round(v * 2) / 2, sizes[k], Math.round(random() * 360)])
    // All their images on the opened sheet that can be near.
    const images = cuts.map(imagesOf)
    let gap = Infinity, clear = true
    images.forEach(([own, ...others], k) => {
      if (own.some(([x, y]) => x > side || y < 0 || y > x || Math.hypot(x, y) < 40)) clear = false
      for (const other of others) gap = Math.min(gap, apart(own, other))
      for (const more of images.slice(k + 1)) for (const other of more) gap = Math.min(gap, apart(own, other))
      gap = Math.min(gap, side - Math.max(...own.map(p => p[0])))
    })
    // The grid has half a unit to a cell, so leave the limit itself out.
    if (!clear || gap < .75 || Math.abs(gap - least) < .6) continue
    const [found] = necks(snip(blank(), { cuts })!.rows)
    assert.equal(!!found, gap < least, gap + JSON.stringify(cuts))
    if (!found) fine++
    else {
      thin++
      assert.ok(Math.abs(found.width - gap) <= 1, `${found.width} ${gap}` + JSON.stringify(cuts))
    }
  }
  assert.ok(thin > 40 && fine > 40, `${thin} thin, ${fine} fine`)
})

test('a design read back from text cuts exactly the same paper', () => {
  for (let i = 0; i < 12; i++) {
    const steps: Step[] = []
    let rows: Rows = blank()
    for (const c of scatter(14)) {
      const first = snip(rows, { cuts: [c] })
      const step = first && first.found[1]?.area > whole / 100 && i % 2 ? { cuts: [c], keep: 1 } : { cuts: [c] }
      const next = snip(rows, step)
      if (!next) continue
      steps.push(step)
      rows = next.rows
    }
    assert.deepEqual(play(JSON.parse(JSON.stringify(steps))), rows)
  }
  // Drafts are stored as cuts. If this number changes, the paper of every
  // stored draft changes with it.
  const all = shapes.map((_, i) => [i, 40 + 26 * i, 8 * i, 15, 17 * i])
  const rows = cut(...all)
  let sum = 0
  for (const row of rows) for (const x of row) sum = (sum * 31 + x * 64) % 1000000007
  assert.equal(sum, 821244077)
})

test('the picture follows the worked out paper', () => {
  for (let i = 0; i < 25; i++) {
    const step = snip(blank(), { cuts: scatter(6) })
    if (!step) continue
    // Outlines and holes turn opposite ways, so the sum is the paper.
    let drawn = 0
    for (const loop of outline(step.rows)) loop.forEach(([x, y], k) => {
      const [u, v] = loop[(k + 1) % loop.length]
      drawn += (x * v - u * y) / 2
    })
    assert.ok(Math.abs(drawn - step.area) < 12, `${drawn} ${step.area}`)
  }
  const xs = outline(blank(), 1).flat()
  assert.equal(Math.min(...xs.map((p: number[]) => p[1])), -1)
  assert.ok(Math.abs(Math.max(...xs.map((p: number[]) => p[1] - p[0])) - Math.SQRT2) < .3)
})
