import { expect, test as base, type Locator, type Page } from '@playwright/test'
import { encodeLetter } from '../gift/cut-letter.js'
import { faceArrived, letter } from './cut-tools.ts'

const test = base.extend<{ recipient: Page }>({
  recipient: async ({ browser, page, isMobile }, use) => {
    // A reader has none of the sender's saved drafts, history or object URLs.
    const reader = await browser.newPage({ viewport: page.viewportSize(), isMobile, hasTouch: isMobile })
    await reader.addInitScript(() => {
      const writes: string[] = []
      Reflect.set(window, 'writes', writes)
      const save = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (this === localStorage) writes.push(key)
        save.call(this, key, value)
      }
    })
    try {
      await use(reader)
      if (reader.url() !== 'about:blank') {
        expect(await reader.evaluate(() => [Reflect.get(window, 'writes'), localStorage.length])).toEqual([[], 0])
      }
    } finally {
      await reader.close()
    }
  },
})

// The letter belongs in the fragment. Pages, scripts and fonts can still load.
// A page may fetch only the two files of the brush face, each from its one
// address and with nothing added, not even a place in the file to start at.
const face = /^(brush\.woff2|gift\/ink\.bin(\?t=\d+)?|assets\/ink-[-\w]{8}\.bin)$/
function watchRequests(page: Page, home: string) {
  const unexpected: string[] = [], fetched = new Set<string>()
  page.on('request', request => {
    const address = request.url().replace(/#.*/, ''), type = request.resourceType()
    if (!/^https?:/.test(address)) return
    if (type === 'fetch') fetched.add(address)
    if (!address.startsWith(home) || request.method() !== 'GET' || request.postData() ||
      type === 'fetch' && (!face.test(address.slice(home.length)) || fetched.size > 2 || 'range' in request.headers()) ||
      ['xhr', 'eventsource', 'ping'].includes(type) || address.includes('cut-letter=')) unexpected.push(request.url())
  })
  return unexpected
}

async function checkBand(packet: Locator) {
  await expect(packet).toHaveText('')
  const band = packet.locator('.paper-band')
  await expect(band).toBeVisible()
  const { width, height } = (await band.boundingBox())!
  expect(height).toBeGreaterThan(width)
}

async function sealLetter(page: Page, name = '') {
  const input = page.locator('input#sign'), seal = page.locator('#make'), mark = page.locator('#inside-mark')
  await expect(input).toHaveValue('')
  await expect(page.locator('canvas#stamp')).toBeVisible()
  // Only a name will be printed on the open sheet, and shows there beforehand.
  await expect(mark).toBeHidden()
  if (name) {
    await input.fill(name)
    await expect(mark).toBeVisible()
  }
  await expect(seal).toHaveText('盖印封信')
  await seal.click()
  await expect(page.locator('main')).toHaveAttribute('data-mode', 'preview', { timeout: 8000 })
  await checkBand(page.locator('.dispatch .packet'))
  await expect(page.locator('button.paper-seal:visible')).toHaveCount(0)
  const details = page.locator('details#picture-view')
  await expect(details).toHaveJSProperty('open', false)
  await expect(details.locator('summary')).toHaveText('查看成品图')
  const original = details.locator('#print img')
  await expect(original).toHaveJSProperty('naturalWidth', 1200)
  await expect(original).toBeHidden()
  return original
}

async function copyLetter(page: Page) {
  await page.locator('#copy-letter').click()
  await page.waitForFunction(() => typeof Reflect.get(window, 'copied') === 'string')
  const copied: string = await page.evaluate(() => Reflect.get(window, 'copied'))
  const url = new URL(copied)
  expect(url.hash).toMatch(/^#cut-letter=[A-Za-z0-9_-]+$/)
  expect(copied).toBe(new URL('./', page.url()).href + url.hash)
  return copied
}

async function sealed(root: Locator, words: string) {
  const seal = root.locator('button.paper-seal')
  await expect(seal).toBeVisible()
  await checkBand(root.locator('.waiting-letter .packet'))
  await expect(root.locator('img.letter-gift')).toHaveCount(0)
  expect(await root.innerHTML()).not.toContain(words)
  return seal
}

// Compare the coloured paper and its holes, independently of platform fonts.
async function pattern(image: Locator) {
  return image.evaluate((img: HTMLImageElement) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 96
    const c = canvas.getContext('2d')!
    const size = img.naturalWidth * .8
    c.drawImage(img, img.naturalWidth * .1, img.naturalWidth * .57, size, size, 0, 0, 96, 96)
    const { data } = c.getImageData(0, 0, 96, 96)
    let mask = ''
    for (let p = 0; p < data.length; p += 4) mask += Math.abs(data[p] - data[p + 1]) > 38 ? '1' : '0'
    return mask
  })
}

async function revealed(root: Locator, original: Locator) {
  const gift = root.locator('img.letter-gift')
  await expect(gift).toBeVisible({ timeout: 8000 })
  await expect(gift).toHaveJSProperty('naturalWidth', 1200)
  await expect(gift).toHaveAttribute('alt', (await original.getAttribute('alt'))!)
  const before = await pattern(original), after = await pattern(gift)
  expect(before).toContain('1')
  expect([...before].filter((pixel, i) => pixel !== after[i]).length).toBeLessThan(20)
  return gift
}

async function dragRight(page: Page, seal: Locator, mobile: boolean, distance = 160) {
  await seal.scrollIntoViewIfNeeded()
  const box = (await seal.boundingBox())!
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  if (!mobile) {
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + distance, y, { steps: 10 })
    await page.mouse.up()
    return
  }
  const touch = await page.context().newCDPSession(page)
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let i = 1; i <= 10; i++) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + i * distance / 10, y }] })
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await touch.detach()
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text: string) => { Reflect.set(window, 'copied', text) } },
    })
  })
})

