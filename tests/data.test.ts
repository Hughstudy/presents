import assert from 'node:assert/strict'
import test from 'node:test'
import {
  acceptGift,
  addReply,
  blankFor,
  dayDate,
  fromHash,
  isAvailable,
  makeGift,
  makeInvite,
  newId,
  newLetters,
  today,
  toHash,
  type Calendar,
  type Card,
  type Reply,
} from '../src/data.ts'

const calendar: Calendar = {
  id: newId(),
  recipient: '小明',
  start: '2027-02-06',
  theme: 'plum',
  entries: [],
}

const card: Card = {
  kind: 'card',
  recipient: calendar.recipient,
  sender: '小红',
  message: '新春快乐！🧧\n新的一年，我们一起去看海吧？',
  theme: 'mountain',
  date: calendar.start,
}

function reply(day: number): Reply {
  return {
    kind: 'reply',
    calendarId: calendar.id,
    recipient: calendar.recipient,
    entry: { id: newId(), sender: card.sender, message: card.message, day, opened: false },
  }
}

test('invitation, reply and individual card survive copying through a project Pages URL', () => {
  assert.match(calendar.id, /^[\w-]{16}$/)
  for (const payload of [card, reply(2), makeInvite(calendar)]) {
    const hash = toHash(payload)
    assert.match(hash, /^#v1=[\w-]+$/)
    const link = new URL('https://example.github.io/presents/' + hash)
    assert.deepEqual(fromHash(link.hash), payload)
  }
})

test('invitations expose only occupied days and stay independent of later replies', () => {
  const oldInvite = makeInvite(calendar)
  const updated = addReply(addReply(calendar, reply(12)), reply(3))
  const invite = makeInvite(updated)
  assert.deepEqual(oldInvite.taken, [])
  assert.deepEqual(fromHash(toHash(invite)), { ...oldInvite, taken: [3, 12] })
  assert.equal(calendar.entries.length, 0)
})

test('wrong calendar and recipient are rejected', () => {
  assert.throws(() => addReply(calendar, { ...reply(1), calendarId: newId() }), /不属于/)
  assert.throws(() => addReply(calendar, { ...reply(1), recipient: '别人' }), /不属于/)
})

test('concurrent replies wrap to the next free day and re-import cannot overwrite a message', () => {
  const first = reply(15)
  first.entry.opened = true
  let result = addReply(calendar, first)
  assert.equal(result.entries[0]?.opened, false)
  for (let i = 1; i < 15; i++) result = addReply(result, reply(15))
  assert.deepEqual(result.entries.map(entry => entry.day), [15, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14])
  first.entry.message = 'changed'
  assert.equal(addReply(result, first), result)
  assert.equal(result.entries[0]?.message, card.message)
  assert.throws(() => addReply(result, reply(15)), /空位不足/)
})

test('a reply can rebuild the calendar it was written for, and links from before that still open', () => {
  const gift = { ...calendar, maker: '小刚' }
  for (const source of [calendar, gift]) {
    const { kind, id, recipient, taken, ...cover } = makeInvite(source)
    const sent = { ...reply(4), cover }
    const received = fromHash(toHash(sent))
    assert.deepEqual(received, sent)
    assert.deepEqual(fromHash(toHash(makeInvite(source))), makeInvite(source))
    const rebuilt = blankFor(sent)
    assert.deepEqual(rebuilt, source)
    assert.equal(addReply(rebuilt!, sent).entries[0]?.day, 4)
  }
  assert.equal(blankFor(reply(4)), undefined)
})

test('a gift link carries every letter, even fifteen of the longest', () => {
  const letter = { sender: '红'.repeat(16), message: '福'.repeat(180) }
  const entries = Array.from({ length: 15 }, (_, i) => ({ ...letter, id: newId(), day: 15 - i, opened: true }))
  const gift = makeGift({ ...calendar, recipient: '明'.repeat(16), maker: '刚'.repeat(16), theme: 'lantern', entries })
  const hash = toHash(gift)
  assert.deepEqual(fromHash(hash), gift)
  assert.ok(hash.length > 12000)
  assert.deepEqual(gift.letters.map(({ day }) => day), Array.from({ length: 15 }, (_, i) => i + 1))
  // Identity travels with a letter. Only the recipient decides when it is opened.
  assert.deepEqual(gift.letters[0], { id: entries[14].id, day: 1, ...letter })
  assert.ok(acceptGift(gift).entries.every(entry => !entry.opened))
  assert.throws(() => toHash(makeGift({ ...calendar, maker: '小刚' })), /请检查/)
  assert.throws(() => toHash(makeGift({ ...calendar, entries })), /请检查/)
})

test('accepting a gift again adds only new letters and keeps what was already opened', () => {
  const draft = { ...calendar, maker: '小刚' }
  const firstDraft = addReply(draft, reply(1))
  const first = makeGift(firstDraft)
  const accepted = acceptGift(first)
  assert.equal(accepted.maker, undefined)
  accepted.entries[0]!.opened = true
  assert.equal(acceptGift(first, accepted), accepted)

  // A friend of the recipient took day 2 before the maker sent one more letter for it.
  const busy = addReply(accepted, { ...reply(2), entry: { ...reply(2).entry, message: '来自朋友' } })
  const late = { ...reply(2), entry: { ...reply(2).entry, message: '补写一封' } }
  const second = makeGift(addReply(firstDraft, late))
  assert.deepEqual(newLetters(second, busy).map(({ message }) => message), ['补写一封'])
  const merged = acceptGift(second, busy)
  assert.deepEqual(merged.entries.map(({ day, message, opened }) => [day, message, opened]),
    [[1, card.message, true], [2, '来自朋友', false], [3, '补写一封', false]])
  assert.equal(acceptGift(second, merged), merged)
  assert.equal(addReply(merged, late), merged)
})

test('identical letters survive updates, deletion, and imports from either link', () => {
  const first = reply(1), second = reply(2)
  const draft = addReply({ ...calendar, maker: '小刚' }, first)
  const gift = makeGift(addReply(draft, second))
  const received = acceptGift(makeGift(draft))
  received.entries[0].opened = true
  const both = acceptGift(gift, received)
  assert.deepEqual(both.entries.map(e => [e.id, e.opened]), [[first.entry.id, true], [second.entry.id, false]])
  assert.equal(addReply(both, second), both)
  assert.equal(acceptGift(gift, both), both)

  const deleted = { ...both, entries: [both.entries[1]] }
  assert.deepEqual(newLetters(gift, deleted).map(letter => letter.id), [first.entry.id])
  assert.deepEqual(acceptGift(gift, deleted).entries.map(e => e.day), [2, 1])
  const direct = addReply(calendar, second)
  assert.deepEqual(acceptGift(gift, direct).entries.map(e => e.id), [second.entry.id, first.entry.id])
})

test('distinct IDs with matching sender, text and requested day still take separate slots', () => {
  const local = addReply(calendar, reply(1))
  const gift = makeGift(addReply({ ...calendar, maker: '小刚' }, reply(1)))
  const merged = acceptGift(gift, local)
  assert.deepEqual(merged.entries.map(e => e.day), [1, 2])
  assert.equal(acceptGift(gift, merged), merged)
})

test('legacy gifts match by original slot even when two messages are identical', () => {
  const draft = addReply(addReply({ ...calendar, maker: '小刚' }, reply(1)), reply(2))
  const gift = makeGift(draft)
  const packed = gift.letters.map(({ day, sender, message }) => [day, sender, message])
  const tuple = ['g', gift.recipient, gift.maker, gift.id, gift.start, gift.theme, packed]
  const hash = '#v1=' + Buffer.from(JSON.stringify(tuple)).toString('base64url')
  const legacy = fromHash(hash)
  assert.ok(legacy?.kind === 'gift')
  assert.equal(toHash(legacy), hash)
  const cached = { ...calendar, entries: [{ ...reply(1).entry, opened: true }] }
  assert.deepEqual(newLetters(legacy, cached).map(letter => letter.day), [2])
  const recovered = acceptGift(legacy, cached)
  assert.equal(acceptGift(gift, recovered), recovered)
  assert.equal(recovered.entries[0].opened, true)

  const local = reply(1)
  local.entry.message = '朋友先写的祝福'
  const moved = acceptGift(legacy, addReply(calendar, local))
  assert.deepEqual(moved.entries.map(e => e.day), [1, 2, 3])
  assert.equal(acceptGift(legacy, moved), moved)
  assert.equal(acceptGift(gift, moved), moved)
  // Calendars saved by the previous reader have no record of the original slot.
  const oldCache = { ...moved, entries: moved.entries.map(({ source, ...entry }) => entry) }
  assert.equal(acceptGift(legacy, oldCache), oldCache)
  const modern = acceptGift(gift, addReply(calendar, local))
  assert.equal(acceptGift(legacy, modern), modern)
})

test('day numbers start at one, include leap days, and can cross a year boundary', () => {
  assert.equal(dayDate(calendar.start, 1), '2027-02-06')
  assert.equal(dayDate(calendar.start, 15), '2027-02-20')
  assert.equal(dayDate('2028-02-28', 2), '2028-02-29')
  assert.equal(dayDate('2027-12-31', 2), '2028-01-01')
  for (const day of [-1, 0, 1.5, 16]) assert.throws(() => dayDate(calendar.start, day))
  for (const date of ['2027-02-29', '2027-13-01', '2027-2-6', '0000-01-01']) {
    assert.throws(() => dayDate(date, 1))
  }
})

test('unlock is inclusive at Beijing midnight, independent of device zone', () => {
  const before = new Date('2027-02-05T15:59:59.999Z')
  const after = new Date('2027-02-05T16:00:00Z')
  assert.equal(today(before), '2027-02-05')
  assert.equal(today(after), calendar.start)
  assert.equal(isAvailable(calendar.start, 1, before), false)
  assert.equal(isAvailable(calendar.start, 1, after), true)
  assert.equal(isAvailable(calendar.start, 2, after), false)
})

test('names and message lengths follow JS input maxlength including emoji', () => {
  const max = { ...card, sender: '红'.repeat(16), recipient: '明'.repeat(16), message: '🧧'.repeat(90) }
  assert.deepEqual(fromHash(toHash(max)), max)
  for (const invalid of [
    { ...max, sender: max.sender + '红' },
    { ...max, message: max.message + '!' },
    { ...card, recipient: ' ' },
    { ...card, sender: 'a\nb' },
    { ...card, message: '\ud800' },
    { ...card, message: '\n ' },
    { ...makeInvite(calendar), taken: [2, 2] },
    reply(16),
  ]) assert.throws(() => toHash(invalid))
})

test('invalid base64, UTF-8, JSON, versions and malformed payloads fail closed', () => {
  for (const hash of ['', '#', '#v2=QQ', '#v1=***', '#v1=QQ', '#v1=_w', '#v1=' + 'a'.repeat(3000)]) {
    assert.equal(fromHash(hash), null)
  }
  const valid = ['c', 'name', 'sender', 'message', 'lantern', '2027-02-06']
  for (const parts of [
    {}, null, [], ['a'], [...valid, 'extra'], [...valid.slice(0, 5), '2027-02-30'],
    ['c', {}, ...valid.slice(2)],
    ['c', 'name', 'sender', 'message', 'unknown', '2027-02-06'],
    ['i', 'name', calendar.id, calendar.start, 'plum', [1, 1]],
    ['i', 'name', calendar.id, calendar.start, 'plum', [15.5]],
    ['r', 'name', '../', newId(), 1, 'sender', 'message'],
    ['r', 'name', calendar.id, newId(), 1, 'sender', 'x'.repeat(181)],
    ['r', 'name', calendar.id, newId(), 1, 'sender', 'message', calendar.start],
    ['r', 'name', calendar.id, newId(), 1, 'sender', 'message', calendar.start, 'plum', 'maker', 'extra'],
    ['i', 'name', calendar.id, calendar.start, 'plum', [1], ' '],
    ['g', 'name', 'maker', calendar.id, calendar.start, 'plum', []],
    ['g', 'name', 'maker', calendar.id, calendar.start, 'plum', [[1, 'sender', 'message'], [1, 'sender', 'again']]],
    ['g', 'name', 'maker', calendar.id, calendar.start, 'plum', [[16, 'sender', 'message']]],
    ['g', 'name', 'maker', calendar.id, calendar.start, 'plum', [[1, 'sender', 'message', 'bad-id']]],
    ['g', 'name', 'maker', calendar.id, calendar.start, 'plum', [[1, 'a', 'one', calendar.id], [2, 'b', 'two', calendar.id]]],
    ['g', 'name', '', calendar.id, calendar.start, 'plum', [[1, 'sender', 'message']]],
  ]) {
    assert.equal(fromHash('#v1=' + Buffer.from(JSON.stringify(parts)).toString('base64url')), null)
  }
})
