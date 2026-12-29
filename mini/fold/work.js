import { groups } from './catalog.js'

const lines = new Map()
for (const [key, first, second] of groups) {
  lines.set(key + '.0', first)
  lines.set(key + '.1', second)
}

export function problem(text) {
  const extra = Array.from(text).length - 80
  if (extra > 0) return '再短一点，还多 ' + extra + ' 个字符'
  if (text.split('\n').length > 4) return '手动换行最多 3 次'
  if (!text.replace(/[\s\x00-\x1f\x7f-\x9f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180f\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\ufff0-\ufffb]|\ud834[\udd73-\udd7a]|\udb40[\udc00-\uddef]/g, '')) return '先留一句话'
  return ''
}

export function blank(fold = 'flower') {
  return { v: 1, origin: 'none', sid: null, text: '', fold, rev: 0 }
}

function validFold(fold) {
  return fold === 'flower' || fold === 'boat'
}

// A sample may be tried without ever acquiring a catalog ID.
export function selection(sid, fold) {
  if (!lines.has(sid) || !validFold(fold)) return null
  return { ...blank(fold), origin: 'catalog', sid, text: lines.get(sid) }
}

export function edit(draft, raw) {
  const text = raw.replace(/\r\n?/g, '\n')
  if (text === draft.text) return draft
  return { ...blank(draft.fold), origin: text ? 'custom' : 'none', text, rev: draft.rev + 1 }
}

export function snapshot(draft) {
  if (draft.v !== 1 || !validFold(draft.fold) || problem(draft.text)) return null
  return Object.freeze({ ...draft })
}

export function publicPath(work) {
  if (!work || work.origin !== 'catalog' || work.v !== 1 || !validFold(work.fold) ||
      !lines.has(work.sid) || lines.get(work.sid) !== work.text) return null
  return '/pages/unfold/index?v=1&sid=' + work.sid + '&fold=' + work.fold
}

export function receive(query) {
  if (!query || query.v !== '1') return null
  const selected = selection(query.sid, query.fold)
  return selected && snapshot(selected)
}