test('a free cut opens by keyboard in preview and by dragging the seal on another device', async ({ page, recipient, isMobile }) => {
  await page.goto('./')
  await page.getByRole('button', { name: '就这一张' }).click()
  await page.locator('#note-refold').click()
  const board = page.locator('#board')
  await board.press('Enter')
  await expect(page.locator('#go')).toHaveText('剪下去')
  await board.press('Enter')
  await expect(page.locator('#go')).toHaveText('展开看看')
  await page.locator('#go').click()
  await page.locator('[data-shadow="2"]').click()
  await page.locator('#write').click()
  const home = new URL('./', page.url()).href
  const sending = watchRequests(page, home)
  const words = '给小禾，窗边的花开了。'
  const verse = '春风吹小院，花影落窗前'
  await page.locator('#edit-verse').click()
  await page.locator('#own-verse').click()
  await page.locator('#verse-text').fill(verse)
  await page.locator('#apply-verse').click()
  await page.locator('.table textarea').fill(words)
  const original = await sealLetter(page, '小满')
  await expect(original).toHaveAttribute('alt', '朱红窗花，宣纸上竖题' + verse + '，印章小满，窗影小猫，' + words)
  const source = (await original.getAttribute('src'))!
  const link = await copyLetter(page)
  await page.locator('#try-letter').click()
  const preview = page.locator('#letter-preview')
  const seal = await sealed(preview, words)
  await seal.press('Enter')
  await revealed(preview, original)
  await page.locator('#close-letter').click()
  await expect(preview).toBeHidden()
  await expect(original).toBeHidden()
  await expect(original).toHaveAttribute('src', source)
  await expect(original).toHaveJSProperty('naturalWidth', 1200)
  await expect(page.locator('a[download]:visible')).toHaveAttribute('href', source)
  await page.locator('#picture-view summary').click()
  await expect(original).toBeVisible()
  expect(sending).toEqual([])

  const receiving = watchRequests(recipient, home)
  await recipient.emulateMedia({ reducedMotion: 'no-preference' })
  await recipient.goto(link)
  const body = recipient.locator('body')
  const strip = await sealed(body, words)
  expect(await body.innerHTML()).not.toContain(verse)
  const band = body.locator('.waiting-letter .paper-band')
  const start = (await band.boundingBox())!.x
  await dragRight(recipient, strip, isMobile, 18)
  // It slides back to where it was.
  await expect.poll(async () => Math.abs((await band.boundingBox())!.x - start)).toBeLessThan(1)
  await expect(strip).toBeEnabled()
  await sealed(body, words)
  await dragRight(recipient, strip, isMobile)
  const image = await revealed(body, original)
  const download = recipient.locator('a[download]')
  await expect(download).toHaveAttribute('href', (await image.getAttribute('src'))!)
  const saving = recipient.waitForEvent('download')
  await download.click()
  expect((await saving).suggestedFilename()).toMatch(/\.png$/i)
  expect(receiving).toEqual([])
})

