import './style.css'
import noodle from './noodle.svg'
import lamp from './lamp.svg'
import { encodeGift, decodeGift, linkFor, limits } from './link.js'
import { byKind, stories } from './stories.js'

// Eagerly resolve small URL strings, never preload the image bytes on a gift link.
const files = import.meta.glob('./art/*.webp', { eager: true, query: '?url', import: 'default' })
const art = Object.fromEntries(stories.map(({ kind }) => [kind, files['./art/' + kind + '.webp']]))
Object.assign(art, { noodle, lamp })
const wrapGift = (data) => ({ ...data, hook: ['有件小事，', '我一直记得。'], sign: '' })
let received = null,
  sample = stories[0],
  custom = null,
  writing = 'noodle',
  page = 'cover',
  pending = null,
  reply = '',
  draft = { to: '', from: '', memory: '', body: '' }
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
  }[name] +
  '"/></svg>'
const brand =
  '<span class="brand"><svg aria-hidden="true" width="28" height="28" viewBox="0 0 40 40"><g fill="#e83b1a">' +
  Array.from(
    { length: 8 },
    (_, i) => '<ellipse cx="20" cy="10" rx="5.7" ry="9" transform="rotate(' + 45 * i + ' 20 20)"/>',
  ).join('') +
  '</g><rect x="15.7" y="15.7" width="8.6" height="8.6" rx="1" fill="#ffce4e" transform="rotate(45 20 20)"/></svg>岁岁有你</span>'
const spark =
  '<svg aria-hidden="true" class="spark" viewBox="0 0 352 278"><path fill="currentColor" d="M45 22q1 22 17 24-16 2-17 24-2-22-18-24 16-2 18-24M310 185q1 14 13 16-12 1-13 16-2-15-12-16 10-2 12-16M83 202q0 13 10 14-10 1-10 14-2-13-11-14 10-2 11-14"/><path fill="#fff9ce" d="M80 40q1 15 11 17-11 1-11 15-2-13-11-15 9-2 11-17M310 61q1 25 18 27-17 1-18 26-2-25-19-26 17-2 19-27M36 155q1 14 11 15-10 1-11 15-1-14-10-15 9-1 10-15"/><path d="M42 122l-16-11m26-4-6-14m229 134 12 14m-25-6 4 11" stroke="currentColor" stroke-linecap="round" stroke-width="4" fill="none"/></svg>'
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
const browse = () => button('browse', '全部故事', 'back')
const home = '<a href="' + esc(location.pathname) + '" class="home-link">' + icon('back') + '祝福历首页</a>'
const bar = (btn) =>
  '<nav><a aria-label="岁岁有你 首页" href="' +
  esc(location.pathname) +
  '">' +
  brand +
  '</a>' +
  btn +
  '</nav>'

// Observe gallery thumbnails only while the grid is visible. A letter or
// a writer's selected cover never mounts a hidden copy of the full gallery.
let observer
function lazyArt() {
  const images = app.querySelectorAll('[data-src]')
  const load = (element) => {
    element.src = element.dataset.src
    element.removeAttribute('data-src')
  }
  if (!images.length) return
  if (!window.IntersectionObserver) {
    images.forEach(load)
    return
  }
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          load(entry.target)
          observer?.unobserve(entry.target)
        }
    },
    { rootMargin: '180px' },
  )
  images.forEach((el) => observer.observe(el))
}

