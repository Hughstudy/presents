// 随心剪: pick a shape, put it anywhere on the folded paper, adjust it, cut.
// A dashed shape is not cut yet. The paper itself is worked out in
// cut-sheet.js, and everything after the cutting is shared in cut-stage.js.
import { drawSheet, flatten, middle, papers, tilt } from './cut-paper.js'
import {
  blank, difference, necks, outline, parts, place, shapes, side, snip, touches, whole,
} from './cut-sheet.js'
import { $, $$, stage } from './cut-stage.js'
import { suggest } from './cut-suggest.js'
import { takeBloom, turnLimit } from './cut-bloom.js'
import { biggest, key, readDraft, smallest } from './cut-draft.js'
import { drawTable, drawWindow, printShadow, shadows } from './cut-window.js'
import './cut-free.css'

const zoom = 1.15
const centre = middle(zoom)
const snap = 6
const slope = Math.SQRT1_2
const half = n => Math.round(n * 2) / 2
const clamp = (n, low, high) => Math.min(high, Math.max(low, n))
const line = points => 'M' + points.map(p => p.map(n => +n.toFixed(2)).join()).join('L') + 'Z'
const drawn = rows => outline(rows).map(line).join('')
const icons = shapes.map(s => line(s.points))
// Turned the way people draw them, for the buttons only.
const upright = [-45, 90, 90, 0, 90, -90]

let color = 0, shape = 0, shadow = 0
// What was done, and the paper after each step. Undo goes back further, to
// the sheets in `cleared`.
let steps = [], sheets = [{ rows: blank(), pieces: 1, found: [], fallen: [] }], cleared = []
// Dashed shapes: one that the maker places, or a group from the random button.
let waiting = null
let offered = false, thin = null, checking, loops, flat
let saved = true, opened = false, modelStep, lift
// The last message, if a warning must not push it away.
let told = ''
// The two backgrounds as they were last drawn.
const painted = {}, root = document.getElementById('root')
let later, resizing, desk = { w: 0, h: 0 }
const sheet = () => sheets[sheets.length - 1]

const table = stage({
  name: '随心剪',
  title: '随心剪一朵',
  turnLimit,
  gold: false,
  links: '<a href="#cut">剪窗花</a>\n  <a href="#cut-free" aria-current="page">随心剪</a>',
  marks: `<div class="marks">
        <div id="board" tabindex="0" role="application" aria-label="折好的纸" aria-describedby="hint">
          <svg viewBox="0 0 280 280" aria-hidden="true">
            <clipPath id="paper"><path /></clipPath>
            <g transform="translate(140 ${centre}) rotate(${tilt * 180 / Math.PI}) scale(${zoom}) translate(-100 -100)">
              <g id="guide">
                <path d="M0 0H200V200Z"/>
                <g id="first-petal" transform="translate(130 50)">
                  <circle r="21"/><path d="${icons[0]}" transform="rotate(21) scale(18)"/>
                </g>
              </g>
              <path id="ghost" /><g id="scraps"></g><g id="thin"></g><g id="gone" clip-path="url(#paper)"></g><g id="waiting"></g>
              <g id="grip"><path /><circle r="9" /></g>
            </g>
          </svg>
        </div>
        <button id="swap">留另一块</button>
      </div>`,
  tools: `<div class="blades" role="group" aria-label="剪口形状">
          ${shapes.map((s, i) => `<button data-shape="${i}"><svg viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true"><path d="${icons[i]}" transform="rotate(${upright[i]})" /></svg>${s.name}</button>`).join('')}
        </div>
        <div class="strip" id="idle">
          <div class="papers" role="group" aria-label="纸色">
            ${papers.map((p, i) => `<button data-paper="${i}" style="--ink:${p.dark}"><i></i>${p.name}</button>`).join('')}
          </div>
          <div class="history">
            <button id="random">随机</button>
            <button id="undo">撤销</button>
            <button id="clear">重剪</button>
          </div>
        </div>
        <div class="strip" id="adjust" role="group" aria-label="调整还没剪的形状">
          <button data-turn="-15">左转</button>
          <button data-turn="15">右转</button>
          <button data-size="0.87">小一点</button>
          <button data-size="1.15">大一点</button>
          <button id="other">换一组</button>
          <button id="cancel">取消</button>
        </div>
        <button id="go" class="primary"></button>`,
  draw(c, texture, progress) {
    const moves = progress > 0 && progress < 3
    if (moves) flat ||= flatten(trace, papers[color], texture)
    drawSheet(c, trace, papers[color], texture, progress, null, zoom, moves ? flat : null)
  },
  enter() {
    waiting = null
    offered = false
    render()
    check()
  },
  describe,
  // Written by promise() below, as it can change while the maker types.
  promise: '',
  letter: () => ({ kind: 'free', paper: color, steps, shadow }),
  shadow: () => shadows[shadow],
  printShadow,
  reset,
  changed() {
    if (table.mode !== 'turn') lift?.cancel()
    told = ''
    save()
    scene()
  },
})
const board = $('#board')
document.querySelector('meta[name=theme-color]').content = '#e6c08c'
$('nav').insertAdjacentHTML('beforebegin', '<canvas id="desk" aria-hidden="true"></canvas>')
$('.table').insertAdjacentHTML('afterbegin', '<canvas id="window" aria-hidden="true"></canvas>')
$('#status').insertAdjacentHTML('afterend', `<div class="strip" id="shadows" role="group" aria-label="窗影">
  <span>窗影</span>${shadows.map((s, i) => `<button data-shadow="${i}">${s.name}</button>`).join('')}
</div>`)
$('#shadows').insertAdjacentHTML('afterend', '<p id="keep"></p>')
const { sign } = table

// Lift the flower from the writing paper before the first fold.
$('#back').insertAdjacentHTML('beforebegin',
  '<div class="note-return"><button id="note-refold">折回去再剪</button></div>')
$('.note-return').prepend($('#back'))
$('#note-refold').onclick = () => {
  const flower = $('.table > canvas:not([id])')
  if (table.reduced || !flower.animate) return table.turn(false)
  const from = flower.getBoundingClientRect()
  const duration = 340
  table.turn(false, { lead: duration })
  const to = flower.getBoundingClientRect()
  lift = flower.animate([
    { transformOrigin: '0 0', transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width})` },
    { transformOrigin: '0 0', transform: 'none' },
  ], { duration, easing: 'cubic-bezier(.27,.03,.16,1)' })
}

