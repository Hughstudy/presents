import { expect, test, type Page } from '@playwright/test'
import { encodeLetter } from '../gift/cut-letter.js'
import { faceArrived, flower, letter } from './cut-tools.ts'

// What a letter is made of and lies on: the paper, the ink, the desk and the light on it.
const { text, verse, name } = letter
const address = (shadow = 0, paper = 0) => './' + encodeLetter({ ...letter, paper, shadow })

// The first screen of the desk in 20 by 30 fields, as the strength of its red.
const fields = (page: Page) => page.locator('.desk.lit canvas').evaluate((canvas: HTMLCanvasElement) => {
  const small = document.createElement('canvas'), c = small.getContext('2d')!
  small.width = 20
  small.height = 30
  c.drawImage(canvas, 0, 0, canvas.width, canvas.width * innerHeight / innerWidth, 0, 0, 20, 30)
  return [...c.getImageData(0, 0, 20, 30).data].filter((_, i) => i % 4 === 0)
})
const darker = (one: number[], two: number[]) => one.filter((red, i) => two[i] - red > 4).length

test('the chosen shadow falls on the desk of the writer and of the reader', async ({ page, browser }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const plain = async (path: string) => {
    await page.goto('./')
    await page.goto(path)
    await expect(page.locator('.paper-seal')).toBeVisible()
    return fields(page)
  }
  // A letter of the other kind has the same window, but nothing stands outside.
  const empty = await plain('./' + encodeLetter({ kind: 'fixed', paper: 0, cuts: [0, 1, 2, 0, 0, 0], text, name, verse }))
  const read: number[][] = []
  for (const shadow of [0, 1, 2]) {
    read.push(await plain(address(shadow)))
    expect(darker(read[shadow], empty)).toBeGreaterThan(12)
    expect(darker(empty, read[shadow])).toBe(0)
  }
  // Each has a shape of its own.
  for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) expect(darker(read[a], read[b])).toBeGreaterThan(8)

  for (const shadow of [0, 2]) {
    const writer = await browser.newPage({ viewport: page.viewportSize(), reducedMotion: 'reduce' })
    await flower(writer, { shadow })
    await writer.locator('#write').click()
    const wrote = await fields(writer)
    expect(darker(wrote, empty)).toBeGreaterThan(12)
    await writer.close()
  }
})

test('the desk is ready before the letter needs it, and lies still from then on', async ({ page }) => {
  await flower(page)
  const canvas = page.locator('.desk canvas')
  const width = () => canvas.evaluate((c: HTMLCanvasElement) => c.width)
  await expect(page.locator('.desk')).toHaveCSS('opacity', '0')
  await expect.poll(width).toBeGreaterThan(300)
  // Another shadow is got ready as well.
  const before = await fields(page)
  await page.locator('[data-shadow="2"]').click()
  await expect.poll(async () => darker(await fields(page), before)).toBeGreaterThan(8)
  // A mark that only a new drawing could take away.
  await canvas.evaluate((c: HTMLCanvasElement) => c.getContext('2d')!.clearRect(0, 0, 9, 9))
  const marked = () => canvas.evaluate((c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(2, 2, 1, 1).data[3] === 0)
  await page.locator('#write').click()
  await expect(page.locator('.desk')).toHaveCSS('opacity', '1')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('#make').click()
  await expect(page.locator('#copy-letter')).toBeVisible()
  expect(await marked()).toBe(true)
  // It reaches to the end of the page, and adds nothing to it.
  for (const step of ['#edit', '#make']) {
    await page.locator(step).click()
    await expect(page.locator(step === '#edit' ? '.note' : '.dispatch')).toBeVisible()
    const [desk, picture, page_, root] = await page.evaluate(() => [
      document.querySelector('.desk')!.clientHeight, document.querySelector('.desk canvas')!.clientHeight,
      document.documentElement.scrollHeight, Math.max(innerHeight, document.body.offsetHeight)])
    expect(picture).toBeGreaterThanOrEqual(desk)
    expect(page_).toBeLessThanOrEqual(root + 1)
  }
  expect(await marked()).toBe(true)
})

test('the desk goes on below an opened picture and larger writing, and above it nothing moves', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await flower(page)
  await page.locator('#write').click()
  await page.locator('#make').click()
  await expect(page.locator('#copy-letter')).toBeVisible()
  const lengths = () => page.evaluate(() => ['.desk', '.desk canvas'].map(s => document.querySelector(s)!.clientHeight))
  const before = await fields(page), [, first] = await lengths()
  await page.locator('#picture-view summary').click()
  await expect(page.locator('#picture-view img')).toBeVisible()
  for (const percent of [100, 200]) {
    await page.evaluate(p => document.documentElement.style.setProperty('-webkit-text-size-adjust', p + '%'), percent)
    await expect.poll(async () => { const [desk, picture] = await lengths(); return picture - desk }).toBeGreaterThanOrEqual(0)
  }
  // The longest letter alone would have fitted on the first picture of it.
  if (isMobile) expect((await lengths())[1]).toBeGreaterThan(first)
  const after = await fields(page)
  expect(Math.max(...after.map((red, i) => Math.abs(red - before[i])))).toBeLessThan(3)
})

