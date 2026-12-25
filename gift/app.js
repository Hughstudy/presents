import './style.css'
import { art } from './art.js'
import { encodeGift, decodeGift, linkFor, limits } from './link.js'
import { byKind, stories } from './stories.js'
import {
  coverRows,
  coverTitle,
  detailHint,
  forgot,
  hookText,
  isPlain,
  isReply,
  knowsWords,
  letterLines,
  metaFor,
  needsDetail,
  pickCover,
  pickable,
  postmark,
  remembered,
  replyFor,
  segments,
  shareText,
  styleFor,
  styleOf,
  underlineSpans,
  wholes,
  wrapRows,
} from './words.js'

const brandTitle = '岁岁有你 · 想起你了'
const fields = Object.keys(limits)
const blank = () => Object.fromEntries(fields.map((field) => [field, '']))
let received = null,
  sample = stories[0],
  custom = null,
  writing = 'noodle',
  // The writer chose this cover; stop matching it to what they type.
  picked = false,
  // The cover says words were left, unless the writer switches to a thing remembered.
  plain = true,
  // Opened from the home page's write button (or #write), not from a letter.
  writeOnly = false,
  // Writing one back to the sender of the letter just read.
  re = false,
  page = 'cover',
  pending = null,
  reply = '',
  // The quick answer the reader tapped on the reply page, or 'prefill'.
  chosen = null,
  // The reader typed in the reply, or emptied it: from then on it is theirs.
  typed = false,
  // The one sentence the reader underlined, as 'part:index' (see letterLines).
  // Kept on this page only, never stored or put in a link.
  mark = null,
  // Only the destination of the pending Back action; no letter data.
  leavingShare = null,
  poster = null,
  draft = blank(),
  // The desk the words on screen belong to; see useDesk.
  desk = null
const app = document.querySelector('#app')
const esc = (t) =>
  String(t).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const icon = (name, size = 19) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="' +
  {
    swap: 'M20 10a8.2 8.2 0 0 0-14-4L3 9m0-6v6h6M4 14a8.2 8.2 0 0 0 14 4l3-3m0 6v-6h-6',
    write: 'M4 15 16 3a3 3 0 0 1 4 4L8 19l-6 2zM14 6l4 4M13 21h8',
    reply: 'M9 5 2 12l7 7v-4c5 0 9 1 12 5 0-7-2-11-12-11z',
    keep: 'M5 21V4q0-2 2-2h10q2 0 2 2v17l-7-5z',
    back: 'M20 12H4m7-7-7 7 7 7',
    close: 'M6 6l12 12M18 6 6 18',
    down: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    copy: 'M9 9h12v12H9zM14 5V3H3v11h2',
    right: 'M3 12h18m-7-7 7 7-7 7',
    more: 'M5 9l7 7 7-7',
    image: 'M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5M15.5 8.5h.01',
  }[name] +
  '"/></svg>'
const brand =
  '<span class="brand"><svg aria-hidden="true" width="28" height="28" viewBox="0 0 40 40"><g fill="#e83b1a">' +
  Array.from(
    { length: 8 },
    (_, i) => '<ellipse cx="20" cy="10" rx="5.7" ry="9" transform="rotate(' + 45 * i + ' 20 20)"/>',
  ).join('') +
  '</g><rect x="15.7" y="15.7" width="8.6" height="8.6" rx="1" fill="#ffce4e" transform="rotate(45 20 20)"/></svg>岁岁有你</span>'
const sparkPaths = [
  [
    'currentColor',
    'M45 22q1 22 17 24-16 2-17 24-2-22-18-24 16-2 18-24M310 185q1 14 13 16-12 1-13 16-2-15-12-16 10-2 12-16M83 202q0 13 10 14-10 1-10 14-2-13-11-14 10-2 11-14',
  ],
  [
    '#fff9ce',
    'M80 40q1 15 11 17-11 1-11 15-2-13-11-15 9-2 11-17M310 61q1 25 18 27-17 1-18 26-2-25-19-26 17-2 19-27M36 155q1 14 11 15-10 1-11 15-1-14-10-15 9-1 10-15',
  ],
]
const sparkStroke = 'M42 122l-16-11m26-4-6-14m229 134 12 14m-25-6 4 11'
const spark =
  '<svg aria-hidden="true" class="spark" viewBox="0 0 352 278">' +
  sparkPaths.map(([fill, d]) => '<path fill="' + fill + '" d="' + d + '"/>').join('') +
  '<path d="' +
  sparkStroke +
  '" stroke="currentColor" stroke-linecap="round" stroke-width="4" fill="none"/></svg>'
const swoosh = 'M4 13 Q40 5 117 8 T198 5 Q157 15 104 13 T4 18Z'
const arrow =
  '<svg aria-hidden="true" width="43" height="20" viewBox="0 0 43 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M1 10H40M31 2l10 8-10 8"/></svg>'
const pic = (kind, alt = '') => '<img draggable="false" alt="' + alt + '" src="' + art[kind] + '">'
const button = (action, label, ic, css = '') =>
  '<button type="button" data-go="' +
  action +
  '" class="' +
  css +
  '">' +
  (ic ? icon(ic) : '') +
  label +
  '</button>'
const current = () => custom || received || sample
const browse = () => button('browse', '回到年信', 'back')
const homeButton = () => button('home', '回到首页', 'back')
const home = '<a href="' + esc(location.pathname) + '" class="home-link">' + icon('back') + '首页</a>'
const bar = (btn) =>
  '<nav><a aria-label="岁岁有你 首页" href="' +
  esc(location.pathname) +
  '">' +
  brand +
  '</a>' +
  btn +
  '</nav>'
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
// A name, or "TA" with the spaces it needs between Chinese characters.
const name = (n) => (n ? esc(n) : ' TA ')

// A direct link has no originating list entry. Return to the matching day
// without exposing the previous page or saving any of the gift's text.
function backToLetters() {
  if (!mayLeave()) return false
  if (history.state?.fromLetters) {
    history.back()
    return true
  }
  const story = location.hash.startsWith('#little=') && byKind.get(location.hash.slice(8))
  history.replaceState({ letterKind: story?.kind, showLetters: true }, '', location.pathname)
  location.reload()
  return true
}
// The write page opened from the home page goes back to the top of it.
function goHome() {
  if (history.state?.fromLetters) {
    history.back()
    return
  }
  history.replaceState(null, '', location.pathname)
  location.reload()
}
// A letter being written stays tied to the letter it answers or started from, and to
// whether it goes back to that sender or to someone else. Each pairing has a desk of
// its own, so no one can be sent words meant for another. Desks live in this page only.
const desks = new Map()
const writePage = 'to #write'
const sent = new Set()
const newDesk = (id = Math.random().toString(36).slice(2)) => ({
  id,
  re: false,
  draft: blank(),
  writing: 'tangerine',
  picked: false,
  plain: true,
})
function useDesk(next) {
  if (desk) Object.assign(desk, { draft, writing, picked, plain })
  desk = next
  ;({ re, draft, writing, picked, plain } = desk)
}
// Sit down to write from the page in the address bar. True on the first visit, when
// the usual names and picture should be laid out; later visits keep what was chosen.
function writeFrom(toSender) {
  const place = (toSender ? 're ' : 'to ') + location.hash
  const first = !desks.has(place)
  if (first) desks.set(place, { ...newDesk(), re: toSender })
  useDesk(desks.get(place))
  return first
}
// Changing a wrapped letter, after a refresh say: with no other unsent words at the page
// it was written from, that page keeps it. Another draft there is never replaced.
function keepDesk() {
  const place = (re ? 're ' : 'to ') + location.hash
  if (!desks.has(place)) desks.set(place, desk)
}
// Words that only this page holds. Wrapped ones live on in their own link; names alone don't count.
// A wrapped letter is the same one only if every field, the picture and the cover's words are.
const sealed = (words, kind, plain) => JSON.stringify([...fields.map((field) => words[field].trim()), kind, plain])
function unsent(one) {
  const { draft: words, writing: kind, plain: says } = one === desk ? { draft, writing, plain } : one
  return ['memory', 'body', 'hook'].some((field) => words[field].trim()) && one.wrapped !== sealed(words, kind, says)
}
const mayLeave = () =>
  ![...desks.values(), desk].some(unsent) || confirm('写的内容还没包好，回首页就没有了。确定离开吗？')