function reset() {
  clearTimeout(checking)
  color = shape = shadow = 0
  table.field.value = sign.value = ''
  cleared = []
  modelStep = null
  replay([])
}

function trace(c) {
  loops ||= outline(sheet().rows)
  c.beginPath()
  for (const loop of loops) {
    loop.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y))
    c.closePath()
  }
}

// Returns the steps that could be cut. A draft may end in one that cannot.
function replay(list) {
  steps = []
  sheets = sheets.slice(0, 1)
  for (const step of list) {
    const next = snip(sheet().rows, step)
    if (!next) break
    steps.push(step)
    sheets.push(next)
  }
  refresh()
}
function refresh() {
  loops = flat = null
  thin = null
}

// ---- What is on screen ---------------------------------------------------

// Each example has room at the same place for a first petal. Show a guide,
// never a pending cut. The original triangle is still visible across the gaps.
const onModel = () => modelStep && steps.length === 1 && steps[0] === modelStep
const guidePetal = () => onModel() && !waiting && shape === 0
function render() {
  const one = waiting && !waiting.group
  $('#guide').style.display = onModel() && !waiting ? '' : 'none'
  $('#first-petal').style.display = guidePetal() ? '' : 'none'
  $('main').style.setProperty('--blade', papers[color].dark)
  $$('[data-shape]').forEach((b, i) => b.setAttribute('aria-pressed', String(i === (one ? waiting.cuts[0][0] : shape))))
  $$('[data-paper]').forEach((b, i) => b.setAttribute('aria-pressed', String(i === color)))
  $('#idle').hidden = !!waiting
  $('#adjust').hidden = !waiting
  for (const b of $$('[data-turn], [data-size]')) b.hidden = !one
  $('#other').hidden = !waiting?.group
  $('#undo').disabled = !steps.length && !cleared.length
  $('#clear').disabled = !steps.length
  $('#swap').hidden = !offered
  $('#ghost').setAttribute('d', offered ? spare().map(part => drawn(part.rows)).join('') : '')
  const go = $('#go')
  go.textContent = waiting ? '剪下去' : thin?.length || sheet().pieces > 1 ? '照样展开' : '展开看看'
  go.classList.toggle('snip', !!waiting)
  go.disabled = !waiting && !steps.length
  $('#hint').textContent = waiting?.group ? '虚线是建议，还没剪。不喜欢就换一组。' :
    waiting ? '拖着它挪位置，拉圆点可以转、可以放大。' :
      guidePetal() ? '点金色花瓣试一剪，也可以点别处。' :
      steps.length ? '换个地方接着剪，或展开看看。' : '选个形状，点一下纸，想放哪儿就放哪儿。'
  promise()
  $('#thin').innerHTML = waiting ? '' : (thin || []).map(n => `<circle cx="${n.x}" cy="${n.y}" r="8" />`).join('')
  // Dark where paper would go, with a dashed line all around.
  const shown = (waiting ? waiting.cuts : []).map(cut => `<path d="${icons[cut[0]]}" />`)
  $('#gone').innerHTML = shown.join('')
  $('#waiting').innerHTML = shown.map(path => `<g>${path}${path}</g>`).join('')
  if (waiting) $('#paper path').setAttribute('d', drawn(sheet().rows))
  $('#grip').style.display = one ? '' : 'none'
  if (waiting) follow()
  // A button that has just gone must not take the keyboard focus with it.
  if (document.activeElement.closest('[hidden]')) board.focus({ preventScroll: true })
}