test('only the sheet lies on the desk, while the saved picture keeps its mat', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(address())
  await page.locator('.paper-seal').click()
  const gift = page.locator('.letter-gift')
  await expect(gift).toBeVisible()
  const found = await gift.evaluate((img: HTMLImageElement) => {
    const { left, top, width, height } = img.getBoundingClientRect()
    const edge = getComputedStyle(img.parentElement!, '::before')
    const hit = (x: number, y: number) => document.elementFromPoint(left + width * x, top + height * y) === img
    return {
      // 40 units of the 500 around the sheet, and 68 below it.
      edges: ['left', 'right', 'top', 'bottom'].map(side => parseFloat(edge.getPropertyValue(side)) / width * 500),
      mat: [[.04, .5], [.96, .5], [.5, .02], [.5, .98]].map(([x, y]) => hit(x, y)),
      sheet: [[.1, .1], [.9, .1], [.5, .5], [.5, .9]].map(([x, y]) => hit(x, y)),
      natural: img.naturalWidth,
    }
  })
  found.edges.forEach((edge, i) => expect(Math.abs(edge - [40, 40, 40, 68][i])).toBeLessThan(1))
  expect(found.mat).toEqual([false, false, false, false])
  expect(found.sheet).toEqual([true, true, true, true])
  expect(found.natural).toBe(1200)
})

test('every copy of the seal is the same print, uneven but whole', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const signature of ['小满', '']) {
    await flower(page, { signature })
    await faceArrived(page)
    await page.locator('#write').click()
    const print = await page.evaluate(() => {
      const ink = (selector: string) => {
        const canvas = document.querySelector<HTMLCanvasElement>(selector)!
        return canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data
      }
      const left = ink('.packet .seal-print'), strip = ink('.packet .paper-band canvas')
      // The red ground, where it is not cut out. 4 pixels are a unit, and 41 units reach to its edge.
      let ground = 0, full = 0, bare = 0
      for (let i = 0; i < left.length; i += 4) {
        const x = i / 4 % 400 / 4 - 50, y = Math.floor(i / 1600) / 4 - 50
        if (Math.abs(x) > 39 || Math.abs(y) > 39 || left[i] > 200 && left[i + 1] > 150) continue
        ground++
        if (left[i + 3] > 200) full++
        if (left[i + 3] < 60) bare++
      }
      return { same: left.every((v, i) => v === strip[i]), full: full / ground, bare: bare / ground }
    })
    expect(print.same).toBe(true)
    expect(print.full).toBeGreaterThan(.94)
    expect(print.bare).toBeGreaterThan(.0005)
    expect(print.bare).toBeLessThan(.02)
    await page.goto('about:blank')
  }
})