function gallery(picker = false) {
  const heading = picker ? '挑一张封面' : '有件小事'
  const sub = picker ? '点一张继续写，刚才写的字会保留。' : '15 个小故事，拆开看看。喜欢哪张，就用它写一份。'
  const nav = picker ? button('cancelPicker', pickerFromGallery ? '返回故事' : '返回写卡', 'back') : home
  return (
    bar(nav) +
    '<main class="gallery"><header><div><h1 tabindex="-1">' +
    heading +
    '</h1><p>' +
    sub +
    '</p></div>' +
    (picker ? '' : button('start', '选图写卡', 'write', 'action')) +
    '</header><div class="shelf">' +
    stories
      .map(({ kind, title, tone }, i) => {
        const selected = picker && writing === kind
        const start = picker
          ? '<button type="button" aria-pressed="' + selected + '" data-kind="' + kind + '"'
          : '<a href="#little=' + kind + '" data-sample="' + kind + '"'
        return (
          start +
          ' class="tile ' +
          tone +
          '"><span class="scene"><span class="number">' +
          (selected ? '已选' : String(i + 1).padStart(2, '0')) +
          '</span>' +
          '<img draggable="false" alt="" data-src="' +
          art[kind] +
          '"></span><span class="caption">' +
          title +
          icon('right', 16) +
          '</span>' +
          (picker ? '</button>' : '</a>')
        )
      })
      .join('') +
    '</div></main>'
  )
}
const back = button('read', '回到信里', 'back')
const sign = (s) => (s.from ? '—— ' + s.from : '新年好')
const greeting = (s) => (s.to ? s.to + '，' : '') + '过年好！'
function cover(s) {
  const dedication = (s.from ? s.from + ' 给 ' : '送给 ') + (s.to || '你') + ' 的新春小礼'
  return (
    bar(custom ? button('write', '修改内容', 'write') : received ? home : browse()) +
    '<main class="pack"><div class="body" data-go="tear"><div class="from">' +
    esc(dedication) +
    '</div>' +
    '<h1 tabindex="-1">' +
    esc(s.hook[0]) +
    '<br><span>' +
    esc(s.hook[1]) +
    '<svg viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden="true"><path d="M4 13 Q40 5 117 8 T198 5 Q157 15 104 13 T4 18Z" fill="currentColor"/></svg></span></h1>' +
    '<div class="stage">' +
    spark +
    pic(s.kind, byKind.get(s.kind).title) +
    '</div></div>' +
    '<button id="strip" class="strip" data-go="tear" aria-label="拆开新春小礼，点一下或向右撕开">拆开看看' +
    arrow +
    '</button></main>' +
    '<div class="foot">' +
    (custom
      ? button('read', '预览正文', 'right')
      : button('write', received ? '我也写一份' : '用这张图写一份', 'write')) +
    '</div>'
  )
}
function read(s) {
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
    '</div><div class="note"><div class="to">' +
    esc(greeting(s)) +
    '</div>' +
    '<h1 tabindex="-1">' +
    esc(s.memory) +
    '</h1>' +
    (s.body ? '<p>' + esc(s.body) + '</p>' : '') +
    (s.sign ? '<p>' + esc(s.sign) + '</p>' : '') +
    '<div class="by"><b>' +
    esc(sign(s)) +
    '</b><span class="stamp">春</span></div></div></article>' +
    '<div class="choices">' +
    (custom
      ? button('share', '分享这份礼物', 'right', 'action') + button('write', '修改内容', 'write', 'alt')
      : button('save', '留张小签', 'keep', 'action') +
        (received
          ? button('reply', '回一句', 'reply', 'alt')
          : button('write', '用这张图写', 'write', 'alt'))) +
    '</div></main>' +
    '<div class="foot quiet">' +
    (custom ? button('save', '留张小签', 'keep') : button('finish', '就读到这里')) +
    '</div>'
  )
}
function end(s) {
  return (
    bar(received ? home : browse()) +
    '<main class="final">' +
    pic(s.kind) +
    '<h1 tabindex="-1">' +
    (s.to ? esc(s.to) + '，' : '') +
    '新年快乐。</h1><p class="small">合上这页就好。</p><div class="foot">' +
    button('read', '再读一遍', 'back') +
    button('write', custom ? '接着改' : '我也写一份', 'write') +
    '</div></main>'
  )
}
function write() {
  return (
    bar(button(custom ? 'cover' : 'return', '返回', 'back')) +
    '<main class="panel"><h1 tabindex="-1">有件小事，我还记得。</h1><p class="small">' +
    esc(byKind.get(writing).prompt) +
    '</p>' +
    '<form id="compose" autocomplete="off"><label for="memory">你记得的小事<span class="counter" id="memory-count">' +
    draft.memory.length +
    ' / 60</span></label>' +
    '<textarea id="memory" name="memory" rows="2" required maxlength="60" placeholder="那天，你……">' +
    esc(draft.memory) +
    '</textarea>' +
    '<label for="body">想说的话 <em>选填</em><span class="counter" id="body-count">' +
    draft.body.length +
    ' / 96</span></label>' +
    '<textarea id="body" name="body" rows="2" maxlength="96" placeholder="其实我当时……">' +
    esc(draft.body) +
    '</textarea>' +
    '<div class="fields"><div><label for="to">写给谁 <em>选填</em></label><input name="to" id="to" autocomplete="off" maxlength="8" placeholder="称呼" value="' +
    esc(draft.to) +
    '"></div>' +
    '<div><label for="from">你是谁 <em>选填</em></label><input id="from" name="from" autocomplete="off" maxlength="8" placeholder="署名" value="' +
    esc(draft.from) +
    '"></div></div>' +
    '<button type="button" data-go="picker" class="chosen">' +
    pic(writing) +
    '<span>' +
    byKind.get(writing).title +
    '</span><b>换封面</b>' +
    icon('swap', 16) +
    '</button>' +
    '<div id="warning" role="alert"></div><button type="submit" class="action full">预览这份礼物' +
    icon('right') +
    '</button><p class="small center">请用虚构内容试写。预览不会发送或保存。</p></form></main>'
  )
}
function response(s) {
  return (
    bar(back) +
    '<main class="panel"><h1 tabindex="-1">给' +
    esc(s.from || '对方') +
    '回一句</h1><p class="small">想说什么就写什么。也可以什么都不回。</p>' +
    '<label for="reply">你的话</label><textarea id="reply" maxlength="160" rows="4" placeholder="我还记得……">' +
    esc(reply) +
    '</textarea>' +
    button('copy', '复制这句话', 'copy', 'action full') +
    '<div role="status" class="status">复制后自己粘贴到聊天里，这里不会发送。</div></main><div class="foot">' +
    button('finish', '先不回了') +
    '</div>'
  )
}
function save() {
  return (
    bar(back) +
    '<main class="center"><h1 tabindex="-1" style="font-size:23px">一张新春小签</h1><p class="small" style="margin-top:6px">含信中内容。可长按图片，也可下载。</p><p role="status" id="rendering">正在制作小签…</p><img hidden alt="新春小签" class="shot" id="png"><a class="action" hidden id="dl" download="有件小事.png">' +
    icon('down') +
    '下载小签</a></main>'
  )
}
function share(s) {
  const url = linkFor(s, location.href)
  return (
    bar(back) +
    '<main class="panel">' +
    '<img class="preview-thumb" alt="" src="' +
    art[s.kind] +
    '">' +
    '<h1 class="center" tabindex="-1">把这件小事送给 TA</h1>' +
    '<div class="share-note"><strong>在私密预览中，只有获准访问的人能打开网页。</strong>链接本身包含可读的称呼和祝福，没有加密。任何拿到链接的人都能提取内容或转发，发出后无法撤回。</div>' +
    '<label for="link">分享链接</label><textarea id="link" class="share-link" readonly rows="2" spellcheck="false">' +
    esc(url) +
    '</textarea>' +
    button('copyLink', '复制分享链接', 'copy', 'action full') +
    '<div class="status" role="status">复制后发给对方，请保留完整链接。</div>' +
    '<div class="foot">' +
    button('cover', '看封面') +
    button('write', '修改内容') +
    '</div></main>' +
    '<div class="foot">' +
    button('reset', received ? '回到来信' : location.hash === '#little' ? '回到故事集' : '回到示例', 'back') +
    '</div>'
  )
}

