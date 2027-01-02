import { expect, test, type Page } from '@playwright/test'
import { randomBloom } from '../gift/cut-bloom.js'
import { decodeLetter, encodeLetter } from '../gift/cut-letter.js'
import { closeLate, faceArrived, flower } from './cut-tools.ts'

// Fingers, small screens, enlarged text, and a clipboard that an app keeps to itself.
const words = '外婆，今年不能回家过年了。窗花是我自己剪的，剪坏三张才剪好这一张。你腰不好，别再爬高擦窗户。\n等天暖一点，我就回来看你，给你带桂花糕，陪你包一顿饺子，好不好？'
const address = './' + encodeLetter({
  kind: 'free', paper: 0, shadow: 0, steps: [{ cuts: randomBloom(undefined, () => .37), keep: 0 }],
  text: words, name: '小满', verse: ['灯火照归路', '春风到我家'],
})
const phones = [{ width: 320, height: 568 }, { width: 390, height: 664 }]

async function write(page: Page, text = words) {
  // A second letter in one test starts without the draft of the first.
  if (page.url().startsWith('http')) await page.evaluate(() => localStorage.clear())
  await page.goto('./')
  await page.getByRole('button', { name: '就这一张' }).click()
  await page.locator('.writing textarea').fill(text)
  await page.locator('.writing textarea').blur()
  await faceArrived(page)
}

// Android WeChat enlarges text in this way.
const enlarge = (page: Page, percent: number) =>
  page.evaluate(percent => document.documentElement.style.setProperty('-webkit-text-size-adjust', percent + '%'), percent)

async function seal(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await write(page)
  await page.locator('#sign').fill('小满')
  await page.locator('#make').click()
  await expect(page.locator('#copy-letter')).toBeVisible()
}

test('a tap anywhere on the closed letter, or on its hint, opens it', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(address)
  const tap = (x: number, y: number) => isMobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)
  for (const [x, y, where] of [[.05, .08, '.packet'], [.95, .9, '.packet'], [.5, .5, '.waiting-letter > p']] as const) {
    const box = (await page.locator(where).boundingBox())!
    await tap(box.x + box.width * x, box.y + box.height * y)
    await expect(page.locator('.letter-gift')).toBeVisible()
    await page.getByRole('button', { name: '重新封好' }).click()
    await expect(page.locator('.paper-seal')).toBeEnabled()
  }
})

test('only the strip can be pulled, and neither scrolling nor pinching opens a letter', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Fingers')
  await page.goto(address)
  await expect(page.locator('.paper-seal')).toBeVisible()
  const box = (await page.locator('.packet').boundingBox())!
  const touch = await page.context().newCDPSession(page)
  // Each finger goes from its start by the given way.
  async function fingers(...list: [x: number, y: number, dx: number, dy: number][]) {
    const at = (t: number) => list.map(([x, y, dx, dy], id) => ({ x: x + dx * t, y: y + dy * t, id }))
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) })
    for (let i = 1; i <= 8; i++) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / 8) })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(150)
    await expect(page.locator('.packet')).not.toHaveClass(/torn/)
  }
  const x = box.x + box.width * .22, y = box.y + box.height * .3
  await fingers([x, y, 140, 0])
  await fingers([x, y, 0, -120])
  await fingers([x, y, -40, 0], [x + 30, y, 40, 0])
  // The strip itself has to be pulled far enough, and to the right.
  const strip = (await page.locator('.paper-seal').boundingBox())!
  const middle = [strip.x + strip.width / 2, strip.y + strip.height / 2] as const
  await fingers([...middle, 18, 0])
  await fingers([...middle, -90, 0])
  await fingers([...middle, 0, 90])
  // Two fingers that spread want a closer look, also when the first one started on the strip.
  await fingers([...middle, 110, 0], [x, y, -40, 0])
  await fingers([...middle, 110, 0], [x, box.y - 40, -40, 0])
  await page.locator('.paper-seal').press('Enter')
  await expect(page.locator('.letter-gift')).toBeVisible({ timeout: 8000 })
})