function promise() {
  $('#keep').textContent = saved ? '草稿存在这台设备上，离开也不会丢。' : '这个浏览器存不了草稿，离开前请先存成图片。'
  $('#keep').classList.toggle('warn', !saved)
  if (table.mode === 'note') $('#hint').textContent = '成品图会显示全文。' + (saved ? '留言也存在这台设备上。' : '这个浏览器存不了草稿，离开前请先保存图片。')
}

// Dragging changes only these attributes. The paper is not drawn again.
function follow() {
  for (const id of ['#gone', '#waiting']) [...$(id).children].forEach((mark, i) => {
    const [, x, y, size, turn] = waiting.cuts[i]
    mark.setAttribute('transform', `translate(${x} ${y}) rotate(${turn}) scale(${size})`)
  })
  if (waiting.group) return
  const [, x, y] = waiting.cuts[0], [u, v] = gripAt()
  $('#grip path').setAttribute('d', `M${x},${y}L${u},${v}`)
  $('#grip circle').setAttribute('cx', u)
  $('#grip circle').setAttribute('cy', v)
}

const reach = 19
function gripAt() {
  const [, x, y, size, turn] = waiting.cuts[0], angle = turn * Math.PI / 180
  const at = way => [x + way * (size + reach) * Math.cos(angle), y + way * (size + reach) * Math.sin(angle)]
  // Keep it on the board. During a drag it stays at the same end.
  if (!drag) waiting.way = at(1).every((_, i, p) => Math.abs(toBoard(p)[i] - 140) < 128) ? 1 : -1
  return at(waiting.way)
}

function toBoard([x, y]) {
  const c = Math.cos(tilt) * zoom, s = Math.sin(tilt) * zoom
  return [140 + (x - 100) * c - (y - 100) * s, centre + (x - 100) * s + (y - 100) * c]
}
function toPaper(event) {
  const box = board.getBoundingClientRect(), scale = 280 / box.width
  const u = (event.clientX - box.left) * scale - 140, v = (event.clientY - box.top) * scale - centre
  const c = Math.cos(tilt) / zoom, s = Math.sin(tilt) / zoom
  return [100 + u * c + v * s, 100 - u * s + v * c]
}

// Thin spots take longer than a cut, so the cut is shown first.
function check() {
  clearTimeout(checking)
  if (steps.length) checking = setTimeout(look, 60)
}
function look() {
  clearTimeout(checking)
  thin ||= necks(sheet().rows)
  if (table.mode !== 'cut' || waiting) return
  const { pieces } = sheet()
  const weak = [
    pieces > 1 && `折痕剪断了，展开会散成 ${pieces} 片。`,
    thin.length && `圈出的 ${thin.length} 处很细，真纸容易断。`,
  ].filter(Boolean).join('')
  if (weak) table.say(told + weak)
  render()
  return !!weak
}

// ---- Placing -------------------------------------------------------------

