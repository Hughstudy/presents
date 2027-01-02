import { impression } from './cut-print.js'

// Trace the actual incised portions of this name, including the plum blossom
// used for an unsigned letter. A stamp is cut in reverse.
export function carve(name, brush) {
  const mask = document.createElement('canvas')
  mask.width = mask.height = 360
  const m = mask.getContext('2d')
  m.translate(180, 180)
  m.scale(-4, 4)
  impression(m, name, brush, true)
  m.globalCompositeOperation = 'source-out'
  m.fillStyle = '#815331'
  m.fillRect(-35, -35, 70, 70)

  // Pick one point inside each occupied cell. Visit nearby cuts together,
  // lifting the blade over longer gaps between strokes and characters.
  const alpha = m.getImageData(0, 0, 360, 360).data
  const points = []
  for (let y = 48; y < 312; y += 24) {
    for (let x = 48; x < 312; x += 24) {
      let sx = 0, sy = 0, count = 0
      for (let v = y; v < y + 24; v++) for (let u = x; u < x + 24; u++) {
        if (alpha[(v * 360 + u) * 4 + 3] < 100) continue
        sx += u
        sy += v
        count++
      }
      if (count) points.push([sx / count / 4 - 45, sy / count / 4 - 45])
    }
  }
  const route = []
  let x = -32, y = -32, total = 0
  while (points.length) {
    let best = Infinity, index = 0
    points.forEach(([u, v], i) => {
      const d = (x - u) ** 2 + (y - v) ** 2
      if (d < best) { best = d; index = i }
    })
    const [u, v] = points.splice(index, 1)[0]
    const distance = Math.sqrt(best)
    total += Math.min(14, distance)
    route.push({ x: u, y: v, end: total, lift: distance > 12 })
    x = u
    y = v
  }

  const block = document.createElement('canvas')
  block.width = block.height = 420
  const b = block.getContext('2d')
  b.setTransform(5, 0, 0, 5, 210, 210)
  const face = b.createLinearGradient(-41, -41, 35, 45)
  face.addColorStop(0, '#fff1cf')
  face.addColorStop(1, '#e5bb80')
  b.fillStyle = face
  b.fillRect(-41, -41, 82, 82)
  for (let i = -86; i < 85; i += 7) {
    b.beginPath()
    b.moveTo(-41, i / 2)
    b.bezierCurveTo(-11, i * .39, 2, i * .74 + Math.sin(i), 41, i / 2 - 2)
    b.lineWidth = .14 + Math.abs(Math.cos(i)) * .26
    b.strokeStyle = i % 2 ? '#98501d20' : '#fff6b922'
    b.stroke()
  }
  b.lineWidth = .65
  b.strokeStyle = '#925931'
  b.strokeRect(-41, -41, 82, 82)
  b.strokeStyle = '#a77449'
  b.strokeRect(-37.8, -37.8, 75.6, 75.6)

  return function drawFace(c, progress) {
    c.drawImage(block, -42, -42, 84, 84)
    const at = progress * total
    let tip = { x: -32, y: -32, end: 0 }, raised = 0
    c.save()
    if (progress < 1) {
      c.beginPath()
      for (const point of route) {
        const t = Math.min(1, (at - tip.end) / (point.end - tip.end || 1))
        const x = tip.x + (point.x - tip.x) * t
        const y = tip.y + (point.y - tip.y) * t
        raised = point.lift ? Math.sin(t * Math.PI) : 0
        c.moveTo(x + 6.8, y)
        c.arc(x, y, 6.8, 0, Math.PI * 2)
        tip = { x, y, end: point.end }
        if (t < 1) break
      }
      c.clip()
    // The chisel lifts off where it made the last cut.
    } else if (route.length) tip = route[route.length - 1]
    c.shadowColor = '#ffe1a3'
    c.shadowOffsetY = 1.6
    c.shadowOffsetX = 1
    c.drawImage(mask, -45, -45, 90, 90)
    c.restore()
    return { ...tip, raised }
  }
}

// The sharpened edge touches the cut. A few small curls trail the blade.
export function chisel(c, tip, progress) {
  c.save()
  c.translate(tip.x, tip.y - tip.raised * 3)
  c.rotate(-.76 + .06 * Math.sin(progress * 18))
  c.strokeStyle = '#fce4a1'
  c.lineWidth = .8
  for (let i = 0; i < 3; i++) {
    const age = (progress * 12 + i / 3) % 1
    c.globalAlpha = (1 - age) * (1 - tip.raised)
    c.beginPath()
    c.arc(-age * 8, (i - 1) * age * 9, 1.35, i, i + 3.8)
    c.stroke()
  }
  c.globalAlpha = 1
  const tool = new Path2D('M0 -1 L3 -2.7 L21 -2.7 L23 -5.1 L67 -5.4 Q74 -5.2 74 0 Q74 5.2 67 5.4 L23 5.1 L21 2.7 L2 2.7 Z')
  c.fillStyle = '#ad7849'
  c.shadowColor = '#42261352'
  c.shadowBlur = 4
  c.shadowOffsetY = 3 + tip.raised * 4
  c.fill(tool)
  c.shadowColor = 'transparent'
  c.strokeStyle = '#724329'
  c.lineWidth = .48
  c.stroke(tool)
  c.clip(tool)
  c.fillStyle = '#d3a670'
  c.fillRect(21, -6, 54, 5.2)
  c.fillStyle = '#795332'
  c.fillRect(21, 3.7, 54, 1.7)
  c.fillStyle = '#757269'
  c.fillRect(0, -3, 22, 6)
  c.fillStyle = '#f1eee4'
  c.fillRect(0, -2, 22, 1.4)
  c.fillStyle = '#aba799'
  c.fill(new Path2D('M0 -3 L5 -3 L9 3 L0 3Z'))
  c.fillStyle = '#55372a'
  c.fillRect(21, -6, 6, 12)
  c.fillRect(28, -6, 1, 12)
  c.restore()
}
