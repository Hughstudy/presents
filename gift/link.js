import { byCode, byKind } from './stories.js'
// This format is readable by anyone who gets the URL. Never place the tuple
// in page metadata, request parameters, a log or persisted storage. The only
// fields allowed in the page title are the sender's and recipient's names
// (see coverTitle). The sender's name is optional so that older links keep opening.
//
// #g2= is the cover's one-letter code, then to, from, memory, body, hook and
// meta joined by tabs, as UTF-16LE bytes in unpadded base64url. Chinese text
// takes two bytes a character there instead of three in UTF-8 JSON.
// #gift1= (UTF-8 JSON [kind, to, from, memory, body]) is still read.
const prefix = '#g2='
const legacy = '#gift1='
export const limits = { to: 8, from: 8, memory: 60, body: 96, hook: 24 }
const fields = Object.keys(limits)
// MMDD and a time-of-day digit from when it was wrapped, then r for a letter written back.
const metaPattern = /^(\d{4}[0-3])?r?$/

/** @typedef {{ kind: string, to: string, from: string, memory: string, body: string, hook: string, meta: string }} Gift */
/** @returns {Gift} */
function checked(tuple) {
  if (!Array.isArray(tuple) || tuple.length !== 7 || !byKind.has(tuple[0])) throw Error('format')
  const gift = /** @type {Gift} */ ({ kind: tuple[0] })
  fields.forEach((field, index) => {
    const value = tuple[index + 1]
    if (typeof value !== 'string' || value.length > limits[field]) throw Error('length')
    if (/[\u0000-\u0009\u000b-\u001f\u007f\ud800-\udfff]/u.test(value)) throw Error('text')
    if (field !== 'memory' && field !== 'body' && value.includes('\n')) throw Error('name')
    if (value.split('\n').length > 6) throw Error('lines')
    gift[field] = value.trim()
  })
  const meta = tuple[6]
  if (typeof meta !== 'string' || !metaPattern.test(meta)) throw Error('meta')
  gift.meta = meta
  if (!gift.memory) throw Error('empty')
  return gift
}

function encode(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}
function decode(encoded) {
  if (!/^[\w-]+$/.test(encoded)) throw Error('chars')
  const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'))
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0))
  if (encode(bytes) !== encoded) throw Error('canonical')
  return bytes
}

export function encodeGift(gift) {
  const tuple = [gift.kind, ...fields.map((key) => gift[key] ?? ''), gift.meta ?? '']
  checked(tuple)
  tuple[0] = byKind.get(gift.kind).code
  const text = tuple.join('\t')
  const bytes = new Uint8Array(text.length * 2)
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i)
    bytes[2 * i] = unit & 255
    bytes[2 * i + 1] = unit >> 8
  }
  return prefix + encode(bytes)
}

function decodeCurrent(hash) {
  const bytes = decode(hash.slice(prefix.length))
  if (bytes.length % 2) throw Error('odd')
  let text = ''
  for (let i = 0; i < bytes.length; i += 2) text += String.fromCharCode(bytes[i] | (bytes[i + 1] << 8))
  const tuple = text.split('\t')
  if (tuple.length !== 7 || !byCode.has(tuple[0])) throw Error('format')
  tuple[0] = byCode.get(tuple[0]).kind
  const gift = checked(tuple)
  // Only one spelling of each letter is accepted.
  if (encodeGift(gift) !== hash) throw Error('canonical')
  return gift
}

function decodeLegacy(hash) {
  const tuple = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(decode(hash.slice(legacy.length))))
  if (!Array.isArray(tuple) || tuple.length !== 5) throw Error('format')
  return checked([...tuple, '', ''])
}

export function decodeGift(hash) {
  if (typeof hash !== 'string' || hash.length > 1024) return null
  try {
    if (hash.startsWith(prefix)) return decodeCurrent(hash)
    if (hash.startsWith(legacy)) return decodeLegacy(hash)
  } catch {
    /* any damaged link reads as not found */
  }
  return null
}

export function linkFor(gift, base) {
  const url = new URL(base)
  url.username = url.password = url.search = ''
  url.hash = encodeGift(gift)
  return url.href
}
