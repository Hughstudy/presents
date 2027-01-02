import { expect, test, type Locator, type Page } from '@playwright/test'

const draft = (page: Page) => page.evaluate(() => localStorage.getItem('suisui:cut-free:v1'))
const home = (page: Page) => page.locator('.home-scene')
const flower = (page: Page) => home(page).locator('.xuan-paper canvas')
const sheet = (page: Page) => page.locator('.table > canvas:not([id])')
const choose = (page: Page) => home(page).getByRole('button', { name: '就这一张' })
const start = (page: Page) => home(page).getByRole('button', { name: '开始随心剪' })

// Compare the holes in the paper independently of the lighting and canvas resolution.
async function pattern(canvas: Locator) {
  return canvas.evaluate((sheet: HTMLCanvasElement) => {
    const scaled = document.createElement('canvas')
    scaled.width = scaled.height = 80
    const c = scaled.getContext('2d')!
    c.drawImage(sheet, 0, 0, 80, 80)
    const { data } = c.getImageData(0, 0, 80, 80)
    let mask = ''
    for (let i = 3; i < data.length; i += 4) mask += data[i] > 128 ? '1' : '0'
    return mask
  })
}

// On the 80 × 80 mask the folded triangle leaves this corner entirely bare.
const coversLowerLeft = (mask: string) => [...mask].some((pixel, i) =>
  pixel === '1' && i % 80 < 30 && i >= 50 * 80)

async function expectBlankTriangle(page: Page) {
  await expect(page).toHaveURL(/#cut-free$/)
  await expect(page.locator('#board')).toBeVisible({ timeout: 8000 })
  await expect(page.locator('#go')).toBeDisabled()
  await expect(page.locator('#undo')).toBeDisabled()
  await expect(page.locator('[data-paper="0"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#waiting g')).toHaveCount(0)
  const triangle = await pattern(sheet(page))
  expect(coversLowerLeft(triangle)).toBe(false)
  expect(triangle.replaceAll('0', '').length).toBeGreaterThan(1500)
  expect(await draft(page)).toBeNull()
}

test('an edge tap folds a fresh sheet, and the direct route restores the same blank triangle', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('./')
  await expect(home(page).locator('.xuan-paper')).toHaveCount(1)
  await expect(flower(page)).toBeVisible()
  expect(coversLowerLeft(await pattern(flower(page)))).toBe(true)
  const startTime = await page.evaluate(() => performance.timeOrigin)
  const box = (await home(page).boundingBox())!
  const x = box.x + 12, y = box.y + box.height / 2
  if (isMobile) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
  await expect(page.locator('#skip')).toBeVisible()
  await expect(page.locator('#board')).toBeHidden()
  await expectBlankTriangle(page)
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(startTime)
  const blank = await pattern(sheet(page))
  await page.goBack()
  await expect(home(page)).toBeVisible()
  await page.goForward()
  await expectBlankTriangle(page)
  expect(await pattern(sheet(page))).toBe(blank)
})

test('enlarged text leaves the sheet as it is, and the line below it whole', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only phones enlarge the text of a page')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const size of [{ width: 320, height: 568 }, { width: 390, height: 664 }]) {
    await page.setViewportSize(size)
    await page.goto('./')
    await expect(page.locator('.use-flower')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    // Everything that is written on the sheet, as seen from its flower.
    const places = () => page.locator('.xuan-paper :is(h1 span, .use-flower span, .use-flower small)').evaluateAll(list => {
      const { x, y } = document.querySelector('.xuan-paper canvas')!.getBoundingClientRect()
      return list.flatMap(part => { const { left, top, right, bottom } = part.getBoundingClientRect(); return [left - x, top - y, right - x, bottom - y] })
    })
    const before = await places()
    expect(before.length).toBe(16)
    for (const percent of [125, 150]) {
      // Android WeChat enlarges text in this way.
      await page.evaluate(percent => document.documentElement.style.setProperty('-webkit-text-size-adjust', percent + '%'), percent)
      await expect.poll(async () => Math.max(...(await places()).map((v, i) => Math.abs(v - before[i]))), `${size.width} px, text ${percent} %`).toBeLessThan(3)
      const line = await page.locator('.start-cut').evaluate(line => Array.from(line.children, part => part.getBoundingClientRect()).every(b => b.left >= 0 && b.right <= innerWidth))
      expect(line, `${size.width} px, text ${percent} %`).toBe(true)
    }
  }
})

