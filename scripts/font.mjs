import { readFile, writeFile } from 'node:fs/promises'
import subset from 'subset-font'

// Only the fixed display text uses brush lettering. Keep names and messages in system fonts.
const glyphs = '岁岁有你新春祝福历贺卡正月初一二三四五六七八九十元宵日纳吉祥安康如意迎接年快乐平团圆开大好运来拆见字面第天'
const source = 'node_modules/@fontsource/ma-shan-zheng/files/ma-shan-zheng-chinese-simplified-400-normal.woff2'
const font = await subset(await readFile(source), glyphs, { targetFormat: 'woff2' })
await writeFile('public/brush.woff2', font)
