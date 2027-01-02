// Everything around the cutting: unfolding, the note, the preview and the
// picture. Both ways of cutting share it and bring their own paper and tools.
import './cut.css'
import './cut-note.css'
import { lettered, lettering, wholeFace } from './cut-ink.js'
import { encodePrint, writingDesk } from './cut-print.js'
import { dispatch, setupDelivery } from './cut-send.js'
import { sealLetter } from './cut-sealing.js'
import { foldSheet, impress } from './cut-envelope.js'
import { giftDescription, reprint, wordsOf } from './cut-reprint.js'
import { problem } from '../mini/fold/work.js'
import { decoration } from './cut-paper.js'
import { randomVerse, suggestions, validVerse, verses } from './cut-verses.js'
import { inscriptionPicker } from './cut-inscription.js'

const root = document.getElementById('root')
export const $ = selector => root.querySelector(selector)
export const $$ = selector => [...root.querySelectorAll(selector)]

// For a button that has just got another meaning. The second tap of a double
// tap is not meant for that.
const guards = new Map()
export const guarded = button => button.hasAttribute('aria-disabled')
export function guard(button, ms) {
  clearTimeout(guards.get(button))
  button.setAttribute('aria-disabled', 'true')
  guards.set(button, setTimeout(() => button.removeAttribute('aria-disabled'), ms))
}

