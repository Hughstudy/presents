import './cut.css'
import './cut-note.css'
import { decodeLetter } from './cut-letter.js'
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
  const ready = Promise.allSettled([
    document.fonts?.load('35px Brush', '春'),
    document.fonts?.load('28px Ink', '祝福A'),
  ])
  receive(root, letter.name, async () => {
    await ready
    const page = reprint(letter)
    const blob = await encodePrint(page)
    return { src: URL.createObjectURL(blob), alt: giftDescription(letter) }
  })
}
