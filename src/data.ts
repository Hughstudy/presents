export type Theme = 'plum' | 'mountain' | 'lantern'

export interface Entry {
  id: string
  day: number
  sender: string
  message: string
  opened: boolean
  /** Original slot before conflicts. Older gifts supplied no shared letter ID. */
  source?: { day: number, legacy?: boolean }
}

export interface Calendar {
  id: string
  recipient: string
  start: string
  theme: Theme
  entries: Entry[]
  /** Who is filling this calendar as a gift. Gone once the recipient accepts it. */
  maker?: string
}

export interface Invite extends Omit<Calendar, 'entries'> {
  kind: 'invite'
  taken: number[]
}

export interface Reply {
  kind: 'reply'
  calendarId: string
  recipient: string
  entry: Entry
  /** Lets an owner whose browser lost the calendar rebuild it. Early links lack this. */
  cover?: Pick<Calendar, 'start' | 'theme' | 'maker'>
}

export interface Card {
  kind: 'card'
  recipient: string
  sender: string
  message: string
  theme: Theme
  date: string
}

export interface Gift extends Omit<Calendar, 'entries'> {
  kind: 'gift'
  maker: string
  letters: (Pick<Entry, 'day' | 'sender' | 'message'> & { id?: string })[]
}

export type Payload = Invite | Reply | Card | Gift

