import './fold.css'
import { groups, demo, theme } from '../mini/fold/catalog.js'
import { blank, edit, problem, publicPath, receive, selection, snapshot } from '../mini/fold/work.js'
import { poster } from '../mini/fold/art.js'
import { paperView } from './fold-paper.js'

document.title = '折纸送心意 · 岁岁有你'
document.querySelector('meta[name=theme-color]').content = '#f4f1e9'
const root = document.getElementById('root')
const $ = selector => root.querySelector(selector)
root.innerHTML = `<header><a href="#">‹　岁岁有你</a>
  <button data-do="motion" aria-pressed="false">减少动效</button></header>
  <main tabindex="-1"></main>`
const main = $('main')
const media = window.matchMedia('(prefers-reduced-motion: reduce)')
let reduced = media.matches
let draft = blank(), previous, work, sheet, view, objectUrl
let stage, page = 0, fromEditor = false
const variants = new Set()
const shape = fold => fold === 'boat' ? '纸船' : '纸花'
const explain = '都能当面拆，也能发全文图片。原样选用的句子还能发互动链接。'

// Templates contain fixed UI labels and catalog IDs only. Drafts and
// recipient text are assigned to DOM properties, never parsed as markup.
const button = (id, label, style = '') =>
  `<button type="button" data-do="${id}" class="${style}">${label}</button>`
const row = (...buttons) => `<div class="row">${buttons.join('')}</div>`
const shapes = () => `<div class="shapes" role="group" aria-label="折法">${['flower','boat'].map(f =>
  `<button data-do="${f}" aria-pressed="${draft.fold === f}"><span></span>${shape(f)}</button>`
).join('')}</div>`

function motion(value) {
  reduced = value
  $('[data-do=motion]').setAttribute('aria-pressed', String(value))
  if (value) view?.settle()
}
motion(reduced)
const preference = event => motion(event.matches)
if (media.addEventListener) media.addEventListener('change', preference)
else media.addListener(preference)

function show(next, html) {
  view?.stop()
  view = sheet = null
  if (objectUrl) URL.revokeObjectURL(objectUrl)
  objectUrl = null
  stage = next
  main.className = next
  main.innerHTML = html
  window.scrollTo(0, 0)
  main.focus({ preventScroll: true })
}

function editor(focus = false) {
  show('edit', `<div class="bar">${button('back','返回')}<h1>写一句话</h1>${button('pick','找一句')}</div>
    <div class="writing"><textarea aria-label="想留给对方的一句话" rows="5"
      placeholder="哪件小事，你还记得？" autocomplete="off"></textarea><output></output></div>
    <p role="status"></p>${button('undo','撤销替换')}${shapes()}
    ${button('fold','折起来','primary')}<p class="hint" id="how"></p>`)
  const field = $('textarea')
  field.value = draft.text
  function update() {
    $('output').textContent = Array.from(draft.text).length + ' / 80'
    $('[role=status]').textContent = draft.text ? problem(draft.text) : ''
    $('[data-do=fold]').disabled = !!problem(draft.text)
    $('[data-do=undo]').hidden = !previous
    $('#how').textContent = publicPath(draft)
      ? '原样使用可发互动链接。改字后可当面拆或发全文图片。'
      : '可以当面拆，或生成全文图片。草稿只在本页保留。'
  }
  field.oninput = () => {
    const changed = edit(draft, field.value)
    if (changed !== draft) previous = null
    draft = changed
    update()
  }
  update()
  if (focus) field.focus()
}

function picker() {
  const start = page * 3
  show('pick', `<div class="bar">${button('back','返回')}<h1>${theme}</h1>${button('write','自己写')}</div>
    <p class="hint">${explain}</p>
    ${groups.slice(start, start + 3).map(([id]) => `<section id="${id}">
      <p></p>${row(button('use-' + id,'用这句','outline'),button('swap-' + id,'换个说法'))}</section>`).join('')}
    ${button('next', page === 2 ? '回到前三句' : '再看三句','primary')}`)
  for (const [id] of groups.slice(start, start + 3)) option(id)
}
const sid = id => id + (variants.has(id) ? '.1' : '.0')
function option(id) {
  $('#' + id + ' p').textContent = selection(sid(id), draft.fold).text
}
function adopt(id) {
  const chosen = selection(id, draft.fold)
  if (!chosen) return
  if (draft.text && draft.sid !== id) {
    if (!window.confirm('用这句替换当前文字？\n\n' + chosen.text + '\n\n替换后可以撤销。')) return
    previous = draft
  }
  draft = chosen
  editor()
}

