import test from 'node:test'
import assert from 'node:assert/strict'
import { hinge, sites } from '../gift/cut-paper.js'

function near(actual: number[], expected: number[]) {
  actual.forEach((n, i) => assert.ok(Math.abs(n - expected[i]) < 1e-8, `${actual} ≠ ${expected}`))
}

test('each paper turn pins its whole crease and lands on the reflected eighth', () => {
  const creases = [[130, 130], [0, 180], [150, 0]]
  const ends = [[70, 180], [-180, 70], [180, -70]]
  for (const [step, axis] of creases.entries()) {
    for (const shadow of [false, true]) {
      function turn([x, y]: number[], t: number) {
        const [a, b, c, d, e, f] = hinge(step, t, shadow)
        return [a * x + c * y + e, b * x + d * y + f]
      }
      for (let i = 0; i <= 40; i++) {
        near(turn([0, 0], i / 40), [0, 0])
        near(turn(axis, i / 40), axis)
      }
      near(turn([180, 70], 0), [180, 70])
      near(turn([180, 70], 1), ends[step])
    }
  }
})

test('cut marks stay separate even on the smallest folded sheet', () => {
  assert.equal(sites.length, 6)
  for (const [i, p] of sites.entries()) {
    for (const q of sites.slice(i + 1)) {
      assert.ok(Math.hypot(p.left - q.left, p.top - q.top) > 23)
    }
  }
})