// A letter that was sent is finished: the next one from the same place starts blank.
// Words changed since then are not, and stay.
function clearDesk() {
  if (unsent(desk)) return
  for (const [place, one] of desks) if (one === desk) desks.delete(place)
}
// The share page of a letter wrapped earlier in this tab, or of one from before a reload.
function deskOf(letter) {
  const known = [...sent].find((one) => one.id === history.state.desk)
  if (known) {
    const { draft: words, writing: kind, plain: says } = known === desk ? { draft, writing, plain } : known
    if (kind === letter.kind && says === isPlain(letter) && fields.every((field) => words[field].trim() === letter[field])) return known
  }
  return { ...newDesk(), re: isReply(letter), plain: isPlain(letter) }
}
// What went into the link is wrapped; the form may already hold newer words.
const markWrapped = () => (desk.wrapped = sealed(custom, custom.kind, isPlain(custom)))
// Going home reloads the page, so a draft that was never wrapped would be lost.
function leaveWriting() {
  if (mayLeave()) goHome()
}
const back = button('read', '回到信里', 'back')
const sign = (s) => (s.from ? '—— ' + s.from : styleOf(s) ? '' : '新年好')
// Letters open with the name alone: a New Year wish is the writer's to make. Those sent
// before, and the examples, keep the one they came with.
const greeting = (s) => (styleOf(s) ? (s.to ? s.to + '：' : '') : (s.to ? s.to + '，' : '') + '过年好！')
const addressed = (s) => (s.to ? s.to + ' 亲启' : styleOf(s) ? '一封信' : '一封新年信')
// The round postmark: the day it was wrapped in the Chinese calendar and the time
// of day. Old links have none.
function stampMark(s) {
  const lines = postmark(s.meta)
  return lines
    ? '<div class="postmark" role="img" aria-label="' +
        esc(lines.join('，')) +
        '"><span>' +
        esc(lines[0]) +
        '</span><span>' +
        esc(lines[1]) +
        '</span></div>'
    : ''
}
function cover(s) {
  const note = addressed(s)
  // Public examples have their own teasers. Private covers never quote the story.
  const hook = !custom && !received && s.hook
  const [lead, ...rows] = coverRows(s)
  return (
    bar(custom ? button('write', '修改内容', 'write') : received ? home : browse()) +
    '<main class="pack"><div class="body" data-go="tear"><div class="from' +
    (s.to ? ' addressed' : '') +
    '">' +
    esc(note) +
    '</div>' +
    // One sentence for screen readers, two or three lines on screen.
    '<h1 tabindex="-1" aria-label="' +
    esc(hook ? hook.join('') : coverTitle(s)) +
    '">' +
    (hook
      ? esc(hook[0]) + '<br>'
      : '<span class="lead">' + esc(lead) + '</span>' + rows.slice(0, -1).map((row) => esc(row) + '<br>').join('')) +
    '<span class="hl">' + esc(hook ? hook[1] : rows[rows.length - 1]) + '<svg viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden="true"><path d="' +
    swoosh +
    '" fill="currentColor"/></svg></span></h1>' +
    '<div class="stage">' +
    stampMark(s) +
    spark +
    pic(s.kind, byKind.get(s.kind).title) +
    '</div></div>' +
    '<button id="strip" class="strip" data-go="tear" aria-label="拆开这封信，点一下或向右撕开">拆开看看' +
    arrow +
    '</button></main>' +
    // A received letter offers nothing else before it is opened.
    (received && !custom
      ? ''
      : '<div class="foot">' +
        (custom && styleOf(custom)
          ? button('read', '预览正文', 'right') +
            '<button type="button" class="text-link quiet" data-says aria-label="封面' +
            otherWords() +
            '">' +
            otherWords() +
            '</button><span role="status" class="sr" id="cover-says"></span>'
          : custom
            ? button('read', '预览正文', 'right')
            : button('write', '用这张图写一件', 'write')) +
        '</div>')
  )
}
// The other thing the cover could say, one tap away while the writer looks at it. Nothing
// is guessed from the words of the letter, and the choice stays when they are changed. The
// postmark stays too: only wrapping stamps. A letter sent before keeps its own words.
const saying = (s, plain) => ({ ...s, meta: s.meta.slice(0, -1) + styleFor(plain, re) })
const otherWords = () =>
  '换成「' + (plain ? (re ? '我也记得' : '我还记得') : coverRows(saying(custom, true)).slice(-1)[0]) + '」'