function sample() {
  work = snapshot(selection(demo, draft.fold))
  display('sample')
}

function display(next, closing = false) {
  const titles = { sample: '折一句话，送给你', done: '你的' + shape(work.fold),
    hand: '有一句话，折起来给你', receive: '有一句话，折起来给你', preview: '对方会这样拆开' }
  show(next, `<div class="scene"><canvas aria-hidden="true"></canvas><p aria-live="polite"></p></div>
    <div class="controls"><h1>${titles[next]}</h1>
    ${next === 'sample' ? shapes() : ''}<div id="read"></div><div id="actions"></div>
    <p role="status"></p></div>`)
  view = paperView($('.scene'), work, settled)
  turn(false, !closing)
}

function turn(open, instant = false) {
  window.scrollTo(0, 0)
  $('.scene').onclick = null
  $('#actions').innerHTML = ''
  $('#read').innerHTML = open
    ? row('<span class="hint">正在展开</span>', button('skip','直接读','outline'))
    : button('skip','跳过折叠','outline')
  view.turn(open, instant || reduced)
}

function settled(open, measured) {
  sheet = measured
  const scene = $('.scene')
  scene.onclick = open ? null : () => turn(true)
  $('#read').innerHTML = open ? row(button('close','重新折好','outline'), '<span></span>') :
    row(button('open',stage === 'sample' ? '拆开示例' : '拆开','primary'), button('read','直接读','outline'))
  let actions = ''
  if (stage === 'sample') {
    actions = row(button('write','自己写','outline'), button(open ? 'adopt' : 'pick',open ? '用这句' : '选一句','outline'))
    if (open) actions += button('pick','再看几句')
    actions += `<p class="hint">${explain}</p>`
  } else if (stage === 'done') {
    actions = row(button('hand','当面拆','primary'),button('image','发成品图','primary'))
    if (publicPath(work)) actions += button('preview','发互动链接','outline')
    actions += button('edit','继续改')
  } else if (stage === 'preview') {
    actions = '<p class="hint">链接不署名，可以被转发。拿到链接的人都能拆开。</p>'
    if (open && sheet && publicPath(work)) {
      actions += row(button('copy','复制链接','primary'), navigator.share ? button('send','分享链接','outline') : '')
    }
    actions += button('done','返回作品')
  } else if (stage === 'hand') actions = button('done','还给作者')
  else if (open) actions = '<a class="another" href="#fold">我也折一份</a>'
  $('#actions').innerHTML = actions
  if (!sheet) $('[role=status]').textContent = '暂时无法绘制纸张，仍可直接读。'
}

function image() {
  const status = $('[role=status]')
  if (!sheet) {
    status.textContent = '无法生成图片，请试试当面拆。'
    return
  }
  const trigger = $('[data-do=image]')
  const captured = work
  const canvas = document.createElement('canvas')
  const fail = () => { status.textContent = '图片生成失败，请重试或当面拆。' }
  try {
    poster(canvas, sheet, captured.fold)
    status.textContent = '正在生成图片…'
    canvas.toBlob(blob => {
      if (!trigger.isConnected || captured !== work || stage !== 'done') return
      if (!blob) return fail()
      show('image', `<div class="bar">${button('done','返回作品')}<h1>成品图预览</h1></div>
        <p class="hint">图片会显示全文。可以长按保存，也可以转发。</p>
        <img alt=""><a class="primary" download="一张纸.png">保存图片</a>
        <div id="share"></div><p role="status"></p>`)
      objectUrl = URL.createObjectURL(blob)
      const img = $('main img')
      img.alt = captured.text
      img.onload = () => {
        if (!img.isConnected) return
        const save = $('[download]')
        save.href = objectUrl
        if (navigator.canShare && typeof File !== 'undefined') {
          const files = [new File([blob], '一张纸.png', { type: 'image/png' })]
          if (navigator.canShare({ files })) {
            $('#share').innerHTML = button('file','分享图片','outline')
            $('[data-do=file]').onclick = () => share({ files })
          }
        }
      }
      img.onerror = () => { if (img.isConnected) $('[role=status]').textContent = '图片未能显示，请返回重试。' }
      img.src = objectUrl
    }, 'image/png')
  } catch { fail() }
}