function invalid() {
  return (
    bar('') +
    '<main class="panel"><h1 tabindex="-1">这份礼物没能打开</h1>' +
    '<p class="small">链接可能不完整，或这款封面还不受支持。请对方重新复制整条链接，再试一次。</p>' +
    button('reset', '先看看示例', 'right', 'action full') +
    '</main>'
  )
}

let prior = 'cover',
  pickerFromGallery = false
function show(key, initial = false) {
  if (pending) {
    clearTimeout(pending)
    pending = null
  }
  const s = current()
  if (key === 'write' && !custom && page !== 'picker') prior = page
  page = key
  const grid = key === 'gallery' || key === 'picker'
  observer?.disconnect()
  document.body.className = grid ? '' : byKind.get(s.kind).tone
  app.classList.toggle('wide', grid)
  app.innerHTML = grid
    ? gallery(key === 'picker')
    : { cover, read, finish: end, write, reply: response, save, share, invalid }[key](s)
  if (grid) lazyArt()
  window.scrollTo(0, 0)
  if (!initial) app.querySelector('h1').focus({ preventScroll: true })
  if (key === 'save') {
    const status = document.querySelector('#rendering')
    makePrint(s, status).catch(() => {
      status.textContent = '暂时生成不了图片。请返回信里，截图保存。'
    })
  }
}
function tear() {
  const front = document.querySelector('.pack')
  if (!front || pending) return
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
  app.append(layer)
  function stop() {
    layer.remove()
    clearTimeout(pending)
    pending = null
  }
  layer.addEventListener('click', (e) => {
    e.stopPropagation()
    stop()
  })
  pending = setTimeout(stop, 545)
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
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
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
  const el = e.target.closest('[data-go],[data-kind]')
  if (!el) return
  if (el.dataset.kind) {
    writing = el.dataset.kind
    show('write')
    return
  }
  const k = el.dataset.go
  if (k === 'tear') {
    tear()
    return
  }
  if (k === 'start') {
    prior = 'gallery'
    pickerFromGallery = true
    show('picker')
    return
  }
  if (k === 'cancelPicker') {
    show(pickerFromGallery ? 'gallery' : 'write')
    return
  }
  if (k === 'picker') pickerFromGallery = false
  if (k === 'browse' || (k === 'reset' && page === 'invalid')) {
    if (history.state?.littleGallery && page !== 'invalid') history.back()
    else location.replace('#little')
    return
  }
  if (k === 'reset') {
    custom = null
    reply = ''
    show(location.hash === '#little' ? 'gallery' : 'cover')
    return
  }
  if (k === 'write') {
    if (!custom) writing = current().kind
    show('write')
    return
  }
  if (k === 'copy' || k === 'copyLink') {
    const isLink = k === 'copyLink'
    const field = document.querySelector(isLink ? '#link' : '#reply')
    const status = app.querySelector('[role=status]')
    if (!field.value.trim()) {
      status.textContent = '先写一句，或直接合上。'
      field.focus()
      return
    }
    try {
      await navigator.clipboard.writeText(field.value)
      status.textContent = isLink ? '链接已复制。请确认对方有预览权限。' : '已复制。可以粘贴到聊天里了。'
    } catch {
      status.textContent = isLink
        ? '自动复制失败。请长按上面的链接，全选后复制。'
        : '请长按文字，全选后复制。'
      field.focus()
      field.select()
      field.setSelectionRange(0, field.value.length)
      field.scrollIntoView({ block: 'center' })
    }
    return
  }
  show(k === 'return' ? prior : k)
})
// Do not let native maxlength silently drop the end of a pasted story.
app.addEventListener('paste', (e) => {
  const field = e.target
  if (!e.clipboardData || !(field.name || field.id === 'reply') || field.maxLength < 0) return
  const pasted = e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n')
  const total = field.value.length - (field.selectionEnd - field.selectionStart) + pasted.length
  if (total <= field.maxLength) return
  e.preventDefault()
  const warning = document.querySelector(field.id === 'reply' ? '[role=status]' : '#warning')
  warning.textContent = '这段话太长了，没有粘贴。这一栏最多 ' + field.maxLength + ' 字，请缩短后再试。'
  warning.scrollIntoView({ block: 'nearest' })
})
app.addEventListener('input', (e) => {
  if (e.target.id === 'reply')
    app.querySelector('[role=status]').textContent = '复制后自己粘贴到聊天里，这里不会发送。'
  if (e.target.id === 'reply') reply = e.target.value
  if (e.target.name) {
    const { name, value } = e.target
    draft[name] = value
    const counter = document.getElementById(name + '-count')
    if (counter) counter.textContent = value.length + ' / ' + limits[name]
    document.getElementById('warning').textContent = ''
    e.target.setCustomValidity('')
  }
})
app.addEventListener('submit', (e) => {
  e.preventDefault()
  const fields = Object.fromEntries(new FormData(e.target))
  for (const key of Object.keys(fields)) draft[key] = fields[key].trim()
  if (!draft.memory) {
    const f = e.target.elements.memory
    f.setCustomValidity('写下一件你记得的小事就好。')
    f.reportValidity()
    return
  }
  const gift = wrapGift({ ...draft, kind: writing })
  try {
    encodeGift(gift)
  } catch (error) {
    document.getElementById('warning').textContent =
      error.message === 'lines'
        ? '小事和想说的话各最多 6 行，删掉几处换行再试试。'
        : '请检查输入内容，称呼和署名各限 8 字，小事限 60 字，想说的话限 96 字。'
    return
  }
  custom = gift
  show('cover')
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Tab' && pending) {
    document.querySelector('.lift')?.remove()
    clearTimeout(pending)
    pending = null
  }
  if (e.key !== 'Escape') return
  if (pending) show('read')
  else if (page === 'save' || page === 'reply' || page === 'share') show('read')
  else if (page === 'picker') show(pickerFromGallery ? 'gallery' : 'write')
  else if (page === 'write') show(custom ? 'cover' : prior)
  else if (page === 'read') show(custom ? 'cover' : 'finish')
})