function switchWords() {
  plain = !plain
  custom = saying(custom, plain)
  show('cover', true)
  app.querySelector('[data-says]').focus({ preventScroll: true })
  app.querySelector('#cover-says').textContent = '封面现在写着：' + coverTitle(custom)
}
// A received, fully open letter lets the reader underline one sentence.
const picking = () => !custom && !!received
// The text with a place to turn between words, or left to the browser where it cannot tell.
const flowing = (text) => (knowsWords() ? wholes(text).map(esc).join('<wbr>') : esc(text))
const wordy = () => (knowsWords() ? ' class="phrased"' : '')
// One part of the letter, with each sentence the reader may underline as a button. The
// writer's preview has the same spans, so its lines turn where the reader's will.
function words(s, part) {
  const text = part === 'hook' ? hookText(s) : s[part]
  return segments(text)
    .map((piece, index) => {
      if (!pickable(piece)) return flowing(piece)
      const core = piece.trimEnd()
      if (!picking()) return '<span>' + flowing(core) + '</span>' + esc(piece.slice(core.length))
      const key = part + ':' + index
      return (
        // A span with the button role, not <button>: a button always lays out as an
        // inline block, so a sentence could not wrap and flow like the rest of the text.
        '<span role="button" tabindex="0" class="pick" data-pick="' +
        key +
        '" aria-pressed="' +
        (mark === key) +
        '">' +
        flowing(core) +
        '</span>' +
        esc(piece.slice(core.length))
      )
    })
    .join('')
}
function rest(s) {
  return (
    (s.body ? '<p' + wordy() + '>' + words(s, 'body') + '</p>' : '') +
    (s.sign ? '<p>' + esc(s.sign) + '</p>' : '') +
    '<div class="by"><b>' +
    esc(sign(s)) +
    '</b><span class="stamp">春</span></div>'
  )
}
const from = (s) => (s.from ? esc(s.from) : ' TA')
// Closing the page is enough. Underlining and replying are there for who wants them.
function choices(s) {
  const hint = '看完合上就好。' + (letterLines(s).length ? '喜欢哪一句，点一下能划线。' : '')
  return (picking() ? '<p class="small pick-hint">' + hint + '</p>' : '') + choiceRow(s)
}
function choiceRow(s) {
  return (
    '<div class="choices">' +
    (custom
      ? button('share', isPlain(s) ? '送出这封信' : '送出这件小事', 'right', 'action') + button('write', '修改内容', 'write', 'alt')
      : received
        ? mark
          ? button('marked', '看看划了线的信', 'image', 'action wide')
          : button('reply', '回一句', 'reply', 'alt wide')
        : button('save', '留张小签', 'keep', 'action') + button('write', '用这张图写一件', 'write', 'alt')) +
    '</div>'
  )
}
// Optional links to write one too: back to the sender by name, or to someone else.
function writeLinks(s) {
  if (!received || custom || !s.from) return button('write', isPlain(s) ? '我也写一句' : '我也写一件', 'write')
  return (
    '<span class="write-back">' +
    button('writeBack', isPlain(s) ? '也给' + esc(s.from) + '写一句' : '我也记得一件，写给' + esc(s.from), 'write', 'text-link') +
    button('write', '写给别人', '', 'text-link') +
    '</span>'
  )
}
function readFoot() {
  const save = button('save', '留张小签', 'keep')
  return (
    '<div class="foot quiet">' +
    (custom
      ? save
      : received
        ? save + button('finish', '就读到这里') + writeLinks(current())
        : button('finish', '就读到这里')) +
    '</div>'
  )
}
function read(s) {
  // The memory in large type, the writer's own words right after it.
  return (
    bar(
      custom
        ? button('cover', '预览封面', 'back')
        : received
          ? button('finish', '收好啦', 'close')
          : browse(),
    ) +
    '<main class="letter"><article class="sheet"><div class="print">' +
    spark +
    pic(s.kind) +
    '</div><div class="note">' +
    (greeting(s) ? '<div class="to">' + esc(greeting(s)) + '</div>' : '') +
    (hookText(s) ? '<div class="hook' + (knowsWords() ? ' phrased' : '') + '">' + words(s, 'hook') + '</div>' : '') +
    '<div class="fold"><h1 tabindex="-1"' +
    wordy() +
    '>' +
    words(s, 'memory') +
    '</h1><div class="rest">' +
    rest(s) +
    '</div></div></div></article>' +
    choices(s) +
    '</main>' +
    readFoot()
  )
}
// After the seal the letter unfolds once, by itself. A tap finishes it at once.
function openFold() {
  const fold = app.querySelector('.fold')
  fold.classList.add('folding')
  fold.addEventListener('animationend', (e) => e.animationName === 'fold-open' && settle())
  for (const el of app.querySelectorAll('.pick-hint, .choices, .foot.quiet')) el.classList.add('later')
}
function settle() {
  for (const el of app.querySelectorAll('.folding, .later')) el.classList.remove('folding', 'later')
}
// Underline one sentence, or take the line away again. Only one at a time.
function underline(key) {
  mark = mark === key ? null : key
  for (const el of app.querySelectorAll('[data-pick]')) el.setAttribute('aria-pressed', el.dataset.pick === mark)
  app.querySelector('.choices').outerHTML = choiceRow(current())
}
const markedLine = (s) => letterLines(s).find((line) => line.part + ':' + line.index === mark)
function marked(s) {
  return (
    bar(back) +
    '<main class="center"><h1 tabindex="-1" style="font-size:23px">划了线的信</h1><p class="small" style="margin-top:6px">长按图片发给' +
    from(s) +
    '，不发也没关系。</p><p role="status" id="rendering">正在画线…</p><img hidden alt="划了线的信" class="shot" id="png"><a class="action" hidden id="dl" download="划了线的信.png">' +
    icon('down') +
    '下载</a><div>' +
    button('reply', '也回一句话', '', 'text-link') +
    '</div></main>'
  )
}
function end(s) {
  return (
    bar(received ? home : browse()) +
    '<main class="final">' +
    pic(s.kind) +
    '<h1 tabindex="-1">' +
    (styleOf(s) ? '就读到这里。' : (s.to ? esc(s.to) + '，' : '') + '新年快乐。') +
    '</h1><p class="small">合上这页就好。</p><div class="foot">' +
    button('read', '再读一遍', 'back') +
    (custom ? button('write', '接着改', 'write') : writeLinks(s)) +
    '</div></main>'
  )
}
// The cover as it will read, updated while typing. A name for the reader is optional.
const coverLine = () =>
  '封面：' +
  (draft.to.trim() ? draft.to.trim() + ' 亲启 · ' : '') +
  coverTitle({ ...draft, from: draft.from.trim() || '你的名字', meta: styleFor(plain, re) }) +
  (draft.to.trim() ? '' : '。写上称呼，更像只给 TA 的信')
function coverSummary() {
  const { title, tone } = byKind.get(writing)
  return (
    '<span class="swatch ' + tone + '"><img alt="" src="' +
    art[writing] +
    '"></span><span><small>封面</small><b>' +
    esc(title) +
    '</b></span><span class="swap">换一张' +
    icon('more', 16) +
    '</span>'
  )
}
function write() {
  return (
    bar(button(custom ? 'cover' : 'return', '返回', 'back')) +
    '<main class="panel compose"><h1 tabindex="-1" class="phrased">' +
    (re && plain
      ? '想跟' + name(draft.to) + '<wbr>说句什么？'
      : re
      ? '你也记得一件<wbr>和' + name(draft.to) + '有关的<wbr>小事吗？'
      : '想跟 TA 说点什么？') +
    '</h1>' +
    '<p class="small">那天的小事，或今天的一句问候。</p>' +
    '<form id="compose" autocomplete="off" novalidate><label for="memory" class="sr">想对 TA 说的话</label>' +
    '<textarea id="memory" name="memory" rows="3" aria-required="true" maxlength="60" aria-describedby="nudge" placeholder="比如：刚剥了个橘子，突然想起你。">' +
    esc(draft.memory) +
    '</textarea><div class="row under"><button type="button" class="text-link" data-hint>给我个提示</button>' +
    '<span class="counter" id="memory-count">' +
    draft.memory.length +
    ' / 60</span></div><p class="hint" id="hint" aria-live="polite"></p>' +
    '<p class="nudge" id="nudge" aria-live="polite">' +
    (needsDetail(draft.memory) ? detailHint : '') +
    '</p>' +
    '<div class="sign-row"><label for="from">你的署名</label><input id="from" name="from" autocomplete="off" maxlength="8" aria-required="true" placeholder="TA 平时怎么叫你" value="' +
    esc(draft.from) +
    '"></div>' +
    // Show the picture as the writer types. Only the optional words are tucked away.
    '<details class="covers" id="covers"><summary>' +
    coverSummary() +
    '</summary><div class="cover-grid" role="group" aria-label="选一张封面"></div></details>' +
    '<details class="extras" id="extras"' +
    (draft.body || draft.hook || (draft.to && !re) ? ' open' : '') +
    '><summary>再加一点<small>称呼、心里话、开场白</small>' +
    icon('more', 18) +
    '</summary>' +
    '<label for="to">写给谁</label><input name="to" id="to" autocomplete="off" maxlength="8" aria-describedby="cover-line" placeholder="你平时怎么叫 TA" value="' +
    esc(draft.to) +
    '"><p class="small cover-line" id="cover-line">' +
    esc(coverLine()) +
    '</p>' +
    '<label for="body">还想说的话<span class="counter" id="body-count">' +
    draft.body.length +
    ' / 96</span></label>' +
    '<textarea id="body" name="body" rows="2" maxlength="96" placeholder="比如：下次见面，换我带给你。">' +
    esc(draft.body) +
    '</textarea>' +
    '<label for="hook">拆开先看到的一句<span class="counter" id="hook-count">' +
    draft.hook.length +
    ' / 24</span></label>' +
    '<input id="hook" name="hook" autocomplete="off" maxlength="24" placeholder="猜猜我今天碰见了谁？" value="' +
    esc(draft.hook) +
    '"></details>' +
    '<div id="warning" role="alert"></div><button type="submit" class="action full">包好，看看 TA 收到的样子' +
    icon('right') +
    '</button></form></main>'
  )
}
function setCover(kind) {
  writing = kind
  const summary = app.querySelector('#covers summary')
  if (summary) summary.innerHTML = coverSummary()
  for (const el of app.querySelectorAll('[data-cover]')) el.setAttribute('aria-pressed', el.dataset.cover === kind)
}
// One question under the words. A picture the writer chose sets the scene: the first
// question is about that one.
const questions = [
  '今天看到什么，让你想起了 TA？',
  'TA 最近有什么小变化，是你留意到的？',
  ...stories.map((story) => story.prompt),
]
function suggest() {
  const hint = document.getElementById('hint')
  const scene = picked ? writing : ''
  const same = hint.dataset.scene === scene
  const first = scene ? questions.indexOf(byKind.get(scene).prompt) : 0
  const next = same ? (Number(hint.dataset.at) + 1) % questions.length : first
  Object.assign(hint.dataset, { scene, at: next })
  hint.textContent = questions[next]
  document.getElementById('nudge').textContent = ''
}
// Until the writer picks one, the cover follows the words in the letter.
function matchCover() {
  if (picked) return
  const next = pickCover(draft.memory + '\n' + draft.body, writing)
  if (next !== writing) setCover(next)
}
// Quick answers: a key, its label and what it puts in the field.
const quickAnswers = (s) =>
  isPlain(s)
    ? [['got', '收到啦', '收到啦。'], ['thanks', '谢谢你想着我', '谢谢你想着我。']]
    : [['remember', '原来你还记得', remembered], ['forgot', '我都忘了', forgot]]
