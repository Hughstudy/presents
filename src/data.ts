export type Theme = 'plum' | 'mountain' | 'lantern'

export interface Entry {
  id: string
  day: number
  sender: string
  message: string
  opened: boolean
}

export interface Calendar {
  id: string
  recipient: string
  start: string
  theme: Theme
  entries: Entry[]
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
}

export interface Card {
  kind: 'card'
  recipient: string
  sender: string
  message: string
  theme: Theme
  date: string
}

export type Payload = Invite | Reply | Card

const DAYS = 15
const PREFIX = '#v1='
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

// Each versioned tuple is a snapshot. Invitations contain only occupied days,
// and a reply never supplies the owner's local opened state.
function unpack(parts: unknown): Payload | null {
  if (!Array.isArray(parts)) return null
  const [kind, recipient] = parts
  if (!validText(recipient, 'name')) return null
  if (kind === 'i' && parts.length === 6) {
    const [, , id, start, theme, taken] = parts
    if (!validId(id) || !validDate(start) || start > '9999-12-17' || !validTheme(theme)) return null
    if (!Array.isArray(taken) || taken.length > DAYS || !taken.every(validDay)) return null
    if (new Set(taken).size !== taken.length) return null
    return { kind: 'invite', id, recipient, start, theme, taken }
  }
  if (kind === 'r' && parts.length === 7) {
    const [, , calendarId, id, day, sender, message] = parts
    if (!validId(calendarId) || !validId(id) || !validDay(day)) return null
    if (!validText(sender, 'name') || !validText(message, 'message')) return null
    return { kind: 'reply', calendarId, recipient, entry: { id, day, sender, message, opened: false } }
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
  } else if (payload.kind === 'reply') {
    const { id, day, sender, message } = payload.entry
    parts = ['r', payload.recipient, payload.calendarId, id, day, sender, message]
  } else {
    parts = ['c', payload.recipient, payload.sender, payload.message, payload.theme, payload.date]
  }
  if (!unpack(parts)) throw new Error('请检查姓名、祝福内容和日期')
  return PREFIX + base64url(new TextEncoder().encode(JSON.stringify(parts)))
}

export function fromHash(hash: string): Payload | null {
  if (!hash.startsWith(PREFIX) || hash.length > 2048) return null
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
  const { id, recipient, start, theme, entries } = calendar
  const taken = entries.map(entry => entry.day).sort((a, b) => a - b)
  return { kind: 'invite', id, recipient, start, theme, taken }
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
      const entry = { ...reply.entry, day, opened: false }
      return { ...calendar, entries: [...entries, entry] }
    }
  }
  throw new Error('这本祝福历的十五封红包已经收满了')
}
