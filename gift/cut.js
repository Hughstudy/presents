import './cut.css'
import { layout } from '../mini/fold/layout.js'
import { problem } from '../mini/fold/work.js'
import { blades, decoration, drawPaper, papers, sites } from './cut-paper.js'

document.title = '剪窗花 · 岁岁有你'
document.querySelector('meta[name=theme-color]').content = '#f4f0e6'
const root = document.getElementById('root')
const $ = selector => root.querySelector(selector)
const suggestions = ['给你的窗，剪了一点春天。', '今年的年夜饭，想挨着你坐。', '隔着这么远，也想跟你一起贴窗花。']

// Only fixed labels and paper geometry go into the template. Personal
// writing stays in the textarea until the maker requests a local picture.
root.innerHTML = `<nav aria-label="主菜单">
  <a href="#" aria-label="岁岁有你 首页">岁岁有你</a>
  <a href="#cut" aria-current="page">剪窗花</a>
  <button id="motion" aria-pressed="false">减少动效</button>
</nav>
<main tabindex="-1">
  <div class="bench">
    <div class="intro">
      <h1></h1>
      <p id="hint"></p>
    </div>
    <div class="table">
      <canvas width="840" height="840" aria-hidden="true"></canvas>
      <div class="marks" role="group" aria-label="纸上的剪口">
        ${sites.map((s, i) => `<button data-site="${i}" style="left:${s.left}%;top:${s.top}%"></button>`).join('')}
      </div>
    </div>
    <div class="tools">
      <div class="cutting">
        <div class="blades" role="group" aria-label="剪口形状">
          ${blades.map((b, i) => `<button data-blade="${i + 1}"><i></i>${b}</button>`).join('')}
        </div>
        <div class="strip">
          <div class="papers" role="group" aria-label="纸色">
            ${papers.map((p, i) => `<button data-paper="${i}" style="--ink:${p.dark}"><i></i>${p.name}</button>`).join('')}
          </div>
          <div class="history">
            <button id="undo">撤销</button>
            <button id="clear">重剪</button>
          </div>
        </div>
        <button id="open" class="primary">展开看看</button>
      </div>
      <button id="skip" class="outline">跳过动画</button>
      <div class="unfolded">
        <button id="write" class="primary">给 TA 留一句</button>
        <button id="refold" class="outline">折回去再剪</button>
      </div>
      <div class="note">
        <textarea aria-label="想送给 TA 的话" aria-describedby="validation" placeholder="看到这朵窗花，你想和谁说点什么？" rows="3" autocomplete="off" spellcheck="false"></textarea>
        <div class="strip"><button id="pick" aria-expanded="false" aria-controls="lines">挑一句</button>
          <output></output></div>
        <div id="lines" hidden>${suggestions.map(s => `<button>${s}</button>`).join('')}</div>
        <p role="alert" id="validation"></p>
        <button id="make" class="primary">预览成品图</button>
        <button id="back">回到窗花</button>
      </div>
      <p role="status" id="status"></p>
    </div>
  </div>
  <section class="preview" hidden>
    <div id="print"></div>
    <div class="tools">
      <h1>这朵窗花，送给你</h1>
      <p>图片里有完整留言，可以长按保存。</p>
      <a download="窗花.png" class="primary">保存图片</a>
      <button id="share" class="outline" hidden>分享图片</button>
      <p id="share-status" role="status"></p>
      <button id="edit">继续修改</button>
      <button id="again">另剪一张</button>
    </div>
  </section>
</main>`

const main = $('main')
const canvas = $('canvas')
const stillPixels = canvas.width
// Avoid WebKit's first accelerated turn stalling at a new hinge angle.
// Only the live board needs this hint. The print canvas stays independent.
const c = canvas.getContext('2d', { willReadFrequently: true })
const grain = decoration(document.createElement('canvas'))
const texture = grain && c?.createPattern(grain, 'repeat')
const field = $('textarea')
const status = $('#status')
const marks = [...root.querySelectorAll('[data-site]')]
const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
let reduced = motion.matches
let blade = 1, color = 0, cuts = sites.map(() => 0)
const past = []
let mode, frame, request = 0, url

function draw(progress, scrap, pixels = stillPixels) {
  if (canvas.width !== pixels) canvas.width = canvas.height = pixels
  const scale = pixels / 280
  c.setTransform(scale, 0, 0, scale, 0, 0)
  c.clearRect(0, 0, 280, 280)
  drawPaper(c, cuts, papers[color], texture, progress, mode === 'cut' ? blade : 0, scrap)
}

