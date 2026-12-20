import { useEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { QRCodeCanvas } from 'qrcode.react'
import { dayDate, type Calendar } from './data'
import { dateRange, dayLabel } from './festival'

const width = 1080
const inset = 60
const pad = 46
const lineHeight = 62
const head = 450
const foot = 240
const brush = 'Brush, STKaiti, KaiTi, serif'
const sans = "'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif"

// Canvas has no line breaking. Chinese may break between any two characters,
// but not before closing punctuation or inside a Latin word.
function wrap(ctx: CanvasRenderingContext2D, message: string, limit: number) {
  const graphemes = new Intl.Segmenter('zh', { granularity: 'grapheme' })
  const lines: string[] = []
  for (const paragraph of message.split(/\s*\n\s*/)) {
    const pieces: string[] = []
    for (const { segment } of graphemes.segment(paragraph)) {
      const last = pieces.at(-1) ?? ''
      const joined = /^[，。！？、；：）」』》”’…,.!?;:)]/.test(segment) || (/\w$/.test(last) && /^\w/.test(segment))
      if (last && joined && last.length < 24) pieces[pieces.length - 1] += segment
      else pieces.push(segment)
    }
    let line = ''
    for (const piece of pieces) {
      if (line && ctx.measureText(line + piece).width > limit) {
        lines.push(line)
        line = ''
      }
      line += piece
    }
    lines.push(line)
  }
  return lines
}

type Contents = Pick<Calendar, 'recipient' | 'start' | 'entries'>

async function draw(book: Contents, code: HTMLCanvasElement) {
  const art = new Image()
  art.src = './art/courier.svg'
  await Promise.all([art.decode(), document.fonts.load('100px Brush', '岁岁有你')])

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  ctx.font = '42px ' + sans
  const cards = book.entries.map(entry => {
    const lines = wrap(ctx, entry.message, width - 2 * (inset + pad))
    return { ...entry, lines, height: 216 + lines.length * lineHeight }
  })
  const height = head + cards.reduce((sum, card) => sum + card.height + 28, 0) + foot
  // Older iPhones refuse a canvas of more than about 16 million pixels.
  const scale = Math.min(1, Math.sqrt(16e6 / (width * height)))
  canvas.width = Math.floor(width * scale)
  canvas.height = Math.floor(height * scale)
  ctx.scale(scale, scale)

  function text(value: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') {
    ctx.font = font
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.fillText(value, x, y, width - 2 * (inset + pad))
  }

  ctx.fillStyle = '#fff9ed'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(art, 612, 2, 396, 276)
  text('岁岁有你', inset, 158, '104px ' + brush, '#c72b1a')
  text(book.recipient + ' 收到的新春祝福', inset, 324, 'bold 44px ' + sans, '#351820')
  text(dateRange(book.start), inset, 382, '32px Arial, sans-serif', '#73584e')

  let top = head
  for (const card of cards) {
    ctx.beginPath()
    if (ctx.roundRect) ctx.roundRect(inset, top, width - 2 * inset, card.height, 26)
    else ctx.rect(inset, top, width - 2 * inset, card.height)
    ctx.fillStyle = '#fffef9'
    ctx.fill()
    ctx.strokeStyle = '#dbcabc'
    ctx.lineWidth = 2
    ctx.stroke()
    const left = inset + pad, right = width - left
    text(dayLabel(book.start, card.day), left, top + 78, '48px ' + brush, '#be271a')
    text(dayDate(book.start, card.day).slice(5).replace('-', '.'), right, top + 74, '27px Arial, sans-serif', '#73584e', 'right')
    card.lines.forEach((line, i) => text(line, left, top + 146 + i * lineHeight, '42px ' + sans, '#31191b'))
    text('—— ' + card.sender, right, top + card.height - 42, 'bold 40px ' + sans, '#be271a', 'right')
    top += card.height + 28
  }

  const size = 136, start = inset
  ctx.drawImage(code, start, top + 52, size, size)
  text('岁岁有你', start + size + 40, top + 107, '42px ' + brush, '#452726')
  text('新春祝福历', start + size + 42, top + 163, '28px ' + sans, '#73584e')
  return canvas.toDataURL('image/jpeg', .9)
}

export function Keepsake({ book }: { book: Calendar }) {
  const entries = book.entries.filter(entry => entry.opened).sort((a, b) => a.day - b.day)
  const contents = { recipient: book.recipient, start: book.start, entries }
  // Reloading storage creates new objects. Only replace the preview when its contents change.
  return <div className="keepsake">
    <h2>新春纪念图</h2>
    {entries.length ? <KeepsakeImage key={JSON.stringify(contents)} book={contents} />
      : <p role="status">还没有拆开的祝福。拆开红包后再来生成纪念图吧。</p>}
  </div>
}

function KeepsakeImage({ book }: { book: Contents }) {
  const code = useRef<HTMLCanvasElement>(null)
  const [image, setImage] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let open = true
    draw(book, code.current!).then(url => { if (open) setImage(url) }, () => { if (open) setFailed(true) })
    return () => { open = false }
  }, [])
  const title = book.recipient + '的新春纪念图'
  return <>
    <QRCodeCanvas ref={code} value={new URL('./', location.href).href} size={352} level="M" marginSize={2} hidden />
    {image ? <>
      <p className="field-tip">手机上长按图片即可保存或转发。图里只有已经拆开的祝福。</p>
      <a className="primary wide save" href={image} download={title + '.jpg'}><Download />保存图片</a>
      <img src={image} alt={title} />
    </> : <p role={failed ? 'alert' : 'status'}>{failed ? '这个浏览器没能生成图片，可以先截图保存。' : '正在生成…'}</p>}
  </>
}
