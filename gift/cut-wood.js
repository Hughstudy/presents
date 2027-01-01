// Pale boxwood, a few ink strokes and one plum sprig. Keep the paper's
// palette and leave the strongest red for the ink and its impression.
// Cache each illustration as one layer so only its outline casts a shadow.
function layer(paint) {
  let tile
  return c => {
    if (!tile) {
      tile = document.createElement('canvas')
      tile.width = tile.height = 400
      const ctx = tile.getContext('2d')
      ctx.setTransform(4, 0, 0, 4, 200, 200)
      paint(ctx)
    }
    c.drawImage(tile, -50, -50, 100, 100)
  }
}

function wash(c, path, color, line = '#845533') {
  const shape = new Path2D(path)
  c.fillStyle = color
  c.fill(shape)
  if (line) {
    c.strokeStyle = line
    c.stroke(shape)
  }
}
function stroke(c, path, color, width) {
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke(new Path2D(path))
}

// The print is a 56-unit square centred on (0,18). The top of the
// straight-sided block is offset towards the top right.
export const drawWood = layer(c => {
  c.save()
  c.lineJoin = c.lineCap = 'round'
  c.lineWidth = .58
  const side = c.createLinearGradient(-28, 0, -16, 0)
  side.addColorStop(0, '#c9a473')
  side.addColorStop(1, '#edd4a5')
  wash(c, 'M-28 45 L-28 -10 L-16 -48 L-16 8 Z', side)
  const front = c.createLinearGradient(0, 7, 0, 46)
  front.addColorStop(0, '#d2aa70')
  front.addColorStop(1, '#ae7747')
  wash(c, 'M-28 45 L-16 8 H40 L28 45 Q28 46 26 46 H-26 Z', front)
  stroke(c, 'M-25 43 L29 42.5 M-26 40 L-21 24 M27 31 L31 17 M-4 20 L-11 40', '#77441e42', .55)
  stroke(c, 'M-22 43 L-13 12 M-21 42 L-17 27 M22 29 L27 12 M7 42 L13 21', '#ffebba69', .5)
  const top = c.createLinearGradient(-12, -40, 36, 8)
  top.addColorStop(0, '#fff1cd')
  top.addColorStop(1, '#e9c690')
  wash(c, 'M-16 -46 Q-16 -48 -14 -48 L38 -47.7 Q40 -47.7 40 -46 L39.7 6 Q39.7 8 38 8 H-14 Q-16 8 -16 6 Z', top)
  stroke(c, 'M-14 6 L38 6 M-14 -46 L-14 -14', '#fff6d9', .9)
  stroke(c, 'M-10 4 Q-5 -9 -9 -30 M31 -44 Q34 -39 33 -31', '#ae733935', .45)

  // A small brush motif on the uninked end of the handle.
  stroke(c, 'M35 3 Q24 -8 18 -11 L9 -24 Q5 -29 -5 -31 M17 -12 L18 -23 L24 -33 M10 -21 L1 -19 L-7 -20', '#765036', 1.2)
  stroke(c, 'M21 -26 L20 -38 M4 -28 L0 -38 M3 -19 L-2 -15 M26 -6 L31 -17', '#765036', .65)
  for (const [x,y,size] of [[2,-30,4.8],[21,-30,4],[12,-19,5.5],[-5,-20,2.3],[30,-15,2]]) {
    c.save()
    c.translate(x, y)
    c.scale(size, size)
    c.fillStyle = '#a33222'
    for (let n = 0; n < 5; n++) {
      c.beginPath()
      c.ellipse(0, -.62, .37, .48, 0, 0, Math.PI * 2)
      c.fill()
      c.rotate(2 * Math.PI / 5)
    }
    c.fillStyle = '#fce9bd'
    c.beginPath()
    c.arc(0, 0, .22, 0, Math.PI * 2)
    c.fill()
    c.restore()
  }
  c.restore()
})

export const drawInkDish = layer(c => {
  c.save()
  function circle(r, fill) {
    c.fillStyle = fill
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.fill()
  }
  circle(45, '#918b75')
  circle(44.4, '#fdf8eb')
  circle(41.8, '#91a597')
  circle(41.1, '#f2f1e4')
  circle(38.6, '#bdb6a1')
  circle(37.5, '#b53623')
  wash(c, 'M-35 0 Q-33 -33 3 -36 Q-23 -32 -26 -15 Z', '#d64a304a', null)
  stroke(c, 'M-17 30 Q11 44 29 17 M6 29 Q17 26 21 21', '#8a271b60', 1.1)
  c.restore()
})
