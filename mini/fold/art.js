// The chat cover, corner seal and unfolded PNG use the same paper geometry.
function face(c, color, ...points) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.closePath()
  c.fillStyle = color
  c.fill()
}

function line(c, color, x, y, a, b) {
  c.strokeStyle = color
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(a, b)
  c.stroke()
}

function petal(c) {
  face(c, '#e77e62', 0,0, -42,-43, -32,-98, 0,-75, 46,-103, 52,-40)
  face(c, '#d26d56', 0,0, 0,-75, 46,-103, 25,-43)
  face(c, '#ffe3c5', 0,0, -32,-98, 0,-75)
  face(c, '#9f3e2d', 0,0, 25,-43, 52,-40)
  face(c, '#e89475', 46,-103, 52,-40, 25,-43)
  face(c, '#f2ac8e', 0,0, -42,-43, -32,-98)
  line(c, '#ffdebf', 0,0, -32,-98)
  line(c, '#ffdebf', 0,0, 46,-103)
}

function ease(t, start = 0, end = 1) {
  const x = Math.max(0, Math.min(1, (t - start) / (end - start)))
  return x * x * (3 - 2 * x)
}

// Project a rigid face about a local horizontal crease. As its normal turns
// away from the light the coloured face narrows, then shows the paper back.
function hinge(c, pivot, t, direction, front, back, half = 40) {
  const angle = t * Math.PI
  c.save()
  if (t > 0 && t < 1) {
    c.save()
    c.globalAlpha *= Math.sin(angle)
    line(c, 'rgba(92,65,43,.24)', -half, pivot + 1, half, pivot + 1)
    line(c, 'rgba(255,255,234,.75)', -half, pivot, half, pivot)
    c.restore()
  }
  c.translate(0, pivot)
  c.scale(1, Math.cos(angle))
  c.translate(0, -pivot)
  if (t < .5) front(c)
  else back(c)
  if (t > 0 && t < 1) {
    c.globalAlpha *= Math.sin(angle) * (.13 + .08 * direction)
    back(c, '#594637')
  }
  c.restore()
}

function petalBack(c, shade = '#f5dac3') {
  face(c, shade, 0,0, -42,-43, -32,-98, 0,-75, 46,-103, 52,-40)
}

function flower(c, p) {
  c.rotate(31 * Math.PI / 180)
  for (let i = 0; i < 4; i++) {
    const t = ease(p, .24 + i * .035, .73 + i * .035)
    if (t < 1) {
      c.save()
      c.translate(0, -44 * t)
      c.globalAlpha = 1 - ease(t, .72, 1)
      hinge(c, -69, t, i < 2 ? 1 : -1, petal, petalBack)
      c.restore()
    }
    c.rotate(Math.PI / 2)
  }
  const release = 1 - ease(p, 0, .24)
  c.scale(1, release)
  face(c, '#b7672a', 0,-20, 20,0, 0,20, -20,0)
  face(c, '#f1bc62', 0,-20, 20,0, -20,0)
  face(c, '#ffe4a4', 0,-20, 0,0, -20,0)
}

function sail(c) {
  face(c, '#8caea9', -77,0, -11,-98, -13,14)
  face(c, '#c4dcd2', -11,-98, 73,12, -13,14)
  face(c, '#f3f3dc', -11,-98, -42,6, -13,14)
}

function hull(c, tip, color) {
  face(c, color || '#518389', -tip,0, -39,7, tip,0, 76,54, -76,54)
  if (!color) {
    face(c, '#a7c4b7', -tip,0, -39,7, 76,54)
    face(c, '#336568', -76,54, tip,0, 76,54)
    line(c, '#f0ebcd', -76,54, tip,0)
  }
}

// The paper must reach the hull crease when the hull turns edge-on.
const hullTurn = p => ease(p, .12, .76)

function boat(c, p) {
  const loosen = ease(p, 0, .24)
  // Stagger the two edge-on crossings so the hull still supports the
  // sail as it falls. Both faces flattening together loses the silhouette.
  const mast = ease(p, .29, .82)
  const keel = hullTurn(p)
  c.translate(0, 22)
  c.save()
  const tip = 128 + 12 * loosen
  // The tucked corners swing out before the bottom edge turns.
  c.globalAlpha = 1 - ease(keel, 0, .48)
  face(c, '#204e57', -tip,0, -9,-24, tip,0, 76,54, -76,54)
  c.restore()
  c.save()
  c.translate(0, -148 * mast * mast)
  c.globalAlpha = 1 - ease(mast, .76, 1)
  hinge(c, 8, mast, -1, sail, (ctx, color = '#bdd7cc') => face(ctx, color, -77,0, -11,-98, 73,12), 62)
  c.restore()
  c.save()
  c.translate(0, 6 * loosen + 20 * keel)
  c.globalAlpha = 1 - ease(keel, .76, 1)
  hinge(c, 54, keel, 1, ctx => hull(ctx, tip), (ctx, color = '#afcdc2') => hull(ctx, tip, color), 76)
  c.restore()
}