const DAYS = 15
const PREFIX = '#v1='
// Fifteen full messages and their IDs take about 12,600 characters.
const MAX_HASH = 16384
const beijing = new Intl.DateTimeFormat('en', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function today(now = new Date()): string {
  const parts = beijing.formatToParts(now)
  const { year, month, day } = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${year}-${month}-${day}`
}

function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^(?!0000)\d{4}-\d\d-\d\d$/.test(value)) return false
  const time = Date.parse(value + 'T00:00:00Z')
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(value)
}

function validStart(value: unknown): value is string {
  return validDate(value) && value <= '9999-12-17'
}

function validDay(day: unknown): day is number {
  return typeof day === 'number' && Number.isInteger(day) && day >= 1 && day <= DAYS
}

export function dayDate(start: string, day: number): string {
  if (!validDate(start) || !validDay(day)) throw new Error('日期或天数无效')
  const date = new Date(start + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + day - 1)
  if (date.getUTCFullYear() > 9999) throw new Error('日期超出范围')
  return date.toISOString().slice(0, 10)
}

export function isAvailable(start: string, day: number, now = new Date()): boolean {
  return dayDate(start, day) <= today(now)
}

function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function newId(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(12)))
}

function validId(id: unknown): id is string {
  return typeof id === 'string' && /^[\w-]{16}$/.test(id)
}

function validText(value: unknown, field: 'name' | 'message'): value is string {
  const limit = field === 'name' ? 16 : 180
  if (typeof value !== 'string' || value.length > limit || !value.trim()) return false
  const text = field === 'message' ? value.replace(/[\r\n]/g, '') : value
  return !/[\u0000-\u001f\u007f\ud800-\udfff]/u.test(text)
}

function validTheme(value: unknown): value is Theme {
  return value === 'plum' || value === 'mountain' || value === 'lantern'
}

// Only calendars being prepared as a gift end with the maker's name.
function unpackMaker(rest: unknown[]): Pick<Calendar, 'maker'> | null {
  if (!rest.length) return {}
  return rest.length === 1 && validText(rest[0], 'name') ? { maker: rest[0] } : null
}

// Each versioned tuple is a snapshot. Invitations contain only occupied days,
// and a reply never supplies the owner's local opened state.
function unpack(parts: unknown): Payload | null {
  if (!Array.isArray(parts)) return null
  const [kind, recipient] = parts
  if (!validText(recipient, 'name')) return null
  if (kind === 'i') {
    const [, , id, start, theme, taken, ...rest] = parts
    const maker = unpackMaker(rest)
    if (!validId(id) || !validStart(start) || !validTheme(theme) || !maker) return null
    if (!Array.isArray(taken) || taken.length > DAYS || !taken.every(validDay)) return null
    if (new Set(taken).size !== taken.length) return null
    return { kind: 'invite', id, recipient, start, theme, taken, ...maker }
  }
  if (kind === 'r') {
    const [, , calendarId, id, day, sender, message, ...cover] = parts
    if (!validId(calendarId) || !validId(id) || !validDay(day)) return null
    if (!validText(sender, 'name') || !validText(message, 'message')) return null
    const reply: Reply = { kind: 'reply', calendarId, recipient, entry: { id, day, sender, message, opened: false } }
    if (!cover.length) return reply
    const [start, theme, ...rest] = cover
    const maker = unpackMaker(rest)
    if (!validStart(start) || !validTheme(theme) || !maker) return null
    return { ...reply, cover: { start, theme, ...maker } }
  }
  if (kind === 'g' && parts.length === 7) {
    const [, , maker, id, start, theme, packed] = parts
    if (!validText(maker, 'name') || !validId(id) || !validStart(start) || !validTheme(theme)) return null
    if (!Array.isArray(packed) || !packed.length || packed.length > DAYS) return null
    const letters: Gift['letters'] = []
    for (const letter of packed) {
      if (!Array.isArray(letter) || (letter.length !== 3 && letter.length !== 4)) return null
      const [day, sender, message, letterId] = letter
      if (!validDay(day) || letters.some(other => other.day === day)) return null
      if (!validText(sender, 'name') || !validText(message, 'message')) return null
      if (letter.length === 4 && (!validId(letterId) || letters.some(other => other.id === letterId))) return null
      letters.push({ day, sender, message, ...(letterId && { id: letterId }) })
    }
    return { kind: 'gift', recipient, maker, id, start, theme, letters }
  }
  if (kind === 'c' && parts.length === 6) {
    const [, , sender, message, theme, date] = parts
    if (!validText(sender, 'name') || !validText(message, 'message')) return null
    if (!validTheme(theme) || !validDate(date)) return null
    return { kind: 'card', recipient, sender, message, theme, date }
  }
  return null
}

export function toHash(payload: Payload): string {
  let parts: unknown[]
  if (payload.kind === 'invite') {
    parts = ['i', payload.recipient, payload.id, payload.start, payload.theme, payload.taken]
    if (payload.maker !== undefined) parts.push(payload.maker)
  } else if (payload.kind === 'reply') {
    const { entry: { id, day, sender, message }, cover } = payload
    parts = ['r', payload.recipient, payload.calendarId, id, day, sender, message]
    if (cover) parts.push(cover.start, cover.theme)
    if (cover?.maker !== undefined) parts.push(cover.maker)
  } else if (payload.kind === 'gift') {
    const letters = payload.letters.map(({ day, sender, message, id }) =>
      id === undefined ? [day, sender, message] : [day, sender, message, id])
    parts = ['g', payload.recipient, payload.maker, payload.id, payload.start, payload.theme, letters]
  } else {
    parts = ['c', payload.recipient, payload.sender, payload.message, payload.theme, payload.date]
  }
  if (!unpack(parts)) throw new Error('请检查姓名、祝福内容和日期')
  return PREFIX + base64url(new TextEncoder().encode(JSON.stringify(parts)))
}

export function fromHash(hash: string): Payload | null {
  if (!hash.startsWith(PREFIX) || hash.length > MAX_HASH) return null
  const encoded = hash.slice(PREFIX.length)
  if (!/^[\w-]+$/.test(encoded)) return null
  try {
    const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0))
    if (base64url(bytes) !== encoded) return null
    return unpack(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)))
  } catch {
    return null
  }
}

export function makeInvite(calendar: Calendar): Invite {
  const { entries, ...cover } = calendar
  const taken = entries.map(entry => entry.day).sort((a, b) => a - b)
  return { kind: 'invite', ...cover, taken }
}

export function addReply(calendar: Calendar, reply: Reply): Calendar {
  if (calendar.id !== reply.calendarId || calendar.recipient !== reply.recipient) {
    throw new Error('这封红包不属于这本祝福历')
  }
  const { entries } = calendar
  if (entries.some(entry => entry.id === reply.entry.id)) return calendar
  if (!validDay(reply.entry.day)) throw new Error('红包日期无效')
  const taken = new Set(entries.map(entry => entry.day))
  // Several friends may have received the same invitation before any replied.
  for (let offset = 0; offset < DAYS; offset++) {
    const day = ((reply.entry.day - 1 + offset) % DAYS) + 1
    if (!taken.has(day)) {
      const source = reply.entry.source ?? { day: reply.entry.day }
      const entry = { ...reply.entry, source, day, opened: false }
      return { ...calendar, entries: [...entries, entry] }
    }
  }
  throw new Error('祝福历最多能收十五封红包，剩余空位不足。')
}

/** The empty calendar a reply was written for, if its link says enough to rebuild one. */
export function blankFor({ calendarId, recipient, cover }: Reply): Calendar | undefined {
  return cover && { id: calendarId, recipient, ...cover, entries: [] }
}

export function makeGift({ id, recipient, start, theme, maker = '', entries }: Calendar): Gift {
  const letters = entries.map(({ id, day, sender, message }) => ({ id, day, sender, message })).sort((a, b) => a.day - b.day)
  return { kind: 'gift', recipient, maker, id, start, theme, letters }
}

/** Letters in a gift link that this copy of the calendar doesn't hold yet. */
export function newLetters({ letters }: Gift, book?: Calendar) {
  if (!book) return letters
  // Match IDs first. Each saved letter can account for at most one incoming letter.
  const pending = new Set(letters)
  const available = new Set(book.entries)
  function match(test: (letter: Gift['letters'][number], entry: Entry) => boolean) {
    for (const letter of pending) {
      for (const entry of available) {
        if (!test(letter, entry)) continue
        pending.delete(letter)
        available.delete(entry)
        break
      }
    }
  }
  match((letter, entry) => entry.id === letter.id)
  // Older links or saved copies lack shared IDs. Prefer the original slot.
  match((letter, entry) => (!letter.id || !entry.source || !!entry.source.legacy) &&
    (entry.source?.day ?? entry.day) === letter.day &&
    entry.sender === letter.sender && entry.message === letter.message)
  // Before original slots were recorded, a collision could have moved a legacy letter.
  match((letter, entry) => !letter.id && !entry.source && book.entries.some(e => e.day === letter.day) &&
    entry.sender === letter.sender && entry.message === letter.message)
  return [...pending]
}

// The maker may send the link again after adding letters, and by then the
// recipient's friends may have taken the same days, so new ones go through addReply.
export function acceptGift(gift: Gift, book?: Calendar): Calendar {
  const { id, recipient, start, theme } = gift
  return newLetters(gift, book).reduce<Calendar>((current, letter) => addReply(current, {
    kind: 'reply', calendarId: id, recipient,
    entry: { ...letter, id: letter.id ?? newId(), opened: false, source: { day: letter.day, legacy: !letter.id } },
  }), book ?? { id, recipient, start, theme, entries: [] })
}
