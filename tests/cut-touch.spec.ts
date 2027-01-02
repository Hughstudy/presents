import { expect, test, type Page } from '@playwright/test'
import { randomBloom } from '../gift/cut-bloom.js'
import { decodeLetter, encodeLetter } from '../gift/cut-letter.js'
import { faceArrived } from './cut-tools.ts'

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
  await page.locator('textarea').fill(text)
  await page.locator('textarea').blur()
  await faceArrived(page)
}

async function seal(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await write(page)
  await page.locator('#fold-letter').click()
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
  await page.locator('.paper-seal').press('Enter')
  await expect(page.locator('.letter-gift')).toBeVisible({ timeout: 8000 })
})

test('the main button stays within reach of the thumb, and hides no words at the end of the page', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A wide screen has the button beside the letter')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await write(page)
  for (const size of phones) for (const percent of [100, 150]) {
    await page.setViewportSize(size)
    // Android WeChat enlarges text in this way.
    await page.evaluate(percent => document.documentElement.style.setProperty('-webkit-text-size-adjust', percent + '%'), percent)
    const state = size.width + ' px, text ' + percent + ' %'
    for (const part of [0, .5, 1]) {
      await page.evaluate(part => window.scrollTo(0, part * (document.documentElement.scrollHeight - innerHeight)), part)
      const button = await page.locator('#fold-letter').evaluate(b => {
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
    await expect.poll(() => page.locator('#fold-letter').evaluate(b => innerHeight - b.getBoundingClientRect().bottom), `scrolled ${part}`).toBeGreaterThanOrEqual(34)
  }
})

test('what is wrong with a note is said beside the button that waits for it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A wide screen has the button beside the letter')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await write(page, words + words)
  for (const size of phones) {
    await page.setViewportSize(size)
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(page.locator('#fold-letter')).toBeDisabled()
    await expect(page.locator('#validation')).toHaveText(/还多/)
    await expect(page.locator('#validation')).toBeInViewport({ ratio: 1 })
    await expect(page.locator('#fold-letter')).toBeInViewport({ ratio: 1 })
  }
})

test('the line being written stays in sight above the keyboard', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A phone’s keyboard')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const { width, height } of phones) {
    await page.setViewportSize({ width, height })
    await write(page, words.slice(0, 48))
    await page.evaluate(() => window.scrollTo(0, 0))
    const field = page.locator('textarea')
    await field.tap()
    // On Android the keyboard takes its part of the page.
    await page.setViewportSize({ width, height: height - 270 })
    await field.evaluate((t: HTMLTextAreaElement) => t.setSelectionRange(t.value.length, t.value.length))
    for (const more of words.slice(48).replace('\n', '').match(/.{1,6}/gu)!) {
      await page.keyboard.insertText(more)
      const room = await page.evaluate(() => {
        // A flat copy of the field tells how many lines the browser makes of the text.
        const field = document.querySelector('textarea')!, copy = field.cloneNode() as HTMLTextAreaElement
        copy.value = field.value
        copy.style.height = '0'
        field.after(copy)
        const [pad, line] = [getComputedStyle(field).paddingTop, getComputedStyle(field).lineHeight].map(parseFloat)
        const lines = Math.round((copy.scrollHeight - 2 * pad) / line)
        copy.remove()
        const bottom = field.getBoundingClientRect().top + pad + lines * line - field.scrollTop
        return { under: document.querySelector('.note')!.getBoundingClientRect().top - bottom, above: bottom - line }
      })
      expect(room.under, `${width} px, ${more}`).toBeGreaterThanOrEqual(-1)
      expect(room.above, `${width} px, ${more}`).toBeGreaterThanOrEqual(0)
    }
    await page.setViewportSize({ width, height })
    await field.blur()
    await expect(page.locator('#fold-letter')).toBeInViewport({ ratio: 1 })
  }
})

