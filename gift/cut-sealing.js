import { carve, chisel } from './cut-carve.js'
import { drawInkDish, drawWood } from './cut-wood.js'

function progress(ms, start, end) {
  const t = Math.max(0, Math.min(1, (ms - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

function shadow(c, height) {
  c.shadowColor = '#70422241'
  c.shadowBlur = 4 + height * 18
  c.shadowOffsetX = 2 + height * 5
  c.shadowOffsetY = 3 + height * 15
}

// Rotate around the long edge of the foot. At the midpoint all that
// faces the reader is the wooden side separating the two faces.
function turn(c, angle, width, face, cut, knife) {
  const front = Math.cos(angle), depth = Math.sin(angle) * width * .55
  const side = Math.abs(front) * width
  const edge = front > 0 ? -1 : 1
  const x = edge * (side - depth) / 2
  const grain = c.createLinearGradient(x, -width / 2, x, width / 2)
  grain.addColorStop(0, '#e0bf8e')
  grain.addColorStop(1, '#b4824d')
  c.fillStyle = grain
  shadow(c, .6)
  c.fillRect(x, -width / 2, edge * depth, width)
  c.translate(-edge * depth / 2, 0)
  if (front > 0) {
    c.scale(side / 82, width / 82)
    const tip = face(c, cut)
    if (knife > 0) {
      c.globalAlpha = knife
      c.translate(13 * (1 - knife), -13 * (1 - knife))
      chisel(c, tip, cut)
    }
  } else {
    c.scale(side / 56, width / 56)
    c.translate(0, -18)
    drawWood(c)
  }
}

// The 600 × 375 coordinate system follows the folded paper in both
// orientations. The ink dish and the stamp meet at the *foot* of the wood.
export function sealLetter(main, packet, name, finished) {
  const scene = document.createElement('canvas')
  scene.className = 'sealing-scene'
  scene.setAttribute('aria-hidden', 'true')
  const ratio = Math.min(2, Math.max(1, packet.clientWidth * devicePixelRatio / 600))
  scene.width = Math.ceil(600 * ratio)
  scene.height = Math.ceil(375 * ratio)
  const c = scene.getContext('2d')
  c.scale(ratio, ratio)
  const face = carve(name)
  const title = main.querySelector('.signing h1')
  const labels = { carve: '刻一方印', ink: '轻蘸朱泥', press: '落印封信' }
  const initial = title.textContent
  packet.append(scene)

  function paint(ms) {
    const phase = ms < 1650 ? 'carve' : ms < 2600 ? 'ink' : 'press'
    if (main.dataset.sealing !== phase) {
      main.dataset.sealing = phase
      title.textContent = labels[phase]
    }
    c.clearRect(0, 0, 600, 375)
    const flip = progress(ms, 1640, 2100)
    const slide = progress(ms, 1800, 2330)
    const returnToPaper = progress(ms, 2500, 3000)
    const press = progress(ms, 2920, 3120)
    const lift = progress(ms, 3270, 3730)
    const dip = progress(ms, 2160, 2310) - progress(ms, 2380, 2540)
    const reach = slide - returnToPaper
    if (ms > 1570 && ms < 3080) {
      const show = progress(ms, 1570, 2010) - progress(ms, 2670, 3080)
      c.save()
      c.translate(132, 226 + 22 * (1 - show))
      c.globalAlpha = show
      c.scale(2.1, 2.1)
      shadow(c, .18)
      drawInkDish(c)
      c.restore()
    }
    const appears = progress(ms, 0, 200)
    const x = 300 - 168 * reach + 112 * lift
    const y = 199 + 27 * reach - 20 * Math.sin(Math.PI * returnToPaper) - 54 * lift
    const width = 198 - 74 * flip - 18 * dip - 25 * press + 20 * lift
    c.save()
    c.translate(x, y)
    c.globalAlpha = appears * (1 - lift)
    c.rotate(.054 * reach)
    if (flip < 1) {
      const knife = progress(ms, 100, 260) - progress(ms, 1420, 1580)
      turn(c, flip * Math.PI, width * (.82 + .18 * appears), face, progress(ms, 230, 1470), knife)
    } else {
      shadow(c, Math.max(.04, 1 - dip - press + lift))
      c.scale(width / 56, width / 56)
      c.translate(0, -18)
      drawWood(c)
    }
    c.restore()
    // The print only exists once the foot has touched the seam.
    if (ms >= 3110 && !packet.classList.contains('printed')) packet.classList.add('printed')
  }
  let frame, start
  function end() {
    cancelAnimationFrame(frame)
    scene.remove()
    delete main.dataset.sealing
    packet.classList.remove('printed')
    title.textContent = initial
    finished()
  }
  function tick(time) {
    start ??= time
    if (time - start >= 3850) return end()
    paint(time - start)
    frame = requestAnimationFrame(tick)
  }
  paint(0)
  frame = requestAnimationFrame(tick)
  return end
}