test('a mouse that is dragged beside the strip opens nothing, and a click still does', async ({ page, isMobile }) => {
  test.skip(isMobile, 'A mouse')
  await page.goto(address)
  await expect(page.locator('.paper-seal')).toBeVisible()
  const box = (await page.locator('.packet').boundingBox())!, strip = (await page.locator('.paper-seal').boundingBox())!
  const [x, y] = [box.x + box.width * .22, box.y + box.height * .3]
  for (const [fromX, fromY, dx, dy] of [[x, y, 0, 120], [x, y, 0, -60], [x, y, 140, 0], [strip.x + 30, strip.y + 20, 20, -70], [x, y, strip.x - x + 30, strip.y - y + 20]]) {
    await page.mouse.move(fromX, fromY)
    await page.mouse.down()
    await page.mouse.move(fromX + dx, fromY + dy, { steps: 8 })
    await page.mouse.up()
    await page.waitForTimeout(150)
    await expect(page.locator('.packet'), `from ${fromX}, ${fromY} by ${dx}, ${dy}`).not.toHaveClass(/torn/)
  }
  await page.mouse.click(x, y)
  await expect(page.locator('.letter-gift')).toBeVisible({ timeout: 8000 })
})

test('the main button stays within reach of the thumb, and hides no words at the end of the page', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A wide screen has the button beside the letter')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await write(page)
  for (const size of phones) for (const percent of [100, 150]) {
    await page.setViewportSize(size)
    await enlarge(page, percent)
    const state = size.width + ' px, text ' + percent + ' %'
    for (const part of [0, .5, 1]) {
      await page.evaluate(part => window.scrollTo(0, part * (document.documentElement.scrollHeight - innerHeight)), part)
      const button = await page.locator('#make').evaluate(b => {
        const { left, right, top, bottom } = b.getBoundingClientRect()
        const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2)
        return { inside: left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight, free: b.contains(hit), wide: document.documentElement.scrollWidth - innerWidth }
      })
      expect(button, state + ', scrolled ' + part).toEqual({ inside: true, free: true, wide: 0 })
    }
    const end = await page.evaluate(() => {
      const [text, row, back] = ['textarea', '.note', '#back'].map(s => document.querySelector(s)!.getBoundingClientRect())
      return { words: text.bottom <= row.top, back: back.bottom <= innerHeight }
    })
    expect(end, state).toEqual({ words: true, back: true })
  }
})

test('the main button stays clear of the bar at the foot of a phone without a home button', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A phone')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await write(page)
  await page.setViewportSize(phones[1])
  const device = await page.context().newCDPSession(page)
  await device.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 34 } })
  for (const part of [0, 1]) {
    await page.evaluate(part => window.scrollTo(0, part * document.documentElement.scrollHeight), part)
    await expect.poll(() => page.locator('#make').evaluate(b => innerHeight - b.getBoundingClientRect().bottom), `scrolled ${part}`).toBeGreaterThanOrEqual(34)
  }
})

test('what is wrong with a note is said beside the button that waits for it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A wide screen has the button beside the letter')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await write(page, words + words)
  for (const size of phones) {
    await page.setViewportSize(size)
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(page.locator('#make')).toBeDisabled()
    await expect(page.locator('#validation')).toHaveText(/还多/)
    await expect(page.locator('#validation')).toBeInViewport({ ratio: 1 })
    await expect(page.locator('#make')).toBeInViewport({ ratio: 1 })
  }
})

