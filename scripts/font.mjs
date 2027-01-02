import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { Blob, Face } from 'harfbuzzjs'
import subset from 'subset-font'
import { verses } from '../gift/cut-verses.js'

const face = 'node_modules/@fontsource/ma-shan-zheng/'
const source = await readFile(face + 'files/ma-shan-zheng-chinese-simplified-400-normal.woff2')
const make = async (path, glyphs) => writeFile(path, await subset(source, glyphs, { targetFormat: 'woff2' }))

// A small subset for the landing page and for the labels around a letter.
const glyphs = '岁岁有你新春祝福历贺卡正月初一二三四五六七八九十元宵日纳吉祥安康如意迎接年快乐平团圆开大好运来拆见字面第天'
  + verses.flat().join('') + '就这一张点印写祝福轻点画面，随心剪一张继续上次我的祝福历拆信笺封开'
  + '贴上剪窗花给随心朵留句折新纸慢展开看看沿痕回去的了话下照样保存图片预览成品图继续修改另送给跳过动画再'
  + '向右撕开，或轻点封条网有点慢，信马上就到重新封好我也剪一朵。！？、：；“”‘’…—《》'
await make('public/brush.woff2', glyphs)

// A letter can hold any character, and the whole face is 2.6 MB. Small
// pieces let a phone fetch only those it has to draw. The package numbers
// its own slices from rare to common. Common characters get small pieces,
// the rest is cut along the code points.
const slices = Object.entries(JSON.parse(await readFile(face + 'unicode.json', 'utf8')))
  .filter(([name]) => name !== 'latin')
  .sort(([a], [b]) => b.slice(1, -1) - a.slice(1, -1))
const listed = slices.flatMap(([, ranges]) => ranges.split(',').flatMap(range => {
  const [from, to = from] = range.trim().slice(2).split('-').map(n => parseInt(n, 16))
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
}))
// The package also lists characters that the face does not have, such as
// kana. A browser rejects a piece without a single glyph.
const sfnt = await subset(source, String.fromCodePoint(...listed), { targetFormat: 'sfnt' })
const drawn = new Set(new Face(new Blob(sfnt), 0).collectUnicodes())
const seen = new Set(glyphs)
const order = listed.filter(code => code > 0xff && drawn.has(code) && !seen.has(String.fromCodePoint(code)))
const cut = (codes, size) => Array.from({ length: Math.ceil(codes.length / size) }, (_, i) => codes.slice(i * size, (i + 1) * size))
const common = new Set(order.slice(0, 1600))
const signs = order.filter(code => !common.has(code) && (code < 0x4e00 || code > 0x9fa5))
const rest = Array.from({ length: 0x9fa6 - 0x4e00 }, (_, i) => 0x4e00 + i)
  .filter(code => !common.has(code) && !seen.has(String.fromCodePoint(code)))
const pieces = [...cut([...common], 50), signs, ...cut(rest, 500)]

const hex = n => n.toString(16)
const list = codes => codes.slice().sort((a, b) => a - b)
  .reduce((runs, code) => {
    const last = runs[runs.length - 1]
    if (last && last[1] === code - 1) last[1] = code
    else runs.push([code, code])
    return runs
  }, [])
  .map(([from, to]) => 'U+' + hex(from) + (to > from ? '-' + hex(to) : '')).join()
const rule = (url, range) =>
  `@font-face{font-family:Ink;font-display:swap;src:url('${url}') format('woff2');unicode-range:${range}}`

await rm('gift/ink', { recursive: true, force: true })
await mkdir('gift/ink')
// The ranges never overlap. document.fonts.load() would fetch every piece
// that lists a character, not just the one the browser draws with.
const rules = [
  rule('@fontsource/ma-shan-zheng/files/ma-shan-zheng-latin-400-normal.woff2', 'U+0-ff'),
  rule('/brush.woff2', list([...seen].map(c => c.codePointAt(0)))),
]
for (const [i, codes] of pieces.entries()) {
  await make(`gift/ink/${i}.woff2`, String.fromCodePoint(...codes))
  rules.push(rule(`./ink/${i}.woff2`, list(codes)))
}
await writeFile('gift/ink.css', '/* Written by scripts/font.mjs. */\n' + rules.join('\n') + '\n')
