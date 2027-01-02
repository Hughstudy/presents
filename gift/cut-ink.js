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

// Resolves when every face is there. What is only drawn ahead of time waits
// for that. A phone that stops to draw reads more slowly, and would show when
// it had the characters of a letter.
let all
export function wholeFace() {
  return all ||= Promise.all([read(pack, rest), labelFace()])
}

// The labels on the page use the first file too, as Brush. When that has
// arrived, the letter gets it from the browser's cache. It goes past a
// request that failed or hangs.
async function labelFace() {
  const cache = await Promise.race([
    document.fonts.load('1em Brush').then(() => 'default', () => 'reload'),
    new Promise(done => setTimeout(done, 8000, 'reload')),
  ])
  await read(import.meta.env.BASE_URL + 'brush.woff2', [labels], cache)
}

// Uses each face of a file as soon as it is there. If the file gets lost, or
// nothing comes for a while, the next try goes on after the last whole face.
// It also goes past the browser's cache, which can hold on to a failure.
async function read(url, faces, cache = 'default') {
  let at = 0, wait = 1000
  for (;;) {
    const request = new AbortController()
    let alarm
    const listen = () => {
      clearTimeout(alarm)
      alarm = setTimeout(() => request.abort(), wait * 8)
    }
    listen()
    try {
      const response = await fetch(url, {
        signal: request.signal, cache, headers: at ? { Range: `bytes=${at}-` } : {},
      })
      if (!response.ok) throw Error(response.statusText)
      // A server may ignore the range, or start earlier than asked.
      const start = response.status === 206 ? parseInt(response.headers.get('Content-Range').slice('bytes '.length)) : 0
      if (!(start <= at)) throw Error('The wrong part of the file')
      let skip = at - start, bytes = new Uint8Array()
      for await (const part of parts(response)) {
        listen()
        const longer = new Uint8Array(bytes.length + part.length)
        longer.set(bytes)
        longer.set(part, bytes.length)
        bytes = longer.subarray(skip)
        skip = Math.max(0, skip - longer.length)
        while (faces.length && bytes.length > 11) {
          const size = sizeOf(bytes)
          if (bytes.length < size) break
          await use(faces[0], bytes.slice(0, size))
          faces.shift()
          at += size
          bytes = bytes.subarray(size)
          // Only a face that works is progress.
          wait = 1000
        }
      }
    } catch {
      // The next try follows below.
    }
    clearTimeout(alarm)
    if (!faces.length) return
    request.abort()
    cache = 'reload'
    wait = await pause(wait)
  }
}

// Some browsers hand over a file only as a whole.
async function* parts(response) {
  const stream = response.body?.getReader?.()
  if (!stream) return yield new Uint8Array(await response.arrayBuffer())
  for (;;) {
    const { done, value } = await stream.read()
    if (done) return
    yield value
  }
}

// A woff2 file says how long it is. Anything else, such as the login page of
// a hotel's network, is no face.
function sizeOf(bytes) {
  const head = new DataView(bytes.buffer, bytes.byteOffset), size = head.getUint32(8)
  if (head.getUint32(0) !== 0x774f4632 || size < 100 || size > 200_000) throw Error('Not a face')
  return size
}

// Every wait is twice as long as the last one. After four minutes only a
// connection that returns starts another try. It also ends a wait early.
const pause = wait => new Promise(done => {
  const go = next => {
    clearTimeout(timer)
    window.removeEventListener('online', back)
    done(next)
  }
  const back = () => go(1000)
  const timer = wait < 200_000 && setTimeout(go, wait, 2 * wait)
  window.addEventListener('online', back)
})

// The page's text must not start a download either, so the document gets a
// face only when it has arrived.
async function use(characters, bytes) {
  const unicodeRange = Array.from(characters, char => 'U+' + char.codePointAt(0).toString(16)).join()
  document.fonts.add(await new FontFace('Ink', bytes, { unicodeRange }).load())
  for (const char of characters) missing.delete(char)
  for (const check of waiting) check()
}