test('the place for the first words and the suggested lines fit any screen, also with enlarged text', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A phone’s keyboard')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const field = page.locator('.writing textarea'), pick = page.locator('#pick'), make = page.locator('#make'), lines = page.locator('#lines button')
  // Whether the invitation stands on one line, and nothing lies over it.
  const invited = () => field.evaluate((field: HTMLTextAreaElement) => {
    const { left, right, top, bottom } = field.getBoundingClientRect()
    return top >= 0 && field.scrollHeight < field.clientHeight * 1.5 && [top + 2, bottom - 2].every(y => document.elementFromPoint((left + right) / 2, y) === field)
  })
  for (const { width, height } of phones) for (const percent of [100, 150]) {
    const state = `${width} px, text ${percent} %`
    await page.setViewportSize({ width, height })
    await page.goto('./')
    await page.evaluate(() => localStorage.clear())
    await enlarge(page, percent)
    await page.getByRole('button', { name: '就这一张' }).click()
    await expect(field, state).toHaveAttribute('placeholder', percent > 100 ? '写下祝福' : '轻点这里，写下祝福')
    await expect.poll(invited, state).toBe(true)
    // Where the line about the name has no room, its place says that it may stay empty.
    const sign = page.locator('#sign')
    await expect(sign, state).toHaveAttribute('placeholder', percent > 100 ? '名字选填' : '你的名字')
    expect(await sign.evaluate((sign: HTMLInputElement) => {
      const c = document.createElement('canvas').getContext('2d')!, style = getComputedStyle(sign)
      c.font = getComputedStyle(sign, '::placeholder').font
      return sign.getBoundingClientRect().width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - c.measureText(sign.placeholder).width
    }), state).toBeGreaterThan(0)
    await field.tap()
    await page.setViewportSize({ width, height: height - 270 })
    await expect.poll(invited, state + ', keyboard').toBe(true)
    // The lines take the place of the keyboard, which may still be there for a moment.
    await pick.tap()
    await expect(field, state).not.toBeFocused()
    for (const now of [height - 270, height]) {
      await page.setViewportSize({ width, height: now })
      for (const button of [pick, make]) await expect(button, `${state}, ${now} px high`).toBeInViewport({ ratio: 1 })
      // Each line is whole, and none lies on another.
      const places = await lines.evaluateAll((list: HTMLElement[]) => list.map(b => [b.offsetTop, b.offsetTop + b.scrollHeight]))
      for (let i = 1; i < places.length; i++) expect(places[i][0], `${state}, ${now} px high`).toBeGreaterThanOrEqual(places[i - 1][1] - 1)
    }
    await expect.poll(invited, state + ', lines').toBe(true)
    await lines.last().tap()
    await expect(field).toHaveValue('隔着这么远，也想跟你一起贴窗花。')
    await expect(lines.first()).toBeHidden()
  }
})

test('the line being written stays in sight above the keyboard', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A phone’s keyboard')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const { width, height } of phones) for (const percent of [100, 150]) {
    await page.setViewportSize({ width, height })
    await write(page, words.slice(0, 48))
    await enlarge(page, percent)
    await page.evaluate(() => window.scrollTo(0, 0))
    const field = page.locator('.writing textarea')
    await field.tap()
    // On Android the keyboard takes its part of the page.
    await page.setViewportSize({ width, height: height - 270 })
    await field.evaluate((t: HTMLTextAreaElement) => t.setSelectionRange(t.value.length, t.value.length))
    for (const more of words.slice(48).replace('\n', '').match(/.{1,6}/gu)!) {
      await page.keyboard.insertText(more)
      const room = await page.evaluate(() => {
        // A flat copy of the field tells how high the browser makes the text.
        const field = document.querySelector('textarea')!, copy = field.cloneNode() as HTMLTextAreaElement
        copy.value = field.value
        copy.style.height = '0'
        field.after(copy)
        const [pad, line] = [getComputedStyle(field).paddingTop, getComputedStyle(field).lineHeight].map(parseFloat)
        const bottom = field.getBoundingClientRect().top + copy.scrollHeight - pad - field.scrollTop
        copy.remove()
        return { under: document.querySelector('.note')!.getBoundingClientRect().top - bottom, above: bottom - line }
      })
      expect(room.under, `${width} px, text ${percent} %, ${more}`).toBeGreaterThanOrEqual(-1)
      expect(room.above, `${width} px, text ${percent} %, ${more}`).toBeGreaterThanOrEqual(0)
    }
    await page.setViewportSize({ width, height })
    await field.blur()
    await expect(page.locator('#make')).toBeInViewport({ ratio: 1 })
  }
})