function response(s) {
  return (
    bar(back) +
    '<main class="panel ask"><h1 tabindex="-1" class="phrased">想回' +
    name(s.from) +
    '<wbr>一句吗？</h1><p class="small">复制后到聊天里发给' +
    from(s) +
    '，不回也没关系。</p>' +
    '<div class="quick">' +
    [...quickAnswers(s), ['none', '都不是']]
      .map(
        ([key, label]) =>
          '<button type="button" class="chip" data-quick="' + key + '" aria-pressed="' + (chosen === key) + '">' + label + '</button>',
      )
      .join('') +
    '</div>' +
    '<label for="reply">回给' +
    name(s.from) +
    '的话</label><textarea id="reply" maxlength="160" rows="3" placeholder="点上面一句，或者自己写">' +
    esc(reply) +
    '</textarea>' +
    button('copy', '复制回复，粘贴到聊天里', 'copy', 'action full') +
    '<div role="status" class="status" id="reply-status">复制后自己粘贴到聊天里，这里不会发送。</div></main><div class="foot">' +
    button('finish', '先不回了') +
    '</div>'
  )
}
function answer(choice) {
  const field = app.querySelector('#reply')
  const status = app.querySelector('#reply-status')
  if (chosen === null && field.value.trim()) {
    status.textContent = '已保留你写的话。想换成建议的话，可以先清空输入框。'
    field.focus()
    return
  }
  chosen = choice
  reply = quickAnswers(current()).find(([key]) => key === choice)?.[2] || ''
  field.value = reply
  for (const el of app.querySelectorAll('[data-quick]'))
    el.setAttribute('aria-pressed', el.dataset.quick === String(choice))
  status.textContent =
    choice === 'none' ? '没关系，想说什么就写什么，也可以直接合上。' : '可以再改改，然后复制到聊天里。'
  if (reply) {
    field.classList.remove('filled')
    void field.offsetWidth
    field.classList.add('filled')
    field.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' })
  }
}
const keepsake = (s) => (styleOf(s) ? '小签' : '新春小签')
function save(s) {
  return (
    bar(back) +
    '<main class="center"><h1 tabindex="-1" style="font-size:23px">一张' +
    keepsake(s) +
    '</h1><p class="small" style="margin-top:6px">含信中内容。可长按图片，也可下载。</p><p role="status" id="rendering">正在制作小签…</p><img hidden alt="' +
    keepsake(s) +
    '" class="shot" id="png"><a class="action" hidden id="dl" download="' +
    (isPlain(s) ? '一封信' : '有件小事') +
    '.png">' +
    icon('down') +
    '下载小签</a></main>'
  )
}
function share(s) {
  const url = linkFor(s, location.href)
  const ready = poster?.url === url
  return (
    bar(back) +
    '<main class="panel send">' +
    '<h1 class="center" tabindex="-1">把' +
    (isPlain(s) ? '这封信' : '这件小事') +
    '送给<wbr>' +
    name(s.to) +
    '</h1>' +
    // The cover picture is the default way to send: it is made as soon as the page opens.
    '<p role="status" class="status" id="poster-status">' +
    (ready ? '' : '正在包好封面…') +
    '</p><img class="shot" id="poster-png" alt="封面图：' +
    esc(coverTitle(s)) +
    '"' +
    (ready ? ' src="' + poster.uri + '"' : ' hidden') +
    '><p class="center poster-hint" id="poster-hint"' +
    (ready ? '' : ' hidden') +
    '>长按图片，发给' +
    name(s.to) +
    '。扫码就能拆开。</p>' +
    '<a class="alt full" id="poster-dl" download="' +
    (isPlain(s) ? '一封信' : '一件小事') +
    '-封面.png"' +
    (ready ? ' href="' + poster.uri + '"' : ' hidden') +
    '>' +
    icon('down') +
    '下载封面图</a>' +
    '<details class="covers by-link" id="by-link"><summary>或者发链接<span class="swap">' +
    icon('more', 16) +
    '</span></summary><div class="by-link-body">' +
    '<label for="share-text">发到微信的话</label><textarea id="share-text" class="share-link" readonly rows="4" spellcheck="false">' +
    esc(shareText(s, url)) +
    '</textarea>' +
    button('copyText', '复制文案和链接', 'copy', 'action full') +
    '<div class="status" role="status" id="copy-status">粘贴到和 TA 的聊天里，链接要完整。</div>' +
    '<div class="center">' +
    button('copyLink', '只复制链接', '', 'text-link') +
    '</div></div></details>' +
    '<p class="small center">图和链接里都装着这封信，只发给 TA 一个人就好。</p>' +
    '<div class="foot">' +
    button('cover', '看封面') +
    button('write', '修改内容') +
    '</div></main>' +
    '<div class="foot">' +
    (history.state?.giftShare === 'received' ? button('reset', '回到来信', 'back') : writeOnly ? homeButton() : browse()) +
    '</div>'
  )
}

function invalid() {
  return (
    bar('') +
    '<main class="panel"><h1 tabindex="-1">这份礼物没能打开</h1>' +
    '<p class="small">先刷新一次。还是打不开的话，链接可能不完整，请对方重新复制整条链接。</p>' +
    button('browse', '看看新年信', 'right', 'action full') +
    '</main>'
  )
}