function selectTool() {
  main.style.setProperty('--blade', papers[color].dark)
  for (const b of root.querySelectorAll('[data-blade]')) {
    b.setAttribute('aria-pressed', String(+b.dataset.blade === blade))
  }
  for (const b of root.querySelectorAll('[data-paper]')) {
    b.setAttribute('aria-pressed', String(+b.dataset.paper === color))
  }
  marks.forEach((button, i) => {
    const shape = cuts[i] ? blades[cuts[i] - 1] : '未剪'
    const action = cuts[i] === blade ? '还原' : (cuts[i] ? '换成' : '剪出') + blades[blade - 1]
    button.setAttribute('aria-label', sites[i].label + '，' + shape + '，' + action)
    button.classList.toggle('cut', !!cuts[i])
  })
  const empty = !cuts.some(Boolean)
  $('#open').disabled = $('#clear').disabled = empty
  $('#undo').disabled = !past.length
  $('#hint').textContent = empty ? '点纸边的虚线剪一刀，猜猜会开几朵花？' : '换个形状再点可替换，同样的再点可还原。'
}

function describeFlower() {
  // Two cuts on a fold meet as one opening. Free edges stay separate.
  const used = sites.filter((_, i) => cuts[i])
  const outer = used.filter(s => s.outer).length
  const holes = (used.length - outer) * 4
  const pattern = [holes && holes + ' 个花孔', outer && 8 * outer + ' 处花边']
  return used.length + ' 刀，剪出了 ' + pattern.filter(Boolean).join('、') + '。'
}

function show(next) {
  cancelAnimationFrame(frame)
  request++
  if (url) URL.revokeObjectURL(url)
  url = null
  $('#print').replaceChildren()
  $('#share').onclick = null
  $('[download]').removeAttribute('href')
  $('#share-status').textContent = status.textContent = ''
  mode = main.dataset.mode = next
  $('.bench').hidden = next === 'preview'
  $('.preview').hidden = next !== 'preview'
  $('.marks').hidden = $('.cutting').hidden = next !== 'cut'
  $('.unfolded').hidden = next !== 'open'
  $('.note').hidden = next !== 'note'
  $('#skip').hidden = next !== 'turn'
  if (next === 'cut') {
    $('h1').textContent = '剪一朵窗花'
    selectTool()
    draw(0)
  } else if (next === 'open') {
    $('h1').textContent = '你的窗花，开了'
    $('#hint').textContent = describeFlower()
    draw(3)
  } else if (next === 'note') {
    $('h1').textContent = '给窗花留一句话'
    $('#hint').textContent = '成品图会显示全文。草稿只留在本页。'
    updateNote()
  }
  window.scrollTo(0, 0)
  main.focus({ preventScroll: true })
}