test('words and a name come in whole through a Chinese input method, also with enlarged text', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A phone’s keyboard')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const ime = await page.context().newCDPSession(page), field = page.locator('.writing textarea'), name = page.locator('#sign'), make = page.locator('#make')
  for (const { width, height } of phones) {
    await page.setViewportSize({ width, height })
    await write(page, '')
    await enlarge(page, 150)
    await field.tap()
    await page.setViewportSize({ width, height: height - 270 })
    for (const [letters, chosen] of [['wai po', '外婆，'], ['xin nian hao', '新年好！'], ['bao jiao zi', '等我回来包饺子。']]) {
      for (let i = 1; i <= letters.length; i++) {
        await ime.send('Input.imeSetComposition', { text: letters.slice(0, i), selectionStart: i, selectionEnd: i })
      }
      // What is still being composed belongs to the field, not to the letter's end.
      expect(await field.inputValue()).toContain(letters)
      await ime.send('Input.insertText', { text: chosen })
      // On the smaller phone the button would hide the letter. It waits below it.
      if (width > 320) await expect(make).toBeInViewport({ ratio: 1 })
      else await expect(page.locator('.note')).toHaveCSS('position', 'static')
    }
    await expect(field).toHaveValue('外婆，新年好！等我回来包饺子。')
    await expect(page.locator('.note output')).toHaveText('15 / 80')
    // On to the name, with the keyboard still open. It is whole, and so is the button.
    await name.tap()
    await expect(name).toBeFocused()
    await ime.send('Input.imeSetComposition', { text: 'ou yang xiao man', selectionStart: 16, selectionEnd: 16 })
    await ime.send('Input.insertText', { text: '欧阳小满' })
    await expect(name).toHaveValue('欧阳小满')
    expect(await name.evaluate((n: HTMLInputElement) => n.scrollWidth <= n.clientWidth)).toBe(true)
    for (const part of [name, page.locator('#stamp'), make]) await expect(part).toBeInViewport({ ratio: 1 })
    // The key of the keyboard only puts it away. It seals nothing.
    await name.press('Enter')
    await expect(name).not.toBeFocused()
    await page.setViewportSize({ width, height })
    await expect(page.locator('main')).toHaveAttribute('data-mode', 'note')
    await expect(page.locator('.note')).toHaveCSS('position', 'sticky')
    await expect(make).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    await make.tap()
    await expect(page.locator('#print img')).toHaveAttribute('alt', /，印章欧阳小满，窗影梅枝，外婆，新年好！等我回来包饺子。$/)
  }
})

// The bare link, and the same link after a line that says what it is.
const greeting = '给你剪了一朵窗花，还写了几句话，点开慢慢看：'
const ways = [
  { button: '#copy-letter', before: '', copied: '链接已复制，发给想念的人吧。', selected: '请长按选中的链接，手动复制。', shown: '请长按这个链接，全选后复制。' },
  { button: '#copy-words', before: greeting + '\n', copied: '文案和链接已复制，发给想念的人吧。', selected: '请长按选中的文案和链接，手动复制。', shown: '请长按这段文字，全选后复制。' },
]
for (const [what, prepare, answer] of [
  ['an app that refuses the clipboard', () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('not allowed')) } })
  }, 'copied'],
  ['a browser without a clipboard for pages', () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
  }, 'copied'],
  ['an app that forbids every copy', () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
    document.execCommand = () => false
  }, 'selected'],
  ['a copy that something cancels', () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
    document.addEventListener('copy', event => event.preventDefault())
  }, 'selected'],
  ['a selection that misses the first letter', () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
    const select = HTMLTextAreaElement.prototype.setSelectionRange
    HTMLTextAreaElement.prototype.setSelectionRange = function (from, to) { select.call(this, from! + 1, to) }
  }, 'shown'],
  ['a selection that fails', () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
    HTMLTextAreaElement.prototype.setSelectionRange = () => { throw Error('not now') }
  }, 'shown'],
] as const) for (const way of ways) test(`${what} ${answer === 'copied' ? 'still gets' : 'is not taken for a copy of'} ${way.before ? 'the words and the link' : 'the whole link'}`, async ({ page }) => {
  await page.addInitScript(prepare)
  await seal(page)
  const copy = page.locator(way.button), manual = page.locator('#letter-address'), status = page.locator('#copy-status')
  // What was copied before this letter.
  await page.evaluate(() => {
    const chat = document.createElement('textarea')
    chat.id = 'chat'
    chat.value = 'earlier'
    document.body.append(chat)
    chat.select()
  })
  if (answer === 'shown') await page.keyboard.press('ControlOrMeta+C')
  await page.locator('#chat').fill('')
  const place = await copy.boundingBox()
  await copy.click()
  await expect(status).toHaveText(way[answer])
  const text = await manual.inputValue(), link = text.slice(way.before.length)
  expect(text).toBe(way.before + link)
  expect(link.slice(0, link.indexOf('#'))).toBe(new URL('./', page.url()).href)
  expect(decodeLetter(link.slice(link.indexOf('#')))).toMatchObject({ text: words, name: '小满' })
  if (answer === 'copied') {
    // Nothing jumps, and a chat gets exactly this.
    await expect(manual).toBeHidden()
    await expect(copy).toBeFocused()
    expect(await copy.boundingBox()).toEqual(place)
  } else await expect(manual).toBeVisible()
  if (answer === 'selected') {
    await expect(manual).toBeFocused()
    expect(await manual.evaluate((field: HTMLTextAreaElement) => field.value.slice(field.selectionStart, field.selectionEnd))).toBe(text)
    return
  }
  // Half a link must never get there.
  await page.locator('#chat').focus()
  await page.keyboard.press('ControlOrMeta+V')
  await expect(page.locator('#chat')).toHaveValue(answer === 'copied' ? text : 'earlier')
})