// While the writer is on the share page, the address bar holds the gift link,
// so WeChat's own "send to friend" menu forwards the letter instead of this page.
function address(key) {
  if (key === 'share' && custom && !history.state?.giftShare) {
    // Preserve the original URL as its own history entry. Never duplicate its
    // payload in history.state. A link opened elsewhere has no sender marker.
    const giftShare = received ? 'received' : writeOnly ? 'write' : 'sample'
    sent.add(desk)
    markWrapped()
    // The desk's id is random and means nothing outside this tab.
    history.pushState({ giftShare, desk: desk.id }, '', linkFor(custom, location.href))
  }
  // Only the sender's name may reach the title, never the letter itself.
  document.title =
    key === 'share' && custom ? coverTitle(custom) : received ? coverTitle(received) : brandTitle
}

let prior = 'cover'
function leaveShare(target) {
  if (leavingShare) return
  leavingShare = target
  history.back()
}

function show(key, initial = false) {
  if (pending) {
    clearTimeout(pending)
    pending = null
  }
  const s = current()
  if (key === 'write' && !custom) prior = page
  if (key === 'write' && custom) keepDesk()
  page = key
  address(key)
  document.body.className = byKind.get(s.kind).tone
  // The reply starts from the sentence underlined now, until the reader makes it theirs.
  if (key === 'reply' && !typed && (chosen === null || chosen === 'prefill')) {
    const line = markedLine(s)
    reply = line ? replyFor(line, s) : ''
    chosen = reply ? 'prefill' : null
  }
  app.innerHTML = { cover, read, finish: end, write, reply: response, save, marked, share, invalid }[key](s)
  window.scrollTo(0, 0)
  if (!initial) app.querySelector('h1').focus({ preventScroll: true })
  // Fetch only the generator while the sender previews. The image stays local
  // and can still be made if the connection drops before they tap Share.
  // WebKit can remember a failed offline import even after reconnecting.
  if (key === 'cover' && custom && navigator.onLine !== false) loadQR().catch(() => {})
  if (key === 'share') makePoster()
  if (key === 'save' || key === 'marked') {
    const status = document.querySelector('#rendering')
    makePrint(s, status, key === 'marked' ? markedLine(s) : null).catch(() => {
      status.textContent = '暂时生成不了图片。请返回信里，截图保存。'
    })
  }
}
function tear() {
  const front = document.querySelector('.pack')
  if (!front || pending) return
  if (reduced()) {
    show('read')
    return
  }
  const r = front.getBoundingClientRect()
  const layer = document.createElement('div')
  layer.className = 'lift'
  layer.setAttribute('aria-hidden', 'true')
  layer.style.cssText =
    'left:' + r.left + 'px;top:' + (r.top + scrollY) + 'px;width:' + r.width + 'px;height:' + r.height + 'px'
  front.querySelector('.strip').tabIndex = -1
  layer.append(front)
  show('read')
  openFold()
  app.append(layer)
  function stop() {
    layer.remove()
    clearTimeout(pending)
    pending = null
  }
  layer.addEventListener('click', (e) => {
    e.stopPropagation()
    stop()
    settle()
  })
  pending = setTimeout(stop, 905)
}
// Try the Clipboard API, then a selected field (some in-app browsers only allow
// that), and finally leave the text selected for a long press.
async function copy(text, field, status, done, manual) {
  try {
    await navigator.clipboard.writeText(text)
    status.textContent = done
    return
  } catch {
    /* fall back to the selection below */
  }
  const start = Math.max(0, field.value.indexOf(text))
  field.focus()
  field.select()
  field.setSelectionRange(start, start + text.length)
  let copied = false
  try {
    copied = document.execCommand('copy')
  } catch {
    copied = false
  }
  status.textContent = copied ? done : manual
  if (!copied) field.scrollIntoView({ block: 'center' })
}
let drag = null
app.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('#strip')
  if (el) {
    drag = { el, x: e.clientX, id: e.pointerId }
    el.setPointerCapture(e.pointerId)
  }
})
app.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return
  const d = Math.max(0, e.clientX - drag.x)
  if (!reduced())
    drag.el.style.transform =
      'translateX(' + Math.min(d, 55) * 0.28 + 'px) rotate(' + -Math.min(d, 55) * 0.05 + 'deg)'
})
app.addEventListener('pointercancel', () => {
  if (drag) drag.el.style.transform = ''
  drag = null
})
app.addEventListener('pointerup', (e) => {
  if (!drag) return
  const d = e.clientX - drag.x
  drag.el.style.transform = ''
  drag = null
  if (d >= 32) {
    ignoreClick = true
    tear()
    setTimeout(() => (ignoreClick = false), 360)
  }
})
let ignoreClick = false
app.addEventListener('click', async (e) => {
  if (ignoreClick && e.detail) {
    ignoreClick = false
    return
  }
  if (e.target.closest('nav a') && !mayLeave()) return e.preventDefault()
  if (e.target.closest('[data-says]')) return switchWords()
  const pick = e.target.closest('[data-cover]')
  if (pick && byKind.has(pick.dataset.cover)) {
    picked = true
    setCover(pick.dataset.cover)
    // A question already on screen moves to the new scene; one never asked for stays hidden.
    const hint = document.getElementById('hint')
    if (hint.textContent && hint.dataset.scene !== writing) suggest()
    const details = app.querySelector('#covers')
    details.open = false
    details.querySelector('summary').focus()
    return
  }
  if (app.querySelector('.folding')) {
    settle()
    // A tap only finishes the unfolding; a button pressed from the keyboard still works.
    if (e.detail) return
  }
  // One question to jog the memory, only when asked for. It never goes into the letter.
  if (e.target.closest('[data-hint]')) {
    suggest()
    return
  }
  const sentence = e.target.closest('[data-pick]')
  if (sentence) {
    underline(sentence.dataset.pick)
    return
  }
  const quick = e.target.closest('[data-quick]')
  if (quick) {
    answer(quick.dataset.quick)
    return
  }
  const el = e.target.closest('[data-go]')
  if (!el) return
  const k = el.dataset.go
  if (k === 'tear') {
    tear()
    return
  }
  if (page === 'share' && ['read', 'write', 'cover', 'reset', 'home', 'browse'].includes(k)) {
    leaveShare(k)
    return
  }
  if (k === 'home') {
    goHome()
    return
  }
  if (k === 'return' && writeOnly && !custom) {
    leaveWriting()
    return
  }
  if (k === 'browse' || (k === 'finish' && !received)) {
    backToLetters()
    return
  }
  if (k === 'writeBack' && received && !custom) {
    // Back to the sender: the names swap and the picture stays.
    if (writeFrom(true)) {
      draft.to = received.from
      draft.from = received.to
      writing = received.kind
      picked = true
      // "我也记得一件" was their own choice; words left for them are answered in kind.
      plain = isPlain(received)
    }
    show('write')
    return
  }
  if (k === 'write') {
    if (!custom) {
      // "用这张图写" keeps the sample's picture; a reply to a letter starts from it.
      if (writeFrom(false)) {
        writing = current().kind
        picked = !received && !writeOnly
      }
    }
    show('write')
    return
  }
  if (k === 'copy') {
    const field = app.querySelector('#reply')
    const status = app.querySelector('#reply-status')
    if (!field.value.trim()) {
      status.textContent = '先选一句，或者自己写一句。也可以直接合上。'
      field.focus()
      return
    }
    await copy(field.value, field, status, '已复制。可以粘贴到聊天里了。', '请长按文字，全选后复制。')
    return
  }
  if (k === 'copyText' || k === 'copyLink') {
    const field = app.querySelector('#share-text')
    const url = linkFor(custom, location.href)
    await copy(
      k === 'copyLink' ? url : field.value,
      field,
      app.querySelector('#copy-status'),
      k === 'copyLink' ? '链接已复制，去微信里粘贴给 TA。' : '已复制。去微信里粘贴给 TA 吧。',
      k === 'copyLink'
        ? '自动复制失败。请长按选中的链接，再复制。'
        : '自动复制失败。请长按上面的文字，全选后复制。',
    )
    return
  }
  show(k === 'return' ? prior : k)
})
// The cover pictures load only when the writer opens the picker.
app.addEventListener(
  'toggle',
  (e) => {
    if (e.target.id !== 'covers' || !e.target.open) return
    const grid = e.target.querySelector('.cover-grid')
    if (grid.childElementCount) return
    grid.innerHTML = stories
      .map(
        ({ kind, title, tone }) =>
          '<button type="button" class="' + tone + '" data-cover="' +
          kind +
          '" aria-pressed="' +
          (kind === writing) +
          '" aria-label="' +
          esc(title) +
          '" title="' +
          esc(title) +
          '"><img alt="" src="' +
          art[kind] +
          '"></button>',
      )
      .join('')
  },
  true,
)
// Do not let native maxlength silently drop the end of a pasted story.
app.addEventListener('paste', (e) => {
  const field = e.target
  if (!e.clipboardData || !(field.name || field.id === 'reply') || field.maxLength < 0) return
  const pasted = e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n')
  const total = field.value.length - (field.selectionEnd - field.selectionStart) + pasted.length
  if (total <= field.maxLength) return
  e.preventDefault()
  const warning = field.id === 'reply' ? document.querySelector('#reply-status') : warningBy(field)
  warning.textContent = '这段话太长了，没有粘贴。这一栏最多 ' + field.maxLength + ' 字，请缩短后再试。'
  warning.scrollIntoView({ block: 'nearest' })
})
app.addEventListener('input', (e) => {
  const field = e.target
  if (field.id === 'reply') {
    reply = field.value
    chosen = null
    typed = true
    for (const el of app.querySelectorAll('[data-quick]')) el.setAttribute('aria-pressed', 'false')
    app.querySelector('#reply-status').textContent = '复制后自己粘贴到聊天里，这里不会发送。'
    return
  }
  if (!fields.includes(field.name)) return
  const { name: key, value } = field
  draft[key] = value
  const counter = document.getElementById(key + '-count')
  if (counter) counter.textContent = value.length + ' / ' + limits[key]
  document.getElementById('warning').textContent = ''
  field.removeAttribute('aria-invalid')
  if (key === 'memory') {
    const nudge = document.getElementById('nudge')
    const text = needsDetail(value) ? detailHint : ''
    if (nudge.textContent !== text) nudge.textContent = text
    // One suggestion at a time under the words.
    if (text) document.getElementById('hint').textContent = ''
  }
  if (key === 'memory' || key === 'body') matchCover()
  document.getElementById('cover-line').textContent = coverLine()
})
// The one warning line moves to the field it is about.
function warningBy(field) {
  const warning = document.getElementById('warning')
  ;(field.closest('.sign-row') || field).after(warning)
  return warning
}
app.addEventListener('submit', (e) => {
  e.preventDefault()
  const form = e.target
  for (const key of fields) draft[key] = (form.elements[key]?.value ?? draft[key]).trim()
  const stop = (key, message) => {
    const field = form.elements[key]
    const fold = field.closest('#extras')
    if (fold) fold.open = true
    field.setAttribute('aria-invalid', 'true')
    const warning = warningBy(field)
    warning.textContent = message
    field.focus({ preventScroll: true })
    // The field and the line under it are one block; show both, the line first.
    field.scrollIntoView({ block: 'nearest' })
    warning.scrollIntoView({ block: 'nearest' })
  }
  if (!draft.memory) return stop('memory', '先写一句，再包好。')
  if (!draft.from) return stop('from', '署个名吧，TA 会在封面上看到是谁写的。')
  for (const key of fields) {
    if (draft[key].split('\n').length > 6) return stop(key, '最多 6 行，删掉几处换行再试试。')
    if (draft[key].length > limits[key]) return stop(key, '这一栏最多 ' + limits[key] + ' 字，请缩短一点。')
  }
  // Wrapping again restamps it with the local date and time of day.
  const now = new Date()
  if (now.getFullYear() < 2000) {
    warningBy(form.elements.memory).textContent = '这台设备的日期好像不对，调好再包。'
    return
  }
  const gift = { ...draft, kind: writing, meta: metaFor(now, styleFor(plain, re)) }
  try {
    encodeGift(gift)
  } catch {
    // Only characters that a link cannot carry are left, such as half of an emoji.
    warningBy(form.elements.memory).textContent = '有些字符没法放进信里，换个写法再试试。'
    return
  }
  custom = gift
  show('cover')
})
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.pick) {
    e.preventDefault()
    underline(e.target.dataset.pick)
    return
  }
  // Moving on by keyboard finishes both the cover and the unfolding letter.
  if (e.key === 'Tab') {
    document.querySelector('.lift')?.remove()
    clearTimeout(pending)
    pending = null
    settle()
  }
  if (e.key !== 'Escape') return
  if (pending) show('read')
  else if (page === 'share') leaveShare('read')
  else if (page === 'save' || page === 'reply' || page === 'marked') show('read')
  else if (page === 'write' && app.querySelector('#covers[open]')) {
    app.querySelector('#covers').open = false
    app.querySelector('#covers summary').focus()
  } else if (page === 'write') custom ? show('cover') : writeOnly ? leaveWriting() : show(prior)
  else if (!received && !custom) backToLetters()
  else if (page === 'read') show(custom ? 'cover' : 'finish')
  else if (custom && page === 'cover') show('write')
})