test('a tap opens a fixed green flower with reduced motion and no sender draft', async ({ page, recipient, isMobile }) => {
  await page.goto('./#cut')
  await page.locator('[data-paper="1"]').click()
  await page.locator('[data-site="2"]').click()
  await page.locator('[data-blade="3"]').click()
  await page.locator('[data-site="4"]').click()
  await page.locator('#open').click()
  await page.locator('#write').click()
  const words = '愿你常听见好消息。'
  const verse = await page.locator('#edit-verse').getAttribute('data-verse')
  await page.locator('.table textarea').fill(words)
  const original = await sealLetter(page)
  await expect(original).toHaveAttribute('alt', '青碧窗花，宣纸上竖题' + verse + '，' + words)
  const link = await copyLetter(page)
  const receiving = watchRequests(recipient, new URL('./', link).href)
  await recipient.emulateMedia({ reducedMotion: 'reduce' })
  await recipient.goto(link)
  const body = recipient.locator('body')
  const strip = await sealed(body, words)
  if (isMobile) await strip.tap()
  else await strip.click()
  await revealed(body, original)
  await expect(recipient.locator('a[download]')).toBeVisible()
  await recipient.getByRole('button', { name: '重新封好' }).click()
  await sealed(body, words)
  await expect(recipient.locator('a[download]')).toHaveCount(0)
  expect(receiving).toEqual([])
})

test('the seal signs the open letter, which then folds and is closed with the same print', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: '就这一张' }).click()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const words = '愿你的窗前，四季有花。'
  const greeting = page.locator('.writing textarea'), name = page.locator('#sign')
  await greeting.fill(words)
  await name.fill('小满')
  // What each part shows is written down in one go, so that even a part
  // shorter than a frame is recorded.
  const parts = await page.locator('main').evaluateHandle(main => {
    const seen: string[] = []
    const shown = (selector: string) => {
      const style = getComputedStyle(document.querySelector(selector)!)
      return style.visibility === 'visible' && document.querySelector<HTMLElement>(selector)!.offsetWidth ? +style.opacity : 0
    }
    new MutationObserver(() => {
      const phase = main.getAttribute('data-sealing')
      if (!phase) return
      const [open, closed] = [shown('#inside-mark'), shown('.dispatch .seal-print')]
      const now = [phase, document.querySelector('.sealing-note p')!.textContent, open, closed].join(' ')
      if (seen.at(-1) !== now) seen.push(now)
    }).observe(main, { attributeFilter: ['data-sealing', 'class'] })
    return seen
  })
  await page.locator('#make').click()
  const picture = page.locator('#print img')
  await expect(picture).toHaveAttribute('alt', /印章小满，窗影梅枝，愿你的窗前，四季有花。$/, { timeout: 12_000 })
  expect(await parts.jsonValue()).toEqual([
    'carve 刻一方印 0 0', 'ink 轻蘸朱泥 0 0', 'sign 落款 0 0', 'sign 落款 1 0', 'fold 折好 0 0', 'close 封信 0 0', 'close 封信 0 1',
  ])
  await expect(page.locator('.dispatch .seal-print')).toHaveCSS('opacity', '1')
  await expect(page.locator('.sealing-scene, .paper-fold')).toHaveCount(0)
  // Neither way to copy works, so the link has to stay on the page.
  await page.evaluate(() => {
    Object.defineProperty(navigator.clipboard, 'writeText', { value: () => Promise.reject(new Error('clipboard unavailable')) })
    document.execCommand = () => false
  })
  await page.locator('#copy-letter').click()
  const fallback = page.locator('#letter-address')
  await expect(fallback).toBeVisible()
  await expect(fallback).toHaveValue(/#cut-letter=/)
  // The signed sheet unfolds again, with its words and its name.
  await page.locator('#edit').click()
  await expect(page.locator('.paper-fold canvas')).toHaveCount(3)
  await expect(page.locator('.paper-fold')).toHaveCount(0)
  await expect(fallback).toHaveValue('')
  await expect(greeting).toHaveValue(words)
  await expect(name).toHaveValue('小满')
  await expect(page.locator('#inside-mark')).toHaveCSS('opacity', '0.3')
})

