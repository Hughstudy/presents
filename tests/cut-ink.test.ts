import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Blob, Face } from 'harfbuzzjs'
// @ts-expect-error This package has no types.
import subset from 'subset-font'
import { suggestions, verses } from '../gift/cut-verses.js'
import order from '../gift/ink.js'

// The first face has its own file. The others follow each other in one, and
// each says how long it is.
const files = [await readFile('public/brush.woff2')]
for (let rest = await readFile('gift/ink.bin'); rest.length;) {
  assert.equal(rest.toString('latin1', 0, 4), 'wOF2')
  const size = rest.readUInt32BE(8)
  // The loader takes no face outside these limits.
  assert.ok(size >= 100 && size <= 200_000 && size <= rest.length, `${size} bytes`)
  files.push(rest.subarray(0, size))
  rest = rest.subarray(size)
}
async function charactersOf(font: Buffer) {
  const sfnt = await subset(font, undefined, { keepAllGlyphs: true, targetFormat: 'sfnt' })
  return new Set(Array.from(new Face(new Blob(sfnt), 0).collectUnicodes(), code => String.fromCodePoint(code)))
}

test('the files hold every character of the face, each where it is listed and only once', async () => {
  const every = [...order.join('')]
  const face = 'node_modules/@fontsource/ma-shan-zheng/files/ma-shan-zheng-chinese-simplified-400-normal.woff2'
  assert.deepEqual([...every].sort(), [...await charactersOf(await readFile(face))].sort())
  assert.equal(files.length, order.length)
  await Promise.all(files.map(async (file, i) => {
    const inside = await charactersOf(file)
    assert.deepEqual([...order[i]].filter(char => !inside.has(char)), [], `face ${i}`)
  }))
})

test('the characters for a letter home are among the first', () => {
  const sizes = files.map(file => file.length)
  assert.ok(sizes.reduce((a, b) => a + b) < 1_450_000)
  const letters = [
    '外婆，今年不能回家过年了。窗花是我自己剪的，剪坏三张才剪好这一张。你腰不好，\n别再爬高擦窗户。\n等天暖一点我就回来看你，\n陪你包一顿饺子。',
    '爸妈，我在外面一切都好，勿念。工作虽然忙，饭有按时吃。初三的票抢到了，给我留一碗汤圆。',
    '老同学，好久不见！愿你新的一年健康顺利，少加班，多晒太阳。有空来新加坡，我请你吃辣椒螃蟹。',
  ]
  for (const text of letters) {
    const last = Math.max(...Array.from(text + '叶小满', char => order.findIndex(file => file.includes(char))))
    const waits = sizes.slice(0, last + 1).reduce((a, b) => a + b)
    assert.ok(waits < 600_000, `${text} waits for ${waits} bytes`)
  }
  // What the desk offers is complete with the first file.
  for (const char of suggestions.join('') + verses.flat().join('')) assert.ok(order[0].includes(char), char)
})
