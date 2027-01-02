import './cut-envelope.css'
import { lettered, lettering } from './cut-ink.js'
import { papers } from './cut-paper.js'
import { hand, stampPrint } from './cut-print.js'

// The writer and the reader see the same folded sheet. Only the reader can
// pull off the seal. Never put the enclosed text in the unopened markup.
export function packet(reader = false) {
  return `<div class="packet">
    <div class="paper-flap"></div>
    <canvas class="seal-print" width="400" height="400" aria-hidden="true"></canvas>
    <div class="paper-band" aria-hidden="true"><canvas width="400" height="400"></canvas></div>
    ${reader ? '<button class="paper-seal" aria-label="撕开封条，展开信纸"></button>' : ''}
  </div>`
}

// A single name seal supplies both sides of the paper seam and the copies
// on the writer's desk. The letter uses the same drawing. The flower shows
// through the paper in its own colour.
//   brush   whether the letter itself has the name in the brush face. Every
//           copy then stays like that. Without it, the seal is printed again
//           when its characters arrive, unless it has changed or is in use.
const prints = new WeakMap()
export function impress(packet, { name, paper, brush }, ...copies) {
  const mine = {}
  prints.set(packet, mine)
  packet.style.setProperty('--flower', papers[paper].light)
  copies.push(packet.querySelector('.paper-band canvas'))
  stamp(packet, name, brush, copies)
  if (brush === undefined && !lettered(name)) lettering(name).then(() => { if (prints.get(packet) === mine) stamp(packet, name, true, copies) })
}
function stamp(packet, name, brush, copies) {
  const canvas = packet.querySelector('.seal-print')
  const c = canvas.getContext('2d')
  const scale = canvas.width / 100
  c.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2)
  c.clearRect(-50, -50, 100, 100)
  stampPrint(c, name.trim(), brush)
  for (const copy of copies) {
    const ctx = copy.getContext('2d')
    ctx.clearRect(0, 0, copy.width, copy.height)
    ctx.drawImage(canvas, 0, 0, copy.width, copy.height)
  }
}

const ease = 'cubic-bezier(.36,.02,.2,1)'

// The actual sheet, with its cutouts and handwritten lines, in three faces.
// They are drawn and waiting in place before the sheet has to move.
// The 500-unit print has a 40-unit mat and 68 below.
export function folding(host, page) {
  const unit = page.width / 500, third = (page.height - 108 * unit) / 3
  const stack = document.createElement('div')
  stack.className = 'paper-fold'
  stack.setAttribute('aria-hidden', 'true')
  for (const i of [1, 2, 0]) {
    const face = document.createElement('div')
    const canvas = document.createElement('canvas')
    canvas.width = 420 * unit
    canvas.height = Math.ceil(third)
    canvas.getContext('2d').drawImage(page, 40 * unit, 40 * unit + i * third, 420 * unit, third,
      0, 0, canvas.width, canvas.height)
    face.append(canvas)
    stack.append(face)
  }
  // Some browsers carry every canvas through every frame, seen or not. So as
  // soon as these are drawn they go out of the way until they are needed.
  let needed = false
  const ready = () => {
    needed = true
    stack.style.visibility = ''
  }
  requestAnimationFrame(() => requestAnimationFrame(() => { if (!needed) stack.style.visibility = 'hidden' }))
  const translate = (x, y) => 'translate3d(' + x + 'px,' + y + 'px,0)'
  function place(bounds) {
    const scale = bounds.width / 500, w = 420 * scale, h = third * scale / unit
    const x = bounds.left + 40 * scale, y = bounds.top + 40 * scale + h
    stack.style.width = w + 'px'
    stack.style.height = h + 'px'
    stack.style.transform = translate(x, y)
    return { w, h, x, y }
  }
  async function move(bounds, target, opening = false) {
    ready()
    const { w, h, x, y } = place(bounds)
    const start = translate(x, y)
    // A sheet that was scrolled partly out of sight drifts into view as it folds.
    const seen = translate(x, Math.max(8, Math.min(y, innerHeight - h - 8)))
    const end = translate(target.left, target.top) + ' scale(' + target.width / w + ',' + target.height / h + ')'
    const timing = { duration: 1190, direction: opening ? 'reverse' : 'normal', fill: 'both' }
    const run = stack.animate([
      { transform: start, opacity: 1, easing: 'ease-in-out' },
      { transform: seen, opacity: 1, offset: .44, easing: ease },
      { transform: end, opacity: 1, offset: .87 }, { transform: end, opacity: 0 },
    ], timing)
    for (const [i, from, angle] of [[1, .02, 180], [2, .33, -180]]) {
      const face = stack.children[i]
      face.animate([
        { transform: 'rotateX(0)', offset: from, easing: ease },
        { transform: 'rotateX(' + angle + 'deg)', offset: from + .5 },
        { transform: 'rotateX(' + angle + 'deg)' },
      ], timing)
    }
    await run.finished.catch(() => {})
  }
  // The creases are drawn on the faces alone. So these come and go softly,
  // above the same sheet lying open.
  const fade = (to, duration) => stack.animate([{ opacity: 1 - to }, { opacity: to }], { duration, fill: 'forwards' }).finished.catch(() => {})
  const show = () => {
    ready()
    return fade(1, 130)
  }
  const drop = soft => { soft ? fade(0, 230).then(() => stack.remove()) : stack.remove() }
  host.append(stack)
  return { place, ready, show, move, drop }
}