function seal(c, fold, x, y, scale, p = 0) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  if (fold === 'boat') boat(c, p)
  else flower(c, p)
  c.restore()
}

export function cover(c, fold, w, h, p = 0) {
  if (p === 0) {
    c.fillStyle = '#f4f1e9'
    c.fillRect(0, 0, w, h)
  }
  const size = Math.min(w * .82 / 256, h * .6 / 220, w * .67 / 206)
  if (p < .35) {
    c.save()
    c.translate(w / 2, h / 2 + (fold === 'boat' ? 106 : 133) * size)
    c.scale(70 * size, 4 * size)
    c.beginPath()
    c.arc(0, 0, 1, 0, Math.PI * 2)
    c.fillStyle = 'rgba(65,45,20,' + (.065 * (1 - ease(p, 0, .35))) + ')'
    c.fill()
    c.restore()
  }
  seal(c, fold, w / 2, h / 2, size, p)
}

export function paper(c, sheet, fold, reveal = 1) {
  const { width: w, height: h, leading, lines, font, inset, center } = sheet
  const gradient = c.createLinearGradient(0, 0, w, h)
  gradient.addColorStop(0, '#fffdf7')
  gradient.addColorStop(1, '#fbf2e2')
  c.fillStyle = gradient
  c.fillRect(0, 0, w, h)
  const shade = fold === 'boat' ? '#e6ece3' : '#faead9'
  face(c, shade, 0,0, 64,0, 0,64)
  face(c, shade, w,h, w-64,h, w,h-64)
  line(c, '#e4d9c8', 0,64, 64,0)
  line(c, '#e4d9c8', w,h-64, w-64,h)
  line(c, '#efe6d5', w,h-92, w-108,h)
  if (!reveal) return
  c.save()
  c.globalAlpha = reveal
  seal(c, fold, w-41, h-38, fold === 'boat' ? .14 : .17)
  c.fillStyle = '#292823'
  c.textAlign = center ? 'center' : 'left'
  c.textBaseline = 'middle'
  c.font = font
  lines.forEach((row, i) => c.fillText(row, center ? w / 2 : inset, h / 2 + (i - (lines.length - 1) / 2) * leading))
  c.restore()
}

// Export the same measured line breaks to a dedicated canvas, never the page.
export function poster(canvas, sheet, fold) {
  const ratio = 1200 / sheet.width
  canvas.width = 1200
  canvas.height = Math.ceil(sheet.height * ratio)
  const c = canvas.getContext('2d')
  c.scale(ratio, ratio)
  paper(c, sheet, fold)
}

// p is the physical position from sealed (0) to readable (1). The paper
// and all lines keep their coordinates. Only the exposed area changes.
export function frame(c, sheet, fold, p, closing = false) {
  const { width: w, height: h } = sheet
  if (p === 1) return paper(c, sheet, fold)
  if (p === 0) return cover(c, fold, w, h)
  c.fillStyle = '#f4f1e9'
  c.fillRect(0, 0, w, h)
  const boatFold = fold === 'boat'
  const spread = ease(p, boatFold ? .12 : .16, .84)
  if (spread > 0) {
    const x = (w / 2 - (boatFold ? 84 : 32)) * (1 - spread)
    const y = boatFold ? (h / 2 - 12) * (1 - hullTurn(p)) : (h / 2 - 32) * (1 - spread)
    const cut = Math.min((h - 2*y) / 2, (w - 2*x) / 2, (boatFold ? 28 : 91) * (1 - ease(p, .48, .86)))
    c.save()
    c.beginPath()
    c.moveTo(x+cut, y)
    c.lineTo(w-x-cut, y)
    c.lineTo(w-x, y+cut)
    c.lineTo(w-x, h-y-cut)
    c.lineTo(w-x-cut, h-y)
    c.lineTo(x+cut, h-y)
    c.lineTo(x, h-y-cut)
    c.lineTo(x, y+cut)
    c.closePath()
    c.clip()
    paper(c, sheet, fold, closing ? ease(p, .34, .52) : ease(p, .82, .98))
    if (p < .91) {
      c.globalAlpha = .45 * (1 - ease(p, .55, .91))
      const d = Math.min(104, (w - 2*x) / 2)
      if (boatFold) {
        line(c, '#c0cabb', x, y+d, w-x, y+d)
        line(c, '#c0cabb', x, h-y-d, w-x, h-y-d)
      } else {
        for (const corner of [0, 1]) {
          const a = corner ? w-x : x
          const b = corner ? -d : d
          line(c, '#d8baa6', a+b, y, a, y+d)
          line(c, '#d8baa6', a+b, h-y, a, h-y-d)
        }
      }
    }
    c.restore()
  }
  if (p < .84) cover(c, fold, w, h, p)
}
