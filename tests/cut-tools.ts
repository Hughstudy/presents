import { expect, type Page } from '@playwright/test'
import { randomBloom } from '../gift/cut-bloom.js'
import { place } from '../gift/cut-sheet.js'
import order from '../gift/ink.js'

// The desk fetches the brush face while there is a connection. From then on
// it needs nothing more, even for a character never used before.
export const faceArrived = (page: Page) => page.waitForFunction(all =>
  Array.from(document.fonts).filter(face => /Ink/.test(face.family)).length === all, order.length)

// A whole letter, and the opened flower in the window with this letter already
// written for it.
export const letter = {
  kind: 'free', paper: 0, shadow: 0, steps: [{ cuts: randomBloom(undefined, () => .37), keep: 0 }],
  text: '外婆，今年不能回家过年了。\n等天暖一点我就回来看你。', name: '小满', verse: ['灯火照归路', '春风到我家'],
}
// A busy phone tells only later that a dialog has been closed.
export const closeLate = (page: Page) => page.addInitScript(() => addEventListener('close', event => {
  if (!event.isTrusted) return
  event.stopImmediatePropagation()
  setTimeout(() => event.target!.dispatchEvent(new Event('close')), 600)
}, true))
//   times   how often the same cuts are made
export async function flower(page: Page, { shadow = 0, signature = letter.name, times = 1 } = {}) {
  const { paper, text, verse } = letter, [{ cuts, keep }] = letter.steps
  const steps = [{ cuts: Array(times).fill(cuts).flat(), keep }]
  await page.addInitScript(draft => localStorage.setItem('suisui:cut-free:v1', draft),
    JSON.stringify({ v: 1, paper, shadow, open: true, verse, text, name: signature, steps }))
  await page.goto('./#cut-free')
  await expect(page.locator('#write')).toBeVisible()
}

// True distances between outlines, for checks that must not share the grid
// of the code they check.

// A cut and those of its images on the opened sheet that can be near it.
export function imagesOf(cut: number[]) {
  const own = place(cut), low = own.map(([x, y]) => [x, -y])
  return [own, low, own.map(([x, y]) => [y, x]), low.map(([x, y]) => [y, x])]
}

// Distance between two outlines, or 0 if they touch.
export function apart(one: number[][], two: number[][]) {
  // Boxes that are far from each other need no closer look.
  const [a, b] = [one, two].map(list => [0, 1].map(d => list.map(p => p[d])).map(n => [Math.min(...n), Math.max(...n)]))
  const space = Math.max(...[0, 1].map(d => Math.max(a[d][0] - b[d][1], b[d][0] - a[d][1])))
  if (space > 8) return space
  let least = Infinity
  for (const [a, b] of [[one, two], [two, one]]) for (const [x, y] of a) {
    let odd = false
    b.forEach(([u, v], i) => {
      const [p, q] = b[(i + 1) % b.length], dx = p - u, dy = q - v
      const t = Math.max(0, Math.min(1, ((x - u) * dx + (y - v) * dy) / (dx * dx + dy * dy)))
      least = Math.min(least, Math.hypot(u + t * dx - x, v + t * dy - y))
      if (v > y !== q > y && x < dx * (y - v) / dy + u) odd = !odd
    })
    if (odd) return 0
  }
  return least
}
