// The brush face of the letter, cut into files by scripts/font.mjs. Every
// phone fetches all of them in the same order, so the requests say nothing
// about the words. Characters for letters home come first, and a letter
// waits only until its own are there.
import order from './ink.js'

const files = import.meta.glob('./ink/*.woff2', { eager: true, query: '?url', import: 'default' })
const [labels, ...queue] = order.map((characters, i) => ({
  characters, url: i ? files[`./ink/${i - 1}.woff2`] : import.meta.env.BASE_URL + 'brush.woff2',
}))
const missing = new Set(order.join(''))
const waiting = new Set()

// Whether all these words can be drawn in the brush face now.
export const lettered = words => ![...words].some(char => missing.has(char))

// Resolves when they can. A caller that keeps somebody waiting sets a limit.
export function lettering(words, patience) {
  wholeFace()
  return new Promise(done => {
    const check = () => {
      if (!lettered(words)) return
      waiting.delete(check)
      done()
    }
    waiting.add(check)
    check()
    if (patience) setTimeout(done, patience)
  })
}

let begun
export function wholeFace() {
  if (begun) return
  begun = true
  const next = async () => { while (queue.length) await fetchFace(queue.shift()) }
  // The labels on the page use the first file too, as Brush. When that has
  // arrived, the letter gets it from the browser's cache.
  document.fonts.load('1em Brush').catch(() => {}).then(() => fetchFace(labels)).then(next)
  for (let i = 0; i < 3; i++) next()
}

// The page's text must not start a download either, so the document gets a
// face only when it has arrived. A browser never asks again for a face that
// failed. Each try is a new one, and the next waits twice as long or until
// the connection returns.
async function fetchFace({ characters, url }) {
  const unicodeRange = Array.from(characters, char => 'U+' + char.codePointAt(0).toString(16)).join()
  for (let wait = 1000; ; wait *= 2) {
    try {
      document.fonts.add(await new FontFace('Ink', `url(${url})`, { unicodeRange }).load())
      break
    } catch {
      await new Promise(again => {
        const go = () => {
          clearTimeout(timer)
          window.removeEventListener('online', go)
          again()
        }
        const timer = setTimeout(go, wait)
        window.addEventListener('online', go)
      })
    }
  }
  for (const char of characters) missing.delete(char)
  for (const check of waiting) check()
}
