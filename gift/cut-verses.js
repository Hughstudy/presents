import { clusters } from '../mini/fold/layout.js'

// Run scripts/font.mjs after a change here. All of this is in the first file
// of the brush lettering.
export const suggestions = ['给你的窗，剪了一点春天。', '今年的年夜饭，想挨着你坐。', '隔着这么远，也想跟你一起贴窗花。']
export const verses = [
  ['一纸裁春色', '一剪寄相思'],
  ['灯火照归路', '春风到我家'],
  ['愿君常喜乐', '岁岁有花看'],
  ['窗前花又开', '等你踏春来'],
  ['风从檐下来', '花在纸上开'],
  ['山河隔千里', '灯火共今宵'],
  ['年年同看雪', '岁岁共迎春'],
  ['剪来一窗月', '照你一夜安'],
  ['小院新晴后', '梅花满纸香'],
  ['一窗留暖意', '千里共春光'],
  ['春来无别事', '只愿你平安'],
  ['借得东风手', '为君开百花'],
]

/** @param {string[]} [previous] */
export function randomVerse(previous) {
  const choices = verses.filter(pair => pair.join() !== previous?.join())
  return choices[Math.floor(Math.random() * choices.length)]
}

export function validVerse(lines) {
  return Array.isArray(lines) && lines.length === 2 && lines.every(line =>
    typeof line === 'string' && line.length <= 80 && !!line.trim() &&
    !/[，,\x00-\x1f]/.test(line) && clusters(line).length <= 7)
}

// One optional input. A comma picks the exact break, otherwise balance it.
export function parseVerse(text) {
  const parts = text.trim().split(/[,，]/).map(line => line.trim())
  if (parts.length === 1) {
    const chars = clusters(parts[0])
    const split = Math.ceil(chars.length / 2)
    return [chars.slice(0, split).join(''), chars.slice(split).join('')]
  }
  return parts
}
