import { problem } from '../mini/fold/work.js'
import { biggest, smallest } from './cut-draft.js'
import { shapes, side } from './cut-sheet.js'
import { validVerse } from './cut-verses.js'

// The seal is ceremonial. Anyone with the fragment can read all four strings.
// V1: version, paper, mode, geometry, then UTF-8 JSON [text, name, verse].
// Encode only those fields, never the local draft or its editing history.
const prefix = '#cut-letter='
const maxHash = 4096
const maxCuts = 160

function check(ok) {
  if (!ok) throw Error('窗花或祝福的内容有误。')
}

function checkCount(n) {
  if (n > maxCuts) throw RangeError('剪口超过 160 刀，请改发图片。')
  check(n > 0)
}

const integer = (n, max) => Number.isInteger(n) && n >= 0 && n <= max
const half = (n, max) => Number.isFinite(n) && integer(n * 2, max * 2)
const invalid = /[\x00-\x08\x0b-\x1f\x7f-\x9f\ud800-\udfff]/u

function geometry(data) {
  check(integer(data.paper, 1))
  if (data.kind === 'fixed') {
    check(Array.isArray(data.cuts) && data.cuts.length === 6 && data.cuts.some(Boolean))
    for (const blade of data.cuts) check(integer(blade, 3))
    return [1, data.paper, 0, ...data.cuts]
  }

  check(data.kind === 'free' && integer(data.shadow, 2) && Array.isArray(data.steps))
  checkCount(data.steps.length)
  const bytes = [1, data.paper, 1, data.shadow, data.steps.length]
  let total = 0
  for (const step of data.steps) {
    check(integer(step?.keep, 99) && Array.isArray(step.cuts) && step.cuts.length)
    total += step.cuts.length
    checkCount(total)
    bytes.push(step.keep, step.cuts.length)
    for (const cut of step.cuts) {
      check(Array.isArray(cut) && cut.length === 5)
      const [shape, x, y, size, turn] = cut
      check(integer(shape, shapes.length - 1) && half(x, side) && half(y, x) &&
        half(size, biggest) && size >= smallest && integer(turn, 360))
      // Five bytes per cut. The shape byte also holds the ninth bit of
      // each coordinate (in half units) and the turn (in whole degrees).
      const tag = shape * 8 + (x >= 128 ? 4 : 0) + (y >= 128 ? 2 : 0) + (turn >= 256 ? 1 : 0)
      bytes.push(tag, x * 2 & 255, y * 2 & 255, size * 2, turn & 255)
    }
  }
  return bytes
}

export function encodeLetter(data) {
  check(data && typeof data === 'object')
  const { text, name, verse } = data
  check(typeof text === 'string' && text.length <= 160 && !invalid.test(text) && !problem(text))
  check(typeof name === 'string' && name.length <= 20 && !invalid.test(name) && !/[\t\n]/.test(name))
  check(validVerse(verse))
  for (const line of verse) check(typeof line === 'string' && !invalid.test(line))
  const words = new TextEncoder().encode(JSON.stringify([text, name, verse]))
  const value = btoa(String.fromCharCode(...geometry(data), ...words))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  if (prefix.length + value.length > maxHash) throw RangeError('链接太长，请改发图片。')
  return prefix + value
}

// Bound the amount of work before the reader replays any cuts. The reader
// checks the actual paper, including whether each chosen piece exists.
function unpack(bytes) {
  const [version, paper, mode] = bytes
  check(version === 1)
  if (mode === 0) return { pattern: { kind: 'fixed', paper, cuts: Array.from(bytes.subarray(3, 9)) }, at: 9 }
  check(mode === 1)
  const shadow = bytes[3], length = bytes[4], steps = []
  checkCount(length)
  let at = 5, total = 0
  for (let i = 0; i < length; i++) {
    const keep = bytes[at++], n = bytes[at++], cuts = []
    check(n && at + n * 5 <= bytes.length)
    total += n
    checkCount(total)
    for (let j = 0; j < n; j++) {
      const tag = bytes[at++]
      const x = bytes[at++] + (tag & 4 ? 256 : 0)
      const y = bytes[at++] + (tag & 2 ? 256 : 0)
      const size = bytes[at++], turn = bytes[at++] + (tag & 1 ? 256 : 0)
      cuts.push([tag >> 3, x / 2, y / 2, size / 2, turn])
    }
    steps.push({ keep, cuts })
  }
  return { pattern: { kind: 'free', paper, shadow, steps }, at }
}

// What a chat can add to the end of a link: the marks around it in a sentence,
// or its own parameters, such as '&from=singlemessage&isappinstalled=0'.
const added = /^(?:[\p{P}> ]*|(?:[?&][a-z_]+=[^&#\s]*)+)$/u

export function decodeLetter(hash) {
  if (typeof hash !== 'string' || hash.length > maxHash) return null
  const [, link, rest] = /^(#cut-letter=[\w-]+)(.*)$/.exec(hash) || []
  if (!link) return null
  try {
    check(added.test(decodeURIComponent(rest)))
    const value = link.slice(prefix.length)
    const bytes = Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
    const { pattern, at } = unpack(bytes)
    const words = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(at)))
    check(Array.isArray(words) && words.length === 3)
    const letter = { ...pattern, text: words[0], name: words[1], verse: words[2] }
    // Reuse all the writer's bounds and reject ambiguous or padded encodings.
    return encodeLetter(letter) === link ? letter : null
  } catch {
    return null
  }
}
