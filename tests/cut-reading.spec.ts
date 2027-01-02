import { expect, test, type Page } from '@playwright/test'
import { encodeLetter } from '../gift/cut-letter.js'
import { closeLate, faceArrived, flower, letter } from './cut-tools.ts'

// Reading a letter as large text. The picture stays as it was.
test.use({ reducedMotion: 'reduce' })
const long = '外婆，今年不能回家过年了。窗花是我自己剪的，剪坏三张才剪好这一张。你腰不好，别再爬高擦窗户。\n等天暖一点，我就回来看你，给你带桂花糕，陪你包一顿饺子，好不好？'
const verse = letter.verse.join('\n')

async function read(page: Page, { text = long, name = letter.name } = {}) {
  await page.goto('about:blank')
  await page.goto('./' + encodeLetter({ ...letter, text, name }))
  await faceArrived(page)
  await page.locator('.paper-seal').click()
  await expect(page.locator('.letter-gift')).toBeVisible()
}
// What a screen reader can reach now.
async function spoken(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  const { nodes } = await cdp.send('Accessibility.getFullAXTree')
  return nodes.filter(node => !node.ignored).map(node => String(node.name?.value ?? ''))
}

test('a letter can be read as large text, whole and only once', async ({ page, isMobile }) => {
  test.slow()
  const sizes = isMobile ? [{ width: 320, height: 568 }, { width: 390, height: 664 }, { width: 844, height: 390 }] : [{ width: 1280, height: 720 }]
  for (const size of sizes) for (const percent of [100, 200]) {
    const state = `${size.width} px, text ${percent} %`
    await page.setViewportSize(size)
    await read(page)
    await page.evaluate(percent => document.documentElement.style.setProperty('-webkit-text-size-adjust', percent + '%'), percent)
    const large = page.getByRole('button', { name: '放大读信' }), view = page.getByRole('dialog', { name: '放大读信' })
    // It hides nothing of the letter, and every link below it is still in its place.
    const places = await page.locator('.open-letter').evaluate(open => [...open.querySelectorAll('.letter-sheet, button, a')].map(e => {
      const { left, right, top, bottom } = e.getBoundingClientRect()
      return { left, right, top, bottom: e.matches('.letter-sheet') ? bottom - (right - left) * 68 / 500 : bottom }
    }))
    for (const [i, a] of places.entries()) for (const b of places.slice(i + 1)) {
      expect(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1, state).toBe(true)
    }
    await large.click()
    await expect(view, state).toBeVisible()
    const [above, words] = [view.locator('p').first(), view.locator('p').last()]
    expect(await above.evaluate(p => p.textContent), state).toBe(verse)
    expect(await words.evaluate(p => p.textContent), state).toBe(long)
    if (isMobile) expect(await words.evaluate(p => parseFloat(getComputedStyle(p).fontSize)), state).toBeGreaterThanOrEqual(28 * percent / 100 - .1)
    await expect(words, state).toHaveCSS('font-family', /^Ink/)
    await expect(words, state).toHaveCSS('color', 'rgb(47, 32, 23)')
    // Nothing sticks out or lies under the way back, and the end can be reached.
    const article = view.locator('article')
    expect(await article.evaluate(a => a.scrollWidth - a.clientWidth), state).toBeLessThanOrEqual(0)
    const [page_, back] = await Promise.all([article, view.getByRole('button')].map(async part => (await part.boundingBox())!))
    expect(back.y + back.height <= page_.y || back.x >= page_.x + page_.width, state).toBe(true)
    const mark = view.getByRole('img', { name: '印章，小满' })
    await mark.scrollIntoViewIfNeeded()
    await expect(mark, state).toBeInViewport({ ratio: 1 })
    const now = await spoken(page)
    expect(now.filter(name => name.includes('剪坏三张')).join('').match(/剪坏三张/g)?.length, state).toBeGreaterThan(0)
    expect(now.filter(name => name.includes('宣纸上竖题')), state).toEqual([])
    // Both ways out lead back to the button, on the same letter.
    if (percent === 100) await page.keyboard.press('Escape')
    else await view.getByRole('button', { name: '返回' }).click()
    await expect(view, state).toHaveCount(0)
    await expect(large, state).toBeFocused()
    expect((await spoken(page)).filter(name => name.includes('宣纸上竖题')).length, state).toBe(1)
    await expect(page.locator('.letter-gift'), state).toBeVisible()
  }
})

test('only the button opens the large text, and the picture can be pressed and kept as before', async ({ page }) => {
  await read(page, { name: '' })
  const gift = page.locator('.letter-gift')
  await gift.click()
  await expect(page.locator('dialog')).toHaveCount(0)
  expect(await gift.evaluate(image => image.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))).toBe(true)
  await page.getByRole('button', { name: '放大读信' }).press('Enter')
  const view = page.getByRole('dialog', { name: '放大读信' })
  await expect(view.locator('article')).toBeFocused()
  // Nobody signed this one.
  await expect(view.getByRole('img')).toHaveCount(0)
  await page.keyboard.press('Tab')
  await expect(view.getByRole('button', { name: '返回' })).toBeFocused()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: '重新封好' }).click()
  await expect(page.locator('.paper-seal')).toBeFocused()
})

test('a phone without dialogs shows the letter without this button', async ({ page }) => {
  await page.addInitScript(() => { Reflect.deleteProperty(window, 'HTMLDialogElement') })
  await read(page)
  await expect(page.locator('.read-large')).toBeHidden()
  await expect(page.getByRole('link', { name: '保存图片' })).toBeVisible()
})

test('the writer’s trial has it too, and goes back one step at a time', async ({ page, isMobile }) => {
  await closeLate(page)
  await flower(page)
  await page.locator('#write').click()
  await page.locator('#make').click()
  await page.locator('#try-letter').click()
  const trial = page.locator('#letter-preview'), view = page.getByRole('dialog', { name: '放大读信' })
  await trial.locator('.paper-seal').click()
  await trial.getByRole('button', { name: '放大读信' }).click()
  expect(await view.locator('p').last().evaluate(p => p.textContent)).toBe(letter.text)
  // The trial has its own 返回 at the same place. The second tap of a double tap does not get there.
  await expect(page.locator('.pane')).toHaveCount(0)
  const { x, y, width, height } = (await view.getByRole('button', { name: '返回' }).boundingBox())!
  for (let i = 0; i < 2; i++) {
    if (isMobile) await page.touchscreen.tap(x + width / 2, y + height / 2)
    else await page.mouse.click(x + width / 2, y + height / 2)
  }
  await expect(view).toHaveCount(0)
  await expect(page.locator('.pane')).toHaveCount(0)
  await expect(trial.locator('.letter-gift')).toBeVisible()
  await trial.getByRole('button', { name: '返回' }).click()
  // The page below is back at once.
  expect(await page.locator('#edit').isVisible()).toBe(true)
  await expect(trial.locator('.letter-gift')).toHaveCount(0)
})