const loaded = (src) => {
  const img = new Image()
  img.src = src
  return img.decode().then(() => img)
}
function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
const font = (n, w) => w + ' ' + n + 'px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'

// line: the underlined sentence ({ part, index }), or null for a plain keepsake.
async function makePrint(s, status, line = null) {
  const img = await loaded(art[s.kind])
  const c = document.createElement('canvas')
  c.width = 1080
  const ctx = c.getContext('2d')
  // Wrapped rows, each with where it starts in str, so a sentence can be found again.
  function lines(str, n, w = 500) {
    ctx.font = font(n, w)
    return wrapRows(str, (row) => ctx.measureText(row).width <= 863)
  }
  const hook = hookText(s) ? lines(hookText(s), 45, 650) : []
  const parts = [
    ['memory', s.memory, 60, 850, 86],
    ['body', s.body, 45, 450, 74],
    ['sign', s.sign, 45, 450, 74],
  ]
    .filter((p) => p[1])
    .map(([part, t, n, w, h]) => [part, lines(t, n, w), n, w, h])
  // Where the underlined sentence starts and ends in its part's text.
  let mark = null
  if (line) {
    const pieces = segments(line.part === 'hook' ? hookText(s) : s[line.part])
    const start = pieces.slice(0, line.index).join('').length
    mark = { part: line.part, start, end: start + pieces[line.index].trimEnd().length }
  }
  // A hand-drawn red stroke under each row the sentence covers.
  function underlineRows(part, rows, n, y0, h) {
    if (mark?.part !== part) return
    ctx.font = font(n, part === 'hook' ? 650 : part === 'memory' ? 850 : 450)
    const fill = ctx.fillStyle
    ctx.fillStyle = '#d8341b'
    for (const span of underlineSpans(rows, mark.start, mark.end)) {
      const row = rows[span.row].text
      const x = 106 + ctx.measureText(row.slice(0, span.from)).width
      const w = ctx.measureText(row.slice(span.from, span.to)).width
      const y = y0 + span.row * h + n * 0.16
      try {
        ctx.save()
        ctx.translate(x, y)
        ctx.scale(w / 200, (n * 0.32) / 20)
        ctx.fill(new Path2D(swoosh))
      } catch {
        ctx.fillRect(x, y, w, n * 0.12)
      } finally {
        ctx.restore()
      }
    }
    ctx.fillStyle = fill
  }
  const palette = getComputedStyle(document.body)
  const paper = palette.getPropertyValue('--sun').trim()
  const border = palette.getPropertyValue('--border').trim()
  const hookHeight = hook.length ? hook.length * 64 + 22 : 0
  // Without a name there is no greeting, and everything under it moves up.
  const up = greeting(s) ? 0 : 84
  c.height = 941 - up + hookHeight + parts.reduce((a, p) => a + p[1].length * p[4] + 35, 0)
  ctx.fillStyle = border
  ctx.fillRect(0, 0, 1080, c.height)
  ctx.fillStyle = '#fffaf0'
  ctx.fillRect(32, 32, 1016, c.height - 64)
  ctx.fillStyle = paper
  ctx.fillRect(32, 32, 1016, 490)
  for (let i = 0; i < 25; i++) {
    ctx.fillStyle = '#fffaf0'
    ctx.beginPath()
    ctx.arc(52 + i * 40.6, 524, 17, 0, Math.PI * 2)
    ctx.fill()
  }
  const width = (477 * img.naturalWidth) / img.naturalHeight
  ctx.drawImage(img, (1080 - width) / 2, 37, width, 477)
  ctx.fillStyle = '#ae341b'
  ctx.font = font(43, 650)
  ctx.fillText(greeting(s), 106, 634, 858)
  // The teasing line, in the greeting's red, before the memory.
  underlineRows('hook', hook, 45, 716 - up, 64)
  ctx.font = font(45, 650)
  hook.forEach((row, i) => ctx.fillText(row.text, 106, 716 - up + i * 64))
  ctx.fillStyle = '#192649'
  let y = 730 - up + hookHeight
  for (const [part, rows, n, w, h] of parts) {
    underlineRows(part, rows, n, y, h)
    ctx.font = font(n, w)
    for (const row of rows) {
      ctx.fillText(row.text, 106, y)
      y += h
    }
    y += 35
  }
  ctx.font = font(44, 600)
  ctx.textAlign = 'right'
  ctx.fillText(sign(s), 842, c.height - 129, 740)
  ctx.fillStyle = '#c73415'
  ctx.fillRect(872, c.height - 190, 94, 94)
  ctx.font = font(67, 700)
  ctx.fillStyle = 'white'
  ctx.fillText('春', 951, c.height - 120)
  if (mark) {
    ctx.textAlign = 'left'
    ctx.fillStyle = '#ae341b'
    ctx.font = font(30, 600)
    ctx.fillText((s.to || '我') + '划了这一句', 106, c.height - 52, 700)
  }
  if (status.isConnected) {
    const uri = c.toDataURL('image/png')
    if (!uri.startsWith('data:image/png')) throw Error('canvas')
    const image = document.querySelector('#png'),
      download = document.querySelector('#dl')
    image.src = download.href = uri
    image.hidden = download.hidden = false
    status.hidden = true
  }
}

