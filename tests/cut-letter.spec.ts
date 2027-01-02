import { expect, test as base, type Locator, type Page } from '@playwright/test'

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
  const fold = page.locator('#fold-letter')
  await expect(fold).toHaveText('折起信纸')
  await expect(fold).toBeEnabled()
  await expect(page.locator('#sign')).toBeHidden()
  await expect(page.locator('#stamp')).toBeHidden()
  await fold.click()
  await expect(page.locator('main')).toHaveAttribute('data-mode', 'sign')
  await expect(page.locator('.writing')).toBeHidden()
  await expect(page.locator('canvas#stamp')).toBeVisible()
  await checkBand(page.locator('.dispatch .packet'))
  const input = page.locator('input#sign')
  await expect(input).toBeVisible()
  await expect(input).toHaveValue('')
  if (name) await input.fill(name)
  const seal = page.locator('#make')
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

test('the same letter folds, reopens for corrections and seals by carving, inking and pressing the stamp', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: '就这一张' }).click()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const words = '愿你的窗前，四季有花。'
  const greeting = page.locator('.writing textarea')
  await greeting.fill(words)
  await page.locator('#fold-letter').click()
  await expect(page.locator('.paper-fold canvas')).toHaveCount(3)
  await expect(page.locator('.paper-fold')).toHaveCount(0)
  await page.locator('#sign').fill('小满')
  await page.locator('#unfold-letter').click()
  await expect(page.locator('.paper-fold canvas')).toHaveCount(3)
  await expect(page.locator('.paper-fold')).toHaveCount(0)
  await expect(greeting).toHaveValue(words)
  await page.locator('#fold-letter').click()
  await expect(page.locator('.paper-fold')).toHaveCount(0)
  await expect(page.locator('#sign')).toHaveValue('小满')
  // Observe transitions before pressing so even stages shorter than a frame are recorded.
  const stages = await page.locator('main').evaluateHandle(main => {
    const seen = new Set<string>()
    const observer = new MutationObserver(records => {
      for (const record of records) if (record.oldValue) seen.add(record.oldValue)
      const current = main.getAttribute('data-sealing')
      if (current) seen.add(current)
    })
    observer.observe(main, { attributeFilter: ['data-sealing'], attributeOldValue: true })
    return () => {
      observer.disconnect()
      return [...seen]
    }
  })
  await page.locator('#press-seal').click()
  await expect(page.locator('#print img')).toHaveAttribute('alt', /印章小满，窗影梅枝，愿你的窗前，四季有花。$/, { timeout: 8000 })
  const steps = ['carve', 'ink', 'press']
  expect((await stages.evaluate(read => read())).filter(stage => steps.includes(stage))).toEqual(steps)
  // Neither way to copy works, so the link has to stay on the page.
  await page.evaluate(() => {
    Object.defineProperty(navigator.clipboard, 'writeText', { value: () => Promise.reject(new Error('clipboard unavailable')) })
    document.execCommand = () => false
  })
  await page.locator('#copy-letter').click()
  const fallback = page.locator('#letter-address')
  await expect(fallback).toBeVisible()
  await expect(fallback).toHaveValue(/#cut-letter=/)
  await page.locator('#edit').click()
  await expect(fallback).toHaveValue('')
  await expect(greeting).toHaveValue(words)
})

test('a broken letter link has no seal to tear or picture to download', async ({ page }) => {
  await page.goto('./#cut-letter=bad')
  await expect(page.getByText('这封信没有装完整')).toBeVisible()
  await expect(page.locator('.paper-seal, img.letter-gift, a[download]')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
  await page.getByRole('link', { name: '看看窗花' }).click()
  await expect(page.locator('.home-scene')).toBeVisible()
})

test('the signing preview stays beside the name and the paper stays blank until stamping', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: '就这一张' }).click()
  await page.locator('.writing textarea').fill('春日见')
  await page.locator('#fold-letter').click()
  await page.locator('#sign').fill('小满')
  await expect(page.locator('.signature-line #stamp')).toBeVisible()
  const mark = page.locator('.dispatch .seal-print')
  await expect(mark).toHaveCSS('opacity', '0')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('#make').click()
  await expect(page.locator('.sealing-scene')).toBeVisible()
  await expect(mark).toHaveCSS('opacity', '0')
  await page.locator('#make').click()
  await expect(page.locator('.sealing-scene')).toHaveCount(0)
  await expect(mark).toHaveCSS('opacity', '1')
  await expect(page.locator('#print img')).toHaveAttribute('alt', /印章小满，窗影梅枝，春日见$/)
})