test('the envelope lets the colour of the flower through, and the trial lies on the same desk', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const tints: string[] = []
  for (const paper of [0, 1]) {
    await page.goto('about:blank')
    await page.goto(address(0, paper))
    tints.push(await page.locator('.packet').evaluate(packet => getComputedStyle(packet).getPropertyValue('--flower').trim()))
  }
  expect(tints).toEqual(['#e94b2e', '#328d80'])
  await flower(page)
  await page.locator('#write').click()
  await page.locator('#make').click()
  await page.locator('#try-letter').click()
  const dialog = page.locator('#letter-preview')
  await expect(dialog.locator('.paper-seal')).toBeVisible()
  await expect(dialog).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(page.locator('.desk')).toBeVisible()
  for (const hidden of ['nav', '.dispatch .packet', '#copy-letter']) await expect(page.locator(hidden)).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  for (const back of ['nav', '.dispatch .packet', '#copy-letter']) await expect(page.locator(back)).toBeVisible()
})

// The weakest contrast between each text and the desk right below it.
const contrasts = (page: Page) => page.locator('.desk.lit canvas').evaluate((canvas: HTMLCanvasElement) => {
  const c = canvas.getContext('2d')!
  const desk = canvas.getBoundingClientRect(), scale = canvas.width / desk.width
  const light = (rgb: ArrayLike<number>) => [.2126, .7152, .0722].reduce((sum, share, i) => {
    const v = rgb[i] / 255
    return sum + share * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
  }, 0)
  const open = document.querySelector('dialog[open]'), found: [string, number][] = []
  for (const element of document.querySelectorAll<HTMLElement>('nav a, nav button, p, h1, button, a, summary, output, span')) {
    const words = [...element.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent!.trim()).join('')
    const box = element.getBoundingClientRect(), style = getComputedStyle(element)
    if (!words || !box.width || box.width < 3 || style.visibility !== 'visible' || open && !open.contains(element)) continue
    // Only what has no ground of its own.
    let own = false
    for (let e: HTMLElement | null = element; e && e.id !== 'root' && e !== open; e = e.parentElement) {
      own ||= !/rgba\(0, 0, 0, 0\)/.test(getComputedStyle(e).backgroundColor) || e.matches('.table, .packet')
    }
    if (own) continue
    const ink = light(style.color.match(/[\d.]+/g)!.map(Number))
    const { data } = c.getImageData((box.left - desk.left) * scale, (box.top - desk.top) * scale, box.width * scale, box.height * scale)
    let darkest = 1
    for (let i = 0; i < data.length; i += 4) darkest = Math.min(darkest, light(data.subarray(i, i + 3)))
    found.push([words, (darkest + .05) / (ink + .05)])
  }
  return found
})

test('every text on the desk stays readable over each shadow', async ({ page, isMobile }) => {
  test.slow()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  let texts = 0
  async function check(where: string) {
    for (const [words, ratio] of await contrasts(page)) {
      texts++
      expect(ratio, where + '：' + words).toBeGreaterThan(4.5)
    }
  }
  for (const size of isMobile ? [{ width: 320, height: 568 }, { width: 390, height: 664 }] : [{ width: 1280, height: 720 }]) {
    await page.setViewportSize(size)
    for (const shadow of [0, 1, 2]) {
      await page.goto('about:blank')
      await flower(page, { shadow, signature: '' })
      await page.locator('#write').click()
      await check('写信')
      await page.locator('#make').click()
      await page.locator('#copy-letter').click()
      await expect(page.locator('#copy-status')).not.toBeEmpty()
      await check('封好')
      await page.goto('about:blank')
      await page.goto(address(shadow))
      await expect(page.locator('.paper-seal')).toBeVisible()
      await check('收信')
      await page.locator('.paper-seal').click()
      await expect(page.locator('.letter-gift')).toBeVisible()
      await check('读信')
    }
  }
  expect(texts).toBeGreaterThan(isMobile ? 130 : 65)
})
