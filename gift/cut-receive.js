import './cut.css'
import { decodeLetter } from './cut-letter.js'
import { lettered, lettering, wholeFace } from './cut-ink.js'
import { encodePrint } from './cut-print.js'
import { broken, receive } from './cut-envelope.js'
import { layDesk } from './cut-desk.js'
import { shadows } from './cut-window.js'
import { giftDescription, reprint, wordsOf } from './cut-reprint.js'

document.title = '给你的一封信 · 岁岁有你'
document.querySelector('meta[name=theme-color]').content = '#f2dfc3'
document.body.classList.add('reading-mail')
const root = document.getElementById('root')
root.className = 'mail'
const letter = decodeLetter(location.hash)
if (!letter) root.innerHTML = broken
else {
  // Draw the letter while its envelope still lies there. Tearing the strip
  // then has nothing to wait for. The words stay out of the page until then.
  const words = wordsOf(letter)
  let torn = false, brush, print
  const draw = () => {
    brush = lettered(words)
    const page = reprint(letter)
    const mine = print = encodePrint(page)
      .then(blob => ({ src: URL.createObjectURL(blob), alt: giftDescription(letter), page }))
    mine.catch(() => { if (print === mine) print = null })
    return mine
  }
  wholeFace().then(() => { if (!torn) return draw() }).catch(() => {})
  receive(root, letter, () => {
    torn = true
    // On a stalled connection the device's own face has to do. If the brush
    // face arrives later, the next opening draws the letter again. Drawing it
    // at once would hold up the one that is just unfolding.
    if (print && (brush || !lettered(words))) return print
    return lettering(words, 4000).then(draw)
  })
  // The letter is there first. Then the light comes up.
  const desk = layDesk(document.body, () => shadows[letter.shadow])
  requestAnimationFrame(() => setTimeout(desk.draw))
}
