import { expect, test } from '@playwright/test'
import { newId, toHash } from '../src/data'

test('a keepsake drops deleted letters while the preview stays open in another tab', async ({ page, context }) => {
  const calendarId = newId()
  for (const day of [1, 2]) {
    const reply = toHash({
      kind: 'reply', calendarId, recipient: '小明', cover: { start: '2020-01-01', theme: 'plum' },
      entry: { id: newId(), day, sender: '亲友' + day, message: '新春快乐！', opened: false },
    })
    await page.goto('./' + reply)
    await page.getByRole('button', { name: /收进祝福历/ }).click()
    await page.locator('button.packet').nth(day - 1).click()
    await page.getByRole('button', { name: '收下祝福' }).click()
  }
  const other = await context.newPage()
  await other.goto(page.url())
  async function remove(day: number) {
    await other.locator('button.packet').nth(day - 1).click()
    await other.getByRole('button', { name: '删除这封祝福' }).click()
    await other.getByRole('button', { name: '确认删除' }).click()
  }

  await page.getByRole('button', { name: '生成新春纪念图' }).click()
  const preview = page.locator('.keepsake img')
  const download = page.locator('.keepsake a[download]')
  await expect(preview).toHaveJSProperty('naturalWidth', 1080)
  const before = await preview.evaluate((img: HTMLImageElement) => img.naturalHeight)

  // Hold the next redraw so a stale preview or download cannot escape a fast assertion.
  await page.evaluate(() => {
    const ready = new Promise<void>(resolve => window.addEventListener('resume-draw', () => resolve(), { once: true }))
    const decode = HTMLImageElement.prototype.decode
    HTMLImageElement.prototype.decode = async function () {
      await ready
      return decode.call(this)
    }
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(preview).toHaveCount(1)
  await remove(1)
  await expect(page.locator('.keepsake [role=status]')).toHaveText('正在生成…')
  await expect(preview).toHaveCount(0)
  await expect(download).toHaveCount(0)
  await page.evaluate(() => window.dispatchEvent(new Event('resume-draw')))
  await expect(preview).toHaveJSProperty('naturalWidth', 1080)
  expect(await preview.evaluate((img: HTMLImageElement) => img.naturalHeight)).toBeLessThan(before)
  await expect(download).toHaveCount(1)

  await remove(2)
  await expect(page.locator('.keepsake [role=status]')).toContainText('还没有拆开的祝福')
  await expect(preview).toHaveCount(0)
  await expect(download).toHaveCount(0)
})
