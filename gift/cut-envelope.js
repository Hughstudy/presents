import './cut-envelope.css'
import { drawWax } from './cut-wax.js'

// The writer and the reader see the same folded sheet. Only the reader can
// pull off the seal. Never put the enclosed text in the unopened markup.
export function packet(reader = false) {
  return `<div class="packet">
    <div class="paper-bottom"></div>
    <div class="paper-flap"></div>
    <div class="tear"></div>
    ${reader ? '<button class="wax-seal" aria-label="拆开火漆，展开信纸"><canvas width="420" height="420" aria-hidden="true"></canvas></button>'
      : '<canvas class="wax-imprint" id="stamp" width="420" height="420" aria-hidden="true"></canvas><button id="press-wax" tabindex="-1" aria-label="按下封口的火漆"></button>'}
  </div>`
}

export function impress(canvas, name) {
  const c = canvas.getContext('2d')
  const scale = canvas.width / 100
  c.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2)
  c.clearRect(-50, -50, 100, 100)
  drawWax(c, name)
}

const ease = 'cubic-bezier(.36,.02,.2,1)'

// Use the actual sheet, including the cutouts and handwritten lines, for
// the three faces. The 500-unit print has a 40-unit mat and 68 below.
export async function foldSheet(host, page, bounds, target, opening = false) {
  const width = page.naturalWidth || page.width, height = page.naturalHeight || page.height
  const unit = width / 500, scale = bounds.width / 500
  const third = (height - 108 * unit) / 3
  const stack = document.createElement('div')
  stack.className = 'paper-fold'
  stack.setAttribute('aria-hidden', 'true')
  const w = 420 * scale, h = third * scale / unit
  stack.style.width = w + 'px'
  stack.style.height = h + 'px'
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
  const translate = (x, y) => 'translate3d(' + x + 'px,' + y + 'px,0)'
  const start = translate(bounds.left + 40 * scale, bounds.top + 40 * scale + h)
  const end = translate(target.left, target.top) + ' scale(' + target.width / w + ',' + target.height / h + ')'
  host.append(stack)
  const timing = { duration: 1190, direction: opening ? 'reverse' : 'normal', fill: 'both' }
  try {
    const run = stack.animate([
      { transform: start, opacity: 1 },
      { transform: start, opacity: 1, offset: .44, easing: ease },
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
  } finally {
    stack.remove()
  }
}

export const broken = '<div class="mail-error"><h1>这封信没有装完整</h1><p>请让寄信人再发一次完整链接。</p></div>'

// A sender's trial opening borrows the existing PNG. The reader constructs
// theirs only after opening, and releases it when the letter is closed.
export function receive(host, name, getImage, trial = false) {
  const motion = () => !host.closest('.reduced') && !!host.animate &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  function close() {
    host.innerHTML = `<div class="waiting-letter">
      ${packet(true)}
      <p>向右撕开，或轻点火漆</p>
    </div>`
    const wait = host.firstElementChild
    const envelope = wait.querySelector('.packet'), wax = wait.querySelector('button')
    const paint = () => { if (wait.isConnected) impress(wax.firstElementChild, name) }
    paint()
    document.fonts?.ready.then(paint)
    let drag, pulled = false, opening = false
    const pull = amount => envelope.style.setProperty('--pull', amount)
    wax.onpointerdown = event => {
      if (opening || !event.isPrimary || event.button !== 0) return
      wax.setPointerCapture(event.pointerId)
      pulled = false
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, length: envelope.clientWidth * .49, progress: 0 }
      envelope.classList.add('holding')
    }
    wax.onpointermove = event => {
      if (drag?.id !== event.pointerId) return
      const dx = event.clientX - drag.x
      if (Math.hypot(dx, event.clientY - drag.y) > 7) pulled = true
      drag.progress = Math.min(1, Math.max(0, dx / drag.length))
      if (motion()) pull(drag.progress)
    }
    wax.onpointerup = wax.onlostpointercapture = event => {
      if (drag?.id !== event.pointerId) return
      const complete = event.type === 'pointerup' && drag.progress >= .28
      drag = null
      envelope.classList.remove('holding')
      if (complete) open()
      else pull(0)
    }
    wax.onclick = event => { if (!pulled || !event.detail) open() }

    async function open() {
      if (opening) return
      opening = true
      wax.disabled = true
      envelope.classList.add('torn')
      pull(1)
      try {
        const picture = await getImage()
        const img = new Image()
        img.className = 'letter-gift'
        img.alt = picture.alt
        img.src = picture.src
        if (img.decode) await img.decode()
        else await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject })
        if (!wait.isConnected) return
        if (motion() && envelope.getAnimations) {
          await Promise.all(envelope.getAnimations({ subtree: true }).map(a => a.finished.catch(() => {})))
          if (!wait.isConnected) return
        }
        const result = document.createElement('div')
        result.className = 'open-letter'
        result.tabIndex = -1
        result.innerHTML = `<div>${trial ? '' : '<a download="窗花.png">保存图片</a>'}
          <button>重新封好</button>${trial ? '' : '<a href="#">我也剪一朵</a>'}</div>`
        const save = result.querySelector('[download]')
        if (save) save.href = img.src
        result.querySelector('button').onclick = () => {
          if (!trial) URL.revokeObjectURL(img.src)
          close()
          host.querySelector('.wax-seal').focus()
        }
        result.prepend(img)
        const folded = envelope.getBoundingClientRect()
        host.append(result)
        wait.classList.add('departing')
        if (motion()) {
          result.style.visibility = 'hidden'
          wait.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 245, fill: 'forwards' })
          await foldSheet(host, img, img.getBoundingClientRect(), folded, true)
          result.style.visibility = ''
          result.animate([{ opacity: .7 }, { opacity: 1 }], { duration: 230 })
        }
        wait.remove()
        if (result.isConnected) result.focus({ preventScroll: true })
      } catch {
        if (wait.isConnected) host.innerHTML = broken
      }
    }
  }
  close()
}