// The centre stays on the folded triangle. A fold or the free edge draws it
// in when it is near. Arrow keys skip that, or it could never leave a fold.
function rest(x, y, drawIn) {
  if (y > x) x = y = (x + y) / 2
  x = clamp(x, 0, side)
  y = clamp(y, 0, x)
  if (drawIn) {
    if (side - x < snap) x = side
    if (Math.hypot(x, y) < snap) x = y = 0
    else if (y < snap) y = 0
    else if ((x - y) * slope < snap) x = y = x === side ? side : (x + y) / 2
  }
  return [half(x), half(y)]
}
function move(x, y, drawIn = true) {
  const cut = waiting.cuts[0]
  ;[cut[1], cut[2]] = rest(x, y, drawIn)
  if (!waiting.turned) lean()
}
// Until the maker turns it, a shape leans from the flat fold (0°) to the
// slanted one (45°), and stands straight on the free edge.
function lean() {
  const cut = waiting.cuts[0], [which, x, y] = cut
  cut[4] = shapes[which].along + (x === side && y < side ? 0 : Math.round(Math.atan2(y, x) * 180 / Math.PI))
}
function begin(x, y) {
  offered = false
  waiting = { cuts: [[shape, 0, 0, 18, 0]] }
  move(x, y)
  table.say('')
  render()
}
const where = ([, x, y]) => x === side ? '外边上' : !y ? (x ? '上边折痕上' : '折好的尖角上') : x === y ? '斜边折痕上' : '折痕中间'
function resize(size) {
  waiting.cuts[0][3] = clamp(half(size), smallest, biggest)
}
function turnTo(turn) {
  waiting.turned = true
  waiting.cuts[0][4] = (Math.round(turn) % 360 + 360) % 360
}

let drag = null
board.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button) return
  const [x, y] = toPaper(event)
  if (waiting?.group) return table.say('这组还没剪。先剪下去，或取消。')
  if (!waiting) {
    const part = offered && spare().find(p => holds(p.rows, x, y))
    if (part) return swap(part)
    const hint = guidePetal() && Math.hypot(x - 130, y - 50) < Math.max(20, 22 * 280 / board.clientWidth / zoom)
    if (hint) begin(130, 50)
    else begin(x, y)
    drag = hint ? { dx: 130 - x, dy: 50 - y } : { dx: 0, dy: 0 }
  } else {
    const [, u, v, size] = waiting.cuts[0], [p, q] = gripAt()
    const grip = Math.hypot(x - p, y - q), body = Math.hypot(x - u, y - v)
    const finger = 24 * 280 / board.clientWidth / zoom
    if (grip < finger && grip < body) drag = { grip: true }
    else if (body < Math.max(size, finger)) drag = { dx: u - x, dy: v - y }
    else {
      drag = { dx: 0, dy: 0 }
      move(x, y)
    }
  }
  drag.id = event.pointerId
  try { board.setPointerCapture(event.pointerId) } catch { /* Dragging works inside the board without it. */ }
  follow()
})
board.addEventListener('pointermove', event => {
  if (!drag || !event.isPrimary || !waiting) return
  const [x, y] = toPaper(event)
  if (drag.grip) {
    const [, u, v] = waiting.cuts[0]
    const turn = Math.atan2(y - v, x - u) * 180 / Math.PI + (waiting.way < 0 ? 180 : 0)
    const even = Math.round(turn / 15) * 15
    turnTo(Math.abs(turn - even) < 3 ? even : turn)
    resize(Math.hypot(x - u, y - v) - reach)
  } else move(x + drag.dx, y + drag.dy)
  follow()
})
for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) board.addEventListener(end, event => {
  // Another finger may come and go meanwhile.
  if (drag?.id !== event.pointerId) return
  drag = null
  if (!waiting) return
  follow()
  table.say(shapes[waiting.cuts[0][0]].name + '放在' + where(waiting.cuts[0]))
})
// Otherwise a quick drag counts as a flick, and the browser swallows the next
// tap, which may be the one on the main button.
board.addEventListener('touchstart', event => event.preventDefault(), { passive: false })
board.addEventListener('keydown', event => {
  const step = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[event.key]
  const press = event.key === 'Enter' || event.key === ' '
  if (!step && !press && event.key !== 'Escape' || event.ctrlKey || event.metaKey || event.altKey) return
  event.preventDefault()
  if (event.key === 'Escape') return waiting && cancel()
  if (press && waiting) return event.repeat || cut()
  if (!waiting) {
    begin(130, 50)
    return table.say(shapes[shape].name + '放在' + where(waiting.cuts[0]) + '。方向键挪动，回车剪下去。')
  }
  if (!step || waiting.group) return
  const [, x, y] = waiting.cuts[0]
  // Along the slanted fold, going left or down slides the shape along it.
  move(x + step[0], y + step[1], false)
  follow()
})

