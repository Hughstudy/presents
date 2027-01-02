import { decoration, drawPaper, drawSheet, papers } from './cut-paper.js'
import { printGift } from './cut-print.js'
import { blank, outline, snip } from './cut-sheet.js'
import { printShadow, shadows } from './cut-window.js'

export function giftDescription({ kind, paper, verse, name, shadow, text }) {
  return papers[paper].name + '窗花，宣纸上竖题' + verse.join('，') +
    (name ? '，印章' + name : '') + (kind === 'free' ? '，窗影' + shadows[shadow].name : '') + '，' + text
}

// Everything that is written by hand on the letter.
export const wordsOf = ({ text, name, verse }) => text + name + verse.join('')

// The decoder checked the values. Replay also checks that every step cut
// actual paper and that the piece the maker kept was still available.
// The desk draws the same flower again and again, so the last one is kept.
let last
function replay(steps) {
  const key = JSON.stringify(steps)
  if (last?.key === key) return last.trace
  let rows = blank()
  for (const step of steps) {
    const next = snip(rows, step)
    if (!next) throw Error('无法还原这朵窗花。')
    rows = next.rows
  }
  const loops = outline(rows)
  const trace = c => {
    c.beginPath()
    for (const loop of loops) {
      loop.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y))
      c.closePath()
    }
  }
  last = { key, trace }
  return trace
}

export function reprint(data) {
  const free = data.kind === 'free'
  const trace = free && replay(data.steps)
  const shade = (c, w, h, scale) => {
    if (free) printShadow(c, w, h, scale, shadows[data.shadow])
  }
  return printGift(data.text, data.name, data.verse, shade, c => {
    const grain = decoration(document.createElement('canvas'), !free)
    const texture = grain && c.createPattern(grain, 'repeat')
    if (free) drawSheet(c, trace, papers[data.paper], texture, 3, null, 1.15)
    else drawPaper(c, data.cuts, papers[data.paper], texture, 3, 0)
  })
}
