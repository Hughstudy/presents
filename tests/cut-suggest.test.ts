import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, clearance, difference, necks, parts, place, shapes, side, snip } from '../gift/cut-sheet.js'
import { suggest } from '../gift/cut-suggest.js'
import { apart, imagesOf } from './cut-tools.ts'

const crescent = shapes.findIndex(s => s.name === '月牙')
function dice(seed: number) {
  return () => {
    seed = seed * 48271 % 2147483647
    return seed / 2147483647
  }
}
const starts: number[][][] = [
  [],
  [[3, 70, 0, 18, 0], [0, 120, 120, 26, 45]],
  [[5, 130, 60, 24, 20], [3, 200, 100, 16, 0], [1, 60, 30, 14, 0]],
]

// Between all openings of a group on the opened sheet, in their true shape.
function closest(group: number[][]) {
  let least = Infinity
  const images = group.map(imagesOf)
  images.forEach(([own, flat, slant], i) => {
    const [, x, y] = group[i]
    if (y) least = Math.min(least, apart(own, flat))
    if (x !== y) least = Math.min(least, apart(own, slant))
    for (const more of images.slice(i + 1)) for (const other of more) least = Math.min(least, apart(own, other))
  })
  return least
}

test('a crescent and its neighbour keep their distance', () => {
  for (const seed of [1701951533, 5, 99, 1234, 777777]) {
    const group = suggest(blank(), dice(seed))!
    assert.ok(closest(group) >= 5.9, closest(group) + JSON.stringify(group))
  }
})

// Spread over three tests, so that a failure names its starting paper.
for (const [which, cuts] of starts.entries()) {
  test(`random groups on ${['plain paper', 'cut folds', 'a busy middle'][which]} leave it whole, spaced and as strong as before`, () => {
    const rows = cuts.reduce((paper, cut) => snip(paper, { cuts: [cut] })!.rows, blank())
    const weak = necks(rows).length, seen = new Set()
    for (let i = 1; i <= 50; i++) {
      const group = suggest(rows, dice(7919 * i + which))
      if (!group) continue
      seen.add(JSON.stringify(group))
      const label = JSON.stringify(group)
      const after = snip(rows, { cuts: group })!
      assert.equal(after.fallen.length, 0, label)
      assert.equal(after.pieces, 1, label)
      assert.ok(necks(after.rows).length <= weak, label)
      // Every opening stays apart, from the maker's cuts and from the others.
      assert.ok(closest(group) >= 5.9, closest(group) + label)
      assert.equal(parts(difference(rows, after.rows)).length, group.length, label)
      const old = clearance(rows)
      for (const cut of group) {
        const [shape, x, y, size, turn] = cut
        assert.ok(cut.every((n: number) => Number.isInteger(n * 2)) && size >= 5 && x <= side && y <= x, label)
        for (const [u, v] of place(cut)) {
          if (v >= 0 && v <= u && u < side) assert.ok(old(u, v) >= 5.4, label)
        }
        if (shape === crescent && (y === 0 || x === y)) assert.equal(turn % 180, y ? 135 : 90, label)
      }
    }
    assert.ok(seen.size > 45, seen.size + ' different groups')
  })
}

test('paper without room gets no suggestion', () => {
  const full = Array.from({ length: 64 }, (_, i) => [3, 12 + i % 8 * 25, 12 + Math.floor(i / 8) * 25, 9, 0])
  assert.equal(suggest(snip(blank(), { cuts: full })!.rows, dice(3)), null)
})
