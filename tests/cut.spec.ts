import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

test.use({ reducedMotion: 'reduce' })

async function enter(page: Page, mobile: boolean) {
  if (mobile) await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./')
  const tab = page.getByRole('link', { name: '剪窗花' })
  await expect(tab).toHaveAttribute('href', '#cut')
  if (mobile) await tab.tap()
  else await tab.press('Enter')
  await expect(tab).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('[data-site]')).toHaveCount(6)
  return async (selector: string) => {
    const button = page.locator(selector)
    if (mobile) await button.tap()
    else await button.press('Enter')
  }
}

test('the small home tab keeps its own route, touch space and Back/Forward history', async ({ page, isMobile }) => {
  await enter(page, isMobile)
  for (const percent of ['100%', '130%', '200%']) {
    await page.evaluate(size => { document.documentElement.style.fontSize = size }, percent)
    const bounds = await page.evaluate(() => {
      const boxes = Array.from(document.querySelectorAll('a,button'), b => b.getBoundingClientRect()).filter(b => b.width)
      return boxes.every(b => b.width >= 44 && b.height >= 44 && b.left >= 0 && b.right <= innerWidth) &&
        document.documentElement.scrollWidth <= innerWidth
    })
    expect(bounds).toBe(true)
  }
  await page.goBack()
  await expect(page.locator('main.home')).toBeVisible()
  expect(await page.evaluate(() => performance.getEntriesByType('resource').some(r => /\/cut[.-]/.test(r.name)))).toBe(false)
  await page.goForward()
  await expect(page.locator('#open')).toBeDisabled()
  await page.getByRole('link', { name: '岁岁有你 首页' }).click()
  await expect(page.locator('main.home')).toBeVisible()
})

test('recut, restore, undo and refold keep the actual holes through a full turn or a skip', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const play = await enter(page, isMobile)
  const first = '[data-site="0"]'
  await play(first)
  await expect(page.locator(first)).toHaveAccessibleName(/花瓣，还原/)
  await play('[data-blade="2"]')
  await expect(page.locator(first)).toHaveAccessibleName(/花瓣，换成月牙/)
  await play(first)
  await expect(page.locator(first)).toHaveAccessibleName(/月牙，还原/)
  await play(first)
  await expect(page.locator('#open')).toBeDisabled()
  await play('#undo')
  await play('[data-blade="3"]')
  await play('[data-site="4"]')
  await play('#clear')
  await expect(page.locator('#open')).toBeDisabled()
  await play('#undo')
  await play('#open')
  await expect(page.locator('#skip')).toBeVisible()
  await expect(page.locator('#refold')).toBeVisible({ timeout: 8000 })
  await expect(page.locator('#hint')).toContainText('8 个花孔')
  const sheet = () => page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL())
  const full = await sheet()
  await play('#refold')
  await play('#skip')
  await expect(page.locator(first)).toHaveAccessibleName(/月牙，换成菱形/)
  await play('#open')
  await play('#motion')
  await expect(page.locator('#refold')).toBeVisible()
  expect(await sheet() === full).toBe(true)
  await play('#refold')
  await play('#open')
  expect(await sheet() === full).toBe(true)
})

