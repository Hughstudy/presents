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
const foot = 320
const brush = 'Brush, STKaiti, KaiTi, serif'
const kai = "STKaiti, KaiTi, 'Songti SC', SimSun, serif"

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
  art.src = './art/spring.webp'
  await Promise.all([art.decode(), document.fonts.load('100px Brush', '岁岁有你')])

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  ctx.font = '38px ' + kai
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

  ctx.fillStyle = '#fff6e4'
  ctx.fillRect(0, 0, width, height)
  const artHeight = width * art.naturalHeight / art.naturalWidth
  ctx.drawImage(art, 0, 0, width, artHeight)
  const fade = ctx.createLinearGradient(0, artHeight * .45, 0, artHeight)
  fade.addColorStop(0, '#fff6e400')
  fade.addColorStop(1, '#fff6e4')
  ctx.fillStyle = fade
  ctx.fillRect(0, artHeight * .45, width, artHeight)
  text('岁岁有你', width / 2, 205, '104px ' + brush, '#a71f15', 'center')
  text(book.recipient + ' 收到的新春祝福', width / 2, 340, '600 42px ' + kai, '#643a27', 'center')
  text(dateRange(book.start), width / 2, 394, '27px Arial, sans-serif', '#84614d', 'center')

  let top = head
  for (const card of cards) {
    ctx.beginPath()
    if (ctx.roundRect) ctx.roundRect(inset, top, width - 2 * inset, card.height, 26)
    else ctx.rect(inset, top, width - 2 * inset, card.height)
    ctx.fillStyle = '#fffcf5'
    ctx.fill()
    ctx.strokeStyle = '#e3be8b'
    ctx.lineWidth = 2
    ctx.stroke()
    const left = inset + pad, right = width - left
    text(dayLabel(book.start, card.day), left, top + 78, '48px ' + brush, '#ac251a')
    text(dayDate(book.start, card.day).slice(5).replace('-', '.'), right, top + 74, '27px Arial, sans-serif', '#a5805f', 'right')
    card.lines.forEach((line, i) => text(line, left, top + 146 + i * lineHeight, '38px ' + kai, '#49251d'))
    text('—— ' + card.sender, right, top + card.height - 42, '36px ' + kai, '#ac251a', 'right')
    top += card.height + 28
  }

  const size = 176, start = 250
  ctx.drawImage(code, start, top + 52, size, size)
  text('岁岁有你', start + size + 40, top + 128, '56px ' + brush, '#a71f15')
  text('扫码，也为家人做一本新春祝福历', start + size + 42, top + 190, '28px ' + kai, '#84614d')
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
