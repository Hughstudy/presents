// The window flower on the front page is one editable step in 随心剪.
// The centre and the border each use their own band of the folded eighth.
// Each pair leaves space for a new petal at the keyboard's starting point.
// Safe combinations are checked in tests, avoiding a search on page load.
import { decoration, drawSheet, papers } from './cut-paper.js'
import { blank, outline, shapes, snip } from './cut-sheet.js'

const [petal, crescent, diamond, dot, drop, heart] = shapes.keys()
const centers = [
  [
    [dot, 0, 0, 11, 0], [drop, 56, 0, 32, 0], [drop, 39.5, 39.5, 32, 45],
    [dot, 82, 34, 9, 0],
  ],
  [
    [diamond, 0, 0, 12, 0], [petal, 53, 0, 32, 0], [heart, 48, 48, 25, 45],
    [dot, 20, 20, 7, 0], [drop, 69, 25, 10, 17],
  ],
  [
    [dot, 0, 0, 9, 0], [drop, 54, 22.5, 28, 23], [petal, 78, 0, 11, 0],
    [dot, 55, 55, 6, 0],
  ],
  [
    [petal, 31, 0, 15, 0], [petal, 22, 22, 15, 45], [drop, 61, 25, 22, 24],
    [dot, 72, 0, 9, 0], [dot, 51, 51, 9, 0],
  ],
]
const rims = [
  [
    [heart, 185, 185, 60, 45], [petal, 200, 80, 29, 11], [dot, 200, 23, 12, 0],
    [dot, 200, 120, 9, 0], [drop, 147, 0, 42, 0], [petal, 104, 104, 38, 45],
    [drop, 152, 70, 13, 3], [petal, 101, 43, 13, 115], [dot, 171, 119, 13, 0],
    [petal, 138, 94, 18, 45], [dot, 171, 41, 8, 0], [dot, 123, 25, 7, 0],
  ],
  [
    [dot, 200, 194, 56, 0], [dot, 200, 110, 21, 0], [dot, 200, 67, 17, 0],
    [petal, 200, 0, 24, 0], [heart, 136, 0, 39, 0], [heart, 97, 97, 39, 45],
    [petal, 161, 68, 16, 15], [petal, 101, 43, 13, 112], [dot, 180, 36, 10, 0],
    [drop, 155, 95, 15, 15], [dot, 140, 140, 12, 0], [dot, 166, 132, 8, 0],
  ],
  [
    [diamond, 200, 200, 60, 45], [diamond, 200, 100, 42, 0], [petal, 200, 148, 20, 0],
    [petal, 200, 40, 20, 0], [petal, 144, 0, 45, 0], [drop, 102, 102, 38, 45],
    [crescent, 110, 47, 25, 112], [drop, 163, 126, 17, 18], [dot, 148, 148, 7, 0],
    [dot, 158, 40, 10, 0], [dot, 158, 64, 8, 0], [drop, 136, 84, 12, 35],
    [dot, 181, 70, 7, 0],
  ],
  [
    [petal, 200, 200, 25, 45], [petal, 200, 148, 31, 0], [petal, 200, 95, 31, 0],
    [petal, 200, 42, 31, 0], [dot, 200, 174, 6, 0], [dot, 200, 121, 6, 0],
    [dot, 200, 68, 6, 0], [dot, 200, 15, 6, 0], [dot, 165, 0, 22, 0],
    [heart, 109, 109, 46, 45], [drop, 156, 69, 14, 16], [drop, 102, 43, 12, 117],
    [dot, 156, 156, 10, 0], [crescent, 136, 0, 40, 90], [petal, 165, 119, 14, 295],
    [dot, 100, 15, 7, 0],
  ],
]

const blooms = centers.flatMap(center => rims.map(rim => [...center, ...rim]))

// Only moving frames use this budget. Both stills and exports keep their
// full resolution even on a phone with a high device pixel ratio.
export const turnLimit = () => matchMedia('(max-width: 480px)').matches ? 392 : 560

// Goes to the desk with a flower and a couplet. No cuts mean fresh paper,
// whereas a direct visit to the desk can restore the local draft. The history
// entry keeps both, in case the desk only arrives after a reload.
let lead = 0
export function carryBloom(cuts, verse, landing = 0) {
  lead = landing
  history.pushState({ bloom: { cuts, verse } }, '', '#cut-free')
}

export function takeBloom() {
  const bloom = history.state?.bloom
  if (bloom) history.replaceState(null, '')
  return bloom && { ...bloom, lead }
}

/**
 * @param {number[][]} [previousCuts]
 * @param {() => number} [random]
 * @returns {number[][]}
 */
export function randomBloom(previousCuts, random = Math.random) {
  // Skip the last design even if the caller reloaded it from another page.
  const last = previousCuts && JSON.stringify(previousCuts)
  const choices = last ? blooms.filter(cuts => JSON.stringify(cuts) !== last) : blooms
  return choices[Math.floor(random() * choices.length)].map(cut => cut.slice())
}

/**
 * Use the editor's paper and shadows at the same resolution.
 * @param {number[][]} cuts
 * @param {HTMLCanvasElement} canvas
 */
export function drawBloom(cuts, canvas) {
  const c = canvas.getContext('2d', { willReadFrequently: true })
  if (!c) return false
  const grain = decoration(document.createElement('canvas'), false)
  const texture = grain && c.createPattern(grain, 'repeat')
  const loops = outline(cuts.length ? snip(blank(), { cuts }).rows : blank())
  function trace(ctx) {
    ctx.beginPath()
    for (const loop of loops) {
      loop.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
      ctx.closePath()
    }
  }
  c.setTransform(canvas.width / 280, 0, 0, canvas.height / 280, 0, 0)
  c.clearRect(0, 0, 280, 280)
  drawSheet(c, trace, papers[0], texture, 3)
  return true
}
