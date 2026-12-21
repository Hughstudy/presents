import { byKind } from './stories.js'
// This format is readable by anyone who gets the URL. Never place the tuple
// in page metadata, request parameters, a log or persisted storage. The only
// field allowed in the page title is the sender's name (see coverTitle).
// The sender's name is optional here so that older links keep opening.
const prefix = '#gift1='
export const limits = { to: 8, from: 8, memory: 60, body: 96 }
const fields = Object.keys(limits)

function checked(tuple) {
  if (!Array.isArray(tuple) || tuple.length !== 5 || !byKind.has(tuple[0])) {
    throw Error('format')
  }
  const gift = { kind: tuple[0] }
  fields.forEach((field, index) => {
    const value = tuple[index + 1]
    if (typeof value !== 'string' || value.length > limits[field]) throw Error('length')
    if (/[\u0000-\u0009\u000b-\u001f\u007f\ud800-\udfff]/u.test(value)) throw Error('text')
    if (index < 2 && value.includes('\n')) throw Error('name')
    if (value.split('\n').length > 6) throw Error('lines')
    gift[field] = value.trim()
  })
  if (!gift.memory) throw Error('empty')
  return gift
}

function encode(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

export function encodeGift(gift) {
  const data = [gift.kind, ...fields.map((key) => gift[key])]
  checked(data)
  return prefix + encode(new TextEncoder().encode(JSON.stringify(data)))
}

export function decodeGift(hash) {
  if (typeof hash !== 'string' || !hash.startsWith(prefix) || hash.length > 1024) return null
  const encoded = hash.slice(prefix.length)
  if (!/^[\w-]+$/.test(encoded)) return null
  try {
    const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0))
    if (encode(bytes) !== encoded) return null
    return checked(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)))
  } catch {
    return null
  }
}

export function linkFor(gift, base) {
  const url = new URL(base)
  url.username = url.password = url.search = ''
  url.hash = encodeGift(gift)
  return url.href
}