test('the words before the link tell nothing of the letter, and the bare link stays the first choice', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text: string) => { Reflect.set(window, 'taken', text) } } })
  })
  await seal(page)
  const taken = () => page.evaluate(() => Reflect.get(window, 'taken') as string)
  await page.locator('#copy-letter').click()
  await expect(page.locator('#copy-status')).toHaveText(ways[0].copied)
  const link = await taken()
  await page.locator('#copy-words').click()
  await expect(page.locator('#copy-status')).toHaveText(ways[1].copied)
  expect(await taken()).toBe(greeting + '\n' + link)
  // The first and only coloured button is still the one for the link alone.
  await expect(page.locator('.dispatch .primary')).toHaveText(['复制拆封链接'])
  const [first, second] = await Promise.all(['#copy-letter', '#copy-words'].map(s => page.locator(s).boundingBox()))
  expect(second!.y).toBeGreaterThan(first!.y + first!.height)
})

test('a flower that is too much for a link can still be sent as a picture', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await flower(page, { times: 10 })
  await page.locator('#write').click()
  await page.locator('#make').click()
  await expect(page.locator('#link-hint')).toHaveText('剪口超过 160 刀，请改发图片。')
  for (const hidden of ['#copy-letter', '#try-letter', '#copy-words', '#letter-address']) await expect(page.locator(hidden)).toBeHidden()
  await expect(page.locator('.image-actions a[download]')).toBeVisible()
})

test('the late answer to an earlier tap takes nothing from a copied link', async ({ page }) => {
  await page.addInitScript(() => {
    const answers: { resolve: () => void, reject: () => void }[] = []
    Reflect.set(window, 'answers', answers)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => new Promise<void>((resolve, reject) => answers.push({ resolve, reject })) } })
    document.execCommand = () => false
  })
  await seal(page)
  const copy = page.locator('#copy-letter'), status = page.locator('#copy-status')
  await copy.click()
  await copy.click()
  await page.evaluate(() => Reflect.get(window, 'answers')[1].resolve())
  await expect(status).toHaveText(ways[0].copied)
  await page.evaluate(() => Reflect.get(window, 'answers')[0].reject())
  await page.waitForTimeout(200)
  await expect(status).toHaveText(ways[0].copied)
  await expect(page.locator('#letter-address')).toBeHidden()
  await expect(copy).toBeFocused()
})

