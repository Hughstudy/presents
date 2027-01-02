// The brush face of the letter, cut into small pieces by scripts/font.mjs.
// A phone fetches only the pieces with the characters it has to draw. The
// words themselves never leave it.
import './ink.css'

const pieces = () => [...document.fonts || []].filter(face => /Ink/.test(face.family))

// Every character belongs to one piece at most. Ask that piece itself whether
// it is there: WebKit's fonts.check() can say yes while it is still loading.
const ranges = new WeakMap()
function holds(piece, code) {
  if (!ranges.has(piece)) {
    ranges.set(piece, piece.unicodeRange.split(',')
      .map(range => range.trim().slice(2).split('-').map(n => parseInt(n, 16))))
  }
  return ranges.get(piece).some(([from, to = from]) => code >= from && code <= to)
}
function needed(words) {
  const codes = [...new Set(words)].map(char => char.codePointAt(0))
  return pieces().filter(piece => codes.some(code => holds(piece, code)))
}

// Whether all these words can be drawn in the brush face now.
export const lettered = words => needed(words).every(piece => piece.status === 'loaded')

// Resolves when they can, or when a piece got lost. A caller that keeps
// somebody waiting sets a limit, for a connection that has stalled.
export function lettering(words, patience) {
  const arrived = Promise.allSettled(needed(words).map(piece => piece.load()))
  return patience ? Promise.race([arrived, new Promise(done => setTimeout(done, patience))]) : arrived
}

// Writing also works offline, so the desk fetches the rest of the face while
// there is a connection. Common characters go first. Two at a time leave
// room for the pieces that are needed now. A browser never asks twice for a
// piece that failed, so stop there and leave the others for when they are needed.
let begun
export function wholeFace() {
  if (begun) return
  begun = true
  const rest = pieces()
  const next = () => rest.shift()?.load().then(next, () => {})
  next()
  next()
}
