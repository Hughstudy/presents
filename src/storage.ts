import { makeInvite, toHash, type Calendar } from './data'

const prefix = 'suisui:calendar:v1:'

export function readBook(id: string): Calendar | undefined {
  try {
    const raw = localStorage.getItem(prefix + id)
    if (!raw) return
    const book: Calendar = JSON.parse(raw)
    if (book.id !== id) return
    toHash(makeInvite(book))
    for (const entry of book.entries) {
      toHash({ kind: 'reply', calendarId: id, recipient: book.recipient, entry })
      if (typeof entry.opened !== 'boolean') return
    }
    return book
  } catch {
    return
  }
}

export function library(): Calendar[] {
  try {
    return Object.keys(localStorage)
      .filter(key => key.startsWith(prefix))
      .map(key => readBook(key.slice(prefix.length)))
      .filter((book): book is Calendar => !!book)
  } catch {
    return []
  }
}

export function saveBook(book: Calendar) {
  toHash(makeInvite(book))
  try {
    localStorage.setItem(prefix + book.id, JSON.stringify(book))
  } catch {
    throw new Error('浏览器无法保存。请检查可用空间和网站存储权限，再试一次。')
  }
}

export function removeBook(id: string) {
  localStorage.removeItem(prefix + id)
}
