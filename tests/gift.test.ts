import assert from 'node:assert/strict'
import test from 'node:test'
import { decodeGift, encodeGift, linkFor, limits } from '../gift/link.js'

const gift = {
  kind: 'lamp',
  to: '小满',
  from: '阿禾',
  memory: '那天你说「别急」🍊\n我听到了',
  body: '多谢你\n<&>"#?%',
}
const tuple = (value: unknown) => '#gift1=' + Buffer.from(JSON.stringify(value)).toString('base64url')

test('gift links preserve unicode and line breaks, dropping credentials, search and old fragments', () => {
  const href = linkFor(gift, 'https://test:pass@example.org/preview/?access=discard#old')
  assert.ok(href.startsWith('https://example.org/preview/#gift1='))
  const url = new URL(href)
  assert.match(url.hash, /^#gift1=[\w-]+$/)
  assert.deepEqual(decodeGift(url.hash), gift)
  assert.equal(url.search, '')
  assert.equal(url.username, '')
  assert.equal(url.password, '')
})

test('both covers, just one memory, and field limits round-trip', () => {
  const empty = { kind: 'noodle', to: '', from: '', memory: '一件事', body: '' }
  assert.deepEqual(decodeGift(encodeGift(empty)), empty)
  for (const [name, size] of Object.entries(limits)) {
    const value = { ...gift, [name]: '春'.repeat(size) }
    assert.deepEqual(decodeGift(encodeGift(value)), value)
    assert.throws(() => encodeGift({ ...gift, [name]: '春'.repeat(size + 1) }))
  }
  assert.throws(() => encodeGift({ ...gift, memory: '   ' }))
  assert.throws(() => encodeGift({ ...gift, body: '一\n'.repeat(6) + '七' }))
  assert.throws(() => encodeGift({ ...gift, to: '一\n二' }))
})

test('malformed, truncated, wrong-format, oversized and unsupported cards are rejected', () => {
  const hash = encodeGift(gift)
  for (const h of [
    '',
    '#gift1=',
    '#gift2=AA',
    '#v1=AA',
    '#gift1=_w',
    '#gift1=AA==',
    hash.slice(0, -3),
    hash + '?private',
    '#gift1=' + 'a'.repeat(2200),
    tuple(null),
    tuple(gift),
    tuple(['lamp']),
    tuple(['other', '', '', '事', '']),
    tuple(['lamp', '', 1, '事', '']),
    tuple(['lamp', '', '', ' ', '']),
    tuple(['lamp', '', '', '\ud800', '']),
    tuple(['lamp', '', '', '事', '', 'extra']),
  ]) {
    assert.equal(decodeGift(h), null)
  }
})

import { stories } from '../gift/stories.js'
import { readFileSync } from 'node:fs'

test('15 distinct stories have real, unique art, prompts and stable round-trip IDs', () => {
  assert.equal(stories.length, 15)
  const images = new Set<string>()
  for (const story of stories) {
    const { kind, to, from, memory, body } = story
    const path = ['noodle', 'lamp'].includes(kind) ? kind + '.svg' : 'art/' + kind + '.webp'
    const bytes = readFileSync(new URL('../gift/' + path, import.meta.url))
    assert.ok(bytes.length > 4000)
    images.add(bytes.toString('base64'))
    assert.deepEqual(decodeGift(encodeGift(story)), { kind, to, from, memory, body })
    assert.ok(story.hook.every((line) => line.length <= 6))
    assert.ok(story.sign && story.prompt && story.body)
  }
  assert.equal(images.size, 15)
  for (const field of ['title', 'kind', 'memory', 'body', 'prompt'] as const) {
    assert.equal(new Set(stories.map((s) => s[field])).size, 15)
  }
  for (const id of ['constructor', 'toString', '__proto__', 'unknown', '../ticket', null, ['ticket']]) {
    assert.equal(decodeGift(tuple([id, '', '', '那天', ''])), null)
  }
})