test('a second tap never meets what the first one has brought', async ({ page, isMobile }) => {
  test.slow()
  const tap = (x: number, y: number) => isMobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)
  const main = page.locator('main'), asked: string[] = []
  page.on('dialog', dialog => { asked.push(dialog.message()); void dialog.dismiss() })
  await closeLate(page)
  // Every control that lies under the finger until 400 ms after its tap on a button.
  async function under(selector: string) {
    const button = page.locator(selector)
    // The last tap is over.
    await expect(page.locator('.pane')).toHaveCount(0)
    await button.scrollIntoViewIfNeeded()
    const { x, y, width, height } = (await button.boundingBox())!
    const watch = await page.evaluateHandle(([x, y]) => {
      const found = new Set<string>()
      return { done: new Promise<string[]>(done => addEventListener('click', () => {
        const start = performance.now()
        const see = () => {
          for (const right of [-32, -16, 0, 16, 32]) for (const down of [-32, -16, 0, 16, 32]) {
            const hit = document.elementFromPoint(x + right, y + down)?.closest('button, a, input, textarea, summary, .waiting-letter')
            if (hit && !hit.matches(':disabled, [aria-disabled]')) found.add(hit.id || hit.className || hit.textContent!)
          }
          if (performance.now() < start + 400) requestAnimationFrame(see)
          else done([...found])
        }
        setTimeout(see)
      }, { once: true })) }
    }, [x + width / 2, y + height / 2])
    await tap(x + width / 2, y + height / 2)
    return watch.evaluate(({ done }) => done)
  }
  const size = isMobile ? { width: 320, height: 568 } : { width: 1280, height: 720 }
  await page.setViewportSize(size)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await flower(page)
  for (const [selector, mode] of [['#refold', 'cut'], ['#go', 'open'], ['#write', 'note'], ['#back', 'open'], ['#write', 'note'],
    ['#pick', 'note'], ['#lines button:last-child', 'note'], ['#edit-verse', 'note'], ['#verse-options button:last-child', 'note'],
    ['#edit-verse', 'note'], ['#own-verse', 'note'], ['#apply-verse', 'note'], ['#edit-verse', 'note'], ['#cancel-verse', 'note'],
    ['#make', 'preview'], ['#picture-view summary', 'preview'], ['#try-letter', 'preview'], ['#close-letter', 'preview'], ['#edit', 'note']]) {
    // A new line takes the place of the old one only after a question.
    if (selector.startsWith('#lines')) await page.evaluate(() => { document.querySelector('textarea')!.value = '' })
    expect(await under(selector), selector).toEqual([])
    await expect(main, selector).toHaveAttribute('data-mode', mode)
  }
  // Two real taps where 另剪一张 comes up under 盖印封信, also on a phone that
  // needs longer for the picture. The keyboard has to wait for nothing.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } })
  })
  for (const slow of [false, true]) {
    if (slow) {
      await page.locator('#edit').click()
      await page.evaluate(() => {
        const pack = HTMLCanvasElement.prototype.toBlob
        HTMLCanvasElement.prototype.toBlob = function (done, ...how) { pack.call(this, blob => setTimeout(done, 4000, blob), ...how) }
      })
    }
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(2200)
    const { x, y, width, height } = (await page.locator('#make').boundingBox())!
    await tap(x + width / 2, y + height / 2)
    if (slow) {
      // The picture is still being packed, and the finger is long off.
      await page.waitForTimeout(700)
      await expect(main).toHaveAttribute('data-mode', 'note')
      await page.waitForFunction(() => document.querySelector('main')!.dataset.mode === 'preview')
    } else await page.waitForTimeout(150)
    await tap(x + width / 2, y + height / 2)
    await expect(main).toHaveAttribute('data-mode', 'preview')
    await expect(page.locator('#picture-view')).not.toHaveAttribute('open')
    expect(asked).toEqual([])
  }
  await page.locator('#copy-letter').press('Enter')
  await expect(page.locator('#copy-status')).toHaveText('链接已复制，发给想念的人吧。')
  await expect(page.locator('#picture-view')).not.toHaveAttribute('open')
  await expect(main).toHaveAttribute('data-mode', 'preview')
  expect(asked).toEqual([])

  // With movement, after the sheet has unfolded at a tap on 跳过动画.
  await page.locator('#edit').click()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  for (const unfold of ['#note-refold', '#go']) {
    await page.locator(unfold).click()
    await expect(page.locator('#skip')).not.toHaveAttribute('aria-disabled')
    expect(await under('#skip'), unfold).toEqual([])
  }
  await expect(main).toHaveAttribute('data-mode', 'open')
})

test('a slower second tap on 剪下去 does not open the sheet', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./#cut-free')
  await page.locator('#board').press('Enter')
  await expect(page.locator('#go')).toHaveText('剪下去')
  // One call, so that a slow test machine cannot use up the time in between.
  const mode = await page.evaluate(async () => {
    const go = document.querySelector<HTMLElement>('#go')!
    go.click()
    await new Promise(done => setTimeout(done, 500))
    go.click()
    return document.querySelector('main')!.dataset.mode
  })
  expect(mode).toBe('cut')
  await page.locator('#go').click()
  await expect(page.locator('main')).toHaveAttribute('data-mode', 'open')
})

// A picture that is ready, and every movement.
async function written(page: Page, name = '小满') {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await write(page)
  await page.locator('#sign').fill(name)
  await page.locator('#sign').blur()
  await page.waitForTimeout(2000)
}

