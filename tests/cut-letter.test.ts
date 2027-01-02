import assert from 'node:assert/strict'
import test from 'node:test'
import { randomBloom } from '../gift/cut-bloom.js'
import { decodeLetter, encodeLetter } from '../gift/cut-letter.js'

const words = { text: '愿你\n岁岁平安🌸', name: '小满', verse: ['岁岁同看雪', '年年共迎春'] }
const fixed = { kind: 'fixed', paper: 0, cuts: [0, 3, 1, 2, 0, 1], ...words }
const cut = [5, 200, 128, 60, 359]
const free = { kind: 'free', paper: 1, shadow: 2, steps: [
  { keep: 0, cuts: [cut, [3, 127.5, 4.5, 5, 255]] },
  { keep: 1, cuts: [[0, 128, 127.5, 35.5, 256]] },
], ...words }

// Independent V1 fixtures so that old letters keep opening after changes.
const message = JSON.stringify([words.text, words.name, words.verse])
const fixedHeader = [1, 0, 0, 0, 3, 1, 2, 0, 1]
const freeHeader = [1, 1, 1, 2, 2, 0, 2, 47, 144, 0, 120, 103, 24, 255, 9, 10, 255, 1, 1, 5, 0, 255, 71, 0]
function hash(header: number[], tail = message) {
  return '#cut-letter=' + Buffer.concat([Buffer.from(header), Buffer.from(tail)]).toString('base64url')
}

test('V1 shares only the final paper and writing, preserving group boundaries, half units and the chosen part', () => {
  for (const [work, bytes] of [[fixed, fixedHeader], [free, freeHeader]] as const) {
    const link = encodeLetter({ ...work, undo: 'private', previousName: 'not sent' })
    assert.equal(link, hash(bytes))
    assert.match(link, /^#cut-letter=[A-Za-z0-9_-]+$/)
    assert.deepEqual(decodeLetter(new URL(link, 'https://example.org/presents/').hash), work)
  }
})

test('all home flowers, custom couplets, unsigned messages and supplementary characters round-trip', () => {
  for (let i = 0; i < 16; i++) {
    const work = {
      ...free, shadow: i % 3, paper: i % 2,
      steps: [{ cuts: randomBloom(undefined, () => i / 16), keep: 0 }],
      text: '“你” & <我> # / + %\n\n春👨‍👩‍👧‍👦\n雪', name: '', verse: ['花开🌸', '与你同看春日雪'],
    }
    const link = encodeLetter(work)
    assert.ok(link.length < 512)
    assert.deepEqual(decodeLetter(link), work)
  }
})

test('160 cuts fit with a full greeting and signature, more cuts throw instead of truncating', () => {
  const steps = Array.from({ length: 160 }, () => ({ keep: 0, cuts: [cut] }))
  const work = { ...free, steps, name: '🌸'.repeat(10), text: '🌸'.repeat(80) }
  const link = encodeLetter(work)
  assert.ok(link.length <= 4096)
  assert.deepEqual(decodeLetter(link), work)
  assert.throws(() => encodeLetter({ ...work, steps: [...steps, steps[0]] }), RangeError)
  assert.throws(() => encodeLetter({ ...work, steps: [{ keep: 0, cuts: Array(161).fill(cut) }] }), RangeError)
  const many = Array(81).fill([0, 0, 0, 10, 0]).flat()
  assert.equal(decodeLetter(hash([1, 0, 1, 0, 2, 0, 81, ...many, 0, 81, ...many])), null)
})

test('validation rejects missing or malformed writing before sharing and on receipt', () => {
  for (const change of [
    { name: '🌸'.repeat(10) + '一' }, { name: 'a\nb' }, { name: null }, { text: '四'.repeat(81) },
    { text: 'a\nb\nc\nd\ne' }, { text: '  \u200b' }, { text: '\ud800' }, { text: 55 },
    { verse: ['一', ''] }, { verse: ['八个字就已经太长', '二'] }, { verse: ['一,二', '三'] }, { verse: ['一'] },
  ]) {
    const bad = { ...fixed, ...change }
    assert.throws(() => encodeLetter(bad))
    assert.equal(decodeLetter(hash(fixedHeader, JSON.stringify([bad.text, bad.name, bad.verse]))), null)
  }
})

test('rejects empty patterns and out-of-range or nonnumeric geometry', () => {
  for (const cuts of [[], Array(6).fill(0), [4, 1, 1, 1, 1, 1], ['1', 0, 0, 0, 0, 0]]) {
    assert.throws(() => encodeLetter({ ...fixed, cuts }))
  }
  for (const change of [
    { kind: 'other' }, { paper: 2 }, { shadow: -1 }, { steps: [] }, { steps: [{ keep: 0, cuts: [] }] },
    { steps: [{ keep: .5, cuts: [cut] }] }, { steps: [{ keep: 100, cuts: [cut] }] },
  ]) assert.throws(() => encodeLetter({ ...free, ...change }))
  for (const invalid of [
    [6, 20, 5, 6, 0], [2, 201, 0, 5, 0], [2, 20, 21, 5, 0], [2, '20', 5, 6, 0],
    [1, 20, 5.25, 5, 0], [1, 20, 5, NaN, 0], [1, 20, 5, 4.5, 0], [1, 20, 5, 61, 0],
    [1, 20, 5, 10, 361], [1, 20, 5, 10, 1.5], [0, 0, 0, 10],
  ]) assert.throws(() => encodeLetter({ ...free, steps: [{ keep: 0, cuts: [invalid] }] }))
})

test('only marks and parameters that a chat adds to the end of a link leave the letter whole', () => {
  const link = encodeLetter(free), letter = decodeLetter(link)
  assert.ok(letter)
  for (const extra of ['.', '。', '%E3%80%82', ')', '%EF%BC%89%E3%80%82', '%20', '%3E', '…', '!?',
    '&from=singlemessage&isappinstalled=0', '?from=timeline', '&nsukey=a%2Bb%2F%3D%3D']) {
    assert.deepEqual(decodeLetter(link + extra), letter, extra)
  }
  for (const extra of ['=', '\n', '!corrupt', '%ZZ', '%E3', '谢谢', '&from', '&from=a b', link, '&a=1' + link,
    '&from=' + 'a'.repeat(4096)]) {
    assert.equal(decodeLetter(link + extra), null, extra)
  }
  assert.equal(decodeLetter([link]), null)
})

test('damaged, oversized and ambiguous fragments fail closed', () => {
  const good = hash(freeHeader)
  for (const invalid of [
    null, '', '#cut-free', good + '=', good + '\n', good + 'A'.repeat(4096), good.replace('=', '=%20'),
    hash([2, ...fixedHeader.slice(1)]), hash([1, 0, 2]), hash([1, 0, 0, 0, 0, 0, 0, 0, 0]),
    hash([1, 0, 1, 0, 0]), hash([1, 0, 1, 0, 1, 0, 0]), hash([1, 0, 1, 0, 1, 0, 160]),
    hash([1, 0, 1, 0, 1, 0, 1, 48, 0, 0, 10, 0]), hash([...fixedHeader, 255]),
    hash(fixedHeader, message + ' '), hash(fixedHeader, '{}'),
  ]) assert.equal(decodeLetter(invalid), null)
  for (let end = 0; end < good.length; end++) assert.equal(decodeLetter(good.slice(0, end)), null)
})
