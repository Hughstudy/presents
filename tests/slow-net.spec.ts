import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createServer, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test, type Locator, type Page, type Route } from '@playwright/test'
import { encodeLetter } from '../gift/cut-letter.js'
import { suggestions } from '../gift/cut-verses.js'
import order from '../gift/ink.js'
import { faceArrived, flower } from './cut-tools.ts'

// Poor connections: every wait has an end, and the page says what goes on.
// A built site puts the same file into assets/ and adds a hash to the name.
// The development server sends its address as a module (?url), and adds the
// time (?t=) after a change.
const lettering = /\/ink[-\w]*\.bin(\?t=\d+)?$/
const reader = /\/cut-receive[-\w]*\.js/
const text = '外婆，今年不能回家过年了。\n等天暖一点我就回来看你。'
const link = './' + encodeLetter({
  kind: 'fixed', paper: 0, cuts: [1, 0, 2, 0, 3, 0], text, name: '小薇', verse: ['灯火照归路', '春风到我家'],
})

// Keep what was written on the sheet that becomes the picture.
test.beforeEach(({ page }) => page.addInitScript(() => {
  const sheets = new WeakMap<HTMLCanvasElement, string[][]>()
  const write = CanvasRenderingContext2D.prototype.fillText
  CanvasRenderingContext2D.prototype.fillText = function (words, ...place) {
    sheets.set(this.canvas, [...sheets.get(this.canvas) ?? [], [words, this.font]])
    write.call(this, words, ...place)
  }
  const encode = HTMLCanvasElement.prototype.toBlob
  HTMLCanvasElement.prototype.toBlob = function (...args) {
    if (this.width === 1200) {
      Reflect.set(window, 'printed', sheets.get(this))
      Reflect.set(window, 'pictures', (Reflect.get(window, 'pictures') ?? 0) + 1)
    }
    encode.apply(this, args)
  }
}))
const faces = (page: Page) => page.evaluate(() => Array.from(document.fonts).filter(face => /Ink/.test(face.family)).length)
const pictures = (page: Page): Promise<number> => page.evaluate(() => Reflect.get(window, 'pictures') ?? 0)
async function fontsOf(page: Page, words: string) {
  const printed: string[][] = await page.evaluate(() => Reflect.get(window, 'printed'))
  const lines = printed.filter(([line]) => words.includes(line) && line.length > 1)
  expect(lines.map(([line]) => line).join('')).toBe(words.replaceAll('\n', ''))
  return new Set(lines.map(([, font]) => font))
}

// Files that match wait for release().
async function hold(page: Page, files: RegExp) {
  let waiting: Route[] | null = []
  await page.route(files, route => { waiting ? waiting.push(route) : route.continue() })
  return async () => {
    const held = waiting!
    waiting = null
    await Promise.all(held.map(route => route.continue()))
  }
}

test('a torn letter says that it is on its way and arrives in its handwriting', async ({ page }) => {
  const release = await hold(page, lettering)
  await page.goto(link)
  const hint = page.locator('.waiting-letter p')
  await expect(hint).toHaveText('向右撕开，或轻点封条')
  await page.locator('.paper-seal').click()
  await expect(hint).toHaveText('信在路上，马上就到')
  await expect(page.locator('.letter-gift')).toHaveCount(0)
  await release()
  await expect(page.locator('.letter-gift')).toBeVisible()
  await expect(page.locator('.letter-gift')).toHaveAttribute('alt', /外婆/)
  const fonts = await fontsOf(page, text)
  expect(fonts.size).toBe(1)
  expect([...fonts][0]).toMatch(/\bInk\b/)
})

test('the name on the seal changes to brush lettering as soon as that arrives', async ({ page }) => {
  const release = await hold(page, lettering)
  await page.goto(link)
  const seal = () => page.locator('.seal-print').evaluate((c: HTMLCanvasElement) => c.toDataURL())
  const plain = await seal()
  await release()
  await expect.poll(async () => await seal() === plain).toBe(false)
  await expect(page.locator('.paper-seal')).toBeEnabled()
})

