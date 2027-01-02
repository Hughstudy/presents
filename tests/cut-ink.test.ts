import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { verses } from '../gift/cut-verses.js'

const css = await readFile('gift/ink.css', 'utf8')
const pieces = [...css.matchAll(/url\('([^']+)'\)[^}]*unicode-range:([^}]+)}/g)].map(([, url, ranges]) => ({
  size: statSync(url.startsWith('/') ? 'public' + url : url.replace(/^\.\//, 'gift/').replace(/^@/, 'node_modules/@')).size,
  ranges: ranges.split(',').map(range => range.slice(2).split('-').map(n => parseInt(n, 16))),
}))
const pieceOf = (char: string) => pieces.filter(({ ranges }) =>
  ranges.some(([from, to = from]) => char.codePointAt(0)! >= from && char.codePointAt(0)! <= to))

test('each character belongs to one piece, and a letter needs a small part of the 2.7 MB face', () => {
  const all = pieces.reduce((sum, { size }) => sum + size, 0)
  assert.ok(all > 2_500_000)
  const letters = [
    '给你的窗，剪了一点春天。', '今年的年夜饭，想挨着你坐。', '隔着这么远，也想跟你一起贴窗花。',
    '外婆，今年不能回家过年了。窗花是我自己剪的，剪坏三张才剪好这一张。你腰不好，\n别再爬高擦窗户。\n等天暖一点我就回来看你，\n陪你包一顿饺子。',
    '爸妈，我在外面一切都好，勿念。工作虽然忙，饭有按时吃。初三的票抢到了，给我留一碗汤圆。',
    '老同学，好久不见！愿你新的一年健康顺利，少加班，多晒太阳。有空来新加坡，我请你吃辣椒螃蟹。',
  ]
  for (const [i, text] of letters.entries()) {
    const needed = new Set<typeof pieces[0]>()
    for (const char of new Set(text + '叶小满' + verses[i].join(''))) {
      assert.equal(pieceOf(char).length, 1, `「${char}」 is in ${pieceOf(char).length} pieces`)
      needed.add(pieceOf(char)[0])
    }
    const cost = [...needed].reduce((sum, { size }) => sum + size, 0)
    assert.ok(cost < 600_000, `${text} needs ${needed.size} pieces, ${cost} bytes`)
  }
  for (const pair of verses) for (const char of pair.join('')) assert.equal(pieceOf(char)[0], pieceOf('春')[0])
})