test('the flower itself also starts a fresh sheet and its folding animation can be skipped', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('./')
  await expect(flower(page)).toBeVisible()
  // Hit the artwork itself, through the full-page button that covers it.
  const box = (await flower(page).boundingBox())!
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  if (isMobile) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
  await page.locator('#skip').click()
  await expectBlankTriangle(page)
  await page.reload()
  expect(await page.locator('main[data-mode]').getAttribute('data-mode')).toBe('cut')
  await expect(page.locator('#skip')).toBeHidden()
  await expectBlankTriangle(page)
})

test('choosing the displayed flower goes straight to a note and the maker can still add a cut', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('./')
  await expect(choose(page)).toBeVisible()
  const chosen = await pattern(flower(page))
  expect(coversLowerLeft(chosen)).toBe(true)
  if (isMobile) await choose(page).tap()
  else await choose(page).press('Enter')
  await expect(page).toHaveURL(/#cut-free$/)
  await expect(page.locator('.writing textarea')).toBeVisible()
  await expect(page.locator('#board')).toBeHidden()
  expect(await pattern(sheet(page))).toBe(chosen)
  await page.locator('#back').click()
  await expect(page.locator('#refold')).toBeVisible()
  expect(await pattern(sheet(page))).toBe(chosen)
  await page.locator('#refold').click()
  await page.locator('#skip').click()
  const board = page.locator('#board')
  await expect(board).toBeVisible()
  const folded = await pattern(sheet(page))
  expect(coversLowerLeft(folded)).toBe(false)
  const [base] = JSON.parse((await draft(page))!).steps
  await board.press('Enter')
  await expect(page.locator('#go')).toHaveText('剪下去')
  await board.press('Enter')
  await expect(page.locator('#go')).toHaveText('展开看看')
  await expect(page.locator('#go')).toBeEnabled()
  const { steps } = JSON.parse((await draft(page))!)
  expect(steps).toHaveLength(2)
  expect(steps[0]).toEqual(base)
  expect(steps[1].cuts[0].slice(1, 3)).toEqual([130, 50])
  expect(await pattern(sheet(page))).not.toBe(folded)
  await page.locator('#go').click()
  await page.locator('#skip').click()
  await expect(page.locator('#refold')).toBeVisible()
  const edited = await pattern(sheet(page))
  expect(coversLowerLeft(edited)).toBe(true)
  expect(edited.replaceAll('0', '').length).toBeLessThan(chosen.replaceAll('0', '').length)
})