test('a letter opens without its handwriting on a stalled connection, in one typeface', async ({ page }) => {
  const release = await hold(page, lettering)
  await page.goto(link)
  await page.locator('.paper-seal').click()
  // The handwriting arrives just after the phone began without it. Nobody
  // waits for a second picture while the first one unfolds.
  await expect.poll(() => pictures(page), { timeout: 12000 }).toBe(1)
  await release()
  await expect(page.locator('.letter-gift')).toBeVisible()
  await faceArrived(page)
  // Many of these characters are in the small face of the site. They must
  // not stand alone in brush lettering between others that are missing.
  const fonts = await fontsOf(page, text)
  expect(fonts.size).toBe(1)
  expect([...fonts][0]).not.toMatch(/\b(Ink|Brush)\b/)
  await page.waitForTimeout(500)
  expect(await pictures(page)).toBe(1)
  // The next opening shows the handwriting.
  const plain = await page.locator('.letter-gift').getAttribute('src')
  await page.getByRole('button', { name: '重新封好' }).click()
  await page.locator('.paper-seal').click()
  await expect(page.locator('.letter-gift')).toBeVisible()
  await expect(page.locator('.letter-gift')).not.toHaveAttribute('src', plain!)
  expect([...await fontsOf(page, text)][0]).toMatch(/\bInk\b/)
  expect(await pictures(page)).toBe(2)
})

const note = (page: Page) => page.locator('.on-its-way p')
const again = (page: Page) => page.getByRole('button', { name: '再试一次' })

test('a slow page says so, and a lost one opens the same letter on another try', async ({ page }) => {
  let lose = () => {}
  await page.route(reader, route => { lose = () => route.abort('connectionreset') })
  await page.goto(link, { waitUntil: 'commit' })
  await expect(note(page)).toBeVisible()
  await expect(note(page)).toHaveText('正在打开，请稍等…')
  await expect(again(page)).toBeHidden()
  lose()
  await expect(note(page)).toHaveText('网络不稳，页面没能打开。')
  const { width, height } = (await again(page).boundingBox())!
  expect(Math.min(width, height)).toBeGreaterThanOrEqual(44)
  await page.unroute(reader)
  await again(page).click()
  await expect(page.locator('.paper-seal')).toBeVisible()
  await expect(note(page)).toBeHidden()
  await expect(again(page)).toBeHidden()
  expect(page.url()).toContain(link.slice(2))
})

test('a page whose first script hangs offers another try', async ({ page }) => {
  await page.clock.install()
  await page.route(/\/(gift\/entry|assets\/index-[-\w]+)\.js/, () => {}, { times: 1 })
  await page.goto(link, { waitUntil: 'commit' })
  await expect(note(page)).toBeAttached()
  await page.clock.fastForward(1600)
  await expect(note(page)).toBeVisible()
  await expect(again(page)).toBeHidden()
  await page.clock.fastForward(6500)
  await again(page).click()
  await expect(page.locator('.paper-seal')).toBeVisible()
})

test('a letter that this phone could not draw can be torn open again', async ({ page }) => {
  await page.addInitScript(() => {
    const encode = HTMLCanvasElement.prototype.toBlob
    Reflect.set(window, 'full', true)
    HTMLCanvasElement.prototype.toBlob = function (done, ...rest) {
      Reflect.get(window, 'full') ? done(null) : encode.call(this, done, ...rest)
    }
  })
  await page.goto(link)
  const hint = page.locator('.waiting-letter p'), seal = page.locator('.paper-seal')
  await seal.click()
  await expect(hint).toHaveText('信没能展开，请再拆一次')
  await expect(seal).toBeFocused()
  await page.evaluate(() => Reflect.set(window, 'full', false))
  await seal.click()
  await expect(page.locator('.letter-gift')).toBeVisible()
})

test('a letter can be sealed while the lettering is stalled', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await hold(page, lettering)
  await page.goto('./')
  await page.getByRole('button', { name: '就这一张' }).click()
  await page.locator('.writing textarea').fill(text)
  await page.locator('#sign').fill('小满')
  await page.locator('#make').click()
  await expect(page.locator('main')).toHaveAttribute('data-mode', 'preview', { timeout: 8000 })
  const fonts = await fontsOf(page, text)
  expect(fonts.size).toBe(1)
  expect([...fonts][0]).not.toMatch(/\b(Ink|Brush)\b/)
})