export const broken = '<div class="mail-error"><h1>这封信没有装完整</h1><p>请让寄信人再发一次完整链接。</p><a href="#">看看窗花</a></div>'

// The same words as large text, for eyes that find the picture too small. They
// follow the text size of the phone, and can be read aloud and copied.
function readLarge(host, { text, name, verse }, closed) {
  const view = document.createElement('dialog')
  view.className = 'large-letter'
  view.setAttribute('aria-label', '放大读信')
  view.innerHTML = '<article tabindex="-1"><p></p><p></p></article><button>返回</button>'
  const article = view.firstElementChild, [above, words] = article.children
  const write = (place, lines) => {
    place.textContent = lines
    place.style.fontFamily = hand(lines)
  }
  write(above, verse.join('\n'))
  write(words, text)
  if (name) {
    const mark = document.createElement('canvas'), c = mark.getContext('2d')
    mark.width = mark.height = 300
    mark.setAttribute('role', 'img')
    mark.setAttribute('aria-label', '印章，' + name)
    c.setTransform(3, 0, 0, 3, 150, 150)
    stampPrint(c, name)
    article.append(mark)
  }
  function leave() {
    if (!view.isConnected) return
    view.remove()
    closed()
  }
  view.onclose = leave
  // Its own event can come later than the second of two quick taps.
  view.lastElementChild.onclick = () => {
    view.close()
    leave()
  }
  host.append(view)
  view.showModal()
  article.focus()
}