test('two cuts with identical words give different offline PNGs, with all 80 characters in bounds', async ({ page, isMobile }) => {
  const play = await enter(page, isMobile)
  const before = await page.context().storageState()
  const network: string[] = []
  page.on('request', r => { if (/^https?:/.test(r.url())) network.push(r.url()) })
  await page.context().setOffline(true)
  const drawing = await page.evaluateHandle(() => {
    const lines: string[] = []
    const draw = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...other) {
      if (this.canvas.width === 1200) {
        const m = this.measureText(text), t = this.getTransform()
        if ((x - m.actualBoundingBoxLeft) * t.a >= 0 && (x + m.actualBoundingBoxRight) * t.a <= 1200 &&
            y >= m.actualBoundingBoxAscent && (y + m.actualBoundingBoxDescent) * t.d <= this.canvas.height) lines.push(text)
      }
      draw.call(this, text, x, y, ...other)
    }
    return lines
  })
  const tail = '\n给你\n🥟👩🏽‍🎨\n好好过年'
  const words = '春'.repeat(80 - Array.from(tail).length) + tail
  const field = page.locator('textarea')
  await play('[data-site="5"]')
  await play('#open')
  await play('#write')
  await field.fill(words + '长')
  await expect(page.locator('#make')).toBeDisabled()
  await field.fill(words)

  async function save() {
    await play('#make')
    const preview = page.locator('#print img')
    await expect(preview).toHaveJSProperty('naturalWidth', 1200)
    await expect(page.locator('[download]')).toHaveAttribute('href', (await preview.getAttribute('src'))!)
    const pending = page.waitForEvent('download')
    await play('[download]')
    const bytes = await readFile(await (await pending).path())
    expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    expect(bytes.readUInt32BE(16)).toBe(1200)
    return bytes
  }
  const one = await save()
  expect((await drawing.jsonValue()).join('')).toBe(words.replaceAll('\n', ''))
  await play('#edit')
  await play('#back')
  await play('#refold')
  await play('[data-site="3"]')
  await play('#open')
  await expect(page.locator('#hint')).toContainText('4 个花孔、8 处花边')
  await play('#write')
  await expect(field).toHaveValue(words)
  expect((await save()).equals(one)).toBe(false)
  expect(network).toEqual([])
  expect(await page.context().storageState()).toEqual(before)
  expect(await page.evaluate(() => [location.hash, sessionStorage.length])).toEqual(['#cut', 0])
  page.once('dialog', d => d.dismiss())
  await play('#again')
  await expect(page.locator('#print img')).toBeVisible()
  page.once('dialog', d => d.accept())
  await play('#again')
  await expect(page.locator('#open')).toBeDisabled()
  await expect(page.locator('#undo')).toBeDisabled()
  await expect(field).toHaveValue('')
})

test('a failed or stale export and cancelled file share keep the draft available', async ({ page, isMobile }) => {
  const play = await enter(page, isMobile)
  const shares = await page.evaluateHandle(() => {
    const encode = HTMLCanvasElement.prototype.toBlob
    let attempt = 0
    HTMLCanvasElement.prototype.toBlob = function (done, ...args) {
      if (++attempt === 1) return done(null)
      if (attempt === 2) {
        window.addEventListener('release', () => done(new Blob(['stale'])), { once: true })
        return
      }
      encode.call(this, done, ...args)
    }
    const files: string[][] = []
    Object.defineProperties(navigator, {
      canShare: { value: (data: ShareData) => data.files?.length === 1 },
      share: { value: async (data: ShareData) => {
        files.push([...Object.keys(data), data.files![0].type])
        throw new DOMException('test', files.length === 1 ? 'AbortError' : 'NotAllowedError')
      } },
    })
    return files
  })
  await play('[data-paper="1"]')
  await play('[data-site="2"]')
  await play('#open')
  await play('#write')
  await expect(page.locator('#make')).toBeDisabled()
  await play('#pick')
  await play('#lines button:first-child')
  await play('#make')
  await expect(page.locator('#status')).toContainText('请重试')
  await play('#make')
  const words = '沿窗外的光，想起你。'
  await page.locator('textarea').fill(words)
  await page.evaluate(() => window.dispatchEvent(new Event('release')))
  await expect(page.locator('[download]')).not.toHaveAttribute('href')
  await play('#make')
  await expect(page.locator('#print img')).toHaveAttribute('alt', '青碧窗花，' + words)
  await play('#share')
  await expect(page.locator('#share-status')).toBeEmpty()
  await play('#share')
  await expect(page.locator('#share-status')).toContainText('请保存图片')
  expect(await shares.jsonValue()).toEqual([['files', 'image/png'], ['files', 'image/png']])
  await play('#edit')
  await expect(page.locator('textarea')).toHaveValue(words)
  await expect(page.locator('#print img')).toHaveCount(0)
  await expect(page.locator('[download]')).not.toHaveAttribute('href')
})
