// Everything around the cutting: unfolding, the note, the preview and the
// picture. Both ways of cutting share it and bring their own paper and tools.
import './cut.css'
import './cut-note.css'
import { lettered, lettering, wholeFace } from './cut-ink.js'
import { encodePrint, writingDesk } from './cut-print.js'
import { dispatch, setupDelivery } from './cut-send.js'
import { sealLetter } from './cut-sealing.js'
import { folding, impress } from './cut-envelope.js'
import { giftDescription, reprint, wordsOf } from './cut-reprint.js'
import { problem } from '../mini/fold/work.js'
import { decoration } from './cut-paper.js'
import { randomVerse, suggestions, validVerse, verses } from './cut-verses.js'
import { inscriptionPicker } from './cut-inscription.js'
import { layDesk } from './cut-desk.js'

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
// The same for whatever a tap has brought up under the finger. The second tap
// meets a pane there, while every other place answers at once.
const pane = document.createElement('div')
pane.className = 'pane'
let tapped, lifting
addEventListener('click', ({ detail, clientX, clientY }) => {
  tapped = detail ? { x: clientX, y: clientY } : null
}, true)
function shield() {
  if (!tapped) return
  pane.style.left = tapped.x + 'px'
  pane.style.top = tapped.y + 'px'
  const top = root.querySelector('dialog[open]') || root
  top.append(pane)
  clearTimeout(lifting)
  // Its time starts with the first frame that shows the change.
  requestAnimationFrame(() => {
    clearTimeout(lifting)
    lifting = setTimeout(() => pane.remove(), 500)
  })
}

// A game gives its markup and these functions:
//   draw(c, texture, progress, extra)  the paper from folded (0) to open (3)
//   enter()     its tools, when cutting starts or goes on
//   describe()  a line about the opened sheet
//   letter()    the cuts and paper needed to recreate the gift
//   reset()     a new sheet
//   changed()   optional, after the note or the step on screen has changed
//   shadow()    optional, what stands outside the window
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
        <canvas id="inside-mark" width="300" height="300" aria-hidden="true" hidden></canvas>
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
          <span id="name-hint">不署名，用梅花封口</span>
          <output></output></div>
        <div id="lines" hidden>${suggestions.map(s => `<button>${s}</button>`).join('')}</div>
        <p role="alert" id="validation"></p>
        <div class="sign-row">
          <label class="signature-line">
            <input id="sign" maxlength="20" aria-label="印章上的名字，可以不写" aria-describedby="name-hint"
              placeholder="你的名字" autocomplete="off" spellcheck="false" enterkeyhint="done">
            <canvas id="stamp" width="240" height="240" aria-hidden="true"></canvas>
          </label>
          <button id="make" class="primary">盖印封信</button>
        </div>
        <p role="alert" id="seal-status"></p>
      </div>
      <div class="note-return"><button id="back">回到窗花</button></div>
      <p role="status" id="status"></p>
    </div>
  </div>
  ${dispatch}
  <div class="sealing-note" hidden><p></p><button>跳过动画</button></div>