async function makePoster() {
  const s = custom
  const url = linkFor(s, location.href)
  const status = app.querySelector('#poster-status')
  if (poster?.url === url) return
  try {
    const uri = await drawCover(s, url)
    poster = { url, uri }
    if (!status.isConnected) return
    const image = app.querySelector('#poster-png'),
      download = app.querySelector('#poster-dl')
    image.src = download.href = uri
    image.hidden = download.hidden = app.querySelector('#poster-hint').hidden = false
    status.textContent = ''
  } catch {
    if (!status.isConnected) return
    status.textContent = '暂时生成不了图片，发链接也一样。'
    app.querySelector('#by-link').open = true
  }
}

// Keep four clear modules on all sides, and use whole source pixels for each
// module. The separate large view uses the same matrix as the printable card.
function qrImage(qr, maxWidth, margin = 4) {
  const n = qr.getModuleCount()
  const cell = Math.floor(maxWidth / (n + 2 * margin))
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = (n + 2 * margin) * cell
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#111'
  for (let r = 0; r < n; r++) {
    for (let col = 0; col < n; col++) {
      if (qr.isDark(r, col)) ctx.fillRect((col + margin) * cell, (r + margin) * cell, cell, cell)
    }
  }
  return canvas
}

const loadQR = () => import('qrcode-generator')

