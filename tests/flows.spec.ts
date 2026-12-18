import { test as base, expect, type Page } from '@playwright/test'
import { fromHash, newId, toHash } from '../src/data'

// Use a fresh browser context for someone receiving a link in another browser.
const test = base.extend<{ visitor: Page }>({
  visitor: async ({ browser }, use) => {
    const other = await browser.newPage()
    await use(other)
    await other.close()
  },
})

async function shareLink(page: Page) {
  const input = page.getByLabel('分享链接')
  await expect(input).toHaveValue(/#v1=/)
  const url = new URL(await input.inputValue())
  expect(url.origin + url.pathname).toBe(new URL('./', page.url()).href)
  return url
}

test.beforeEach(async ({ page }) => {
  await page.goto('./')
})

test('the sample calendar has fifteen envelopes and opens a greeting', async ({ page }) => {
  const packets = page.locator('button.packet')
  await expect(packets).toHaveCount(15)
  await expect(packets.first()).toHaveAccessibleName(/初一/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await packets.first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: '收下祝福' }).click()
  await expect(dialog).toBeHidden()
})

test('a friend can reply and the creator can collect the envelope in a new tab', async ({ page, visitor }) => {
  const message = '山海有相逢，新年一起爬山吧！🧧'
  await page.getByRole('button', { name: '创建祝福历' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('我的昵称').fill('小明')
  const start = dialog.getByLabel('开始日期')
  await expect(start).toHaveValue('2027-02-06')
  await start.fill('2026-01-01')
  await dialog.getByRole('button', { name: '创建并邀请' }).click()
  const invite = await shareLink(page)
  expect(fromHash(invite.hash)).toEqual({
    kind: 'invite', id: expect.any(String), recipient: '小明',
    start: '2026-01-01', theme: expect.any(String), taken: [],
  })

  await visitor.goto(invite.href)
  await visitor.locator('button.packet').first().click()
  await visitor.getByLabel('你的署名').fill('阿玲')
  await visitor.getByLabel('祝福内容').fill(message)
  await visitor.getByRole('button', { name: '生成回信链接' }).click()
  const reply = await shareLink(visitor)

  const owner = await page.context().newPage()
  await owner.goto(reply.href)
  await owner.getByRole('button', { name: '收进祝福历' }).click()
  await expect(owner.getByText(message)).toBeHidden()
  await owner.locator('button.packet').first().click()
  await expect(owner.getByText(message)).toBeVisible()
})

test('a card opens directly from its URL in a different browser', async ({ page, visitor }) => {
  const message = '祝你岁岁平安，常有好事发生！'
  await page.getByRole('button', { name: '写张贺卡' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('收件人').fill('小七')
  await dialog.getByLabel('你的署名').fill('阿梅')
  await dialog.getByLabel('祝福内容').fill(message)
  await dialog.getByRole('button', { name: '生成贺卡' }).click()
  const link = await shareLink(page)

  await visitor.goto(link.href)
  const open = visitor.getByRole('button', { name: '拆开贺卡' })
  await expect(open).toBeEnabled()
  await expect(visitor.getByText(message)).toBeHidden()
  await open.click()
  await expect(visitor.getByText(message)).toBeVisible()
})

test('pasting a future reply twice keeps one sealed envelope and shares only its occupied day', async ({ page, visitor }) => {
  await page.getByRole('button', { name: '创建祝福历' }).click()
  await page.getByLabel('我的昵称').fill('阿南')
  await page.getByLabel('开始日期').fill('2099-02-01')
  await page.getByRole('button', { name: '创建并邀请' }).click()
  const url = await shareLink(page)
  const invite = fromHash(url.hash)
  if (invite?.kind !== 'invite') throw new Error('Expected an invitation link')
  await page.getByRole('button', { name: '查看我的祝福历' }).click()

  const entry = { id: newId(), day: 3, sender: '小葵', message: '等春天一起看花！', opened: false }
  url.hash = toHash({ kind: 'reply', calendarId: invite.id, recipient: invite.recipient, entry })
  for (const action of ['收进祝福历', '查看祝福历']) {
    await page.getByRole('button', { name: '导入回信' }).click()
    await page.getByLabel('回信链接').fill(url.href)
    await page.getByRole('button', { name: '查看回信' }).click()
    await page.getByRole('button', { name: action, exact: true }).click()
    await expect(page.getByText('你已收到 1 / 15 份祝福')).toBeVisible()
    await expect(page.getByText('已拆 0 / 15')).toBeVisible()
  }
  await page.reload()
  await page.getByRole('button', { name: /待开启 小葵/ }).click()
  await expect(page.getByRole('dialog')).toContainText('2099-02-03 北京时间零点开启')
  await expect(page.getByText(entry.message)).toHaveCount(0)
  await page.getByRole('button', { name: '知道了' }).click()
  await expect(page.getByText('已拆 0 / 15')).toBeVisible()

  await page.getByRole('button', { name: '邀请亲友', exact: true }).click()
  const refreshed = await shareLink(page)
  expect(fromHash(refreshed.hash)).toEqual({ ...invite, taken: [3] })
  await visitor.goto(refreshed.href)
  await expect(visitor.getByRole('button', { name: /2099-02-03 已有人选/ })).toBeDisabled()
  await expect(visitor.getByText(entry.sender)).toHaveCount(0)
  await expect(visitor.getByText(entry.message)).toHaveCount(0)
})

test('a damaged link offers a way home and a future card stays sealed', async ({ page }) => {
  await page.goto('./#v1=broken')
  await expect(page.getByRole('heading', { name: '链接无法打开' })).toBeVisible()
  await page.getByRole('button', { name: '回到首页' }).click()
  await expect(page.getByRole('region', { name: '祝福历示例' })).toBeVisible()
  await expect(page).not.toHaveURL(/#/)

  const message = '愿你每一天都能找到小确幸。'
  const hash = toHash({
    kind: 'card', recipient: '小七', sender: '阿梅', message, theme: 'lantern', date: '2099-02-01',
  })
  await page.goto('./' + hash)
  await expect(page.getByRole('button', { name: '2099-02-01 开启' })).toBeDisabled()
  await expect(page.getByText('按北京时间零点开启')).toBeVisible()
  await expect(page.getByText(message)).toHaveCount(0)
})