for (const b of $$('[data-shape]')) b.onclick = () => {
  shape = +b.dataset.shape
  if (waiting && !waiting.group) {
    waiting.cuts[0][0] = shape
    if (!waiting.turned) lean()
  }
  render()
}
for (const b of $$('[data-turn]')) b.onclick = () => {
  turnTo(waiting.cuts[0][4] + +b.dataset.turn)
  follow()
}
for (const b of $$('[data-size]')) b.onclick = () => {
  resize(waiting.cuts[0][3] * +b.dataset.size)
  follow()
}
function cancel() {
  waiting = null
  table.say('')
  render()
}
$('#cancel').onclick = cancel
$('#random').onclick = $('#other').onclick = () => {
  const cuts = suggest(sheet().rows, Math.random, thin?.length)
  if (!cuts) return table.say('纸上没有合适的空处了。')
  offered = false
  waiting = { cuts, group: true }
  table.say(`添了 ${cuts.length} 处建议，都还没剪。`)
  render()
}

// ---- Cutting -------------------------------------------------------------

function cut() {
  const before = sheet(), { cuts, group } = waiting
  const next = snip(before.rows, { cuts })
  if (!next) {
    table.say(touches(before.rows, cuts) ? '这样剪就没剩多少纸了，换个地方或剪小一点。' : '这里没有纸，挪到纸上再剪。')
    return $('#status').scrollIntoView({ block: 'nearest' })
  }
  steps.push({ cuts, keep: 0 })
  sheets.push(next)
  waiting = null
  offered = spare().length > 0
  changed(offered ? split() : group ? `剪下了 ${cuts.length} 处` : '剪下了' + shapes[cuts[0][0]].name, before)
  // A second tap that comes too soon must not open the sheet.
  const go = $('#go')
  go.setAttribute('aria-disabled', 'true')
  setTimeout(() => go.removeAttribute('aria-disabled'), 350)
}
const split = () => `剪成了 ${spare().length + 1} 块，留下大的。点另一块可换。`
// Fallen parts that are big enough to be worth keeping.
const spare = () => sheet().fallen.filter(part => part.area >= whole / 100)
function swap(part) {
  const step = { ...steps.pop(), keep: sheet().found.indexOf(part) }
  sheets.pop()
  steps.push(step)
  sheets.push(snip(sheet().rows, step))
  changed('换成留这一块了，再点可以换回来。')
}
function holds(rows, x, y) {
  const row = rows[Math.floor(y * 4)] || []
  return row.some((from, k) => k % 2 === 0 && from <= x && x < row[k + 1])
}
$('#swap').onclick = () => {
  // With more than two parts, go through them in order of size.
  const { found } = sheet(), list = spare(), now = steps[steps.length - 1].keep
  swap(list.find(part => found.indexOf(part) > now) || list[0])
}

function changed(message, before) {
  told = offered ? message : ''
  refresh()
  save()
  table.still()
  table.say(message)
  render()
  if (before) fall(before)
  check()
}
// What has just come off drops out of the picture.
function fall(before) {
  const scraps = $('#scraps')
  scraps.innerHTML = ''
  scraps.style.fill = papers[color].light
  if (table.reduced) return
  scraps.innerHTML = parts(difference(before.rows, sheet().rows))
    .map(part => `<path d="${drawn(part.rows)}" />`).join('')
  scraps.onanimationend = () => { scraps.innerHTML = '' }
}

$('#go').onclick = () => {
  if (waiting) return cut()
  if ($('#go').hasAttribute('aria-disabled')) return
  // The warning always comes first, even if the sheet is opened at once.
  if (!thin && look()) return
  table.turn(true)
}
$('#undo').onclick = () => {
  offered = false
  if (!steps.length) {
    replay(cleared.pop())
    return changed('剪口都回来了')
  }
  steps.pop()
  sheets.pop()
  changed('已撤销上一步')
}
$('#clear').onclick = () => {
  offered = false
  cleared.push(steps)
  replay([])
  changed('已清空剪口，可以撤销')
}
for (const b of $$('[data-paper]')) b.onclick = () => {
  color = +b.dataset.paper
  flat = null
  save()
  table.still()
  render()
}

function describe() {
  const gaps = parts(difference(blank(), sheet().rows))
  const count = edge => gaps.filter(g => g.edge === edge).reduce((sum, g) => sum + g.pieces, 0)
  const found = [count(false) && count(false) + ' 个花孔', count(true) && count(true) + ' 处花边'].filter(Boolean)
  const { pieces } = sheet()
  return steps.reduce((sum, step) => sum + step.cuts.length, 0) + ' 刀，剪出了 ' + found.join('、') + '。' +
    (pieces > 1 ? `折痕剪断了，散成了 ${pieces} 片。` : '')
}