// The names are printed. The QR carries the complete letter URL.
async function drawCover(s, url) {
  const [{ default: qrcode }, img] = await Promise.all([loadQR(), loaded(art[s.kind])])
  const qr = qrcode(0, url.length > 500 ? 'L' : 'M')
  qr.addData(url)
  qr.make()
  const dense = qr.getModuleCount() > 65
  const stamp = qrImage(qr, dense ? 530 : 338)
  const W = 1080,
    H = 1440,
    L = 54,
    R = W - 54,
    T = 54,
    B = H - 54,
    seam = dense ? 810 : 1010
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')
  const css = getComputedStyle(document.body)
  const v = (key) => css.getPropertyValue(key).trim()
  const tone = byKind.get(s.kind).tone
  const night = tone === 'lamp' || tone === 'dusk'
  const ink = v('--front')
  const strip = tone === 'sun' ? '#d83418' : night ? '#ffce58' : v('--border')
  const stripInk = night ? '#182652' : '#fff9df'
  const page = '#fbf2dd'
  ctx.fillStyle = page
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  rounded(ctx, L, T, R - L, B - T, 18)
  ctx.clip()
  if (tone === 'lamp') {
    const g = ctx.createLinearGradient(L, T, R, seam)
    g.addColorStop(0, '#5b70b8')
    g.addColorStop(1, '#303d77')
    ctx.fillStyle = g
  } else ctx.fillStyle = v('--sun')
  ctx.fillRect(L, T, R - L, seam - T)
  const sheen = ctx.createLinearGradient(L, T, R, seam)
  sheen.addColorStop(0, 'rgba(255,246,217,.32)')
  sheen.addColorStop(0.58, 'rgba(255,246,217,0)')
  sheen.addColorStop(1, 'rgba(167,91,23,.12)')
  ctx.fillStyle = sheen
  ctx.fillRect(L, T, R - L, seam - T)
  // The crimped top edge of the paper packet.
  ctx.fillStyle = 'rgba(97,74,22,.09)'
  for (let x = L + 4; x < R; x += 13) ctx.fillRect(x, T, 3, 36)
  ctx.fillStyle = 'rgba(146,90,35,.16)'
  ctx.fillRect(L, T + 36, R - L, 2)
  ctx.fillStyle = strip
  ctx.fillRect(L, seam, R - L, B - seam)
  ctx.restore()
  ctx.fillStyle = page
  for (const x of [L, R]) {
    ctx.beginPath()
    ctx.arc(x, seam, 24, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.strokeStyle = night ? 'rgba(58,67,119,.6)' : 'rgba(255,245,187,.82)'
  ctx.lineWidth = 4
  ctx.setLineDash([18, 12])
  ctx.beginPath()
  ctx.moveTo(L + 44, seam + 3)
  ctx.lineTo(R - 44, seam + 3)
  ctx.stroke()
  ctx.setLineDash([])

  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = ink
  const note = addressed(s)
  const noteSize = s.to ? 56 : 38
  ctx.font = font(noteSize, s.to ? 850 : 650)
  ctx.fillText(note, W / 2, 178, 640)
  const noteWidth = Math.min(ctx.measureText(note).width, 640)
  const dash = 178 - noteSize * 0.36
  ctx.globalAlpha = 0.65
  ctx.fillRect(W / 2 - noteWidth / 2 - 66, dash, 42, 3)
  ctx.fillRect(W / 2 + noteWidth / 2 + 24, dash, 42, 3)
  ctx.globalAlpha = 1
  const [lead, ...rows] = coverRows(s)
  const title = rows.join('')
  ctx.font = font(60, 800)
  const leadWidth = Math.min(ctx.measureText(lead).width, 900)
  ctx.font = font(88, 900)
  const titleWidth = Math.min(ctx.measureText(title).width, 900)
  // The same round postmark as on the page cover, slightly tilted, top right. Long names
  // reach under it there, so it moves down beside the title where that leaves room.
  const mark = postmark(s.meta)
  if (mark) {
    const free = R - 112 - 76 - 12 - W / 2
    const low = Math.max(noteWidth / 2 + 66, leadWidth / 2) > free && titleWidth / 2 <= free
    ctx.save()
    ctx.translate(R - 112, low ? 384 : T + 132)
    ctx.rotate(-0.2)
    ctx.globalAlpha = 0.85
    ctx.strokeStyle = ink
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(0, 0, 76, 0, Math.PI * 2)
    ctx.stroke()
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.arc(0, 0, 67, 0, Math.PI * 2)
    ctx.stroke()
    ctx.font = font(27, 750)
    ctx.fillText(mark[0], 0, -6, 118)
    ctx.font = font(22, 600)
    ctx.fillText(mark[1], 0, 28, 118)
    ctx.restore()
  }
  ctx.font = font(60, 800)
  ctx.fillText(lead, W / 2, 284, 900)
  ctx.font = font(88, 900)
  const top = 450,
    bottom = seam - 35
  const scale = Math.min((R - L - 40) / 352, (bottom - top) / 278)
  // The underline and sparkles are decoration: a browser without SVG paths
  // in canvas still gets the title, picture and QR code.
  try {
    ctx.save()
    ctx.translate(W / 2 - titleWidth * 0.44, 408)
    ctx.scale((titleWidth * 0.88) / 200, 1.2)
    ctx.fillStyle = v('--wild')
    ctx.fill(new Path2D(swoosh))
    ctx.restore()
    ctx.save()
    ctx.translate(W / 2 - (352 * scale) / 2, top + (bottom - top - 278 * scale) / 2)
    ctx.scale(scale, scale)
    for (const [fill, d] of sparkPaths) {
      ctx.fillStyle = fill === 'currentColor' ? v('--wild') : fill
      ctx.fill(new Path2D(d))
    }
    ctx.strokeStyle = v('--wild')
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.stroke(new Path2D(sparkStroke))
  } catch {
    /* draw without decoration */
  } finally {
    ctx.restore()
  }
  ctx.fillStyle = ink
  ctx.fillText(title, W / 2, 404, 900)
  const height = bottom - top - 30
  const width = Math.min((height * img.naturalWidth) / img.naturalHeight, R - L - 120)
  const drawn = (width * img.naturalHeight) / img.naturalWidth
  ctx.drawImage(img, W / 2 - width / 2, top + 15 + (height - drawn) / 2, width, drawn)

  const box = stamp.width
  const bx = L + (dense ? 35 : 58)
  const by = Math.round(seam + (B - seam - box) / 2)
  ctx.drawImage(stamp, bx, by)
  const tx = bx + box + (dense ? 32 : 52)
  const middle = by + box / 2
  ctx.textAlign = 'left'
  ctx.fillStyle = stripInk
  ctx.font = font(dense ? 54 : 62, 850)
  ctx.fillText('长按识别，', tx, middle - 46)
  ctx.fillText('拆开看看', tx, middle + 40)
  const after = tx + ctx.measureText('拆开看看').width + 22
  ctx.strokeStyle = stripInk
  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(after, middle + 18)
  ctx.lineTo(after + 74, middle + 18)
  ctx.moveTo(after + 52, middle)
  ctx.lineTo(after + 74, middle + 18)
  ctx.lineTo(after + 52, middle + 36)
  ctx.stroke()
  ctx.globalAlpha = 0.82
  ctx.font = font(30, 600)
  const about = isPlain(s) || (dense && styleOf(s)) ? '' : dense ? ' · 新年信' : ' · 一件我还记得的小事'
  ctx.fillText('岁岁有你' + about, tx, middle + 107, R - tx - 30)
  ctx.globalAlpha = 1
  const uri = c.toDataURL('image/png')
  if (!uri.startsWith('data:image/png')) throw Error('canvas')
  return uri
}

function route(initial = false) {
  const hash = location.hash
  if (!/^#(?:little(?:=|$)|gift|g2=|write$)/.test(hash)) return
  const target = leavingShare
  leavingShare = null
  const letter = decodeGift(hash)
  if (letter && history.state?.giftShare) {
    // Refresh or Forward in this tab. Rebuild the sender view from the existing
    // URL only. Back will supply the original address, even after a refresh.
    custom = letter
    useDesk(deskOf(letter))
    writing = letter.kind
    for (const field of fields) draft[field] = letter[field]
    markWrapped()
    picked = true
    writeOnly = history.state.giftShare === 'write'
    show('share', initial)
    return
  }
  received = letter
  // Leaving the share page of a letter that was written on the plain write page.
  const wrapped = page === 'share' && writeOnly
  writeOnly = hash === '#write'
  const story = hash.startsWith('#little=') && byKind.get(hash.slice(8))
  if (story) sample = story
  // Staying brings up the unsent words that leaving would have lost.
  if (target === 'home' && mayLeave()) return goHome()
  if (target === 'browse' && backToLetters()) return
  if (custom && ['read', 'cover', 'write'].includes(target)) return show(target)

  custom = null
  reply = ''
  chosen = null
  typed = false
  mark = null
  if (writeOnly) {
    // Going back or forward to the write page brings up its own unsent words, never the
    // letter on the page just left. Only "修改内容" (target, above) edits that letter.
    if (page === 'share') wrapped ? desks.has(writePage) || desks.set(writePage, desk) : clearDesk()
    writeFrom(false)
    show('write', initial)
    return
  }
  if (page === 'share') clearDesk()
  useDesk(newDesk())
  show(received || story ? 'cover' : 'invalid', initial)
}
// Back can cross two entries with identical fragments when a recipient
// deliberately sends the same letter. Handle that traversal as well.
window.addEventListener('popstate', () => {
  const letter = page === 'share' ? custom : received
  if (letter && location.hash === encodeGift(letter) && (page === 'share') !== !!history.state?.giftShare) route()
})
window.addEventListener('hashchange', () => route())
route(!history.state?.fromLetters)