test('words come in whole through a Chinese input method, also with enlarged text', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A phone’s keyboard')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await write(page, '')
  await page.setViewportSize({ width: 320, height: 568 })
  await page.evaluate(() => document.documentElement.style.setProperty('-webkit-text-size-adjust', '150%'))
  const ime = await page.context().newCDPSession(page), field = page.locator('textarea')
  await field.tap()
  await page.setViewportSize({ width: 320, height: 298 })
  for (const [letters, chosen] of [['wai po', '外婆，'], ['xin nian hao', '新年好！'], ['bao jiao zi', '等我回来包饺子。']]) {
    for (let i = 1; i <= letters.length; i++) {
      await ime.send('Input.imeSetComposition', { text: letters.slice(0, i), selectionStart: i, selectionEnd: i })
    }
    // What is still being composed belongs to the field, not to the letter's end.
    expect(await field.inputValue()).toContain(letters)
    await ime.send('Input.insertText', { text: chosen })
    await expect(page.locator('#fold-letter')).toBeInViewport({ ratio: 1 })
  }
  await expect(field).toHaveValue('外婆，新年好！等我回来包饺子。')
  await expect(page.locator('.note output')).toHaveText('15 / 80')
  await page.setViewportSize({ width: 320, height: 568 })
  await field.blur()
  await page.locator('#fold-letter').tap()
  const name = page.locator('#sign')
  await name.tap()
  await ime.send('Input.imeSetComposition', { text: 'xiao man', selectionStart: 8, selectionEnd: 8 })
  await ime.send('Input.insertText', { text: '小满' })
  await name.press('Enter')
  await expect(name).not.toBeFocused()
  await expect(name).toHaveValue('小满')
  // The key of the keyboard only puts it away. It seals nothing.
  await expect(page.locator('main')).toHaveAttribute('data-mode', 'sign')
})

for (const [what, prepare, said] of [
  ['an app that refuses the clipboard', () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('not allowed')) } })
  }, true],
  ['a browser without a clipboard for pages', () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
  }, true],
  ['an app that forbids every copy', () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
    document.execCommand = () => false
  }, false],
  ['a copy that something cancels', () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
    document.addEventListener('copy', event => event.preventDefault())
  }, false],
] as const) test(`${what} ${said ? 'still gets' : 'is not taken for a copy of'} the whole link`, async ({ page }) => {
  await page.addInitScript(prepare)
  await seal(page)
  const copy = page.locator('#copy-letter'), manual = page.locator('#letter-address'), status = page.locator('#copy-status')
  const place = await copy.boundingBox()
  await copy.click()
  await expect(status).toHaveText(said ? '链接已复制，发给想念的人吧。' : '请长按选中的链接，手动复制。')
  const link = await manual.inputValue()
  expect(link.slice(0, link.indexOf('#'))).toBe(new URL('./', page.url()).href)
  expect(decodeLetter(link.slice(link.indexOf('#')))).toMatchObject({ text: words, name: '小满' })
  if (!said) {
    await expect(manual).toBeVisible()
    await expect(manual).toBeFocused()
    expect(await manual.evaluate((field: HTMLInputElement) => field.value.slice(field.selectionStart!, field.selectionEnd!))).toBe(link)
    return
  }
  // Nothing jumps, and a chat gets exactly this link.
  await expect(manual).toBeHidden()
  await expect(copy).toBeFocused()
  expect(await copy.boundingBox()).toEqual(place)
  await page.evaluate(() => {
    const chat = document.createElement('textarea')
    chat.id = 'chat'
    document.body.append(chat)
    chat.focus()
  })
  await page.keyboard.press('ControlOrMeta+V')
  await expect(page.locator('#chat')).toHaveValue(link)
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

test('减少动效 also ends a letter that is already folding', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await write(page)
  await page.waitForTimeout(1200)
  const rest = await page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame), folding = () => document.querySelector('.paper-fold')
    document.querySelector<HTMLElement>('#fold-letter')!.click()
    while (!folding()) await frame()
    document.querySelector<HTMLElement>('#motion')!.click()
    const start = performance.now()
    while (folding()) await frame()
    return performance.now() - start
  })
  // By itself it would take 1.19 s.
  expect(rest).toBeLessThan(500)
  await page.locator('#sign').fill('小满')
  await page.locator('#make').click()
  await expect(page.locator('#copy-letter')).toBeVisible()
})

test('a letter that was scrolled to its end folds in sight', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A wide screen shows the whole letter')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  for (const size of phones) {
    await page.setViewportSize(size)
    await write(page)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await page.locator('#fold-letter').evaluate((button: HTMLElement) => button.click())
    await expect(page.locator('.paper-fold canvas')).toHaveCount(3)
    // The middle of the movement, when both folds are on their way.
    const box = await page.evaluate(() => {
      for (const animation of document.getAnimations()) {
        animation.pause()
        animation.currentTime = 1190 * .44
      }
      const { top, bottom } = document.querySelector('.paper-fold')!.firstElementChild!.getBoundingClientRect()
      return { top, bottom, height: innerHeight }
    })
    expect(box.top).toBeGreaterThanOrEqual(0)
    expect(box.bottom).toBeLessThanOrEqual(box.height)
    await page.evaluate(() => { for (const animation of document.getAnimations()) animation.finish() })
    await expect(page.locator('#sign')).toBeVisible()
  }
})