async function makePrint(s, status) {
  const img = new Image()
  img.src = art[s.kind]
  await img.decode()
  const c = document.createElement('canvas')
  c.width = 1080
  const ctx = c.getContext('2d')
  const font = (n, w) => w + ' ' + n + 'px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'
  function lines(str, n, w = 500) {
    ctx.font = font(n, w)
    const rows = []
    for (const para of str.split('\n')) {
      let line = ''
      for (const ch of Array.from(para)) {
        if (ctx.measureText(line + ch).width > 863) {
          rows.push(line)
          line = ''
        }
        line += ch
      }
      rows.push(line)
    }
    return rows
  }
  const parts = [
    [s.memory, 60, 850, 86],
    [s.body, 45, 450, 74],
    [s.sign, 45, 450, 74],
  ]
    .filter((p) => p[0])
    .map(([t, n, w, h]) => [lines(t, n, w), n, w, h])
  const palette = getComputedStyle(document.body)
  const paper = palette.getPropertyValue('--sun').trim()
  const border = palette.getPropertyValue('--border').trim()
  c.height = 941 + parts.reduce((a, p) => a + p[0].length * p[3] + 35, 0)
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
  ctx.fillStyle = '#192649'
  let y = 730
  for (const [rows, n, w, h] of parts) {
    ctx.font = font(n, w)
    for (const l of rows) {
      ctx.fillText(l, 106, y)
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
let lastSample = ''
function route(initial = false) {
  const hash = location.hash
  if (!/^#(?:little(?:=|$)|gift)/.test(hash)) return
  const gift = decodeGift(hash)
  received = gift && wrapGift(gift)
  custom = null
  reply = ''
  if (hash === '#little') {
    show('gallery', initial)
    if (lastSample) app.querySelector('[data-sample="' + lastSample + '"]')?.focus()
    return
  }
  const story = hash.startsWith('#little=') && byKind.get(hash.slice(8))
  if (story) {
    if (page === 'gallery') history.replaceState({ littleGallery: true }, '', location.href)
    sample = story
    lastSample = story.kind
  }
  show(received || story ? 'cover' : 'invalid', initial)
}
window.addEventListener('hashchange', () => route())
route(true)
