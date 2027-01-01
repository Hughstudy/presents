import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBloom } from '../gift/cut-bloom.js'
import { blank, difference, necks, parts, shapes, side, snip, whole } from '../gift/cut-sheet.js'

// One draw in the middle of each of the four centres × four borders.
const choices = Array.from({ length: 16 }, (_, i) => () => (i + .5) / 16)

test('every opening flower fits a saved cut group and leaves room for a first petal', () => {
  const seen = new Set()
  for (const draw of choices) {
    const cuts = randomBloom(undefined, draw)
    const label = JSON.stringify(cuts)
    seen.add(label)
    for (const [shape, x, y, size, turn] of cuts) {
      assert.ok(shapes[shape] && 0 <= y && y <= x && x <= side, label)
      assert.ok(5 <= size && size <= 60 && turn >= 0 && turn <= 360, label)
      assert.ok([x, y, size, turn].every(n => Number.isInteger(n * 2)), label)
    }
    const flower = snip(blank(), { cuts })!
    assert.equal(flower.pieces, 1, label)
    assert.equal(flower.fallen.length, 0, label)
    assert.deepEqual(necks(flower.rows), [], label)
    assert.ok(flower.area > whole * .45 && flower.area < whole * .65, label)
    const openings = parts(difference(blank(), flower.rows))
    assert.equal(openings.length, cuts.length, label)
    assert.ok(openings.filter(gap => gap.edge).length >= 3, label)

    // Enter puts the first petal here, leaning towards the free edge.
    const edited = snip(flower.rows, { cuts: [[0, 130, 50, 18, 21]] })!
    assert.equal(edited.pieces, 1, label)
    assert.equal(edited.fallen.length, 0, label)
    assert.deepEqual(necks(edited.rows), [], label)
  }
  assert.equal(seen.size, choices.length)
})

test('changing the flower skips the previous design and editing never changes the originals', () => {
  for (const draw of choices) {
    const cuts = randomBloom(undefined, draw)
    const restored = structuredClone(cuts)
    for (const next of choices) assert.notDeepEqual(randomBloom(restored, next), restored)
    cuts[0][3] += 1
    assert.deepEqual(randomBloom(undefined, draw), restored)
  }
})
