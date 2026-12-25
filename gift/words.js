// Plain-text helpers for the little-thing letter. No DOM, storage or network,
// so they run the same in the page and in `npm test`.
import { stories } from './stories.js'

const chars = (text) => Array.from(text)

// What the cover says is the last letter of meta: l, words left for the reader, true of any
// letter; m, one thing the writer remembers; b and a, the same two in a letter written back.
// Links from before end in a digit or r, and keep the wording they were sent with.
export const styleOf = (gift) => /[lmba]$/.exec(gift.meta || '')?.[0] || ''
export const isReply = (gift) => /[rba]$/.test(gift.meta || '')
export const isPlain = (gift) => /[lb]$/.test(gift.meta || '')
export const styleFor = (plain, back) => (plain ? (back ? 'b' : 'l') : back ? 'a' : 'm')

// How many sentences the writer wrote. Counted, never judged; marks and emoji alone are none.
const sentences = (gift) =>
  [hookText(gift), gift.memory, gift.body].flatMap(segments).filter((piece) => /[\p{L}\p{N}]/u.test(piece)).length

// The cover's words: who, then one or two large rows.
export function coverRows(gift) {
  const who = gift.from || '有人'
  if (isPlain(gift)) return [who + (isReply(gift) ? '给你回了' : '给你留了'), sentences(gift) > 1 ? '几句话' : '一句话']
  if (isReply(gift)) return [who + '也记得', '一件小事']
  if (styleOf(gift)) return [who + '还记得', '一件小事']
  return [who + '给你留了', '一件去年', '没说的小事']
}

// Only the sender's name and a count go here: this line becomes the page title and
// the line above the link in chat, so it must never carry the letter itself.
export const coverTitle = (gift) => coverRows(gift).join('')

// The optional line the writer would tease the reader with face to face.
// Examples keep theirs as two cover lines; a letter has one.
export const hookText = (s) => (Array.isArray(s.hook) ? s.hook.join('') : s.hook || '')

export const shareText = (gift, url) => coverTitle(gift) + '，点开拆：\n' + url

const ends = '。！？!?…'
const closers = '」』”’"\'）)】'

// The letter cut after each sentence-ending mark (with any closing quotes),
// and after a line break unless it follows a comma: that one is a soft wrap
// inside one sentence. Spaces and line breaks after a cut stay with the piece
// they follow, so the pieces join back into exactly the original text.
export function segments(text) {
  const out = []
  let current = ''
  const list = chars(String(text || ''))
  for (let i = 0; i < list.length; i++) {
    current += list[i]
    let cut = false
    if (ends.includes(list[i])) {
      while (i + 1 < list.length && (ends + closers).includes(list[i + 1])) current += list[++i]
      cut = true
    } else if (list[i] === '\n') {
      cut = !/[，,、；;：:]$/.test(current.slice(0, -1).trimEnd())
    }
    if (!cut) continue
    while (i + 1 < list.length && /\s/.test(list[i + 1])) current += list[++i]
    out.push(current)
    current = ''
  }
  if (current) out.push(current)
  return out
}

// A piece the reader can underline: five or more letters or digits, and not
// a stock wish or thank-you (so “谢谢你。” is never offered).
export function pickable(piece) {
  return chars(piece.replace(/[\s\p{P}\p{S}]/gu, '')).length >= 5 && !needsDetail(piece)
}

// Every piece the reader may underline, teasing line first, then the memory and the
// rest; index is the piece's place in segments() of that part.
export function letterLines(gift) {
  const lines = []
  for (const [part, text] of [['hook', hookText(gift)], ['memory', gift.memory], ['body', gift.body]]) {
    segments(text).forEach((piece, index) => {
      if (pickable(piece)) lines.push({ part, index, text: piece.trim() })
    })
  }
  return lines
}

// Where a line may turn: the text cut into pieces that stay whole, so a word is not split
// over two lines, a number keeps what it counts, no line starts with a closing mark, none
// ends with an opening one, and no sentence leaves its last character alone on a line. The
// pieces join back into exactly the same text. Without Intl.Segmenter each character or
// Latin word is a piece, with the same rules.
const made = {}
const segmenter = (granularity) =>
  (made[granularity] ??= Intl.Segmenter ? new Intl.Segmenter('zh', { granularity }) : null)