// A game gives its markup and these functions:
//   draw(c, texture, progress, extra)  the paper from folded (0) to open (3)
//   enter()     its tools, when cutting starts or goes on
//   describe()  a line about the opened sheet
//   letter()    the cuts and paper needed to recreate the gift
//   reset()     a new sheet
//   changed()   optional, after the note or the step on screen has changed
//   shadow, printShadow   optional additions for the free editor
export function stage(game) {
  document.title = game.name + ' · 岁岁有你'
  document.querySelector('meta[name=theme-color]').content = '#f4f0e6'

  // Only fixed labels and paper geometry go into the template.
  root.innerHTML = `<nav aria-label="主菜单">
  <a href="#" aria-label="岁岁有你 首页">岁岁有你</a>
  ${game.links}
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
      ${game.marks}
      <div class="writing" hidden>
        <canvas id="stationery" width="900" aria-hidden="true"></canvas>
        <button type="button" id="edit-verse" aria-label="编辑题词" aria-haspopup="dialog" aria-describedby="verse-now">
          <span aria-hidden="true">改题词</span>
        </button>
        <span id="verse-now" class="visually-hidden" aria-live="polite"></span>
        <textarea aria-label="想送给 TA 的话" aria-describedby="validation" placeholder="轻点这里，写下祝福" rows="1" autocomplete="off" spellcheck="false"></textarea>
      </div>
    </div>
    <div class="tools">
      <div class="cutting">
        ${game.tools}
      </div>
      <button id="skip" class="outline">跳过动画</button>
      <div class="unfolded">
        <button id="write" class="primary">贴上窗花，写祝福</button>
        <button id="refold" class="outline">折回去再剪</button>
      </div>
      <div class="note">
        <div class="strip"><button id="pick" aria-expanded="false" aria-controls="lines">挑一句</button>
          <output></output></div>
        <div id="lines" hidden>${suggestions.map(s => `<button>${s}</button>`).join('')}</div>
        <p role="alert" id="validation"></p>
        <button id="fold-letter" class="primary">折起信纸</button>
        <button id="back">回到窗花</button>
      </div>
      <p role="status" id="status"></p>
    </div>
  </div>
  ${dispatch}
</main>`

  const main = $('main')
  const canvas = $('canvas')
  const stillPixels = canvas.width
  // Avoid WebKit's first accelerated turn stalling at a new hinge angle.
  // Only the live board needs this hint. The print canvas stays independent.
  const c = canvas.getContext('2d', { willReadFrequently: true })
  const grain = decoration(document.createElement('canvas'), game.gold)
  const texture = grain && c?.createPattern(grain, 'repeat')
  const field = $('textarea')
  const sign = $('#sign'), packet = $('.dispatch .packet')
  const delivery = setupDelivery($)
  const shade = (ctx, w, h, scale) => game.printShadow?.(ctx, w, h, scale, game.shadow())
  let verse = randomVerse()
  const refresh = writingDesk($('.table'), shade, () => verse)
  function labelVerse() {
    $('#edit-verse').dataset.verse = $('#verse-now').textContent = verse.join('，')
  }
  inscriptionPicker($('#edit-verse'), pair => {
    verse = pair
    labelVerse()
    refresh(true)
    updateNote()
    game.changed?.()
  })
  const status = $('#status')
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let reduced = motion.matches
  let mode, frame, request = 0, url, finishSeal

  function draw(progress, extra, pixels = stillPixels) {
    if (canvas.width !== pixels) canvas.width = canvas.height = pixels
    const scale = pixels / 280
    c.setTransform(scale, 0, 0, scale, 0, 0)
    c.clearRect(0, 0, 280, 280)
    game.draw(c, texture, progress, extra)
  }

  function show(next) {
    cancelAnimationFrame(frame)
    request++
    if (url) URL.revokeObjectURL(url)
    url = null
    delivery.clear()
    $('#print').replaceChildren()
    $('#share').onclick = null
    $('[download]').removeAttribute('href')
    $('#share-status').textContent = status.textContent = ''
    mode = main.dataset.mode = next
    $('.bench').hidden = next === 'sign' || next === 'preview'
    $('.dispatch').hidden = !$('.bench').hidden
    $('.signing').hidden = next !== 'sign'
    $('.preview').hidden = next !== 'preview'
    $('.marks').hidden = $('.cutting').hidden = next !== 'cut'
    $('.unfolded').hidden = next !== 'open'
    $('.writing').hidden = $('.note').hidden = next !== 'note'
    $('#skip').hidden = next !== 'turn'
    if (next === 'cut') {
      $('h1').textContent = game.title
      game.enter()
      draw(0)
    } else if (next === 'open') {
      $('h1').textContent = '你的窗花，开了'
      $('#hint').textContent = game.describe()
      draw(3)
    } else if (next === 'note') {
      $('h1').textContent = '给窗花留一句话'
      $('#hint').textContent = game.promise
      labelVerse()
      updateNote()
      refresh(true)
    } else if (next === 'sign') {
      updateSeal()
    }
    keepClear()
    // Fetch the rest of the lettering once the opening animation is over.
    if (next !== 'turn') wholeFace()
    if (game.changed) game.changed()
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

  let destination
  function turn(open, { fresh = false, lead = 0 } = {}) {
    destination = open ? 'open' : 'cut'
    if (reduced) return show(destination)
    $('h1').textContent = open ? '慢慢展开' : fresh ? '折一张新纸' : '沿折痕折回去'
    $('#hint').textContent = open ? '看看光从哪里透进来。' : fresh ? '对折三次，就可以下剪了。' : '每一刀都还在。'
    show('turn')
    guard($('#skip'), 800)
    const duration = open ? 3200 : fresh ? 1600 : 2600
    // A turn needs at most two samples per paper unit. Skip, interrupt and
    // completion restore the full 3× board through show().
    const pixels = Math.min(game.turnLimit?.() ?? 560, Math.ceil(canvas.clientWidth * (window.devicePixelRatio || 1)))
    // Let the incoming sheet reach the desk before moving the first hinge.
    animate(duration + lead, t => {
      const elapsed = t * (duration + lead) - lead
      if (elapsed < 0) return
      const folded = elapsed / duration
      draw(3 * (open ? folded : 1 - folded), null, pixels)
    }, () => show(destination))
  }
  function still() {
    cancelAnimationFrame(frame)
    draw(0)
  }
  function settle() {
    finishSeal?.()
    main.getAnimations?.({ subtree: true }).forEach(a => a.finish())
    if (mode === 'turn') show(destination)
    else if (mode === 'cut') still()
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
  $('#refold').onclick = () => turn(false)
  $('#skip').onclick = () => { if (!guarded($('#skip'))) settle() }
  $('#write').onclick = () => {
    const from = canvas.getBoundingClientRect()
    show('note')
    if (reduced || !canvas.animate) return
    // Carry the actual flower down onto the new writing paper.
    const to = canvas.getBoundingClientRect()
    canvas.animate([
      { transform: 'translate(' + (from.left - to.left) + 'px,' + (from.top - to.top) + 'px) scale(' + from.width / to.width + ')',
        transformOrigin: '0 0', filter: 'drop-shadow(4px 12px 6px #672c1840)' },
      { transform: 'none', transformOrigin: '0 0', filter: 'drop-shadow(0 0 0 transparent)' },
    ], { duration: 660, easing: 'cubic-bezier(.3,.04,.2,1)' })
    $('#stationery').animate([{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { duration: 430 })
  }
  $('#back').onclick = () => show('open')
  $('#unfold-letter').onclick = $('#edit').onclick = async () => {
    if (reduced || !main.animate) return show('note')
    const folded = $('.packet').getBoundingClientRect()
    show('note')
    const desk = $('.bench')
    desk.inert = true
    desk.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 1020, duration: 240, fill: 'backwards' })
    try {
      await foldSheet(main, unsigned(), $('#stationery').getBoundingClientRect(), folded, true)
    } finally {
      desk.inert = false
    }
  }
  $('#again').onclick = () => {
    if (!window.confirm('另剪一张会清空现在的剪口、留言和姓名印章，继续吗？')) return
    field.value = sign.value = ''
    verse = randomVerse(verse)
    suggest(false)
    game.reset()
    show('cut')
  }

  function updateNote() {
    request++
    status.textContent = ''
    const error = problem(field.value)
    $('output').textContent = Array.from(field.value).length + ' / 80'
    $('#validation').textContent = field.value && error
    field.setAttribute('aria-invalid', String(Boolean(field.value && error)))
    $('#fold-letter').disabled = !!error
    keepClear()
    prepare()
  }
  // While the keyboard is open, the browser keeps the line that is being
  // written in sight. It has to stop above the row with the button.
  function keepClear() {
    const row = $('.note'), { position, bottom } = getComputedStyle(row)
    document.documentElement.style.scrollPaddingBottom = mode === 'note' && position === 'sticky'
      ? row.offsetHeight + parseFloat(bottom) + 12 + 'px' : ''
  }
  function written() {
    updateNote()
    refresh()
    if (game.changed) game.changed()
  }
  function updateSeal() {
    request++
    $('#seal-status').textContent = ''
    $('#press-seal').disabled = $('#make').disabled = false
    $('#make').textContent = '盖印封信'
    impress(packet, sign.value)
    prepare()
  }
  sign.oninput = () => {
    updateSeal()
    game.changed?.()
  }
  field.oninput = written
  addEventListener('resize', keepClear)
  sign.onkeydown = event => {
    if (event.key === 'Enter' && !event.isComposing) sign.blur()
  }
  function suggest(visible) {
    $('#lines').hidden = !visible
    $('#pick').setAttribute('aria-expanded', String(visible))
  }
  $('#pick').onclick = () => suggest($('#lines').hidden)
  for (const line of $$('#lines button')) {
    line.onclick = () => {
      if (field.value && !window.confirm('用这句话替换现在的留言吗？')) return
      field.value = line.textContent
      suggest(false)
      written()
      field.focus()
    }
  }

  // Both the sheet that folds and the finished picture take a moment to
  // draw. They are made in a pause, so that a tap starts its animation at once.
  let sheet, print, pause
  // A copy. The writer can go on changing the letter while its picture waits.
  const letter = name => JSON.parse(JSON.stringify({ ...game.letter(), text: field.value, name, verse }))
  function unsigned() {
    const data = letter('')
    const key = JSON.stringify([data, lettered(wordsOf(data))])
    if (sheet?.key !== key) sheet = { key, page: reprint(data) }
    return sheet.page
  }
  function picture() {
    const data = letter(sign.value.trim())
    const key = JSON.stringify(data)
    if (print?.key === key) return print.task
    drop()
    const mine = print = { key }
    mine.task = (async () => {
      // A device without the face can still print in its native serif font.
      await lettering(wordsOf(data), 3000)
      const blob = await encodePrint(reprint(data), () => print === mine)
      const image = new Image()
      image.alt = giftDescription(data)
      image.src = URL.createObjectURL(blob)
      if (image.decode) await image.decode()
      else await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject })
      return { data, blob, image }
    })()
    // A failure is not kept. The next tap makes a new picture.
    mine.task.catch(() => { if (print === mine) print = null })
    return mine.task
  }
  function drop() {
    print?.task.then(({ image }) => URL.revokeObjectURL(image.src), () => {})
    print = null
  }
  function prepare() {
    clearTimeout(pause)
    pause = setTimeout(async () => {
      await wholeFace()
      if ($('.paper-fold')) return prepare()
      if (mode === 'note' && !problem(field.value)) unsigned()
      if (mode === 'sign') picture()
    }, 900)
  }

  $('#fold-letter').onclick = async () => {
    field.blur()
    if (reduced || !main.animate) return show('sign')
    const bounds = $('#stationery').getBoundingClientRect()
    const page = unsigned()
    show('sign')
    const signing = $('.signing')
    $('.dispatch').inert = true
    $('.packet').animate([{ opacity: 0 }, { opacity: 1 }], { delay: 950, duration: 235, fill: 'backwards' })
    signing.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
      { delay: 940, duration: 380, fill: 'backwards' })
    try {
      await foldSheet(main, page, bounds, packet.getBoundingClientRect())
    } finally {
      $('.dispatch').inert = false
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

  $('#press-seal').onclick = $('#make').onclick = async () => {
    if (finishSeal) {
      if (!guarded($('#make'))) finishSeal()
      return
    }
    const id = ++request
    sign.blur()
    $('#press-seal').disabled = $('#make').disabled = true
    $('#make').textContent = '正在封信…'
    try {
      const { data, blob, image } = await picture()
      if (id !== request) return
      if (!reduced && !document.hidden) {
        sign.readOnly = $('#unfold-letter').disabled = true
        $('#make').textContent = '跳过动画'
        $('#make').disabled = false
        guard($('#make'), 800)
        try {
          await new Promise(resolve => {
            finishSeal = sealLetter(main, packet, data.name, resolve)
          })
        } finally {
          finishSeal = null
          sign.readOnly = $('#unfold-letter').disabled = false
        }
        if (id !== request) return
      }
      // From here on the preview owns the picture and releases it.
      print = null
      const top = packet.getBoundingClientRect().top
      show('preview')
      delivery.prepare(data, image)
      url = image.src
      $('#print').append(image)
      $('[download]').href = url
      offerShare(blob)
      if (!reduced && packet.animate) {
        const dy = top - packet.getBoundingClientRect().top
        packet.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' })
        $('.preview').animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
          { duration: 360, easing: 'ease-out' })
      }
    } catch {
      if (id !== request) return
      updateSeal()
      $('#seal-status').textContent = '图片没能生成，剪口和留言都还在。请重试。'
      $('#seal-status').scrollIntoView({ block: 'nearest' })
    }
  }

  return {
    draw, still, animate, turn, field, sign,
    get verse() { return verse },
    set verse(pair) { verse = validVerse(pair) ? pair : verses[0] },
    say: message => { status.textContent = message },
    // False if this browser cannot draw.
    start(at = 'cut', lead = 0) {
      setMotion(reduced)
      if (!c) {
        main.textContent = '这个浏览器暂时画不出窗花，请换个浏览器试试。'
        return
      }
      if (at === 'note' || (at === 'fold' && !reduced)) draw(3)
      if (at === 'fold') turn(false, { fresh: true, lead })
      else show(at)
    },
    get mode() { return mode },
    get reduced() { return reduced },
  }
}
