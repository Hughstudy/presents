// Canvas positions are logical pixels. Use this result unchanged at export scale.
const family = '"Songti SC","Noto Serif CJK SC",SimSun,serif'
const closing = /^[，。、！？；：…）》」』】”’.,!?;:)]/
const opening = /[（《「『【“‘(]$/
// Prefer a break before a whole word. Never insert a break into the draft.
const keepTogether = /^(小事|朋友|装作|那一|一步|后来)$/
const pause = /[\s，。、！？；：,.!?;:]$/

export function clusters(text) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const segments = new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(text)
    return Array.from(segments, part => part.segment)
  }
  // Older engines. Keep joiners, combining marks, modifiers and flag pairs intact.
  const out = []
  for (const char of text) {
    const i = out.length - 1
    const cp = char.codePointAt(0)
    const flag = cp >= 0x1f1e6 && cp <= 0x1f1ff
    if (i >= 0 && (/[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u200d\u20d0-\u20ff\u3099\u309a\ufe00-\ufe0f\ufe20-\ufe2f]/.test(char) ||
        (cp >= 0x1f3fb && cp <= 0x1f3ff) || (cp >= 0xe0020 && cp <= 0xe01ef) ||
        out[i].endsWith('\u200d') || (flag && /^\ud83c[\udde6-\uddff]$/.test(out[i])))) {
      out[i] += char
    } else out.push(char)
  }
  return out
}

export function wrap(text, width, measure) {
  const rows = []
  for (const paragraph of text.split('\n')) {
    const rest = clusters(paragraph)
    if (!rest.length) rows.push('')
    while (rest.length) {
      let fit = 0
      while (fit < rest.length && measure(rest.slice(0, fit + 1).join('')) <= width) fit++
      if (!fit) throw Error('glyph too wide')
      if (fit < rest.length) {
        // Balance the last pair of short CJK lines, without isolating a
        // single character and a full stop when the font is enlarged.
        const balance = rest.length <= 2 * fit && !/[a-z0-9\s]/i.test(rest.join(''))
        const length = rest.length - (closing.test(rest[rest.length - 1]) ? 1 : 0)
        let best = fit
        let score = -Infinity
        for (let k = 1; k <= fit; k++) {
          const merit = k + (pause.test(rest[k - 1]) ? fit / 2 : 0) -
            (keepTogether.test(rest[k - 1] + rest[k]) ? 30 : 0) -
            (balance ? Math.abs(2 * k - length) : 0) -
            (closing.test(rest[k]) || opening.test(rest[k - 1]) ? 100 : 0) -
            (k === rest.length - 1 && k > 1 ? 20 : 0)
          if (merit > score) { best = k; score = merit }
        }
        fit = best
      }
      rows.push(rest.splice(0, fit).join(''))
    }
  }
  return rows
}

export function layout(context, text, viewport, scale = 1) {
  const small = viewport < 360
  const width = Math.min(420, viewport - (small ? 32 : 44))
  const inset = small ? 24 : 28
  function typeset(size, leading) {
    const font = Math.round(size * scale) + 'px ' + family
    context.font = font
    const lines = wrap(text, width - 2 * inset, line => context.measureText(line).width)
    return { font, lines, leading: Math.round(leading * scale) }
  }
  const short = typeset(small ? 26 : 28, 50)
  const center = short.lines.length <= 3
  const type = center ? short : typeset(22, 38)
  const height = Math.max(405, 136 + type.leading * type.lines.length)
  return { ...type, width, height, inset, center }
}
