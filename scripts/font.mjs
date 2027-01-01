import { readFile, writeFile } from 'node:fs/promises'
import subset from 'subset-font'
import { verses } from '../gift/cut-verses.js'

// A small subset for the landing page. The writing desk loads the full face.
const glyphs = '岁岁有你新春祝福历贺卡正月初一二三四五六七八九十元宵日纳吉祥安康如意迎接年快乐平团圆开大好运来拆见字面第天'
  + verses.flat().join('') + '就这一张点印写祝福轻点画面，随心剪一张继续上次我的祝福历拆信笺封开'
  + '贴上剪窗花给随心朵留句折新纸慢展开看看沿痕回去的了话下照样保存图片预览成品图继续修改另送给跳过动画再'
const source = 'node_modules/@fontsource/ma-shan-zheng/files/ma-shan-zheng-chinese-simplified-400-normal.woff2'
const font = await subset(await readFile(source), glyphs, { targetFormat: 'woff2' })
await writeFile('public/brush.woff2', font)