test('handwriting that arrives during a sealing changes nothing until the letter is opened again', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const release = await hold(page, lettering)
  // Every text that is drawn, whether carved, stamped, printed or on the open sheet.
  await page.addInitScript(() => {
    const drawn: string[][] = [], write = CanvasRenderingContext2D.prototype.fillText
    Reflect.set(window, 'drawn', drawn)
    CanvasRenderingContext2D.prototype.fillText = function (words, ...place) {
      drawn.push([words, this.font])
      write.call(this, words, ...place)
    }
  })
  // The verse is one of those that the small face of the site has.
  const brushed = () => page.evaluate(() => (Reflect.get(window, 'drawn') as string[][])
    .filter(([, font]) => /\bInk\b/.test(font) && !/Brush/.test(font)).map(([words]) => words).join(''))
  const print = (selector: string) => page.locator(selector).evaluate((c: HTMLCanvasElement) => c.toDataURL())
  const main = page.locator('main'), seal = '.dispatch .seal-print'
  await page.goto('./')
  await page.getByRole('button', { name: '就这一张' }).click()
  await page.locator('.writing textarea').fill(text)
  await page.locator('#sign').fill('陈颖')
  const before = await print(seal)
  await page.locator('#make').click()
  await expect(main).toHaveAttribute('data-sealing', 'carve', { timeout: 8000 })
  await release()
  await faceArrived(page)
  // The handwriting is there before the seal has touched anything.
  await expect(main).not.toHaveClass(/signed/)
  await expect(main).toHaveClass(/signed/)
  const inside = await print('#inside-mark')
  await expect(main).toHaveAttribute('data-mode', 'preview')
  await expect(page.locator('#copy-letter')).toBeVisible({ timeout: 8000 })
  expect(await brushed()).toBe('')
  expect(await print(seal)).toBe(before)
  expect(await print('#inside-mark')).toBe(inside)
  // Nor does a trial show another seal than the letter in it.
  await page.locator('#try-letter').click()
  expect(await print('#letter-preview .seal-print')).toBe(before)
  await page.keyboard.press('Escape')
  await page.locator('#edit').click()
  await expect(page.locator('.paper-fold')).toHaveCount(0)
  expect(await print(seal)).not.toBe(before)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('#make').click()
  await expect(main).toHaveAttribute('data-mode', 'preview')
  expect([...await fontsOf(page, text)][0]).toMatch(/\bInk\b/)
})

test('handwriting that arrives while the picture is packed gets into the letter', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const release = await hold(page, lettering)
  // The first picture takes until the handwriting is there.
  await page.addInitScript(() => {
    const encode = HTMLCanvasElement.prototype.toBlob
    let first = true
    HTMLCanvasElement.prototype.toBlob = function (done, ...rest) {
      const mine = first
      first = false
      if (mine) Reflect.set(window, 'packing', true)
      encode.call(this, blob => {
        const go = () => !mine || Reflect.get(window, 'go') ? done(blob) : setTimeout(go, 20)
        go()
      }, ...rest)
    }
  })
  await page.goto('./')
  await page.getByRole('button', { name: '就这一张' }).click()
  await page.locator('.writing textarea').fill(text)
  await page.locator('#sign').fill('陈颖')
  await page.locator('#make').click()
  await page.waitForFunction(() => Reflect.get(window, 'packing'), null, { timeout: 8000 })
  expect([...await fontsOf(page, text)][0]).not.toMatch(/\bInk\b/)
  await release()
  await faceArrived(page)
  await page.evaluate(() => Reflect.set(window, 'go', true))
  await expect(page.locator('main')).toHaveAttribute('data-mode', 'preview', { timeout: 8000 })
  expect([...await fontsOf(page, text)][0]).toMatch(/\bInk\b/)
  await expect(page.locator('#print img')).toHaveCount(1)
  expect(await page.locator('#print img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1200)
})

// The picture itself, not only its description.
const pixels = (image: Locator) => image.evaluate(async (img: HTMLImageElement) => {
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const c = canvas.getContext('2d')!
  c.drawImage(img, 0, 0)
  const { data } = c.getImageData(0, 0, canvas.width, canvas.height)
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  return [canvas.width, canvas.height, ...digest].join()
})

test('a letter looks the same, however much of the handwriting has arrived', async ({ page, context }) => {
  // The first small file is enough for all of this.
  const short = './' + encodeLetter({
    kind: 'fixed', paper: 0, cuts: [1, 0, 2, 0, 3, 0], text: suggestions[0], name: '小满', verse: ['灯火照归路', '春风到我家'],
  })
  async function open(reader: Page, ready: () => Promise<unknown>) {
    await reader.emulateMedia({ reducedMotion: 'reduce' })
    await reader.goto(short)
    await ready()
    await reader.locator('.paper-seal').click()
    await expect(reader.locator('.letter-gift')).toBeVisible()
    return pixels(reader.locator('.letter-gift'))
  }
  await hold(page, lettering)
  const early = await open(page, () => expect.poll(() => faces(page)).toBe(1))
  expect([...await fontsOf(page, suggestions[0])][0]).toMatch(/\bInk\b/)
  expect(await faces(page)).toBe(1)
  const later = await context.newPage()
  expect(await open(later, () => faceArrived(later))).toBe(early)
})

test('words written while a picture waits for its lettering never get into it', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const release = await hold(page, lettering)
  await page.goto('./')
  await page.getByRole('button', { name: '就这一张' }).click()
  const field = page.locator('.writing textarea'), main = page.locator('main')
  await field.fill('姥姥，热汤我还记得。')
  await page.locator('#sign').fill('小雪')
  await page.locator('#make').click()
  // The first picture is on its way. Write something else, then return to the first words.
  await field.fill('第一行不一样\n第二行也不一样\n第三行还在写\n第四行写完了')
  await release()
  await faceArrived(page)
  await page.waitForTimeout(600)
  await field.fill('姥姥，热汤我还记得。')
  await page.locator('#make').click()
  await expect(main).toHaveAttribute('data-mode', 'preview')
  const original = page.locator('#print img')
  await expect(original).toHaveAttribute('alt', /姥姥，热汤我还记得。$/)
  // The reader's phone draws the same letter from the link alone.
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async (text: string) => { Reflect.set(window, 'copied', text) } },
  }))
  await page.locator('#copy-letter').click()
  await page.waitForFunction(() => typeof Reflect.get(window, 'copied') === 'string')
  const reader = await context.newPage()
  await reader.goto(await page.evaluate(() => Reflect.get(window, 'copied')))
  await faceArrived(reader)
  await reader.locator('.paper-seal').click()
  await expect(reader.locator('.letter-gift')).toBeVisible()
  expect(await pixels(original)).toBe(await pixels(reader.locator('.letter-gift')))
})

