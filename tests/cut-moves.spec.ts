import { expect, test, type Page } from '@playwright/test'
import { encodeLetter } from '../gift/cut-letter.js'
import { faceArrived, flower, letter } from './cut-tools.ts'

// What nobody should see while the letter moves, frame by frame.

// A part of the screen: how many of its pixels have the red of the flower or
// are as dark as ink, and how light it is.
async function look(page: Page, clip?: { x: number, y: number, width: number, height: number }) {
  const png = (await page.screenshot({ clip })).toString('base64')
  return page.evaluate(async png => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + png
    await image.decode()
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!
    canvas.width = image.width
    canvas.height = image.height
    c.drawImage(image, 0, 0)
    const { data } = c.getImageData(0, 0, canvas.width, canvas.height)
    let red = 0, ink = 0, light = 0
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = data.subarray(i, i + 3)
      if (r > 140 && g < 80 && b < 70) red++
      if (r + g + b < 200) ink++
      light += r + g + b
    }
    return { red, ink, light: light / data.length * 4 / 3 }
  }, png)
}
// Every running animation at this moment.
const at = (page: Page, ms: number) => page.evaluate(ms => {
  for (const animation of document.getAnimations()) {
    animation.pause()
    animation.currentTime = ms
  }
}, ms)

test('the flower keeps its colour on its way to the letter', async ({ page }) => {
  await flower(page)
  await page.waitForTimeout(600)
  await page.evaluate(() => document.querySelector<HTMLElement>('#write')!.click())
  const seen: number[] = []
  for (const ms of [120, 240, 360]) {
    await at(page, ms)
    seen.push((await look(page)).red)
  }
  await at(page, 1000)
  const { red } = await look(page)
  expect(red).toBeGreaterThan(5000)
  for (const before of seen) expect(before / red).toBeGreaterThan(.75)
})

test('a letter that folds shows nothing of its inside, and its shadow falls down', async ({ page }) => {
  await flower(page)
  await page.locator('#write').click()
  await faceArrived(page)
  await page.waitForTimeout(2200)
  await page.locator('#make').click()
  // The sealing stops where the sheet begins to fold, and this is black all over.
  await page.evaluate(async () => {
    while (document.querySelector('main')!.dataset.sealing !== 'fold') await new Promise(requestAnimationFrame)
    window.requestAnimationFrame = () => 0
    for (const canvas of document.querySelectorAll<HTMLCanvasElement>('.paper-fold canvas')) {
      canvas.getContext('2d')!.fillRect(0, 0, canvas.width, canvas.height)
    }
  })
  const middle = async () => (await page.locator('.paper-fold > div').first().boundingBox())!
  // From then on both outer parts show their backs. The ink stands at the left.
  for (const ms of [640, 700, 760, 820, 880, 940, 1000]) {
    await at(page, ms)
    const { x, y, width, height } = await middle()
    expect((await look(page, { x: x + width * .3, y: y - 20, width: width * .65, height: height + 40 })).ink, ms + ' ms').toBe(0)
  }
  await at(page, 1025)
  const { x, y, width, height } = await middle()
  const beside = (top: number) => look(page, { x: x + width * .4, y: top, width: width * .5, height: 6 })
  const above = await beside(y - 8), below = await beside(y + height + 2)
  expect(above.light - below.light).toBeGreaterThan(4)
})

// How much of the letter covers the page at every frame, from the moment when
// the folded sheet has taken the place of the envelope until it lies open.
const solidity = (page: Page, done: string) => page.evaluate(async done => {
  const seen: number[] = []
  const solid = (selector: string) => {
    let element = document.querySelector<HTMLElement>(selector), share = element ? 1 : 0
    if (element && (getComputedStyle(element).visibility !== 'visible' || !element.getClientRects().length)) share = 0
    for (; element && share; element = element.parentElement) share *= +getComputedStyle(element).opacity
    return share
  }
  const limit = performance.now() + 9000
  while (!document.querySelector('.paper-fold') && performance.now() < limit) await new Promise(requestAnimationFrame)
  let covered = false
  while ((document.querySelector('.paper-fold') || solid(done) < 1) && performance.now() < limit) {
    const faces = solid('.paper-fold')
    covered ||= faces > .99
    if (covered) seen.push(1 - (1 - faces) * (1 - solid(done)))
    await new Promise(requestAnimationFrame)
  }
  return seen
}, done)

test('a letter never turns pale while it opens', async ({ page }) => {
  await page.goto('./' + encodeLetter(letter))
  await faceArrived(page)
  await page.waitForTimeout(600)
  const reader = solidity(page, '.letter-gift')
  await page.locator('.paper-seal').press('Enter')
  const opened = await reader
  expect(opened.length).toBeGreaterThan(20)
  expect(Math.min(...opened)).toBeGreaterThan(.99)

  // Nor when the writer takes it out again.
  await page.goto('./')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await flower(page)
  await page.locator('#write').click()
  await page.locator('#make').click()
  await expect(page.locator('#copy-letter')).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('#root')).not.toHaveClass(/reduced/)
  const writer = solidity(page, '#stationery')
  await page.locator('#edit').click()
  const again = await writer
  expect(again.length).toBeGreaterThan(20)
  expect(Math.min(...again)).toBeGreaterThan(.95)
})

test('the browser carries the folding sheet only through the frames that need it, and never unpacks its picture for it', async ({ page }) => {
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage, sources: string[] = []
    Reflect.set(window, 'sources', sources)
    CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...how: any[]) {
      if (document.querySelector('.torn')) sources.push(how[0].constructor.name + (document.querySelector('.open-letter') ? ', too late' : ''))
      return Reflect.apply(draw, this, how)
    }
  })
  // From a canvas, while the strip comes off.
  const unfold = async () => {
    await page.locator('.paper-seal').click()
    await expect(page.locator('.letter-gift')).toBeVisible()
    await expect(page.locator('.paper-fold')).toHaveCount(0)
    expect(await page.evaluate(() => Reflect.get(window, 'sources').splice(0))).toEqual(Array(3).fill('HTMLCanvasElement'))
  }
  await flower(page)
  await page.locator('#write').click()
  const main = page.locator('main'), sheet = page.locator('.paper-fold')
  await page.locator('#make').click()
  await expect(main).toHaveAttribute('data-sealing', 'ink')
  await expect(sheet).toHaveCSS('visibility', 'hidden')
  await expect(main).toHaveClass(/signed/)
  await expect(sheet).toHaveCSS('visibility', 'visible')
  await page.locator('#try-letter').click()
  await unfold()
  await page.goto('about:blank')
  await page.goto('./' + encodeLetter(letter))
  await faceArrived(page)
  await unfold()
})

test('a phone that cannot draw the folding sheet still seals, opens and shows the letter', async ({ page }) => {
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...how: any[]) {
      // The width of its three faces.
      return this.width === 1008 ? null : Reflect.apply(context, this, how)
    } as typeof context
  })
  await flower(page)
  await page.locator('#write').click()
  await page.locator('#make').click()
  await expect(page.locator('#print img')).toHaveCount(1)
  await page.locator('#edit').click()
  await expect(page.locator('main')).toHaveAttribute('data-mode', 'note')
  await expect(page.locator('.bench')).not.toHaveAttribute('inert')
  await page.goto('about:blank')
  await page.goto('./' + encodeLetter(letter))
  await faceArrived(page)
  await page.locator('.paper-seal').click()
  await expect(page.locator('.letter-gift')).toBeVisible()
  await expect(page.locator('.open-letter')).toBeFocused()
  await expect(page.locator('.paper-fold, .waiting-letter')).toHaveCount(0)
})