async function share(data) {
  const status = $('[role=status]')
  try {
    await navigator.share(data)
  } catch (error) {
    if (error.name !== 'AbortError') status.textContent = '暂时无法分享，请复制链接或保存图片。'
  }
}
async function send(copy) {
  if (stage !== 'preview' || !sheet || !publicPath(work) || !$('.scene').classList.contains('flat')) return
  // Only public catalog snapshots can leave the page as a link.
  const url = location.origin + location.pathname + '#fold=1/' + work.sid + '/' + work.fold
  if (!copy) return share({ title: '有一句话，折起来给你', url })
  const status = $('[role=status]')
  try {
    await navigator.clipboard.writeText(url)
    status.textContent = '链接已复制'
  } catch {
    if (!status.isConnected) return
    status.textContent = '长按或选中复制链接'
    const field = document.createElement('input')
    field.readOnly = true
    field.value = url
    field.setAttribute('aria-label','互动链接')
    status.append(field)
    field.select()
  }
}

let lastTap
root.addEventListener('click', event => {
  const action = event.target.closest('[data-do]')?.dataset.do
  if (!action) return
  const last = lastTap
  lastTap = { clientX: event.clientX, clientY: event.clientY, timeStamp: event.timeStamp }
  if (event.detail && last && action !== 'skip' && event.timeStamp - last.timeStamp < 500 &&
    Math.abs(event.clientX - last.clientX) < 18 && Math.abs(event.clientY - last.clientY) < 18) return
  if (action === 'motion') return motion(!reduced)
  if (action === 'flower' || action === 'boat') {
    if (draft.fold === action) return
    draft = { ...draft, fold: action }
    if (stage === 'sample') sample()
    else {
      for (const item of root.querySelectorAll('.shapes button')) {
        item.setAttribute('aria-pressed', String(item.dataset.do === action))
      }
    }
  } else if (action === 'open') turn(true)
  else if (action === 'read') turn(true, true)
  else if (action === 'skip') view.settle()
  else if (action === 'close') turn(false, stage === 'hand' || stage === 'receive')
  else if (action === 'write') editor(true)
  else if (action === 'edit') editor()
  else if (action === 'pick') {
    fromEditor = stage === 'edit'
    picker()
  } else if (action === 'back') {
    if (stage === 'pick') return fromEditor ? editor() : sample()
    if (draft.text && !window.confirm('离开后这份草稿不会保留，确定放弃吗？')) return
    draft = blank(draft.fold)
    previous = null
    sample()
  } else if (action === 'undo' && previous) {
    draft = previous
    previous = null
    editor()
  } else if (action === 'next') {
    page = (page + 1) % 3
    picker()
  } else if (action.startsWith('swap-')) {
    const id = action.slice(5)
    if (variants.has(id)) variants.delete(id)
    else variants.add(id)
    option(id)
  } else if (action.startsWith('use-')) adopt(sid(action.slice(4)))
  else if (action === 'adopt') adopt(demo)
  else if (action === 'fold') {
    work = snapshot(draft)
    if (work) display('done', true)
  } else if (action === 'hand' || action === 'done' || action === 'preview') display(action)
  else if (action === 'image') image()
  else if (action === 'copy' || action === 'send') send(action === 'copy')
})

let width = window.innerWidth
window.addEventListener('resize', () => {
  if (width !== window.innerWidth) view?.resize()
  width = window.innerWidth
})
document.addEventListener('visibilitychange', () => { if (document.hidden) view?.settle() })

if (location.hash === '#fold') sample()
else {
  const match = /^#fold=1\/([a-c][1-3]\.[01])\/(flower|boat)$/.exec(location.hash)
  work = match && receive({ v: '1', sid: match[1], fold: match[2] })
  if (work) display('receive')
  else show('invalid', '<h1>这张纸没能打开</h1><p>请确认链接是否完整。</p><a href="#fold">自己折一份</a>')
}