test('a broken letter link has no seal to tear or picture to download', async ({ page }) => {
  await page.goto('./#cut-letter=bad')
  await expect(page.getByText('这封信没有装完整')).toBeVisible()
  await expect(page.locator('.paper-seal, img.letter-gift, a[download]')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
  await page.getByRole('link', { name: '看看窗花' }).click()
  await expect(page.locator('.home-scene')).toBeVisible()
})

test('a letter without a name stays blank inside and is closed by a plum blossom', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: '就这一张' }).click()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('.writing textarea').fill('春日见')
  await page.locator('.writing textarea').blur()
  await faceArrived(page)
  await page.waitForTimeout(2000)
  const [phases, signed, ms] = await page.evaluate(async () => {
    const main = document.querySelector('main')!, phases: string[] = []
    let signed = false
    new MutationObserver(() => {
      const phase = main.dataset.sealing
      if (phase && phase !== phases.at(-1)) phases.push(phase)
      signed ||= main.classList.contains('signed')
    }).observe(main, { attributeFilter: ['data-sealing', 'class'] })
    const start = performance.now()
    document.querySelector<HTMLElement>('#make')!.click()
    while (main.dataset.mode !== 'preview' || main.dataset.sealing) await new Promise(requestAnimationFrame)
    return [phases, signed, performance.now() - start] as const
  })
  expect(phases).toEqual(['carve', 'ink', 'fold', 'close'])
  expect(signed).toBe(false)
  // 4.34 s, 0.7 s less than with a name.
  expect(ms).toBeGreaterThan(4200)
  await expect(page.locator('.dispatch .seal-print')).toHaveCSS('opacity', '1')
  await expect(page.locator('#print img')).not.toHaveAttribute('alt', /印章/)
})

// A print on white paper, without regard to its size.
const print = (page: Page, selector: string) => page.locator(selector).evaluate((canvas: HTMLCanvasElement) => {
  const small = document.createElement('canvas')
  small.width = small.height = 50
  const c = small.getContext('2d')!
  c.fillStyle = '#fff'
  c.fillRect(0, 0, 50, 50)
  c.imageSmoothingQuality = 'high'
  c.drawImage(canvas, 0, 0, 50, 50)
  return [...c.getImageData(0, 0, 50, 50).data]
})
const apart = (one: number[], two: number[]) => one.reduce((sum, v, i) => sum + Math.abs(v - two[i]), 0) / one.length

test('the faint seal on the sheet, the small one beside the name and the one outside are one print', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: '就这一张' }).click()
  await page.locator('.writing textarea').fill('春日见')
  await faceArrived(page)
  let last = await print(page, '#stamp')
  for (const name of ['小满', '欧阳小满', 'Grandma 外婆']) {
    await page.locator('#sign').fill(name)
    const [inside, small, outside] = await Promise.all(['#inside-mark', '#stamp', '.dispatch .seal-print'].map(s => print(page, s)))
    expect(apart(inside, small)).toBeLessThan(3)
    expect(apart(outside, small)).toBeLessThan(3)
    expect(apart(last, small)).toBeGreaterThan(9)
    last = small
  }
  // A tap on the small seal is a tap on the name.
  await page.locator('.writing textarea').focus()
  const { x, y, width, height } = (await page.locator('#stamp').boundingBox())!
  await page.mouse.click(x + width / 2, y + height / 2)
  await expect(page.locator('#sign')).toBeFocused()
})

test('a line that just fits stays whole, as in every other browser', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const heights: number[] = []
  // A short line, a full one of thirteen characters, and one too many.
  for (const text of ['新年好。', '外婆，今年不能回家过年了。', '外婆，今年又不能回家过年了。']) {
    await page.goto('about:blank')
    await page.goto('./' + encodeLetter({ ...letter, text }))
    await faceArrived(page)
    await page.locator('.paper-seal').click()
    const gift = page.locator('.letter-gift')
    await expect(gift).toBeVisible()
    heights.push(await gift.evaluate((image: HTMLImageElement) => image.naturalHeight))
  }
  expect(heights[1]).toBe(heights[0])
  expect(heights[2]).toBeGreaterThan(heights[0])
})
