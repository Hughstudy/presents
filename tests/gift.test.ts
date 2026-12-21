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

import {
  coverTitle, letterLines, needsDetail, pickCover, quote, remembered, replyFor, sentences, shareText,
} from '../gift/words.js'

test('the cover and chat line carry only the sender name, with a fallback for old unsigned links', () => {
  assert.equal(coverTitle('阿宁'), '阿宁给你留了一件去年没说的小事')
  // Links made before the name was required still open, with a neutral sender.
  const old = decodeGift(tuple(['noodle', '', '', '那碗面。', '']))
  assert.deepEqual(old, { kind: 'noodle', to: '', from: '', memory: '那碗面。', body: '' })
  assert.equal(coverTitle(old!.from), '有人给你留了一件去年没说的小事')
  const url = linkFor({ ...gift, from: '阿宁' }, 'https://example.org/presents/')
  const text = shareText({ ...gift, from: '阿宁' }, url)
  assert.equal(text, '阿宁给你留了一件去年没说的小事，点开拆：\n' + url)
  for (const secret of [gift.to, gift.memory, gift.body]) assert.ok(!text.split('\n')[0].includes(secret))
})

test('letters split into sentence cards without breaking soft line wraps or quotes', () => {
  assert.deepEqual(sentences('上次你说只吃一口，最后把我半碗面都吃完了。'), ['上次你说只吃一口，最后把我半碗面都吃完了。'])
  assert.deepEqual(sentences('那天其实我心情很差。你没追问，就陪我吃完了。谢谢你。'), [
    '那天其实我心情很差。', '你没追问，就陪我吃完了。', '谢谢你。',
  ])
  assert.deepEqual(sentences('面分了两碗，\n两半溏心蛋都在我这碗。'), ['面分了两碗，两半溏心蛋都在我这碗。'])
  assert.deepEqual(sentences('那天你说别急\n我听到了'), ['那天你说别急', '我听到了'])
  assert.deepEqual(sentences('我说「别急。」你就笑了'), ['我说「别急。」', '你就笑了'])
  assert.deepEqual(sentences('哈哈哈！！真的吗？？等等……然后呢'), ['哈哈哈！！', '真的吗？？', '等等……', '然后呢'])
  assert.deepEqual(sentences(''), [])
  assert.deepEqual(sentences(' \n 。！\n'), [])
  const lines = letterLines({ memory: '我记得。\n我记得。', body: '我记得。谢谢你！' })
  assert.deepEqual(lines, [{ part: 'memory', text: '我记得。' }, { part: 'body', text: '谢谢你！' }])
  assert.equal(letterLines({ memory: '一。二。三。四。五。', body: '六。七。八。九。十。' }).length, 8)
  for (const story of stories) {
    const all = letterLines(story)
    assert.ok(all.length >= 2 && all[0].part === 'memory')
    assert.ok(all.every(line => !line.text.includes('\n')))
  }
})

test('a picked line becomes a short reply the reader can still edit', () => {
  assert.equal(quote('上次你说只吃一口，最后把我半碗面都吃完了。'), '上次你说只吃一口…')
  assert.equal(quote('那天其实我心情很差。'), '那天其实我心情很差')
  assert.equal(quote('嗯，你说得对，可是我那天真的很想哭。'), '嗯，你说得对，可是我那天…')
  assert.equal(replyFor({ part: 'memory', text: '上次你说只吃一口，最后把我半碗面都吃完了。' }),
    '“上次你说只吃一口…”这句，原来你还记得。')
  assert.equal(replyFor({ part: 'body', text: '谢谢你。' }), '“谢谢你”这句，我看了好几遍。')
  assert.equal(remembered, '原来你还记得。')
  for (const story of stories) for (const line of letterLines(story)) assert.ok(replyFor(line).length <= 160)
})

test('stock New Year wishes get a gentle nudge, a real moment does not', () => {
  for (const generic of [
    '新年快乐', '祝你新年快乐，身体健康，万事如意！', '阿宁，新年快乐', '谢谢你一直以来的照顾和陪伴',
    '祝你在新的一年里事业有成，早日脱单', '祝外公外婆身体健康长命百岁', '愿你每一天都开心', '龙年快乐，恭喜发财',
  ]) assert.equal(needsDetail(generic), true, generic)
  for (const specific of [
    '', '新年', '上次你说只吃一口，最后把我半碗面都吃完了。', '新年快乐！那天在火锅店你把最后一片毛肚让给我',
    '感谢你帮我搬家', '谢谢你陪我去医院', '妈妈，新年快乐，少操心多休息', '那天你说别急',
  ]) assert.equal(needsDetail(specific), false, specific)
  for (const story of stories) assert.equal(needsDetail(story.memory), false, story.kind)
})

test('the cover follows the story until the writer picks one, and ties keep the current cover', () => {
  assert.equal(pickCover('上次你说只吃一口，最后把我半碗面都吃完了。'), 'noodle')
  assert.equal(pickCover('那天下大雨，你把伞都给了我'), 'umbrella')
  assert.equal(pickCover('跨年那晚的烟花'), 'firework')
  assert.equal(pickCover('你帮我搬家那天，钥匙落在你车上了'), 'key')
  assert.equal(pickCover('', 'lamp'), 'lamp')
  assert.equal(pickCover('那天的事', 'scarf'), 'scarf')
  assert.equal(pickCover('雨', 'umbrella'), 'umbrella')
  for (const story of stories) assert.ok(stories.some(s => s.kind === pickCover(story.memory + story.body)))
})
