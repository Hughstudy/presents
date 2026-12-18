import assert from 'node:assert/strict'
import test from 'node:test'
import {
  addReply,
  dayDate,
  fromHash,
  isAvailable,
  makeInvite,
  newId,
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
  assert.throws(() => addReply(result, reply(15)), /收满/)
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
  ]) {
    assert.equal(fromHash('#v1=' + Buffer.from(JSON.stringify(parts)).toString('base64url')), null)
  }
})