// ---- The table and the window ----------------------------------------------

// The table lies under the folded paper, and the opened flower hangs in the
// window. Each is a still picture, drawn again only for another shadow or
// size. The one that is out of sight waits for a quiet moment.
function scene() {
  const { mode } = table, hangs = mode === 'turn' ? !opened : mode !== 'cut'
  document.documentElement.dataset.at = root.dataset.at = hangs ? 'window' : 'table'
  $$('[data-shadow]').forEach((b, i) => b.setAttribute('aria-pressed', String(i === shadow)))
  clearTimeout(later)
  if (mode === 'note' || mode === 'sign' || mode === 'preview') return
  const [now, next] = hangs ? [hang, lay] : [lay, hang]
  now()
  if (mode !== 'turn') later = setTimeout(next, 400)
}
// A canvas as large as asked, or nothing if it already shows the right thing.
function fresh(id, w, h, sharp) {
  const label = [shadow, Math.round(w), Math.round(h)].join()
  if (painted[id] === label || !w || !h) return null
  painted[id] = label
  const canvas = $('#' + id), c = canvas.getContext('2d')
  const scale = Math.min(window.devicePixelRatio || 1, sharp, Math.sqrt(2e6 / (w * h)))
  canvas.width = w * scale
  canvas.height = h * scale
  c.scale(scale, scale)
  return [c, scale]
}
function lay() {
  const w = document.body.offsetWidth, box = $('.table').getBoundingClientRect()
  // The page gets a little longer and shorter with its texts. Styles crop
  // the picture, so only a longer page needs a new one.
  if (w !== desk.w || document.body.offsetHeight > desk.h) desk = { w, h: document.body.offsetHeight }
  const { h } = desk, page = box.width && fresh('desk', w, h, 1.4)
  if (!page) return
  drawTable(page[0], w, h, { x: box.left + window.scrollX, y: box.top + window.scrollY, size: box.width }, shadows[shadow], page[1])
}
function hang() {
  const box = $('.table').getBoundingClientRect(), all = $('#window').getBoundingClientRect()
  const page = fresh('window', all.width, all.height, 2)
  if (!page) return
  drawWindow(page[0], {
    w: all.width, h: all.height, frame: box.width * .036,
    board: { x: box.left - all.left, y: box.top - all.top, size: box.width },
  }, shadows[shadow], page[1])
}
window.addEventListener('resize', () => {
  clearTimeout(resizing)
  resizing = setTimeout(scene, 150)
})
for (const b of $$('[data-shadow]')) b.onclick = () => {
  shadow = +b.dataset.shadow
  table.say('窗外换成了' + shadows[shadow].name)
  save()
  scene()
}

// ---- The draft on this device ---------------------------------------------

function save() {
  if (table.mode !== 'turn') opened = table.mode !== 'cut'
  try {
    const words = { text: table.field.value, name: sign.value }
    if (steps.length || words.text || words.name) {
      localStorage.setItem(key, JSON.stringify({ v: 1, paper: color, shadow, open: opened, verse: table.verse, ...words, steps }))
      saved = true
    } else localStorage.removeItem(key)
  } catch {
    saved = false
  }
  promise()
}

// Say so before the first cut if this browser keeps nothing.
function canSave() {
  try {
    localStorage.setItem(key + ':try', '1')
    localStorage.removeItem(key + ':try')
    return true
  } catch {
    return false
  }
}
saved = canSave()
const arrival = takeBloom()
if (arrival) table.verse = arrival.verse
const draft = !arrival && readDraft()
if (draft) {
  color = papers[draft.paper] ? draft.paper : 0
  shadow = shadows[draft.shadow] ? draft.shadow : 0
  replay(draft.steps)
  table.field.value = draft.text
  sign.value = draft.name.slice(0, 20)
  table.verse = draft.verse
  table.start(draft.open && steps.length ? 'open' : 'cut')
  if (steps.length) table.say(told = '上次剪到这儿，接着来吧。')
} else if (arrival?.cuts.length) {
  // The seal keeps exactly the cuts shown on the invitation. They can be
  // folded back and edited, or undone as one group.
  modelStep = { cuts: arrival.cuts, keep: 0 }
  replay([modelStep])
  table.start('note')
} else if (arrival) {
  opened = true
  table.start('fold', arrival.lead)
} else {
  table.start()
}