test('lettering that was lost with the connection arrives when that returns', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  let lost = 0
  await page.route(lettering, route => { lost++; return route.abort('connectionreset') })
  await page.goto('./#cut-free')
  await expect.poll(() => lost).toBeGreaterThan(0)
  await page.waitForTimeout(700)
  expect(lost).toBeLessThan(3)
  await page.unroute(lettering)
  await context.setOffline(true)
  await context.setOffline(false)
  await faceArrived(page)
})

test('lettering that breaks off goes on after the last whole face', async ({ page }) => {
  const whole = await readFile('gift/ink.bin'), starts: number[] = []
  await page.route(lettering, route => {
    const { range = 'bytes=0-' } = route.request().headers()
    const from = parseInt(range.slice('bytes='.length))
    starts.push(from)
    if (starts.length === 1) return route.fulfill({ body: whole.subarray(0, 100_000) })
    // A server may ignore the range and start over.
    if (starts.length === 2) return route.fulfill({ body: whole.subarray(0, 400_000) })
    return route.fulfill({
      status: 206, headers: { 'Content-Range': `bytes ${from}-${whole.length - 1}/${whole.length}` }, body: whole.subarray(from),
    })
  })
  await page.goto('./#cut-free')
  await faceArrived(page)
  expect(starts.length).toBe(3)
  expect(starts[0]).toBe(0)
  expect(starts[1]).toBeGreaterThan(50_000)
  expect(starts[2]).toBeGreaterThan(300_000)
  for (const from of starts) expect(whole.toString('latin1', from, from + 4)).toBe('wOF2')
})

