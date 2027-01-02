// The brush face of the letter, made by scripts/font.mjs: small faces, one
// after the other in one file. Every phone reads all of it, so neither its
// requests nor their timing say anything about the words. Characters for
// letters home come first, and a letter waits only until its own are there.
import order from './ink.js'
import pack from './ink.bin?url'

const [labels, ...rest] = order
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
  // The labels on the page use the first file too, as Brush. When that has
  // arrived, the letter gets it from the browser's cache.
  document.fonts.load('1em Brush').catch(() => {})
    .then(() => read(import.meta.env.BASE_URL + 'brush.woff2', [labels]))
  read(pack, rest)
}

// Uses each face of a file as soon as it is there. If the file gets lost, or
// nothing comes for a while, the next try goes on after the last whole face.
// It also goes past the browser's cache, which can hold on to a failure.
async function read(url, faces) {
  let at = 0
  for (let wait = 1000; faces.length; wait *= 2) {
    const request = new AbortController()
    let alarm
    const listen = () => {
      clearTimeout(alarm)
      alarm = setTimeout(() => request.abort(), wait * 8)
    }
    listen()
    try {
      const response = await fetch(url, {
        signal: request.signal,
        cache: wait > 1000 ? 'reload' : 'default',
        headers: at ? { Range: `bytes=${at}-` } : {},
      })
      if (!response.ok) throw Error(response.statusText)
      // A server may ignore the range and start over.
      let skip = response.status === 206 ? 0 : at
      let bytes = new Uint8Array()
      const stream = response.body.getReader()
      for (;;) {
        const { done, value } = await stream.read()
        if (done) break
        wait = 1000
        listen()
        const longer = new Uint8Array(bytes.length + value.length)
        longer.set(bytes)
        longer.set(value, bytes.length)
        bytes = longer.subarray(skip)
        skip = Math.max(0, skip - longer.length)
        // A woff2 file says how long it is.
        while (bytes.length > 11) {
          const size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(8)
          if (bytes.length < size) break
          await use(faces[0], bytes.slice(0, size))
          faces.shift()
          at += size
          bytes = bytes.subarray(size)
        }
      }
    } catch {
      // The next try follows below.
    }
    clearTimeout(alarm)
    if (faces.length) await pause(wait)
  }
}

// Ends early when the connection returns.
const pause = ms => new Promise(done => {
  const go = () => {
    clearTimeout(timer)
    window.removeEventListener('online', go)
    done()
  }
  const timer = setTimeout(go, ms)
  window.addEventListener('online', go)
})

// The page's text must not start a download either, so the document gets a
// face only when it has arrived.
async function use(characters, bytes) {
  const unicodeRange = Array.from(characters, char => 'U+' + char.codePointAt(0).toString(16)).join()
  document.fonts.add(await new FontFace('Ink', bytes, { unicodeRange }).load())
  for (const char of characters) missing.delete(char)
  for (const check of waiting) check()
}