</main>`

  const main = $('main')
  const canvas = $('canvas')
  const wood = layDesk(root, () => game.shadow?.(), () => {
    const { left, width } = (mode === 'preview' ? packet : $('.table')).getBoundingClientRect()
    return left + width / 2
  })
  // While the flower hangs in the window, the desk is got ready for the letter.
  function relight(wait = 700) {
    clearTimeout(lighting)
    lighting = setTimeout(wood.draw, wait)
  }
  const stillPixels = canvas.width
  // Avoid WebKit's first accelerated turn stalling at a new hinge angle.
  // Only the live board needs this hint. The print canvas stays independent.
  const c = canvas.getContext('2d', { willReadFrequently: true })
  const grain = decoration(document.createElement('canvas'), game.gold)
  const texture = grain && c?.createPattern(grain, 'repeat')
  const field = $('textarea')
  const sign = $('#sign'), packet = $('.dispatch .packet')
  const delivery = setupDelivery($, shield)
  let verse = randomVerse()
  const refresh = writingDesk($('.table'), () => verse)
  function labelVerse() {
    $('#edit-verse').dataset.verse = $('#verse-now').textContent = verse.join('，')
  }
  inscriptionPicker($('#edit-verse'), pair => {
    verse = pair
    labelVerse()
    refresh(true)
    updateNote()
    game.changed?.()
  }, shield)
  const status = $('#status')
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let reduced = motion.matches
  let mode, frame, request = 0, url, finishSeal, pause, lighting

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
    shield()
    mode = main.dataset.mode = next
    clearTimeout(pause)
    $('.bench').hidden = next === 'preview'
    $('.dispatch').hidden = next !== 'preview'
    $('.marks').hidden = $('.cutting').hidden = next !== 'cut'
    $('.unfolded').hidden = next !== 'open'
    $('.writing').hidden = $('.note').hidden = $('.note-return').hidden = next !== 'note'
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
      updateSeal()
      refresh(true)
    }
    keepClear()
    const atDesk = next === 'note' || next === 'preview'
    document.documentElement.classList.toggle('at-desk', atDesk)
    clearTimeout(lighting)
    if (next === 'open') relight()
    else if (atDesk && wood.drawn()) wood.draw()
    // A flower that comes from the home page lands first.
    else if (atDesk) relight(450)
    // Fetch the rest of the lettering once the opening animation is over.
    if (next !== 'turn') wholeFace()
    if (game.changed) game.changed()
    window.scrollTo(0, 0)
    if (next === 'note' && !field.value) uncover()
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
    }, () => {
      // Who has watched this sheet turn means what it has brought.
      tapped = null
      show(destination)
    })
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
  $('#edit').onclick = async () => {
    if (reduced || !main.animate) return show('note')
    const folded = packet.getBoundingClientRect()
    show('note')
    const desk = $('.bench')
    desk.inert = true
    desk.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 1020, duration: 240, fill: 'backwards' })
    let faces
    try {
      faces = folding(main, drawn(letter()))
      await faces.move($('#stationery').getBoundingClientRect(), folded, true)
    } catch {
      // The letter lies open all the same.
    } finally {
      faces?.drop(true)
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
    $('#seal-status').textContent = ''
    $('#make').disabled = !!error
    $('#make').textContent = '盖印封信'
    keepClear()
    prepare()
  }
  // While the keyboard is open, the browser keeps the line that is being
  // written in sight. It has to stop above the row with the button. With very
  // large text that row would hide the letter, so it waits below it.
  const row = $('.note'), sticks = () => getComputedStyle(row).position === 'sticky'
  function keepClear() {
    // Nor has it room for the line about the name, so its place says it.
    const hint = $('#name-hint')
    sign.placeholder = hint.scrollHeight > hint.clientHeight + 2 ? '名字选填' : '你的名字'
    row.style.position = $('#lines').hidden && row.offsetHeight > innerHeight * .55 ? 'static' : ''
    document.documentElement.style.scrollPaddingBottom = mode === 'note' && sticks() ? row.offsetHeight + 12 + 'px' : ''
  }
  // Nor may it hide the place that asks for the first words, or the last line
  // while the keyboard or the suggested lines open and close.
  function uncover() {
    const { top, bottom } = field.getBoundingClientRect()
    const edge = (sticks() ? row.getBoundingClientRect().top : innerHeight) - 8
    window.scrollBy(0, bottom > edge ? bottom - edge : Math.min(0, top - 8))
  }
  function written() {
    updateNote()
    refresh()
    if (game.changed) game.changed()
  }
  // The seal is seen before it is used: beside the name, and faintly at the
  // place on the sheet that it will sign. Without a name that stays empty.
  function updateSeal() {
    $('#name-hint').hidden = !!sign.value.trim()
    $('#inside-mark').hidden = !sign.value.trim()
    impress(packet, { name: sign.value, paper: game.letter().paper }, $('#stamp'), $('#inside-mark'))
    updateNote()
  }
  sign.oninput = () => {
    updateSeal()
    game.changed?.()
  }
  field.oninput = written
  addEventListener('resize', () => {
    keepClear()
    if (!$('#lines').hidden || document.activeElement === field && field.selectionEnd === field.value.length) uncover()
  })
  if (window.ResizeObserver) new ResizeObserver(keepClear).observe(row)
  sign.onkeydown = event => {
    if (event.key === 'Enter' && !event.isComposing) sign.blur()
  }
  function suggest(visible) {
    // Without the keyboard there is room for the lines.
    if (visible) field.blur()
    $('#lines').hidden = !visible
    $('#pick').setAttribute('aria-expanded', String(visible))
    keepClear()
    if (visible) uncover()
  }
  field.addEventListener('focus', () => suggest(false))
  $('#pick').onclick = () => {
    suggest($('#lines').hidden)
    shield()
  }
  for (const line of $$('#lines button')) {
    line.onclick = () => {
      if (field.value && !window.confirm('用这句话替换现在的留言吗？')) return
      field.value = line.textContent
      suggest(false)
      shield()
      written()
      field.focus()
    }
  }

  // The signed sheet and its picture take a moment to make. They are made in
  // two pauses of the writer, so that a tap finds them ready.
  let sheet, print
  // A copy. The writer can go on changing the letter while its picture waits.
  const letter = () => JSON.parse(JSON.stringify({ ...game.letter(), text: field.value, name: sign.value.trim(), verse }))
  // Which of its texts can be written in the brush face by now.
  const inked = ({ text, name, verse }) => [text, name, verse.join('')].map(words => lettered(words))
  function drawn(data) {
    const key = JSON.stringify([data, inked(data)])
    if (sheet?.key !== key) sheet = { key, page: reprint(data) }
    return sheet.page
  }
  function picture() {
    const data = letter()
    const key = JSON.stringify(data)
    if (print?.key === key) return print.task
    drop()
    const mine = print = { key }
    mine.task = (async () => {
      // A device without the face can still print in its native serif font.
      await lettering(wordsOf(data), 3000)
      for (;;) {
        const ink = inked(data), page = drawn(data)
        const blob = await encodePrint(page, () => print === mine)
        const image = new Image()
        image.alt = giftDescription(data)
        image.src = URL.createObjectURL(blob)
        if (image.decode) await image.decode()
        else await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject })
        if (String(ink) === String(inked(data))) return { data: { ...data, brush: ink[1] }, page, blob, image }
        // More of the handwriting has arrived just now. It gets into the letter.
        URL.revokeObjectURL(image.src)
      }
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
      if (mode !== 'note' || finishSeal || problem(field.value)) return
      drawn(letter())
      clearTimeout(pause)
      // Some browsers stop for a moment while they pack the picture.
      pause = setTimeout(picture, document.activeElement === field ? 2400 : 600)
    }, 900)
  }
  field.addEventListener('blur', prepare)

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

  // First the seal signs the open sheet. It waits beside it while that folds,
  // and closes the folded letter with the same print.
  async function seal({ name, brush }, page) {
    const desk = $('.bench'), paper = $('#stationery'), sent = $('.dispatch')
    const note = $('.sealing-note'), [caption, skip] = note.children
    const folded = on => {
      main.dataset.mode = on ? 'preview' : 'note'
      desk.hidden = on
      sent.hidden = !on
    }
    const place = (element, drift = 0) => {
      const { left, top, width, height } = element.getBoundingClientRect()
      return { left: left + scrollX, top: top + scrollY - drift, width, height }
    }
    // The closed letter is laid out unseen above the desk. If the desk made way
    // for it, even for a moment, WebKit would forget what is drawn there.
    function places() {
      const on = desk.hidden, { left, top, width } = place(main)
      folded(false)
      sent.hidden = false
      sent.style.cssText = `position: absolute; visibility: hidden; left: ${left}px; top: ${top}px; width: ${width}px`
      // The sheet may still be on its way back to its head.
      const at = { sheet: place(paper, new DOMMatrix(getComputedStyle(desk).transform).m42), closed: place(packet) }
      sent.style.cssText = ''
      folded(on)
      return at
    }
    const sheet = folding(main, page)
    row.hidden = $('.note-return').hidden = true
    $('.writing').inert = true
    note.hidden = false
    // A long letter goes back to its head, where it is signed.
    const moved = scrollY
    window.scrollTo(0, 0)
    sheet.place(paper.getBoundingClientRect())
    guard(skip, 800)
    skip.onclick = () => { if (!guarded(skip)) finishSeal?.() }
    skip.focus({ preventScroll: true })
    try {
      await new Promise(finished => {
        finishSeal = sealLetter({
          main, name, brush, places, finished,
          step(phase, words) {
            main.dataset.sealing = phase
            caption.textContent = words
            if (phase !== 'fold') return
            const open = paper.getBoundingClientRect()
            folded(true)
            packet.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 950, duration: 235, fill: 'backwards' })
            sheet.move(open, packet.getBoundingClientRect())
            return place(packet)
          },
          crease: () => { sheet.show() },
          print(place) {
            main.classList.add(place)
            // Now the seal lies still, and nobody sees that a frame takes longer.
            sheet.ready()
          },
        })
        if (moved) desk.animate([{ transform: 'translateY(' + -moved + 'px)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,.04,.2,1)' })
      })
    } finally {
      finishSeal = null
      sheet.drop()
      delete main.dataset.sealing
      main.classList.remove('signed', 'sealed')
      main.getAnimations?.({ subtree: true }).forEach(a => a.finish())
      folded(false)
      note.hidden = true
      row.hidden = $('.note-return').hidden = $('.writing').inert = false
    }
  }

  $('#make').onclick = async () => {
    const id = ++request
    field.blur()
    sign.blur()
    $('#make').disabled = true
    $('#make').textContent = '正在封信…'
    try {
      const { data, page, blob, image } = await picture()
      if (id !== request) return
      // From here on the open sheet and every copy of the seal look as they do
      // in the picture. Handwriting that arrives later is for the next time.
      if (!lettered(wordsOf(data))) refresh(true)
      impress(packet, data, $('#stamp'), $('#inside-mark'))
      // The letter is complete, whatever becomes of its animation.
      if (!reduced && !document.hidden && main.animate) await seal(data, page).catch(() => {})
      if (id !== request) return
      // From here on the preview owns the picture and releases it.
      print = null
      const animated = !reduced && !document.hidden
      show('preview')
      delivery.prepare(data, { src: image.src, alt: image.alt, page })
      url = image.src
      $('#print').append(image)
      $('[download]').href = url
      offerShare(blob)
      if (animated) {
        const tools = $('.preview')
        tools.animate?.([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
          { duration: 360, easing: 'ease-out' })
        // Nor is a tap on 跳过动画 that comes too late meant for them.
        tools.style.pointerEvents = 'none'
        setTimeout(() => { tools.style.pointerEvents = '' }, 450)
      }
    } catch {
      if (id !== request) return
      updateNote()
      $('#seal-status').textContent = '图片没能生成，剪口和留言都还在。请重试。'
      $('#seal-status').scrollIntoView({ block: 'nearest' })
    }
  }

  return {
    draw, still, animate, turn, relight, field, sign,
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