// A sender's trial opening borrows the existing PNG. The reader's is drawn
// once, and may still be on its way when the strip is torn.
//   getImage()   its address, its description and the page it was made from
//   shield   only for a trial: what the writer's page does when something has
//            come up or gone under the finger
export function receive(host, letter, getImage, shield) {
  const trial = !!shield
  const motion = () => !host.closest('.reduced') && !!host.animate &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  function close() {
    host.innerHTML = `<div class="waiting-letter">
      ${packet(true)}
      <p aria-live="polite">向右撕开，或轻点封条</p>
    </div>`
    const wait = host.firstElementChild
    const envelope = wait.querySelector('.packet'), seal = wait.querySelector('button')
    impress(envelope, letter)
    let drag, pulled = false, opening = false, touched
    const pull = amount => envelope.style.setProperty('--pull', amount)
    function letGo() {
      drag = null
      envelope.classList.remove('holding')
      removeEventListener('pointerdown', second, true)
    }
    // Two fingers want to look closer, wherever the second one lands.
    function second(event) {
      if (event.isPrimary) return
      letGo()
      pulled = true
      pull(0)
    }
    seal.onpointerdown = event => {
      if (opening || !event.isPrimary || event.button !== 0) return
      seal.setPointerCapture(event.pointerId)
      pulled = false
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, length: envelope.clientWidth * .49, progress: 0 }
      envelope.classList.add('holding')
      addEventListener('pointerdown', second, true)
    }
    seal.onpointermove = event => {
      if (drag?.id !== event.pointerId) return
      const dx = event.clientX - drag.x
      if (Math.hypot(dx, event.clientY - drag.y) > 7) pulled = true
      drag.progress = Math.min(1, Math.max(0, dx / drag.length))
      if (motion()) pull(drag.progress)
    }
    seal.onpointerup = seal.onlostpointercapture = event => {
      if (drag?.id !== event.pointerId) return
      const complete = event.type === 'pointerup' && drag.progress >= .28
      letGo()
      if (complete) open()
      else pull(0)
    }
    seal.onclick = event => { if (!pulled || !event.detail) open() }
    // A tap beside the strip does it too. Only the strip can be pulled.
    wait.onpointerdown = event => { if (event.isPrimary) touched = [event.clientX, event.clientY] }
    wait.onclick = event => {
      const [x, y] = touched ?? [event.clientX, event.clientY]
      touched = null
      if (!seal.contains(event.target) && Math.hypot(event.clientX - x, event.clientY - y) < 10) open()
    }

    async function open() {
      if (opening) return
      opening = true
      // Nobody sees a strip change that is being torn off.
      prints.delete(envelope)
      seal.disabled = true
      envelope.classList.add('torn')
      pull(1)
      const late = setTimeout(() => {
        const hint = wait.querySelector('p')
        hint.textContent = '信在路上，马上就到'
        hint.className = 'late'
      }, 700)
      try {
        const picture = await Promise.resolve(getImage()).finally(() => clearTimeout(late))
        const img = new Image()
        img.className = 'letter-gift'
        img.alt = picture.alt
        img.src = picture.src
        if (img.decode) await img.decode()
        else await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject })
        if (!wait.isConnected) return
        // The sheet is drawn while the strip comes off. Then it only has to
        // move. Drawn from the PNG, that would have to be unpacked again. A
        // phone that cannot draw it shows the letter without this movement.
        let faces
        try {
          faces = motion() && folding(host, picture.page)
          if (faces) faces.ready()
        } catch {}
        if (faces && envelope.getAnimations) {
          await Promise.all(envelope.getAnimations({ subtree: true }).map(a => a.finished.catch(() => {})))
          if (!wait.isConnected) return
        }
        const result = document.createElement('div')
        result.className = 'open-letter'
        result.tabIndex = -1
        result.innerHTML = `<div class="letter-sheet"></div>
          <button class="read-large">放大读信</button>
          <div class="letter-row">${trial ? '' : '<a download="窗花.png">保存图片</a>'}
          <button>重新封好</button>${trial ? '' : '<a href="#">我也剪一朵</a>'}</div>`
        const save = result.querySelector('[download]')
        if (save) save.href = img.src
        const [large, again] = result.querySelectorAll('button')
        large.onclick = () => readLarge(host, letter, () => {
          large.focus({ preventScroll: true })
          shield?.()
        })
        // Older phones do not know the dialog.
        large.hidden = !window.HTMLDialogElement
        again.onclick = () => {
          close()
          host.querySelector('.paper-seal').focus()
        }
        const sheet = result.firstElementChild
        sheet.style.setProperty('--tall', img.naturalHeight / img.naturalWidth * 500)
        sheet.append(img)
        const folded = envelope.getBoundingClientRect()
        host.append(result)
        wait.classList.add('departing')
        if (faces) {
          result.style.visibility = 'hidden'
          wait.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 245, fill: 'forwards' })
          await faces.move(img.getBoundingClientRect(), folded, true)
          result.style.visibility = ''
          for (const links of [large, result.lastElementChild]) links.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 230 })
          faces.drop(true)
        }
        wait.remove()
        if (result.isConnected) result.focus({ preventScroll: true })
      } catch {
        // The letter is complete, but this phone could not draw it just now.
        if (!wait.isConnected) return
        close()
        host.querySelector('.paper-seal').focus()
        host.querySelector('p').textContent = '信没能展开，请再拆一次'
      }
    }
  }
  close()
}