// Its stand-ins. One character as the eye sees it: a flag, or anything with the accents, skin
// tone, tags and joined emoji that belong to it. A word: Latin letters and digits, or one of those.
const seen = '\\p{RI}\\p{RI}|[^](?:\\u200d[^]|[\\p{M}\\p{EMod}\\u{e0020}-\\u{e007f}])*'
const eachSeen = new RegExp(seen, 'gu')
const eachWord = new RegExp('[\\p{Script=Latin}\\d][\\p{Script=Latin}\\p{M}\\d]*|' + seen, 'gu')
const split = (text, by, each) => (by ? Array.from(by.segment(text), (s) => s.segment) : text.match(each) || [])
const graphemes = (text, by = segmenter('grapheme')) => split(text, by, eachSeen)
// The joiners of an emoji made of several count as marks on both sides.
const closing = /^[\s，。！？、；：,.!?;:…—～~%）)」』”’》】"'\u200d\p{M}\p{EMod}]/u
const opening = /[\d一二两三四五六七八九十百半几（(「『“‘《【"'\u200d]$/u
const letters = (text) => chars(text.replace(/[^\p{L}\p{N}]/gu, '')).length
export function wholes(text, by = segmenter('word')) {
  return (text.match(/[^\n]*\n|[^\n]+$/g) || []).flatMap((line) => {
    const out = []
    for (const piece of split(line, by, eachWord)) {
      if (out.length && (closing.test(piece) || opening.test(out[out.length - 1]))) out[out.length - 1] += piece
      else out.push(piece)
    }
    while (out.length > 1 && letters(out[out.length - 1]) < 2) out[out.length - 2] += out.pop()
    return out
  })
}
export const knowsWords = () => !!segmenter('word')

// The text in rows no wider than fits() allows, as { start, text } in the same text. A
// piece too long for a row of its own is cut between whole characters, emoji included.
export function wrapRows(text, fits, by, one) {
  const rows = []
  let at = 0
  for (const para of text.split('\n')) {
    let row = []
    const lines = [row]
    for (const piece of wholes(para, by)) {
      const line = row.join('')
      if (fits(line + piece)) row.push(piece)
      else if (fits(piece)) lines.push((row = [piece]))
      else
        for (const ch of graphemes(piece, one)) {
          if (row.length && !fits(row.join('') + ch)) {
            // A mark takes the character before it along, so that it starts no row.
            const last = closing.test(ch) && row.length > 1 && fits(row[row.length - 1] + ch) ? [row.pop()] : []
            lines.push((row = last))
          }
          row.push(ch)
        }
    }
    for (const line of lines) {
      rows.push({ start: at, text: line.join('') })
      at += line.join('').length
    }
    at += 1
  }
  return rows
}

// Where a piece [start, end) of a wrapped text falls on each row, as offsets inside
// the row. rows are { start, text } in the same text, in order.
export function underlineSpans(rows, start, end) {
  const spans = []
  rows.forEach((row, i) => {
    const from = Math.max(start, row.start) - row.start
    const to = Math.min(end, row.start + row.text.length) - row.start
    // Leave out the spaces at either end of a row.
    const lead = row.text.slice(from, to).match(/^\s*/)[0].length
    const trail = row.text.slice(from, to).match(/\s*$/)[0].length
    if (to - trail > from + lead) spans.push({ row: i, from: from + lead, to: to - trail })
  })
  return spans
}

// A short quote for the reply: the first clause if the sentence is long.
export function quote(sentence, max = 14) {
  const plain = sentence.replace(/\s*\n\s*/g, '').replace(/[。！？!?]+$/u, '').trim()
  const all = graphemes(plain)
  if (all.length <= max) return plain
  const clause = plain.split(/[，,；;：:]/)[0]
  const { length } = graphemes(clause)
  if (length >= 4 && length <= max) return clause + '…'
  return all.slice(0, max - 2).join('') + '…'
}

export const remembered = '原来你还记得。'

// Offered on the reply page to a reader who had forgotten the moment.
export const forgot = '我都忘了，你居然还记得。'

// Where the letter says it remembers, the answer may say so too; otherwise it assumes no
// shared past.
export function replyFor(line, gift = {}) {
  const q = '“' + quote(line.text) + '”这句，'
  if (isPlain(gift)) return q + '我很喜欢。'
  return q + (line.part === 'memory' ? '原来你还记得。' : '我看了好几遍。')
}

// Stock New Year wishes and thank-you phrases. A memory made only of these
// is enough as it is; the writer is told so, and that there is room for more.
const stock = [
  '新年快乐', '新春快乐', '春节快乐', '节日快乐', '元宵快乐', '除夕快乐', '过年好', '新年好',
  '身体健康', '健康快乐', '健健康康', '平安喜乐', '平平安安', '岁岁平安', '平安顺遂', '诸事顺遂',
  '万事如意', '万事顺意', '万事胜意', '年年胜意', '心想事成', '美梦成真', '梦想成真',
  '恭喜发财', '大吉大利', '吉祥如意', '年年有余', '岁岁有余', '财源广进', '财源滚滚', '招财进宝',
  '阖家幸福', '合家幸福', '阖家欢乐', '合家欢乐', '阖家安康', '合家安康', '幸福美满', '金玉满堂',
  '步步高升', '事业有成', '事业顺利', '工作顺利', '学业进步', '学业有成', '前程似锦', '蒸蒸日上',
  '龙马精神', '笑口常开', '一帆风顺', '好运连连', '鸿运当头', '福如东海', '寿比南山', '长命百岁',
  '一切顺利', '越来越好', '天天开心', '开开心心', '快快乐乐', '顺顺利利', '喜气洋洋', '早日脱单',
  '所求皆所愿', '所行皆坦途', '新年新气象', '发大财', '暴富', '快乐', '开心', '幸福',
  '一直以来', '感谢有你', '谢谢有你', '照顾', '陪伴', '支持', '关心', '帮助', '包容', '鼓励', '关照', '厚爱',
].sort((a, b) => b.length - a.length)
const zodiac = /[鼠牛虎兔龙蛇马羊猴鸡狗猪]年(?:大吉|快乐|行大运|吉祥)/gu
// Set phrases that only look like a point in time.
const loose = ['在新的一年里', '新的一年里', '新的一年', '新年里', '每一天', '每天', '天天', '今年', '明年', '永远']
const filler = [
  '祝福你', '祝福您', '希望你', '希望您', '祝你', '祝您', '愿你', '愿您', '感谢', '谢谢', '大家', '全家',
  '一家', '家人', '一直', '继续', '多多', '真好', '很好', '祝', '愿', '也', '都', '更', '和', '与', '及',
  '的', '了', '啊', '呀', '哦', '吧', '呢', '你', '您', '我', '们', '好',
]
// Signs that the writer is pointing at one real moment.
const specific =
  /那天|那次|那晚|那年|那回|那会|那时|上次|上回|上周|上个月|有次|有一次|有回|有一回|去年|前年|小时候|第一次|昨天|前天|记得|你说|我说|你问|你还|咱俩|咱们|一起|[0-9０-９]|[一两二三四五六七八九十半几][个碗杯次块张只口顿趟瓶包本条件晚号]/u

export function needsDetail(text) {
  let rest = String(text || '').replace(/[\s\p{P}\p{S}]/gu, '')
  let hits = 0
  rest = rest.replace(zodiac, () => {
    hits++
    return '\u0000'
  })
  for (const phrase of stock) {
    const parts = rest.split(phrase)
    hits += parts.length - 1
    rest = parts.join('\u0000')
  }
  if (!hits) return false
  for (const word of loose) rest = rest.split(word).join('')
  rest = rest.split('\u0000').join('')
  if (specific.test(rest)) return false
  for (const word of filler) rest = rest.split(word).join('')
  return chars(rest).length <= 4
}

export const detailHint = '这一句就够了。想多写一点，也可以。'

// Pick a cover that fits the story; longer words count for more. Once the
// writer chooses a cover themselves, this is no longer consulted.
const coverWords = {
  noodle: ['面条', '面馆', '拉面', '碗', '饭', '蛋', '吃', '火锅', '夜宵', '食堂', '外卖', '烧烤'],
  lamp: ['灯', '加班', '深夜', '熬夜', '办公室', '台灯', '值班'],
  dumplings: ['饺子', '年夜饭', '馄饨', '姥姥', '奶奶', '外婆', '包饺'],
  tangerine: ['橘', '橙', '柚', '水果', '剥'],
  umbrella: ['伞', '雨', '淋'],
  ticket: ['车票', '火车', '高铁', '车站', '机场', '航班', '站台', '登机'],
  thermos: ['保温杯', '热水', '温水', '开水', '茶', '咖啡', '感冒', '发烧', '生病'],
  chair: ['座', '位子', '椅', '聚会', '包间', '同学会', '入职'],
  earbud: ['耳机', '歌', '音乐', '唱', '演唱会'],
  key: ['钥匙', '搬家', '借住', '租房', '房间'],
  scarf: ['围巾', '降温', '外套', '手套', '下雪', '好冷', '冻'],
  camera: ['照片', '拍照', '合照', '相机', '自拍', '相册', '拍'],
  snack: ['糖', '零食', '口袋', '巧克力', '饼干'],
  note: ['纸条', '字条', '便利贴', '冰箱', '留言', '封信', '写信'],
  firework: ['烟花', '仙女棒', '跨年', '倒数', '倒计时', '零点', '除夕', '视频'],
}

export function pickCover(text, fallback = stories[0].kind) {
  const plain = String(text || '')
  const score = (kind) =>
    (coverWords[kind] || []).reduce((sum, word) => sum + (plain.split(word).length - 1) * chars(word).length, 0)
  let best = fallback
  let top = 0
  for (const { kind } of stories) {
    if (score(kind) > top) {
      best = kind
      top = score(kind)
    }
  }
  // A tie keeps the cover the writer already sees.
  return top > 0 && score(fallback) === top ? fallback : best
}

// The postmark: when the letter was wrapped, kept in the link as the writer's own
// YYYYMMDD plus a time-of-day digit (meta). No exact time and no place.
const times = ['清晨写的', '白天写的', '晚上写的', '深夜写的']
// 0 early morning 5-8, 1 day 9-16, 2 evening 17-21, 3 late night 22-4.
export const timeOfDay = (hour) => (hour >= 5 && hour <= 8 ? 0 : hour >= 9 && hour <= 16 ? 1 : hour >= 17 && hour <= 21 ? 2 : 3)
const two = (n) => String(n).padStart(2, '0')
export const metaFor = (date, style) =>
  date.getFullYear() + two(date.getMonth() + 1) + two(date.getDate()) + timeOfDay(date.getHours()) + style

const lunarDays = (n) =>
  n === 10 ? '初十' : n === 20 ? '二十' : n === 30 ? '三十' : ['初', '十', '廿'][Math.floor(n / 10)] + '一二三四五六七八九'[(n % 10) - 1]
// Browsers start 正月 of 2027 a day late and would stamp New Year's Day as 腊月三十, so
// its 30 days are counted from the real 初一. Kept after the site moves on to another
// year: a letter from 2027 may be opened again.
const newYear2027 = Date.UTC(2027, 1, 6)
// 腊月廿三 from the Chinese calendar, or 2月3日 where the browser cannot give one.
function dateLine(date) {
  const nth = (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - newYear2027) / 864e5 + 1
  if (nth >= 1 && nth <= 30) return '正月' + lunarDays(nth)
  try {
    const parts = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { month: 'long', day: 'numeric' }).formatToParts(date)
    const month = parts.find((p) => p.type === 'month')?.value || ''
    let day = parts.find((p) => p.type === 'day')?.value || ''
    if (/^\d{1,2}$/.test(day) && +day >= 1 && +day <= 30) day = lunarDays(+day)
    if (/^闰?[正一二三四五六七八九十冬腊]{1,2}月$/.test(month) && /^(初[一二三四五六七八九十]|十[一二三四五六七八九]|二十|廿[一二三四五六七八九]|三十)$/.test(day))
      return month + day
  } catch {
    /* fall back to the Western date */
  }
  return date.getMonth() + 1 + '月' + date.getDate() + '日'
}

// Two lines for the round stamp, such as 腊月廿三 / 深夜写的, or null without a
// usable meta (old links). A #g2= link has no year: it is taken to be the latest one that
// does not put the date after now, which is wrong once a year has passed, or where it is
// still the day before.
export function postmark(meta, now = new Date()) {
  const dated = /^(\d{4})(\d\d)(\d\d)([0-3])[lmba]$/.exec(meta || '')
  if (dated) return [dateLine(new Date(+dated[1], dated[2] - 1, +dated[3])), times[+dated[4]]]
  const m = /^(\d\d)(\d\d)([0-3])r?$/.exec(meta || '')
  if (!m) return null
  const month = +m[1] - 1
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  for (let year = now.getFullYear(); year > now.getFullYear() - 8; year--) {
    const date = new Date(year, month, +m[2])
    if (date.getMonth() !== month || date.getDate() !== +m[2]) continue
    if (date <= today) return [dateLine(date), times[+m[3]]]
  }
  return null
}
