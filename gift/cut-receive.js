import './cut.css'
import { decodeLetter } from './cut-letter.js'
import { lettering } from './cut-ink.js'
import { encodePrint } from './cut-print.js'
import { broken, receive } from './cut-envelope.js'
import { giftDescription, reprint } from './cut-reprint.js'

document.title = '给你的一封信 · 岁岁有你'
document.querySelector('meta[name=theme-color]').content = '#f4e8d1'
document.body.classList.add('reading-mail')
const root = document.getElementById('root')
root.className = 'mail'
const letter = decodeLetter(location.hash)
if (!letter) root.innerHTML = broken
else {
  // Draw the letter while its envelope still lies there. Tearing the strip
  // then has nothing to wait for. The words stay out of the page until then.
  // On a stalled connection the device's own face has to do. If the brush
  // face arrives later, the next opening shows it.
  const words = letter.text + letter.name + letter.verse.join('')
  let print
  const draw = () => {
    const mine = print = encodePrint(reprint(letter))
      .then(blob => ({ src: URL.createObjectURL(blob), alt: giftDescription(letter) }))
    mine.catch(() => { if (print === mine) print = null })
    return mine
  }
  lettering(words).then(draw).catch(() => {})
  receive(root, letter.name, () => print || lettering(words, 4000).then(() => print || draw()))
}