test('the seal leaves its prints exactly where it touches the paper', async ({ page, isMobile }) => {
  test.setTimeout(90_000)
  const main = page.locator('main')
  async function check(state: string, during = async () => {}) {
    // How far the lower left corner of the wood is from that of the print, at the moment of each print.
    const touched = await main.evaluateHandle(main => {
      const seen: Record<string, number[]> = {}
      new MutationObserver(() => {
        for (const [place, print] of [['signed', '#inside-mark'], ['sealed', '.dispatch .seal-print']]) {
          if (!main.classList.contains(place) || seen[place]) continue
          const wood = main.querySelector<HTMLCanvasElement>('.sealing-scene canvas:last-child')!
          const { data, width, height } = wood.getContext('2d')!.getImageData(0, 0, wood.width, wood.height)
          let left = width, bottom = 0
          for (let i = 0; i < width * height; i++) if (data[i * 4 + 3] > 230) {
            left = Math.min(left, i % width)
            bottom = Math.max(bottom, Math.floor(i / width) + 1)
          }
          const box = wood.getBoundingClientRect(), mark = document.querySelector(print)!.getBoundingClientRect()
          // The print fills 82 of the 100 units of its canvas.
          seen[place] = [box.left + left * box.width / width - mark.left - mark.width * .09,
            box.top + bottom * box.height / height - mark.bottom + mark.height * .09]
        }
      }).observe(main, { attributeFilter: ['class'] })
      return seen
    })
    await page.locator('#make').evaluate((button: HTMLElement) => button.click())
    await expect(main).toHaveAttribute('data-sealing', 'carve')
    await during()
    await expect(page.locator('#print img')).toHaveCount(1, { timeout: 15_000 })
    const { signed, sealed } = await touched.jsonValue()
    for (const [place, far] of Object.entries({ signed, sealed })) {
      expect(Math.max(...far.map(Math.abs)), `${state}, ${place} at ${far}`).toBeLessThan(3.5)
    }
  }
  if (!isMobile) {
    await written(page)
    await check('wide')
    // A slow phone that misses both moments shows them all the same.
    await written(page)
    await check('two long stops', () => page.evaluate(async () => {
      const { dataset } = document.querySelector('main')!
      for (const [phase, wait] of [['sign', 150], ['close', 190]] as const) {
        while (dataset.sealing !== phase) await new Promise(requestAnimationFrame)
        const start = performance.now()
        while (performance.now() < start + wait) await new Promise(requestAnimationFrame)
        while (performance.now() < start + wait + 420);
      }
    }))
    return
  }
  for (const { width, height } of phones) {
    await page.setViewportSize({ width, height })
    await written(page)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await check(width + ' px, scrolled to the end')
    // The keyboard is still open, and closes after the tap.
    await written(page)
    await page.locator('#sign').tap()
    await page.setViewportSize({ width, height: height - 270 })
    await page.waitForTimeout(200)
    await check(width + ' px, keyboard closes', () => page.setViewportSize({ width, height }))
  }
  await page.setViewportSize({ width: 844, height: 390 })
  await written(page)
  await check('on its side')
})

test('a phone that stops for more than a second still folds the letter before it closes it', async ({ page }) => {
  await written(page)
  await page.locator('#make').click()
  const seen = await page.evaluate(async () => {
    const main = document.querySelector('main')!, parts = new Set<string>(), frame = () => new Promise(requestAnimationFrame)
    while (!main.matches('.signed')) await frame()
    const start = performance.now()
    while (performance.now() < start + 1700);
    let folding = 0
    while (!main.matches('.sealed')) {
      await frame()
      parts.add(main.dataset.sealing!)
      const sheet = document.querySelector('.paper-fold'), third = sheet?.children[1]
      // The lower third stands up from the paper while it is turned over.
      if (third && getComputedStyle(sheet).opacity === '1' && Math.abs(new DOMMatrix(getComputedStyle(third).transform).m22) < .9) folding++
    }
    return { parts: [...parts], folding, envelope: getComputedStyle(document.querySelector('.dispatch .packet')!).opacity }
  })
  expect(seen.parts).toEqual(['sign', 'fold', 'close'])
  expect(seen.folding).toBeGreaterThan(4)
  // There is something to put the seal on.
  expect(seen.envelope).toBe('1')
  await expect(page.locator('#print img')).toHaveCount(1)
})

