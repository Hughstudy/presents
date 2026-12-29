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

// A flat fold cuts the whole stack at one line. Distances are in units of
// the working square. During a turn the distance d from the crease becomes
// (d cos a, d sin a) in the paper-normal plane. Points on the hinge stay put.
function cut(points, side) {
  const out = []
  let a = points[points.length - 1], u = side(a)
  for (const b of points) {
    const v = side(b)
    if (u * v < 0) out.push(a.map((x, i) => x + (b[i] - x) * u / (u - v)))
    if (v >= 0) out.push(b)
    a = b
    u = v
  }
  return out
}

function pattern(fold, width, height) {
  const boat = fold === 'boat'
  const hem = boat ? .4 : .5
  const size = Math.min(width * (boat ? .88 : .81), height / (4 * hem))
  const w = width / size / 2, h = height / size / 2
  const turns = []
  let stack = [{ points: [[-w,-h], [w,-h], [w,h], [-w,h]] }]
  function bend(x, y, offset, weight, ink) {
    const length = Math.hypot(x, y)
    x /= length
    y /= length
    offset /= length
    const side = ([a, b]) => {
      const d = a*x + b*y - offset
      return Math.abs(d) < 1e-8 ? 0 : d
    }
    const fixed = [], free = []
    for (const layer of stack) {
      const keep = cut(layer.points, p => -side(p))
      if (keep.length >= 3 && keep.some(p => side(p) < 0)) fixed.push({ ...layer, points: keep })
      const flap = cut(layer.points, side)
      if (flap.length >= 3 && flap.some(p => side(p) > 0)) free.push({ ...layer, points: flap })
    }
    // Once flat, the base covers all the inner layers except the two
    // overhanging ends of the hull. Keep only the visible backs.
    function flip(layer, color) {
      const points = layer.points.map(p => [p[0] - 2*x*side(p), p[1] - 2*y*side(p)]).reverse()
      return { points, ink: color }
    }
    const folded = [flip(free[0], ink)]
    const rim = free.find(layer => layer.ink === 'hull')
    if (rim) folded.unshift(flip(rim, null))
    turns.unshift({ x, y, offset, fixed, free, folded, weight, gate: ink === edge })
    stack = fixed.concat(folded)
  }
  // A pair of gates meets across the writing before the corners fold in.
  const edge = boat ? 'mint' : 'peach'
  function gates(x, y, span, half, duration, tint) {
    // Very tall notes may need another gate so no edge sticks out.
    while (span > 3 * half) {
      span /= 2
      bend(x, y, span, .54, tint)
      bend(-x, -y, span, .54, tint)
    }
    bend(x, y, half, duration, tint)
    bend(-x, -y, half, duration, tint)
  }
  gates(0, 1, h, hem, 1, edge)
  gates(-1, 0, w, .5, .66, boat ? 'sea' : 'blush')
  if (boat) {
    bend(-1, -1, hem, 1.24, 'jib')
    bend(1, -1, hem, 1.29, 'sail')
    bend(0, 1, .2, 1.1, 'hull')
    bend(-1, 1, .5, .68, 'port')
    bend(1, 1, .5, .72, 'bow')
  } else {
    bend(-1, -1, .5, 1.04, 'nw')
    bend(1, -1, .5, 1.03, 'ne')
    bend(1, 1, .5, 1.02, 'se')
    bend(-1, 1, .5, 1.12, 'sw')
  }
  const total = turns.reduce((s, t) => s + t.weight, 0)
  let elapsed = 0
  for (const t of turns) {
    t.start = elapsed / total
    elapsed += t.weight
    t.end = elapsed / total
  }
  return { turns, size }
}

const colors = {
  peach: ['#ffe9ca','#eeaf8e'], mint: ['#e6ecda','#a2c3bb'],
  sea: ['#c1dbcf','#76a4a0'], blush: ['#ffd2ac','#d68063'],
  nw: ['#faa983','#bf4d39'], ne: ['#f69978','#ae412d'],
  sw: ['#ee9273','#a43e2c'], se: ['#e58365','#a13e2c'],
  sail: ['#f9f5db','#a5ccc0'], jib: ['#b7d5cc','#5c9294'],
  hull: ['#589398','#204e57'], port: ['#96b8aa','#457b7d'], bow: ['#558587','#204e57']
}

function path(c, points) {
  c.moveTo(...points[0])
  for (let i = 1; i < points.length; i++) c.lineTo(...points[i])
  c.closePath()
}

// The honey centre is printed across four separate tips. It comes apart
// with them, without an independent floating seal.
function print(c, ink) {
  if (ink === 'sail') {
    face(c, '#a5c8c1', 0,-.4, .096,.1, 0,.1)
    face(c, '#f9f6e3', 0,-.4, .096,.1, .168,.1)
  } else if (ink === 'jib') {
    face(c, '#ebebd3', 0,-.4, -.045,.1, -.088,.1)
  } else if (ink === 'hull') {
    face(c, '#497d80', -.5,0, .5,0, -.28,.2)
    face(c, '#c1d8c5', -.5,0, .5,0, -.46,.024)
    line(c, '#a5c9be', -.28,.2, .5,0)
  } else if (ink && ink.length === 2) {
    c.rotate({ ne: 0, se: 1, sw: 2, nw: 3 }[ink] * Math.PI / 2)
    face(c, '#ffcc9d', 0,0, 0,-.50, .10,-.32)
    face(c, '#f29a72', 0,0, .10,-.32, .25,-.25)
    face(c, '#9f3e2d', 0,0, .37,-.13, .50,0)
    face(c, '#e97556', 0,0, .25,-.25, .37,-.13)
    face(c, '#ffb58d', .10,-.32, .21,-.29, .25,-.25, .07,-.23)
    face(c, '#fce7cb', .10,-.32, 0,-.50, .21,-.29)
    face(c, '#ffe3c5', 0,0, .07,-.23, .05,-.08)
    line(c, '#ffbf97', 0,0, .25,-.25)
    face(c, '#eaa749', 0,0, 0,-.082, .082,0)
    face(c, '#ffde88', 0,0, 0,-.082, .041,-.041)
  }
}