test('a desk that got lost on the way brings the same flower on another try', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  // WeChat adds something like the first part to an address. The second is not ours to remove.
  const query = '?from=singlemessage&again=2027'
  await page.goto('./' + query)
  const chosen = await pattern(flower(page))
  const verse = (await home(page).locator('.xuan-paper h1 span').allTextContents()).join('，')
  const desk = /\/cut-free[-\w]*\.js/
  await page.route(desk, route => route.abort('connectionreset'))
  await choose(page).click()
  await expect(page.getByText('网络不稳，页面没能打开。')).toBeVisible()
  await expect(page.locator('.paper-flight canvas')).toBeVisible()
  await page.unroute(desk)
  await page.getByRole('button', { name: '再试一次' }).click()
  await expect(page.locator('.writing #edit-verse')).toHaveAttribute('data-verse', verse)
  expect(await pattern(sheet(page))).toBe(chosen)
  expect(new URL(page.url()).search).toBe(query)
  // Back and Forward then work as they do without the detour.
  const field = page.locator('.writing textarea')
  await field.fill('外婆，新年好！')
  await page.goBack()
  await expect(choose(page)).toBeVisible()
  await expect(page.getByRole('link', { name: '继续上次' })).toBeVisible()
  expect(new URL(page.url()).search).toBe(query)
  await page.goForward()
  await expect(field).toHaveValue('外婆，新年好！')
  expect(new URL(page.url()).search).toBe(query)
})

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('keyboard entry bypasses the folding animation and opens a blank sheet', async ({ page }) => {
    await page.goto('./')
    const turns = await page.evaluateHandle(() => {
      const seen: string[] = []
      new MutationObserver(() => {
        if (document.querySelector('main[data-mode=turn], .paper-flight')) seen.push('motion')
      }).observe(document.body, { subtree: true, childList: true, attributeFilter: ['data-mode'] })
      return seen
    })
    await start(page).press('Enter')
    await expectBlankTriangle(page)
    expect(await turns.jsonValue()).toEqual([])
  })

  test('folding straight from the note keeps the greeting with its flower', async ({ page }) => {
    await page.goto('./')
    const chosen = await pattern(flower(page))
    const title = home(page).locator('.xuan-paper h1 span')
    await expect(title).toHaveText([/^.{5}$/u, /^.{5}$/u])
    const original = (await title.allTextContents()).join('，')
    await choose(page).click()
    const verse = page.locator('.writing #edit-verse')
    await expect(verse).toHaveAttribute('data-verse', original)
    await page.locator('.table textarea').fill('一剪春风，寄给你。')
    await page.locator('#sign').fill('小满')
    await page.locator('#note-refold').click()
    await expect(page.locator('#board')).toBeVisible()
    await page.locator('#go').click()
    expect(await pattern(sheet(page))).toBe(chosen)
    await page.locator('#write').click()
    await expect(page.locator('.table textarea')).toHaveValue('一剪春风，寄给你。')
    await expect(verse).toHaveAttribute('data-verse', original)
    await expect(page.locator('#sign')).toHaveValue('小满')
  })

  test('the PNG prints the chosen or edited verse upright and only prints a seal for a name', async ({ page }) => {
    await page.goto('./')
    const title = home(page).locator('.xuan-paper h1 span')
    await expect(title).toHaveCount(2)
    const original = (await title.allTextContents()).join('，')
    await choose(page).click()
    const preview = page.locator('#print img')
    const paper = page.locator('.table')
    const message = paper.locator('.writing textarea'), name = page.locator('input#sign')
    await expect(paper.locator('canvas#stationery')).toBeVisible()
    await expect(sheet(page)).toBeVisible()
    await message.fill('新年好')
    await page.locator('#make').click()
    await expect(preview).toHaveJSProperty('naturalWidth', 1200)
    await expect(preview).toHaveAttribute('alt', '朱红窗花，宣纸上竖题' + original + '，窗影梅枝，新年好')
    const height = () => preview.evaluate((img: HTMLImageElement) => img.naturalHeight)
    const short = await height()
    await page.locator('#edit').click()
    const edit = page.locator('.writing #edit-verse')
    await expect(edit).toHaveAttribute('data-verse', original)
    await edit.click()
    await page.locator('#own-verse').click()
    const input = page.locator('#verse-text')
    await expect(input).toHaveValue(original)
    const custom = ['春风拂过小院门', '明月照来一纸花']
    await input.fill(custom.join(''))
    await page.locator('#apply-verse').click()
    await expect(edit).toHaveAttribute('data-verse', custom.join('，'))
    await page.reload()
    await page.locator('#write').click()
    await expect(edit).toHaveAttribute('data-verse', custom.join('，'))

    // The live stationery also draws text. Inspect only the canvas encoded as the PNG.
    const drawing = await page.evaluateHandle(() => {
      type Mark = { text: string, font: string, x: number, y: number }
      const sheets = new WeakMap<HTMLCanvasElement, Mark[]>()
      const last = { marks: [] as Mark[] }
      const marksOf = (canvas: HTMLCanvasElement) => sheets.get(canvas) ?? sheets.set(canvas, []).get(canvas)!
      const draw = CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...args) {
        const p = new DOMPoint(x, y).matrixTransform(this.getTransform())
        marksOf(this.canvas).push({ text, font: this.font, x: p.x, y: p.y })
        draw.call(this, text, x, y, ...args)
      }
      // The seal is printed on its own first, and then set on the sheet as a whole.
      const lay = CanvasRenderingContext2D.prototype.drawImage
      CanvasRenderingContext2D.prototype.drawImage = function (...args: unknown[]) {
        const [from, x, y, w, h] = args as [HTMLCanvasElement, number, number, number, number]
        if (args.length === 5 && this.canvas.width === 1200) for (const mark of sheets.get(from) ?? []) {
          const p = new DOMPoint(x + mark.x / from.width * w, y + mark.y / from.height * h).matrixTransform(this.getTransform())
          marksOf(this.canvas).push({ ...mark, x: p.x, y: p.y })
        }
        Reflect.apply(lay, this, args)
      }
      const encode = HTMLCanvasElement.prototype.toBlob
      HTMLCanvasElement.prototype.toBlob = function (...args) {
        if (this.width === 1200) last.marks = sheets.get(this) ?? []
        encode.apply(this, args)
      }
      return last
    })
    const words = '春'.repeat(75) + '\n又一年。'
    const sign = '叶小满'
    await message.fill(words)
    await name.fill(sign)
    await expect(page.locator('canvas#stamp')).toBeVisible()
    await expect(name).toBeFocused()
    await page.locator('#make').click()
    await expect(preview).toHaveJSProperty('naturalWidth', 1200)
    const signedHeight = await height()
    expect(signedHeight).toBeGreaterThan(short)
    const { marks } = await drawing.jsonValue()
    const verse = marks.filter(m => /\bBrush\b/i.test(m.font))
    const columns = [...new Set(verse.map(m => m.x))].sort((a, b) => b - a)
    expect(columns.map(x => verse.filter(m => m.x === x).sort((a, b) => a.y - b.y)
      .map(m => m.text).join(''))).toEqual(custom)
    expect(verse).toHaveLength(14)

    const ink = marks.filter(m => /\bInk\b/i.test(m.font) && !/Brush/i.test(m.font))
    const seal = ink.filter(m => /^[叶小满]+$/.test(m.text))
    expect(seal).toHaveLength(3)
    expect(seal.sort((a, b) => b.x - a.x || a.y - b.y).map(m => m.text).join('')).toBe(sign)
    const lines = ink.filter(m => !seal.includes(m))
    expect(lines.map(m => m.text).join('')).toBe(words.replaceAll('\n', ''))
    expect(new Set(lines.map(m => m.x)).size).toBe(1)
    expect(Math.max(...seal.map(m => m.y))).toBeLessThan(Math.min(...lines.map(m => m.y)))

    // Sample the same patch of paper in both encoded images, away from the red flower.
    const redPixels = () => preview.evaluate((img: HTMLImageElement, seal) => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 64
      const c = canvas.getContext('2d')!
      const x = seal.reduce((sum, m) => sum + m.x, 0) / seal.length
      const y = seal.reduce((sum, m) => sum + m.y, 0) / seal.length
      const r = img.naturalWidth * .07
      c.drawImage(img, x - r, y - r, 2 * r, 2 * r, 0, 0, 64, 64)
      const { data } = c.getImageData(0, 0, 64, 64)
      let count = 0
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] > 100 && data[i] > 1.6 * Math.max(data[i + 1], data[i + 2])) count++
      }
      return count
    }, seal)
    expect(await redPixels()).toBeGreaterThan(400)
    await page.locator('#edit').click()
    const longName = '北院小满'.repeat(5)
    await expect(message).toHaveValue(words)
    await expect(name).toHaveValue(sign)
    await name.fill(longName)
    await page.locator('#make').click()
    await expect(preview).toHaveJSProperty('naturalWidth', 1200)
    const groups = (await drawing.jsonValue()).marks.filter(m =>
      /\bInk\b/i.test(m.font) && !/Brush/i.test(m.font) && /^[北院小满]+$/.test(m.text))
    expect(groups.map(m => m.text).join('')).toBe(longName)
    expect(groups.every(m => m.text.length <= 5)).toBe(true)
    expect(await height()).toBe(signedHeight)
    await page.locator('#edit').click()
    await name.fill('')
    await page.locator('#make').click()
    await expect(preview).toHaveJSProperty('naturalWidth', 1200)
    await expect(preview).not.toHaveAttribute('alt', /印章/)
    expect(await height()).toBe(signedHeight)
    expect(await redPixels()).toBeLessThan(10)
  })

  test('the single paper, flower and both actions fit small screens', async ({ page }) => {
    await page.goto('./')
    await expect(home(page).locator('.xuan-paper')).toHaveCount(1)
    for (const [width, height] of [[320, 568], [390, 664], [844, 390], [1280, 800]]) {
      await page.setViewportSize({ width, height })
      await expect(flower(page)).toBeInViewport({ ratio: 1 })
      await expect(choose(page)).toBeInViewport({ ratio: 1 })
      for (const percent of ['100%', '130%', '200%']) {
        await page.evaluate(size => { document.documentElement.style.fontSize = size }, percent)
        for (const button of [start(page), choose(page)]) {
          const box = (await button.boundingBox())!
          expect(box.width).toBeGreaterThanOrEqual(44)
          expect(box.height).toBeGreaterThanOrEqual(44)
          expect(box.x).toBeGreaterThanOrEqual(0)
          expect(box.x + box.width).toBeLessThanOrEqual(width)
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      }
      await page.evaluate(() => { document.documentElement.style.fontSize = '' })
    }
  })

  test('a saved greeting can be continued from home, and replacing it requires confirmation', async ({ page }) => {
    await page.goto('./')
    const resume = page.getByRole('link', { name: '继续上次' })
    await expect(choose(page)).toBeVisible()
    await expect(resume).toHaveCount(0)
    const original = await pattern(flower(page))
    await choose(page).click()
    await page.locator('.writing textarea').fill('愿你的窗前，四季有花。')
    await page.locator('#sign').fill('小满')
    await page.locator('#make').click()
    await expect(page.locator('#print img')).toHaveAttribute('alt', /印章小满，窗影梅枝，愿你的窗前，四季有花。$/)
    const saved = await draft(page)
    expect(saved).toContain('愿你的窗前，四季有花。')
    const backHome = page.getByRole('link', { name: '岁岁有你 首页' })
    await backHome.click()
    await expect(resume).toBeVisible()

    const prompts: string[] = []
    let replace = false
    page.on('dialog', dialog => {
      prompts.push(dialog.type())
      return replace ? dialog.accept() : dialog.dismiss()
    })
    // Neither home action may silently replace a gift.
    for (const action of [choose(page), start(page)]) {
      await action.press('Enter')
      await expect(resume).toBeVisible()
      expect(await draft(page)).toBe(saved)
    }
    expect(prompts).toEqual(['confirm', 'confirm'])
    await resume.click()
    await expect(page.locator('#refold')).toBeVisible()
    expect(await draft(page)).toBe(saved)
    expect(await pattern(sheet(page))).toBe(original)
    await page.locator('#write').click()
    await expect(page.locator('.writing textarea')).toHaveValue('愿你的窗前，四季有花。')
    await expect(page.locator('#sign')).toHaveValue('小满')
    await backHome.click()
    replace = true
    await start(page).press('Enter')
    await expectBlankTriangle(page)
    expect(prompts).toEqual(['confirm', 'confirm', 'confirm'])
  })
})
