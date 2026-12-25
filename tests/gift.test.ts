import assert from 'node:assert/strict'
import test from 'node:test'
import { decodeGift, encodeGift, linkFor, limits } from '../gift/link.js'

const gift = {
  kind: 'lamp',
  to: '小满',
  from: '阿禾',
  memory: '那天你说「别急」🍊\n我听到了',
  body: '多谢你\n<&>"#?%',
  hook: '你管这叫一人一半？👀',
  meta: '202612233a',
}
const tuple = (value: unknown) => '#gift1=' + Buffer.from(JSON.stringify(value)).toString('base64url')
// Fragments from raw text, for malformed cases encodeGift refuses to make.
const g2 = (text: string) => '#g2=' + Buffer.from(text, 'utf16le').toString('base64url')
const gift3 = (text: string) => '#gift3=' + Buffer.from(text, 'utf16le').toString('base64url')

test('gift links preserve unicode and line breaks, dropping credentials, search and old fragments', () => {
  const href = linkFor(gift, 'https://test:pass@example.org/preview/?access=discard#old')
  assert.ok(href.startsWith('https://example.org/preview/#gift3='))
  const url = new URL(href)
  assert.match(url.hash, /^#gift3=[\w-]+$/)
  assert.deepEqual(decodeGift(url.hash), gift)
  assert.equal(url.search, '')
  assert.equal(url.username, '')
  assert.equal(url.password, '')
  // The emoji surrogate pairs and the line break survive as they are.
  const plain = Buffer.from(url.hash.slice(7), 'base64url').toString('utf16le')
  assert.equal(plain, ['b', '小满', '阿禾', gift.memory, gift.body, gift.hook, '202612233a'].join('\t'))
})

test('a new link carries the writer\'s full date and what the cover says, or is refused', () => {
  for (const end of ['l', 'm', 'b', 'a']) {
    for (const date of ['20261224', '20270206', '20280229', '20271231']) {
      for (const time of ['0', '1', '2', '3']) {
        const letter = { ...gift, meta: date + time + end }
        const hash = encodeGift(letter)
        assert.ok(hash.startsWith('#gift3='))
        assert.deepEqual(decodeGift(hash), letter)
      }
    }
    // A link that lost any of its end is refused, never read as another letter.
    const hash = encodeGift({ ...gift, meta: '202702060' + end })
    for (let cut = 1; cut < hash.length; cut++) assert.equal(decodeGift(hash.slice(0, -cut)), null, end + cut)
  }
  for (const meta of [
    '202702290l', '202702300l', '202713010l', '202700100l', '202701000l', '202701320l', '199912310l', '000001010l',
    '202702064l', '20270206l', '202702060', '202702060x', '202702060L', '202702060lr', '202702060ll', ' 202702060l', '2702060l', '02060l', 'l', 'a',
  ]) assert.throws(() => encodeGift({ ...gift, meta }), meta)
  // Each kind of meta is read only under its own name.
  const row = (meta: string) => ['b', '', '', '事', '', '', meta].join('\t')
  assert.ok(decodeGift(gift3(row('202702060l'))))
  assert.ok(decodeGift(g2(row('02060r'))))
  for (const meta of ['', 'r', '02060', '02060r', '202702060', '202702290l', '202702060x']) assert.equal(decodeGift(gift3(row(meta))), null, meta)
  for (const meta of ['202702060l', '202702060a', '02060l', '02060rl']) assert.equal(decodeGift(g2(row(meta))), null, meta)
})

test('both covers, just one memory, and field limits round-trip', () => {
  // Letters from before have less in meta, and go back into the link they came from.
  const empty = { kind: 'noodle', to: '', from: '', memory: '一件事', body: '', hook: '', meta: '' }
  assert.ok(encodeGift(empty).startsWith('#g2='))
  assert.deepEqual(decodeGift(encodeGift(empty)), empty)
  // Fields left out are empty.
  assert.deepEqual(decodeGift(encodeGift({ kind: 'noodle', memory: '一件事' })), empty)
  for (const [name, size] of Object.entries(limits)) {
    const value = { ...gift, [name]: '春'.repeat(size) }
    assert.deepEqual(decodeGift(encodeGift(value)), value)
    assert.throws(() => encodeGift({ ...gift, [name]: '春'.repeat(size + 1) }))
  }
  assert.throws(() => encodeGift({ ...gift, memory: '   ' }))
  assert.throws(() => encodeGift({ ...gift, body: '一\n'.repeat(6) + '七' }))
  assert.throws(() => encodeGift({ ...gift, to: '一\n二' }))
  assert.throws(() => encodeGift({ ...gift, hook: '一\n二' }))
  assert.throws(() => encodeGift({ ...gift, memory: '一\t二' }))
  for (const meta of ['', 'r', '01010', '12313', '02283r']) {
    const hash = encodeGift({ ...gift, meta })
    assert.ok(hash.startsWith('#g2='))
    assert.equal(decodeGift(hash)?.meta, meta)
  }
  for (const meta of ['1223', '12234', 'rr', 'r12233', '1223a', ' 12233', '12233r ']) {
    assert.throws(() => encodeGift({ ...gift, meta }), meta)
  }
})

test('a full letter stays short enough for a QR code, and a usual one shorter', () => {
  const full = { kind: 'noodle', to: '春'.repeat(8), from: '夏'.repeat(8), memory: '秋'.repeat(60),
    body: '冬'.repeat(96), hook: '岁'.repeat(24), meta: '202712313a' }
  const longest = encodeGift(full)
  assert.ok(longest.length <= 580, String(longest.length))
  assert.deepEqual(decodeGift(longest), full)
  // A 29-character memory and 39 characters across the other fields.
  const usual = { kind: 'lamp', to: '小屿', from: '阿宁', memory: '那'.repeat(29), body: '谢'.repeat(25),
    hook: '你'.repeat(10), meta: '202701082l' }
  assert.equal([usual.to, usual.from, usual.body, usual.hook].join('').length, 39)
  assert.ok(encodeGift(usual).length <= 255, String(encodeGift(usual).length))
  // UTF-16LE is shorter than the old UTF-8 JSON for Chinese text.
  const old = tuple(['noodle', full.to, full.from, full.memory, full.body])
  assert.ok(encodeGift({ ...full, hook: '', meta: '' }).length < old.length * 0.75)
})

test('old #gift1= links still open with every field as before', () => {
  const fields = ['lamp', '小屿', '阿宁', '那天你说「别急」🍊\n我听到了', '多谢你\n<&>"#?%']
  const old = decodeGift(tuple(fields))
  assert.deepEqual(old, { kind: 'lamp', to: '小屿', from: '阿宁', memory: fields[3], body: fields[4], hook: '', meta: '' })
  // Re-sending an old letter makes a new link.
  assert.ok(encodeGift(old!).startsWith('#g2='))
  assert.deepEqual(decodeGift(encodeGift(old!)), old)
  // The old format has no hook or meta: a sixth field is still an error there.
  assert.equal(decodeGift(tuple([...fields, '钩子'])), null)
})

test('malformed, truncated, wrong-format, oversized and unsupported cards are rejected', () => {
  const hash = encodeGift(gift)
  const plain = ['b', '', '', '事', '', '', ''].join('\t')
  assert.ok(decodeGift(g2(plain)))
  // The last character of an odd-length encoding has spare bits; only the zero form is canonical.
  const short = encodeGift({ kind: 'noodle', memory: '事' })
  assert.notEqual((short.length - 4) % 4, 0)
  const last = short.at(-1)!
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
  const loose = short.slice(0, -1) + alphabet[alphabet.indexOf(last) + 1]
  assert.deepEqual(Buffer.from(loose.slice(4), 'base64url'), Buffer.from(short.slice(4), 'base64url'))
  for (const h of [
    '',
    '#gift1=',
    '#g2=',
    '#gift3=',
    '#gift2=AA',
    '#gift3=AA',
    '#g3=AA',
    '#v1=AA',
    '#gift1=_w',
    '#gift1=AA==',
    hash + '==',
    hash.slice(0, -3),
    hash + '?private',
    '#g2=' + 'a'.repeat(1100),
    '#gift1=' + 'a'.repeat(2200),
    loose,
    // Odd number of bytes.
    '#g2=' + Buffer.concat([Buffer.from(plain, 'utf16le'), Buffer.from([0x41])]).toString('base64url'),
    // Wrong number of fields.
    g2(['b', '', '', '事', '', ''].join('\t')),
    g2(['b', '', '', '事', '', '', '', ''].join('\t')),
    // Unknown, empty and multi-letter codes, or a kind in place of a code.
    g2(['z', '', '', '事', '', '', ''].join('\t')),
    g2(['', '', '', '事', '', '', ''].join('\t')),
    g2(['ab', '', '', '事', '', '', ''].join('\t')),
    g2(['noodle', '', '', '事', '', '', ''].join('\t')),
    // A lone surrogate, too long, a broken hook or meta, padding spaces.
    g2(['b', '', '', '\ud800', '', '', ''].join('\t')),
    g2(['b', '', '', '事'.repeat(61), '', '', ''].join('\t')),
    g2(['b', '', '', '事', '', '钩'.repeat(25), ''].join('\t')),
    g2(['b', '', '', '事', '', '一\n二', ''].join('\t')),
    g2(['b', '', '', '事', '', '', 'x'].join('\t')),
    g2(['b', ' 小屿', '', '事', '', '', ''].join('\t')),
    g2(['b', '', '', ' ', '', '', ''].join('\t')),
    tuple(null),
    tuple(gift),
    tuple(['lamp']),
    tuple(['other', '', '', '事', '']),
    tuple(['lamp', '', 1, '事', '']),
    tuple(['lamp', '', '', ' ', '']),
    tuple(['lamp', '', '', '\ud800', '']),
    tuple(['lamp', '', '', '事', '', 'extra']),
  ]) {
    assert.equal(decodeGift(h), null, h)
  }
})

import { byCode, stories } from '../gift/stories.js'
import { readFileSync } from 'node:fs'

test('15 distinct stories have real, unique art, prompts and stable round-trip IDs', () => {
  assert.equal(stories.length, 15)
  const images = new Set<string>()
  for (const story of stories) {
    const { kind, code, to, from, memory, body } = story
    const path = ['noodle', 'lamp'].includes(kind) ? kind + '.svg' : 'art/' + kind + '.webp'
    const bytes = readFileSync(new URL('../gift/' + path, import.meta.url))
    assert.ok(bytes.length > 4000)
    images.add(bytes.toString('base64'))
    const letter = { kind, to, from, memory, body, hook: story.hook.join(''), meta: '' }
    assert.deepEqual(decodeGift(encodeGift(letter)), letter)
    assert.ok(encodeGift(letter).length < 400)
    assert.equal(byCode.get(code), story)
    assert.ok(story.hook.every((line) => line.length <= 6))
    assert.ok(story.sign && story.prompt && story.body)
  }
  assert.equal(images.size, 15)
  // Codes are permanent: a to o in the original order.
  assert.equal(stories.map((s) => s.code).join(''), 'abcdefghijklmno')
  for (const field of ['title', 'kind', 'code', 'memory', 'body', 'prompt'] as const) {
    assert.equal(new Set(stories.map((s) => s[field])).size, 15)
  }
  for (const id of ['constructor', 'toString', '__proto__', 'unknown', '../ticket', null, ['ticket']]) {
    assert.equal(decodeGift(tuple([id, '', '', '那天', ''])), null)
  }
})

import {
  coverRows, coverTitle, forgot, hookText, isPlain, isReply, letterLines, needsDetail, pickable, pickCover, quote,
  remembered, replyFor, segments, shareText, styleFor, styleOf, underlineSpans,
} from '../gift/words.js'

test('the cover and chat line carry only the sender name, with a fallback for old unsigned links', () => {
  assert.equal(coverTitle({ from: '阿宁' }), '阿宁给你留了一件去年没说的小事')
  // A letter written back says so, on the cover, in the title and in the chat line.
  assert.equal(coverTitle({ from: '小屿', meta: '02033r' }), '小屿也记得一件小事')
  assert.equal(coverTitle({ from: '小屿', meta: 'r' }), '小屿也记得一件小事')
  assert.equal(coverTitle({ from: '小屿', meta: '02033' }), '小屿给你留了一件去年没说的小事')
  assert.equal(shareText({ from: '小屿', meta: '02033r' }, 'https://example.org/#g2=x'), '小屿也记得一件小事，点开拆：\nhttps://example.org/#g2=x')
  // Links made before the name was required still open, with a neutral sender.
  const old = decodeGift(tuple(['noodle', '', '', '那碗面。', '']))
  assert.deepEqual(old, { kind: 'noodle', to: '', from: '', memory: '那碗面。', body: '', hook: '', meta: '' })
  assert.equal(coverTitle(old!), '有人给你留了一件去年没说的小事')
  for (const [meta, line] of [['12233', '阿宁给你留了一件去年没说的小事'], ['202612233l', '阿宁给你留了几句话'], ['202612233m', '阿宁还记得一件小事']]) {
    const first = { ...gift, from: '阿宁', meta }
    const url = linkFor(first, 'https://example.org/presents/')
    const text = shareText(first, url)
    assert.equal(text, line + '，点开拆：\n' + url)
    for (const secret of [gift.to, gift.memory, gift.body, gift.hook]) assert.ok(!text.split('\n')[0].includes(secret))
  }
})

test('the cover says one of four things, chosen by the writer and never read out of the words', () => {
  const day = '202702060'
  const said = (end: string, words: object = { memory: '去年已经够忙了，今年好好休息' }) => coverRows({ from: '阿宁', body: '', hook: '', ...words, meta: day + end })
  assert.deepEqual(said('l'), ['阿宁给你留了', '一句话'])
  assert.deepEqual(said('b'), ['阿宁给你回了', '一句话'])
  assert.deepEqual(said('m'), ['阿宁还记得', '一件小事'])
  assert.deepEqual(said('a'), ['阿宁也记得', '一件小事'])
  for (const [plain, back, end] of [[true, false, 'l'], [true, true, 'b'], [false, false, 'm'], [false, true, 'a']] as const) {
    assert.equal(styleFor(plain, back), end)
    assert.equal(isPlain({ meta: day + end }), plain)
    assert.equal(isReply({ meta: day + end }), back)
    assert.equal(styleOf({ meta: day + end }), end)
  }
  for (const meta of ['', 'r', '02060', '02060r', undefined]) assert.equal(styleOf({ meta }), '')
  // Sentences the writer wrote are counted; line breaks, spaces and marks alone are not.
  const count = (memory: string, body = '', hook = '') => said('l', { memory, body, hook })[1]
  for (const one of ['有你在真好', '今天看到这个，想给你看看。', '真的吗？？！', '面分了两碗，\n两半都在我这碗。', '😂', '我说「别急。」', '哈哈哈……', 'Hello 小屿！', '嗯。\n\n。。。',
    // A picture after a sentence is part of it, wherever the mark stands; pictures alone are one.
    '好吃。😂', '新年快乐！🎉', '新年快乐🎉！', '新年快乐！🇸🇬', '🎉！🎉！', '👨‍👩‍👧‍👦。❤️'])
    assert.equal(count(one), '一句话', one)
  for (const more of ['新年快乐！今年也请多关照。', '那天你说别急\n我听到了', '真的吗？真的呀～', 'Hi! 吃了吗？'])
    assert.equal(count(more), '几句话', more)
  assert.equal(count('有你在真好', '谢谢你。'), '几句话')
  assert.equal(count('有你在真好', '🎉🎉'), '一句话')
  assert.equal(count('有你在真好', '', '猜猜看？'), '几句话')
})

test('a letter cuts into sentences that join back into exactly the same text', () => {
  const cases: [string, string[]][] = [
    ['上次你说只吃一口，最后把我半碗面都吃完了。', ['上次你说只吃一口，最后把我半碗面都吃完了。']],
    ['那天其实我心情很差。你没追问，就陪我吃完了。谢谢你。', ['那天其实我心情很差。', '你没追问，就陪我吃完了。', '谢谢你。']],
    // A line break after a comma is a soft wrap inside one sentence.
    ['面分了两碗，\n两半溏心蛋都在我这碗。', ['面分了两碗，\n两半溏心蛋都在我这碗。']],
    ['那天你说别急\n我听到了', ['那天你说别急\n', '我听到了']],
    ['我说「别急。」你就笑了', ['我说「别急。」', '你就笑了']],
    ['哈哈哈！！真的吗？？等等……然后呢', ['哈哈哈！！', '真的吗？？', '等等……', '然后呢']],
    ['第一句。\n\n  第二句', ['第一句。\n\n  ', '第二句']],
    ['', []],
  ]
  for (const [text, pieces] of cases) {
    assert.deepEqual(segments(text), pieces, text)
    assert.equal(segments(text).join(''), text)
  }
  for (const story of stories) {
    for (const text of [story.memory, story.body, story.sign, hookText(story)]) assert.equal(segments(text).join(''), text)
  }
})

test('only real sentences can be underlined: five letters or more, never a stock thank-you', () => {
  assert.equal(pickable('谢谢你。'), false)
  assert.equal(pickable('新年快乐，万事如意！'), false)
  assert.equal(pickable('哈哈哈！！'), false)
  assert.equal(pickable('你没追问，就陪我吃完了。'), true)
  assert.equal(pickable('那天你说别急\n'), true)
  const lines = letterLines({ hook: '你管这叫一人一半？', memory: '面分了两碗，\n两半溏心蛋都在我这碗。', body: '谢谢你。你没追问，就陪我吃完了。' })
  assert.deepEqual(lines, [
    { part: 'hook', index: 0, text: '你管这叫一人一半？' },
    { part: 'memory', index: 0, text: '面分了两碗，\n两半溏心蛋都在我这碗。' },
    { part: 'body', index: 1, text: '你没追问，就陪我吃完了。' },
  ])
  // In every example the memory can be underlined, and each offered piece is a real sentence.
  for (const story of stories) {
    const all = letterLines(story)
    assert.ok(all.some((line) => line.part === 'memory'), story.kind)
    for (const line of all) {
      const text = line.part === 'hook' ? hookText(story) : story[line.part as 'memory' | 'body']
      assert.equal(segments(text)[line.index].trim(), line.text)
      assert.ok(pickable(line.text))
    }
  }
})

test('an underline follows its sentence across wrapped rows', () => {
  // "那天你说只吃一口，|最后把我半碗面|都吃完了。谢谢。" wrapped in three rows.
  const rows = [{ start: 0, text: '那天你说只吃一口，' }, { start: 9, text: '最后把我半碗面' }, { start: 16, text: '都吃完了。谢谢。' }]
  assert.deepEqual(underlineSpans(rows, 4, 21), [{ row: 0, from: 4, to: 9 }, { row: 1, from: 0, to: 7 }, { row: 2, from: 0, to: 5 }])
  assert.deepEqual(underlineSpans(rows, 21, 24), [{ row: 2, from: 5, to: 8 }])
  // A paragraph break is not underlined, and neither are spaces at a row's ends.
  const paras = [{ start: 0, text: '第一句 ' }, { start: 5, text: '第二句' }]
  assert.deepEqual(underlineSpans(paras, 0, 8), [{ row: 0, from: 0, to: 3 }, { row: 1, from: 0, to: 3 }])
  assert.deepEqual(underlineSpans(paras, 3, 5), [])
})

test('a picked line becomes a short reply the reader can still edit', () => {
  assert.equal(quote('上次你说只吃一口，最后把我半碗面都吃完了。'), '上次你说只吃一口…')
  assert.equal(quote('那天其实我心情很差。'), '那天其实我心情很差')
  assert.equal(quote('嗯，你说得对，可是我那天真的很想哭。'), '嗯，你说得对，可是我那天…')
  // A family counts as one and is never quoted as one of its members.
  assert.equal(quote('想念' + '👨‍👩‍👧‍👦'.repeat(12)), '想念' + '👨‍👩‍👧‍👦'.repeat(12))
  assert.equal(quote('想念' + '👨‍👩‍👧‍👦'.repeat(13)), '想念' + '👨‍👩‍👧‍👦'.repeat(10) + '…')
  assert.equal(replyFor({ part: 'memory', text: '上次你说只吃一口，最后把我半碗面都吃完了。' }),
    '“上次你说只吃一口…”这句，原来你还记得。')
  assert.equal(replyFor({ part: 'body', text: '谢谢你。' }), '“谢谢你”这句，我看了好几遍。')
  assert.equal(remembered, '原来你还记得。')
  assert.equal(forgot, '我都忘了，你居然还记得。')
  // A soft wrap inside the sentence does not reach the reply.
  assert.equal(replyFor({ part: 'memory', text: '面分了两碗，\n两半蛋都在我这碗。' }), '“面分了两碗，两半蛋都在我这碗”这句，原来你还记得。')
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
  assert.equal(pickCover('下次见面，相信你会认出我。', 'tangerine'), 'tangerine')
  assert.equal(pickCover('楼下的面馆又开了。', 'tangerine'), 'noodle')
  assert.equal(pickCover('那天的事', 'scarf'), 'scarf')
  assert.equal(pickCover('雨', 'umbrella'), 'umbrella')
  for (const story of stories) assert.ok(stories.some(s => s.kind === pickCover(story.memory + story.body)))
})

test('an example joins its two cover lines into one teasing line; a letter keeps its own or none', () => {
  assert.equal(hookText(stories[0]), '你管这叫一人一半？')
  assert.equal(hookText({ hook: '那天你在吗？' }), '那天你在吗？')
  assert.equal(hookText({ hook: '' }), '')
  assert.equal(hookText({}), '')
  for (const story of stories) assert.ok(hookText(story).length <= limits.hook)
})

test('an answer about a line takes the voice of the letter it answers', () => {
  const line = { part: 'memory', index: 0, text: '去年辛苦了。' }
  const said = (meta: string, part = 'memory') => replyFor({ ...line, part }, { meta })
  // Words left for the reader promise no shared past, so neither does the answer.
  for (const end of ['l', 'b']) for (const part of ['hook', 'memory', 'body']) assert.equal(said('202702060' + end, part), '“去年辛苦了”这句，我很喜欢。')
  for (const meta of ['', 'r', '02060', '202702060m', '202702060a']) {
    assert.equal(said(meta), '“去年辛苦了”这句，原来你还记得。')
    assert.equal(said(meta, 'body'), '“去年辛苦了”这句，我看了好几遍。')
  }
})

import { wholes, wrapRows } from '../gift/words.js'

test('lines turn between words, never at a mark, and the pieces join back into the same text', () => {
  const eg = '上次你说只吃一口，最后把我半碗面都吃完了。'
  // The same rules hold where the browser cannot tell words apart (null).
  for (const by of [undefined, null]) {
    for (const text of [
      eg, '你说「再吃一口」🍜就把我的面吃完了！！', '我说"好的"，然后WiFi断了3次', '👨‍👩‍👧‍👦一家人（真的）100%开心👍🏽！', '一\n\n二\n', ' ', '',
      ...stories.flatMap((s) => [s.memory, s.body]),
    ]) {
      const pieces = wholes(text, by)
      assert.equal(pieces.join(''), text)
      for (const [i, piece] of pieces.entries()) {
        if (i) assert.doesNotMatch(piece, /^[，。！？、；：」』”’）》…\u200d]/u, piece)
        assert.doesNotMatch(piece, /[「『“‘（《\u200d]$/u, piece)
      }
    }
    // A sentence keeps more than its last character together; a number keeps what it counts.
    assert.ok(wholes(eg, by).at(-1)!.length > 2, wholes(eg, by).at(-1))
    assert.ok(wholes('加班到11点，买了2杯', by).includes('11点，'))
  }
  assert.ok(wholes(eg).includes('最后') && wholes(eg).at(-1) === '吃完了。', wholes(eg).join('|'))
})

test('rows of the picture hold the whole text in order, with offsets that still find a sentence', () => {
  // About as wide as drawn: Latin letters half, an emoji of several parts one and a half.
  const drawn = new Intl.Segmenter('zh', { granularity: 'grapheme' })
  const wide = (row: string) => Array.from(drawn.segment(row)).reduce((sum, { segment }) => sum + (segment < '\u0100' ? 0.55 : segment.length > 1 ? 1.5 : 1), 0) <= 9
  const eg = '上次你说只吃一口，最后把我半碗面都吃完了。'
  assert.deepEqual(wrapRows(eg, wide).map((row) => row.text), ['上次你说只吃一口，', '最后把我半碗面都', '吃完了。'])
  // Emoji made of several: a family, a flag, a flag of tags, a skin tone, a keycap, an accent.
  const whole = ['👨‍👩‍👧‍👦', '🇸🇬', '🏴󠁧󠁢󠁳󠁣󠁴󠁿', '👍🏽', '1️⃣', 'e\u0301']
  const long = 'HappyNewYearToYouMyDearestFriend2027!'
  // With both kinds of help from the browser, either, or none.
  for (const [by, one] of [[undefined, undefined], [null, null], [undefined, null], [null, undefined]] as const) {
    for (const text of [
      eg, '面分了两碗，\n两半溏心蛋都在我这碗。', '嗯\n\n好', 'W'.repeat(60), 'W'.repeat(60) + '！', long, '小屿，' + long + '再见。', '哈'.repeat(40),
      ...whole.map((ch) => ch.repeat(12)),
    ]) {
      const rows = wrapRows(text, wide, by, one)
      for (const [i, row] of rows.entries()) {
        assert.equal(text.slice(row.start, row.start + row.text.length), row.text)
        assert.ok(wide(row.text), row.text)
        if (i) assert.doesNotMatch(row.text, /^[，。！!]/, row.text)
      }
      assert.equal(rows.map((row) => row.text).join(''), text.replaceAll('\n', ''))
    }
    // None of these is ever cut.
    for (const ch of whole) for (const row of wrapRows(ch.repeat(12), wide, by, one)) assert.equal(row.text.replaceAll(ch, ''), '', ch)
  }
  // The stroke for the second sentence starts and ends where that sentence does.
  const two = '那天其实我心情很差。你没追问，就陪我吃完了。'
  const rows = wrapRows(two, wide)
  const start = two.indexOf('你没')
  const marked = underlineSpans(rows, start, two.length).map((s) => rows[s.row].text.slice(s.from, s.to)).join('')
  assert.equal(marked, '你没追问，就陪我吃完了。')
})

import { metaFor, postmark, timeOfDay } from '../gift/words.js'
import { dayDate, dayLabel, festival } from '../mini/shared/calendar.js'

test('the postmark gives the wrapping day and time of day, and nothing for old or broken meta', () => {
  // Four times of day, at each edge.
  const hours: [number, number][] = [[4, 3], [5, 0], [8, 0], [9, 1], [16, 1], [17, 2], [21, 2], [22, 3], [0, 3]]
  for (const [hour, code] of hours) assert.equal(timeOfDay(hour), code, String(hour))
  assert.equal(metaFor(new Date(2027, 1, 3, 23, 30), 'l'), '202702033l')
  assert.equal(metaFor(new Date(2027, 0, 30, 5), 'm'), '202701300m')
  assert.equal(metaFor(new Date(2027, 0, 30, 12), 'b'), '202701301b')
  const now = new Date(2027, 1, 6, 10)
  // 2027-02-03 was 腊月廿七 of the Chinese calendar.
  assert.deepEqual(postmark('02033', now), ['腊月廿七', '深夜写的'])
  assert.deepEqual(postmark('02030r', now), ['腊月廿七', '清晨写的'])
  assert.deepEqual(postmark('02061', now), ['正月初一', '白天写的'])
  assert.deepEqual(postmark('02062', now), ['正月初一', '晚上写的'])
  // A date after today is last year's: 2026-12-31 was 十一月廿三.
  assert.deepEqual(postmark('12312', now), ['十一月廿三', '晚上写的'])
  // Every day of the site's own fifteen, the days around them and the end of the month,
  // as in the Hong Kong Observatory's calendar for 2027.
  const festive: [string, number, number, string][] = [
    ['01290', 0, 29, '腊月廿二'], ['01300', 0, 30, '腊月廿三'], ['02050', 1, 5, '腊月廿九'], ['02060', 1, 6, '正月初一'], ['02070', 1, 7, '正月初二'], ['02100', 1, 10, '正月初五'],
    ['02200', 1, 20, '正月十五'], ['02210', 1, 21, '正月十六'], ['02250', 1, 25, '正月二十'], ['02260', 1, 26, '正月廿一'], ['03070', 2, 7, '正月三十'],
    ['03080', 2, 8, '二月初一'],
  ]
  for (const [meta, month, date, day] of festive) {
    assert.equal(postmark(meta, new Date(2027, month, date, 12))?.[0], day, meta)
    // Still the same day when the letter is read again before the year is out.
    assert.equal(postmark(meta, new Date(2027, 11, 1))?.[0], day, meta)
  }
  assert.equal(festival, '2027-02-06')
  for (let day = 1; day <= 14; day++) {
    const [year, month, date] = dayDate(festival, day).split('-').map(Number)
    assert.equal(postmark(metaFor(new Date(year, month - 1, date, 10), 'l'))?.[0], '正月' + dayLabel(festival, day))
  }
  // A link with the full date reads the same wherever and whenever it is opened: the day
  // before in London, or years later.
  for (const now of [new Date(2027, 1, 5, 16, 30), new Date(2027, 1, 6), new Date(2028, 1, 6), new Date(2035, 5, 1)]) {
    assert.deepEqual(postmark('202702063l', now), ['正月初一', '深夜写的'])
    assert.deepEqual(postmark('202612242b', now), ['十一月十六', '晚上写的'])
  }
  // These links carry no year. Up to the day before a year has passed it is still this year's letter.
  assert.deepEqual(postmark('12242', new Date(2027, 11, 23, 12)), ['十一月十六', '晚上写的'])
  assert.deepEqual(postmark('02063', new Date(2028, 1, 5, 12)), ['正月初一', '深夜写的'])
  // 29 February goes back to the last leap year.
  assert.equal(postmark('02290', now)?.length, 2)
  for (const meta of ['', 'r', undefined, '1301', '13010', '00100', '02300', '0231', 'x', '12324']) {
    assert.equal(postmark(meta as string, now), null, String(meta))
  }
  // Where the browser has no Chinese calendar, the Western date.
  const real = Intl.DateTimeFormat
  try {
    ;(Intl as any).DateTimeFormat = function () {
      return { formatToParts: () => [{ type: 'month', value: '2' }, { type: 'day', value: '3' }] }
    }
    assert.deepEqual(postmark('02033', now), ['2月3日', '深夜写的'])
    ;(Intl as any).DateTimeFormat = function () {
      throw RangeError('calendar')
    }
    assert.deepEqual(postmark('02033', now), ['2月3日', '深夜写的'])
  } finally {
    ;(Intl as any).DateTimeFormat = real
  }
})