test('however the sealing ends, the same letter is ready and can still be changed', async ({ page, isMobile }) => {
  test.setTimeout(90_000)
  if (isMobile) await page.setViewportSize(phones[0])
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async (text: string) => { Reflect.set(window, 'copied', text) } },
  }))
  await written(page)
  const main = page.locator('main'), links = new Set<string>(), places = new Set<string>()
  for (const [phase, end] of [['carve', 'skip'], ['ink', 'skip'], ['sign', 'skip'], ['fold', 'skip'], ['close', 'skip'],
    ['ink', 'hide'], ['fold', 'hide'], ['sign', 'calm'], ['fold', 'calm']]) {
    await page.locator('#make').click()
    await page.evaluate(async ([phase, end]) => {
      const main = document.querySelector('main')!, frame = () => new Promise(requestAnimationFrame)
      const skip = document.querySelector<HTMLElement>('.sealing-note button')!
      while (main.dataset.sealing !== phase || end === 'skip' && skip.hasAttribute('aria-disabled')) await frame()
      // Well into this part.
      for (let i = 0; i < 9; i++) await frame()
      if (end === 'skip') skip.click()
      else if (end === 'calm') document.querySelector<HTMLElement>('#motion')!.click()
      else {
        Object.defineProperty(document, 'hidden', { value: true, configurable: true })
        document.dispatchEvent(new Event('visibilitychange'))
        Reflect.deleteProperty(document, 'hidden')
      }
      const start = performance.now()
      while (!document.querySelector('#print img')) await frame()
      if (performance.now() - start > 400) throw Error('The rest still played')
    }, [phase, end])
    const state = `${end} during ${phase}`
    await expect(main, state).toHaveAttribute('data-mode', 'preview')
    await expect(main, state).not.toHaveAttribute('data-sealing')
    await expect(main, state).not.toHaveClass(/signed|sealed/)
    await expect(page.locator('.sealing-scene, .paper-fold'), state).toHaveCount(0)
    await expect(page.locator('.sealing-note'), state).toBeHidden()
    await expect(page.locator('.dispatch .packet'), state).toHaveCSS('opacity', '1')
    for (const print of ['.seal-print', '.paper-band canvas']) await expect(page.locator('.dispatch ' + print), state).toHaveCSS('opacity', '1')
    await page.locator('#copy-letter').click()
    links.add(await page.evaluate(() => Reflect.get(window, 'copied')))
    // Copying may scroll the page, so this is the place in the document.
    places.add(await page.locator('.dispatch .packet').evaluate(packet => {
      const { left, top, width, height } = packet.getBoundingClientRect()
      return [left + scrollX, top + scrollY, width, height].map(Math.round).join()
    }))
    if (end === 'calm') await page.locator('#motion').click()
    await page.locator('#edit').click()
    await expect(page.locator('.paper-fold'), state).toHaveCount(0)
    await expect(page.locator('.note'), state).toBeVisible()
    await expect(page.locator('.writing textarea'), state).toBeEditable()
    await expect(page.locator('.writing textarea'), state).toHaveValue(words)
    await expect(page.locator('#make'), state).toHaveText('盖印封信')
    await expect(page.locator('#make'), state).toBeEnabled()
  }
  expect(links.size).toBe(1)
  expect(places.size).toBe(1)
  // Another name, and then none, each in the next link and with nothing else changed.
  const [first] = links, before = decodeLetter(first.slice(first.indexOf('#')))
  for (const name of ['外孙女 小满', '']) {
    await page.locator('#sign').fill(name)
    await page.locator('#make').click()
    await page.locator('.sealing-note button').click()
    await expect(page.locator('#print img')).toHaveCount(1)
    await page.locator('#copy-letter').click()
    const link: string = await page.evaluate(() => Reflect.get(window, 'copied'))
    expect(decodeLetter(link.slice(link.indexOf('#')))).toEqual({ ...before, name })
    await page.locator('#edit').click()
    await expect(page.locator('.paper-fold')).toHaveCount(0)
  }
})

test('a letter that cannot be animated is sealed all the same', async ({ page }) => {
  await written(page)
  await page.evaluate(() => { Element.prototype.animate = () => { throw Error('out of memory') } })
  await page.locator('#make').click()
  await expect(page.locator('#copy-letter')).toBeVisible({ timeout: 8000 })
  await expect(page.locator('.sealing-scene, .paper-fold')).toHaveCount(0)
  await expect(page.locator('#seal-status')).toHaveText('')
})