function layers(c, stack, shade = 0) {
  for (const { points, ink } of stack) {
    c.beginPath()
    path(c, points)
    const [light, dark] = colors[ink] || ['#fffdf7', '#fbf2e2']
    const g = c.createLinearGradient(-.32, -.44, .33, .53)
    g.addColorStop(0, light)
    g.addColorStop(1, dark)
    c.fillStyle = g
    c.fill()
    c.strokeStyle = 'rgba(82,47,21,.15)'
    c.stroke()
    if (ink && (ink.length === 2 || ink === 'hull' || ink === 'jib' || ink === 'sail')) {
      c.save()
      c.clip()
      print(c, ink)
      c.restore()
    }
  }
  if (shade) shadow(c, stack, shade)
}

function shadow(c, stack, alpha) {
  c.beginPath()
  for (const face of stack) path(c, face.points)
  c.fillStyle = 'rgba(71,49,28,' + alpha + ')'
  c.fill()
}

function turn(c, step, t, letter) {
  const { x, y, offset, fixed, free, folded } = step
  const angle = Math.PI * (1 - t)
  const cos = Math.cos(angle), sin = Math.sin(angle)
  // A fixed, slightly oblique view. The light casts in the opposite
  // direction from the upper left. Project the same vertices twice.
  function project(dx, dy, back) {
    const u = (cos - (back ? -1 : 1)) * x + sin * dx
    const v = (cos - (back ? -1 : 1)) * y + sin * dy
    const s = back ? -1 : 1
    c.transform(1 + s*u*x, s*v*x, s*u*y, 1 + s*v*y, -s*u*offset, -s*v*offset)
  }
  const dx = .045, dy = -.16
  const back = cos + sin * (dx*x + dy*y) < 0
  c.save()
  c.translate(.004, .009)
  shadow(c, fixed, .09)
  c.restore()
  if (letter) {
    // Clip the flat, unwarped writing to the exposed face. The upper gate
    // and lower gate still occlude it until their own creases lift.
    c.save()
    c.beginPath()
    path(c, fixed[0].points)
    if (!back) {
      c.save()
      project(dx,dy,false)
      path(c, free[0].points)
      c.restore()
    }
    c.clip()
    letter()
    c.restore()
    layers(c, fixed.slice(1))
  } else layers(c, fixed)
  for (const d of [.21, .31]) {
    c.save()
    c.translate(.003, .006)
    project(d, d*1.38, false)
    shadow(c, free, .047 - .018 * sin)
    c.restore()
  }
  c.save()
  project(dx,dy,back)
  const tint = sin * (.22 + (back ? 1 : -1) * .075 * (x + y))
  if (letter && !back) {
    shadow(c, [free[0]], tint)
    layers(c, free.slice(1), tint)
  } else layers(c, back ? folded : free, tint)
  c.restore()
}

function progress(t) {
  t = Math.min(1, Math.max(0, t / .96))
  return t + .029 * Math.sin(Math.PI * t) - .012 * Math.sin(2*Math.PI*t)
}

function draw(c, model, p, letter) {
  const { size, turns } = model
  const step = turns.find(s => p < s.end) || turns[turns.length - 1]
  c.save()
  c.scale(size, size)
  c.lineWidth = .003
  turn(c, step, progress((p - step.start) / (step.end - step.start)), step.gate && letter)
  c.restore()
}

const icons = {}
function stamp(c, fold, x, y, width) {
  c.save()
  c.translate(x, y)
  if (!icons[fold]) icons[fold] = pattern(fold, 1, 1.65)
  c.scale(width, width)
  draw(c, icons[fold], 0)
  c.restore()
}

export function cover(c, fold, w, h) {
  c.fillStyle = '#f4f1e9'
  c.fillRect(0, 0, w, h)
  stamp(c, fold, w / 2, h / 2, Math.min(w * .77, h * .83))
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
  c.save()
  stamp(c, fold, w-41, h-38, 43)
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

export function frame(c, sheet, fold, p, edge = false) {
  const { width: w, height: h } = sheet
  if (p >= 1) return paper(c, sheet, fold)
  c.fillStyle = '#f4f1e9'
  c.fillRect(0, 0, w, h)
  if (!sheet.model || sheet.model.fold !== fold) sheet.model = { ...pattern(fold,w,h), fold }
  const { turns, size } = sheet.model
  const last = turns[turns.length - 1]
  // Take up the crease slowly for the first quarter second. The quick
  // picker preview only flexes the final edge, keeping the letter legible.
  const lift = p < .08 ? .016 * (p / .08) ** 5 : .016 + .984 * (p - .08) / .92
  const travel = edge ? last.start + p * (1 - last.start) : lift
  c.save()
  c.translate(w / 2, h / 2)
  draw(c, sheet.model, travel, () => {
    c.scale(1 / size, 1 / size)
    c.translate(-w / 2, -h / 2)
    c.lineWidth = 1
    paper(c, sheet, fold)
  })
  c.restore()
}
