// The brush face of the letter, cut into small pieces by scripts/font.mjs.
// A phone fetches only the pieces with the characters it has to draw. The
// words themselves never leave it.
import './ink.css'

const styles = ['35px Brush', '28px Ink']
const arrived = new Set()

// Whether these words can already be drawn in the brush face. Keep our own
// record, because WebKit's fonts.check() can say yes to a face still loading.
export const lettered = words => [...words].every(char => arrived.has(char))

// Resolves when they can. On a stalled connection the device's own face has
// to do, so a caller that keeps somebody waiting sets a limit.
export function lettering(words, patience) {
  if (lettered(words)) return Promise.resolve()
  const pieces = Promise.all(styles.map(style => document.fonts?.load(style, words)))
    .then(() => { for (const char of words) arrived.add(char) }, () => {})
  return patience ? Promise.race([pieces, new Promise(done => setTimeout(done, patience))]) : pieces
}

// Writing also works offline, so the desk fetches the rest of the face while
// there is a connection. Common characters go first. Two at a time leave
// room for the pieces that are needed now. A browser never asks twice for a
// piece that failed, so stop there and leave the others for when they are needed.
let faces
export function wholeFace() {
  if (faces) return
  faces = [...document.fonts || []].filter(face => /Ink/.test(face.family))
  const next = () => faces.shift()?.load().then(next, () => {})
  next()
  next()
}