// A server in front of the site. page.route() turns the browser's cache off,
// and cannot send a file in pieces.
async function through(baseURL: string, pack: (response: ServerResponse) => unknown, use: (home: string) => Promise<unknown>) {
  const server = createServer(async (request, response) => {
    if (lettering.test(request.url!)) return pack(response)
    const answer = await fetch(new URL('.' + request.url, baseURL))
    response.writeHead(answer.status, { 'Content-Type': answer.headers.get('Content-Type') ?? '' })
      .end(Buffer.from(await answer.arrayBuffer()))
  }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    await use(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`)
  } finally {
    server.closeAllConnections()
    server.close()
  }
}

test('a failure that the browser stores does not keep the lettering away', async ({ page, baseURL }) => {
  const whole = await readFile('gift/ink.bin')
  let asked = 0
  await through(baseURL!, response => {
    if (++asked > 1) response.end(whole)
    else response.writeHead(503, { 'Cache-Control': 'public, max-age=600' }).end()
  }, async home => {
    await page.goto(home + '#cut-free')
    await faceArrived(page)
    expect(asked).toBe(2)
  })
})

test('a letter is drawn ahead only once its whole face is there, whatever it says', async ({ page, baseURL }) => {
  // A phone that stops to draw reads more slowly. That must not show when it
  // had the characters of this letter.
  const whole = await readFile('gift/ink.bin')
  let finish = () => {}
  await through(baseURL!, response => {
    response.write(whole.subarray(0, 1_000_000))
    finish = () => response.end(whole.subarray(1_000_000))
  }, async home => {
    await page.goto(home + link)
    await expect.poll(() => faces(page)).toBeGreaterThan(15)
    await page.waitForTimeout(700)
    expect(await pictures(page)).toBe(0)
    finish()
    await expect.poll(() => pictures(page)).toBe(1)
    await page.locator('.paper-seal').click()
    await expect(page.locator('.letter-gift')).toBeVisible()
    expect(await pictures(page)).toBe(1)
    // A letter that somebody opens earlier needs only its own characters.
    await page.goto('about:blank')
    await page.goto(home + link)
    await expect.poll(() => faces(page)).toBeGreaterThan(15)
    await page.locator('.paper-seal').click()
    await expect(page.locator('.letter-gift')).toBeVisible()
    expect([...await fontsOf(page, text)][0]).toMatch(/\bInk\b/)
    expect(await faces(page)).toBeLessThan(order.length)
  })
})

const broken = async (length: number) => {
  const file = await readFile('gift/ink.bin')
  file.writeUInt32BE(length, 8)
  return file
}
for (const [what, body] of [
  ['a login page', async () => Buffer.from('<!doctype html><title>Wi-Fi</title>'.repeat(99))],
  ['a face without a length', () => broken(0)],
  ['a face that is too long', () => broken(0xffffffff)],
  ['always the same short piece', async () => (await readFile('gift/ink.bin')).subarray(0, 3000)],
] as const) test(`${what} in place of the lettering is asked for only a few times`, async ({ page }) => {
  await page.clock.install()
  let asked = 0, answer = await body()
  await page.route(lettering, route => { asked++; return route.fulfill({ body: answer }) })
  await page.goto('./#cut-free')
  await expect.poll(() => asked).toBe(1)
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(60)
    await page.clock.fastForward(300_000)
  }
  expect(asked).toBe(9)
  // The page works without it, and a connection that returns starts anew.
  await expect(page.locator('#go')).toBeVisible()
  answer = await readFile('gift/ink.bin')
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await faceArrived(page)
  expect(asked).toBe(10)
})

// The first and the last character of the file, as they are drawn.
const glyphs = (page: Page) => page.evaluate(letters => letters.map(char => {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!
  c.font = '90px Ink'
  c.fillText(char, 20, 100)
  return canvas.toDataURL()
}), [order[1].at(-1)!, order.at(-1)!.at(-1)!])

test('a part of the file that starts too early puts no face in the wrong place', async ({ page, context }) => {
  const right = await context.newPage()
  await right.goto('./#cut-free')
  await faceArrived(right)
  const whole = await readFile('gift/ink.bin')
  let asked = 0
  await page.route(lettering, route => ++asked === 1 ? route.fulfill({ body: whole.subarray(0, 300_000) }) : route.fulfill({
    status: 206, headers: { 'Content-Range': `bytes 0-${whole.length - 1}/${whole.length}` }, body: whole,
  }))
  await page.goto('./#cut-free')
  await faceArrived(page)
  expect(asked).toBe(2)
  expect(await glyphs(page)).toEqual(await glyphs(right))
})

test('a browser that hands over a file only as a whole gets the lettering too', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(Response.prototype, 'body', { value: null }))
  let asked = 0
  page.on('request', request => { if (lettering.test(request.url())) asked++ })
  await page.goto('./#cut-free')
  await faceArrived(page)
  expect(asked).toBe(1)
})

test('labels that never answer do not keep the first face away', async ({ page }) => {
  await page.clock.install()
  await page.route(/\/brush\.woff2$/, () => {}, { times: 1 })
  await page.goto('./#cut-free')
  await expect.poll(() => faces(page)).toBe(order.length - 1)
  await page.clock.fastForward(8000)
  await faceArrived(page)
})

test('every label on the way of a letter comes with the first font file', async ({ page }) => {
  const seen = new Set<string>()
  // Whatever stands there in brush lettering, except for what people write themselves.
  async function look() {
    const labels = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('body *')]
      .filter(e => /^\W*(Brush|Ink)/.test(getComputedStyle(e).fontFamily) && e.getClientRects().length && !e.matches('.large-letter p'))
      .flatMap(e => [...[...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent!.trim()), (e as HTMLInputElement).placeholder ?? '']))
    for (const label of labels) seen.add(label)
  }
  await flower(page)
  await look()
  await page.locator('#write').click()
  await expect(page.locator('.note')).toBeVisible()
  await look()
  await page.locator('#edit-verse').click()
  await look()
  await page.getByRole('button', { name: '取消' }).click()
  await page.locator('#sign').fill('')
  await look()
  await page.locator('#sign').fill('小满')
  await page.locator('#make').click()
  while (!await page.locator('#copy-letter').isVisible()) {
    await look()
    await page.waitForTimeout(100)
  }
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
    document.querySelector<HTMLElement>('#share')!.hidden = false
  })
  for (const [works, button] of [[true, '#copy-letter'], [true, '#copy-words'], [false, '#copy-letter'], [false, '#copy-words']] as const) {
    await page.evaluate(works => { document.execCommand = () => works }, works)
    await page.locator(button).click()
    await expect(page.locator('#copy-status')).toHaveText(/./)
    await look()
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('#picture-view summary').click()
  await look()
  await page.goto('about:blank')
  await page.goto(link)
  await look()
  await page.locator('.paper-seal').click()
  await page.getByRole('button', { name: '放大读信' }).click()
  await look()
  const texts = [...seen].filter(Boolean)
  for (const label of ['盖印封信', '选一句题词', '不署名，用梅花封口', '刻一方印', '落款', '复制文案和链接', '请长按选中的链接，手动复制。', '查看成品图', '放大读信', '返回']) {
    expect(texts).toContain(label)
  }
  expect(texts.filter(label => [...label].some(c => !/[\s\d/]/.test(c) && !order[0].includes(c)))).toEqual([])
})

test('the files that a phone fetches do not depend on the words', async ({ browser }) => {
  async function requests(use: (page: Page) => Promise<unknown>) {
    const page = await browser.newPage({ reducedMotion: 'reduce' }), all = new Set<string>(), faces: string[] = []
    page.on('request', request => {
      const { protocol, pathname, search } = new URL(request.url())
      if (!/^http/.test(protocol)) return
      all.add(pathname + search)
      if (lettering.test(pathname + search)) faces.push(pathname)
    })
    await use(page)
    await faceArrived(page)
    await page.close()
    return { all: [...all].sort(), faces }
  }
  // The second letter needs rarer characters, one of them not in the face.
  // The face comes with one request, so there is no pause between two that
  // could tell when a letter had all its characters.
  const [plain, rare] = [['爸爸，新春快乐。', '小满'], ['姥姥，龘字怎么写？\n粽子和螃蟹都吃到了。', '婧瑄']].map(([text, name]) => ({
    read: () => requests(async page => {
      await page.goto('./' + encodeLetter({
        kind: 'fixed', paper: 0, cuts: [1, 0, 2, 0, 3, 0], text, name, verse: ['灯火照归路', '春风到我家'],
      }))
      await page.locator('.paper-seal').click()
      await expect(page.locator('.letter-gift')).toBeVisible()
    }),
    write: () => requests(async page => {
      await page.goto('./')
      await page.getByRole('button', { name: '就这一张' }).click()
      await page.locator('.writing textarea').fill(text)
      await page.locator('#sign').fill(name)
      await page.locator('#make').click()
      await expect(page.locator('#print img')).toHaveCount(1)
    }),
  }))
  const read = await plain.read(), write = await plain.write()
  expect(read.faces.length).toBe(1)
  expect(write.faces.length).toBe(1)
  expect(await rare.read()).toEqual(read)
  expect(await rare.write()).toEqual(write)
})
