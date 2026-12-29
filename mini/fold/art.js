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

function flower(c) {
  c.rotate(31 * Math.PI / 180)
  for (let i = 0; i < 4; i++) {
    petal(c)
    c.rotate(Math.PI / 2)
  }
  face(c, '#b7672a', 0,-20, 20,0, 0,20, -20,0)
  face(c, '#f1bc62', 0,-20, 20,0, -20,0)
  face(c, '#ffe4a4', 0,-20, 0,0, -20,0)
}

function boat(c) {
  c.translate(0, 22)
  face(c, '#204e57', -128,0, -9,-24, 128,0, 76,54, -76,54)
  face(c, '#8caea9', -77,0, -11,-98, -13,14)
  face(c, '#c4dcd2', -11,-98, 73,12, -13,14)
  face(c, '#f3f3dc', -11,-98, -42,6, -13,14)
  face(c, '#518389', -128,0, -39,7, 128,0, 76,54, -76,54)
  face(c, '#a7c4b7', -128,0, -39,7, 76,54)
  face(c, '#336568', -76,54, 128,0, 76,54)
  line(c, '#f0ebcd', -76,54, 128,0)
}

function seal(c, fold, x, y, scale) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  if (fold === 'boat') boat(c)
  else flower(c)
  c.restore()
}

export function cover(c, fold, w, h) {
  c.fillStyle = '#f4f1e9'
  c.fillRect(0, 0, w, h)
  const size = Math.min(w * .82 / 256, h * .6 / 220, w * .67 / 206)
  seal(c, fold, w / 2, h / 2, size)
}

export function paper(c, sheet, fold) {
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
  seal(c, fold, w-41, h-38, fold === 'boat' ? .14 : .17)
  c.fillStyle = '#292823'
  c.textAlign = center ? 'center' : 'left'
  c.textBaseline = 'middle'
  c.font = font
  lines.forEach((row, i) => c.fillText(row, center ? w / 2 : inset, h / 2 + (i - (lines.length - 1) / 2) * leading))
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