// Only one animation runs at a time. Starting a turn never replays an
// earlier cut, and skipping lands on the same geometry as normal motion.
function animate(ms, paint, done) {
  cancelAnimationFrame(frame)
  if (reduced) return done()
  let start
  function tick(now) {
    if (start === undefined) start = now
    const t = (now - start) / ms
    if (t >= 1) return done()
    paint(t)
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
}

function change(next, message, site) {
  cancelAnimationFrame(frame)
  cuts = next
  selectTool()
  draw(0)
  status.textContent = message
  if (site) animate(620, t => draw(0, { site, t }), () => draw(0))
}

marks.forEach((button, i) => {
  button.onclick = () => {
    past.push(cuts)
    const next = [...cuts]
    const remove = cuts[i] === blade
    next[i] = remove ? 0 : blade
    const action = remove ? '已还原' : (cuts[i] ? '换成了' : '剪出了') + blades[blade - 1]
    change(next, sites[i].label + action, remove ? null : sites[i])
  }
})
for (const b of root.querySelectorAll('[data-blade], [data-paper]')) {
  b.onclick = () => {
    if (b.dataset.blade) blade = +b.dataset.blade
    else color = +b.dataset.paper
    change(cuts, '')
  }
}
$('#undo').onclick = () => change(past.pop(), '已撤销上一步')
$('#clear').onclick = () => {
  past.push(cuts)
  change(sites.map(() => 0), '已清空剪口，可以撤销')
}

let destination
function turn(open) {
  destination = open ? 'open' : 'cut'
  if (reduced) return show(destination)
  show('turn')
  $('h1').textContent = open ? '慢慢展开' : '沿折痕折回去'
  $('#hint').textContent = open ? '看看光从哪里透进来。' : '每一刀都还在。'
  // A turn needs at most two samples per paper unit. Skip, interrupt and
  // completion restore the full 3× board through show().
  const pixels = Math.min(560, Math.ceil(canvas.clientWidth * (window.devicePixelRatio || 1)))
  animate(open ? 3200 : 2600, t => draw(3 * (open ? t : 1 - t), null, pixels), () => show(destination))
}
function settle() {
  if (mode === 'turn') show(destination)
  else if (mode === 'cut') {
    cancelAnimationFrame(frame)
    draw(0)
  }
}
function setMotion(value) {
  reduced = value
  root.classList.toggle('reduced', reduced)
  $('#motion').setAttribute('aria-pressed', String(reduced))
  if (reduced) settle()
}
$('#motion').onclick = () => setMotion(!reduced)
if (motion.addEventListener) motion.addEventListener('change', e => setMotion(e.matches))
else motion.addListener(e => setMotion(e.matches))
document.addEventListener('visibilitychange', () => { if (document.hidden) settle() })
$('#open').onclick = () => turn(true)
$('#refold').onclick = () => turn(false)
$('#skip').onclick = settle
$('#write').onclick = () => show('note')
$('#back').onclick = () => show('open')
$('#edit').onclick = () => show('note')
$('#again').onclick = () => {
  if (!window.confirm('另剪一张会清空现在的剪口和留言，继续吗？')) return
  field.value = ''
  suggest(false)
  blade = 1
  color = 0
  cuts = sites.map(() => 0)
  past.length = 0
  show('cut')
}

function updateNote() {
  request++
  status.textContent = ''
  const error = problem(field.value)
  $('output').textContent = Array.from(field.value).length + ' / 80'
  $('#validation').textContent = field.value && error
  field.setAttribute('aria-invalid', String(Boolean(field.value && error)))
  $('#make').textContent = '预览成品图'
  $('#make').disabled = !!error
}
field.oninput = updateNote
function suggest(visible) {
  $('#lines').hidden = !visible
  $('#pick').setAttribute('aria-expanded', String(visible))
}
$('#pick').onclick = () => suggest($('#lines').hidden)
for (const line of root.querySelectorAll('#lines button')) {
  line.onclick = () => {
    if (field.value && !window.confirm('用这句话替换现在的留言吗？')) return
    field.value = line.textContent
    suggest(false)
    updateNote()
    field.focus()
  }
}

function poster() {
  const page = document.createElement('canvas')
  const ink = page.getContext('2d')
  const { width, inset, leading, lines, center, font } = layout(ink, field.value, 420)
  const scale = 1200 / width
  page.width = 1200
  page.height = Math.ceil((400 + lines.length * leading) * scale)
  ink.scale(scale, scale)
  const light = ink.createLinearGradient(0, 0, 100, 42)
  light.addColorStop(0, '#f2e1c4')
  light.addColorStop(.45, '#fff9ea')
  light.addColorStop(.65, '#faeeda')
  light.addColorStop(1, '#fff9ea')
  ink.fillStyle = light
  ink.fillRect(0, 0, width, page.height / scale)
  ink.save()
  ink.translate((width - 322) / 2, 21)
  ink.scale(1.15, 1.15)
  drawPaper(ink, cuts, papers[color], grain && ink.createPattern(grain, 'repeat'), 3)
  ink.restore()
  ink.fillStyle = '#332821'
  ink.textAlign = center ? 'center' : 'left'
  ink.textBaseline = 'middle'
  ink.font = font
  lines.forEach((line, i) => ink.fillText(line, center ? width / 2 : inset, 339 + (i + .5) * leading))
  return page
}

async function encode(page, id) {
  // Chromium schedules PNG work in idle time between frames. A static page
  // can wait seconds. Request frames only while this export is pending.
  let pending
  function tick() {
    if (request === id) pending = requestAnimationFrame(tick)
  }
  tick()
  try {
    return await new Promise(resolve => page.toBlob(resolve, 'image/png'))
  } finally {
    cancelAnimationFrame(pending)
  }
}

function offerShare(blob) {
  const share = $('#share')
  share.hidden = true
  if (!navigator.share || !navigator.canShare || typeof File === 'undefined') return
  try {
    const files = [new File([blob], '窗花.png', { type: 'image/png' })]
    if (!navigator.canShare({ files })) return
    share.hidden = false
    share.disabled = false
    share.onclick = async () => {
      const id = request
      share.disabled = true
      $('#share-status').textContent = ''
      try {
        await navigator.share({ files })
      } catch (error) {
        if (id === request && error?.name !== 'AbortError') $('#share-status').textContent = '暂时无法分享，请保存图片。'
      } finally {
        if (id === request) share.disabled = false
      }
    }
  } catch {
    // File sharing is optional. The local picture remains available.
  }
}

$('#make').onclick = async () => {
  const id = ++request
  const image = new Image()
  image.alt = papers[color].name + '窗花，' + field.value
  $('#make').disabled = true
  $('#make').textContent = '正在生成图片…'
  try {
    const blob = await encode(poster(), id)
    if (id !== request) return
    if (!blob) throw Error('PNG unavailable')
    image.src = URL.createObjectURL(blob)
    if (image.decode) await image.decode()
    else await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject })
    if (id !== request) return URL.revokeObjectURL(image.src)
    show('preview')
    url = image.src
    $('#print').append(image)
    $('[download]').href = url
    offerShare(blob)
  } catch {
    if (image.src) URL.revokeObjectURL(image.src)
    if (id === request) {
      updateNote()
      status.textContent = '图片没能生成，剪口和留言都还在。请重试。'
      status.scrollIntoView({ block: 'nearest' })
    }
  }
}

setMotion(reduced)
if (c) show('cut')
else main.textContent = '这个浏览器暂时画不出窗花，请换个浏览器试试。'
