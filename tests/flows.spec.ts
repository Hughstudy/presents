import { test as base, expect, type Page } from '@playwright/test'
import { fromHash, makeGift, newId, toHash } from '../src/data'
import { decodeGift, encodeGift } from '../gift/link.js'

// Use a fresh browser context for someone receiving a link in another browser.
const test = base.extend<{ visitor: Page }>({
  visitor: async ({ browser }, use) => {
    const other = await browser.newPage()
    await use(other)
    await other.close()
  },
})

// After the seal the whole letter unfolds by itself. Wait until it lies flat.
async function opened(page: Page) {
  await expect(page.locator('.note h1')).toBeVisible()
  await expect(page.locator('.lift,.folding')).toHaveCount(0)
}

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

test('one calendar of illustrated examples opens directly without saving to a book', async ({page})=>{
  const packets=page.locator('[data-sample]')
  await expect(page.locator('.year-letters')).toHaveCount(1)
  await expect(page.locator('.little-entry,.shelf,.packet,.calendar')).toHaveCount(0)
  await expect(packets).toHaveCount(15)
  await expect(packets.filter({visible:true})).toHaveCount(3)
  await page.getByRole('button',{name:'看全部 15 封'}).click()
  await expect(packets.first()).toHaveAccessibleName(/初一/)
  await expect(packets.last()).toHaveAccessibleName(/元宵/)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true)
  const before=await page.context().storageState()
  await packets.first().click()
  await expect(page.locator('#strip')).toBeVisible()
  await expect(page.locator('.note,.shelf,.calendar')).toHaveCount(0)
  await page.locator('#strip').click()
  await opened(page)
  await expect(page.getByRole('heading',{name:/两半溏心蛋/})).toBeVisible()
  await page.getByRole('button',{name:'就读到这里'}).click()
  await expect(packets.first()).toBeFocused()
  expect(await page.context().storageState()).toEqual(before)
})

test('the first screen shows one remembered line and the way to write your own', async ({ page }) => {
  const main = page.locator('main')
  await expect(main.locator('blockquote')).toHaveText('你把橘子剥成一瓣一瓣，排在我的键盘旁边。')
  await expect(main.getByText('示例', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('这一刻，你想起了谁？')
  // The smallest phones, and a common one inside WeChat's own top and bottom bars.
  for (const [width, height] of [[320, 568], [390, 664], [844, 390], [1280, 800]]) {
    await page.setViewportSize({ width, height })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)).toBe(true)
    // Each phrase of the line stays on one row and inside the page.
    for (const box of await main.locator('blockquote span').evaluateAll(els => els.map(el => {
      const range = document.createRange()
      range.selectNodeContents(el)
      const rows = new Set([...range.getClientRects()].filter(r => r.width).map(r => r.top))
      return { rows: rows.size, right: range.getBoundingClientRect().right }
    }))) {
      expect(box.rows).toBe(1)
      expect(box.right).toBeLessThanOrEqual(width)
    }
    if (height > 400) await expect(page.locator('.go')).toBeInViewport({ ratio: 1 })
  }
  // The picture is cropped by design. Check the quote itself inside that frame.
  await page.setViewportSize({ width: 320, height: 568 })
  for (const scale of [1.3, 2]) {
    expect(await main.locator('blockquote').evaluate((quote, scale) => {
      const width = quote.getBoundingClientRect()
      quote.style.fontSize = parseFloat(getComputedStyle(quote).fontSize) * scale + 'px'
      const range = document.createRange()
      range.selectNodeContents(quote)
      const fits = [...range.getClientRects()].every(r => r.left >= width.left - 1 && r.right <= width.right + 1)
      quote.style.removeProperty('font-size')
      return fits
    }, scale)).toBe(true)
  }
  // A letter opened from the first screen comes back to the first screen.
  await page.getByRole('button', { name: '先拆一封看看' }).click()
  await expect(page.locator('.pack h1')).toHaveText('你管这叫一人一半？')
  await page.getByRole('button', { name: '回到年信' }).click()
  await expect(main.locator('blockquote')).toBeInViewport()
  // Three examples at first; the rest open in place, and a later one is still there on return.
  await page.getByRole('button', { name: '看全部 15 封' }).click()
  await expect(main.locator('[data-sample]').filter({ visible: true })).toHaveCount(15)
  await expect(main.locator('[data-sample=tangerine]')).toBeFocused()
  await main.locator('[data-sample=lamp]').click()
  await page.getByRole('button', { name: '回到年信' }).click()
  await expect(main.locator('[data-sample=lamp]')).toBeFocused()
  await expect(main.locator('[data-sample]').filter({ visible: true })).toHaveCount(15)
  // Music and help moved to the foot of the page.
  await expect(page.getByRole('button', { name: '背景音乐' })).toHaveCount(1)
  await page.getByRole('button', { name: '玩法说明' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('music started at the foot of the home page is still shown as playing inside a book', async ({ page }) => {
  const music = page.getByRole('button', { name: '背景音乐' })
  await music.click()
  await expect(music).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: '做一本十五天祝福历' }).click()
  await page.getByLabel('我的昵称').fill('阿南')
  await page.getByRole('button', { name: '创建并邀请' }).click()
  await page.getByRole('button', { name: '查看我的祝福历' }).click()
  await expect(music).toHaveCount(1)
  await expect(music).toHaveAttribute('aria-pressed', 'true')
  await music.click()
  await expect(music).toHaveAttribute('aria-pressed', 'false')
})

test('the home page asks for one small thing, and the reader can say which line was theirs', async ({ page, visitor }) => {
  const title = '阿宁给你留了几句话'
  await expect(page.getByRole('button', { name: '做一本十五天祝福历' })).toBeVisible()
  await page.getByRole('button', { name: '给 TA 写一句' }).click()
  await expect(page).toHaveURL(/#write$/)
  await expect(page.getByRole('heading', { name: '想跟 TA 说点什么？' })).toBeVisible()
  const memory = page.getByLabel('想对 TA 说的话')
  // A question to jog the memory comes only when asked for, and stays out of the letter.
  await expect(page.locator('#hint')).toBeHidden()
  await page.getByRole('button', { name: '给我个提示' }).click()
  await expect(page.locator('#hint')).toHaveText('今天看到什么，让你想起了 TA？')
  await page.getByRole('button', { name: '给我个提示' }).click()
  await expect(page.locator('#hint')).toHaveText('TA 最近有什么小变化，是你留意到的？')
  await expect(memory).toHaveValue('')
  await memory.fill('新年快乐，万事如意！')
  await expect(page.locator('#nudge')).toHaveText('这一句就够了。想多写一点，也可以。')
  await memory.fill('上次你说只吃一口，最后把我半碗面都吃完了。')
  await expect(page.locator('#nudge')).toBeEmpty()
  // The picture follows the text without asking for another field or opening the picker.
  await expect(page.locator('#covers summary')).toBeVisible()
  await expect(page.locator('#covers summary')).toContainText('半碗面')
  await expect(page.locator('#covers img')).toHaveCount(1)
  await expect(page.locator('#compose').locator('input:visible,textarea:visible')).toHaveCount(2)
  await page.getByText('再加一点').click()
  await page.getByLabel(/还想说的话/).fill('那天其实我心情很差。你没追问，就陪我吃完了。谢谢你。')
  await page.getByRole('button', { name: /包好/ }).click()
  await expect(page.getByRole('alert')).toHaveText('署个名吧，TA 会在封面上看到是谁写的。')
  await page.getByLabel('你的署名').fill('阿宁')
  await page.getByLabel(/写给谁/).fill('小屿')
  // No additional request is needed to make the sender's first QR image.
  await page.locator('#covers summary img').evaluate((img: HTMLImageElement) => img.decode())
  await page.context().setOffline(true)
  await page.getByRole('button', { name: /包好/ }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await page.locator('#strip').click()
  await opened(page)
  await page.getByRole('button', { name: /^送出这/ }).click()
  await expect(page).toHaveTitle(title)
  await expect(page.locator('#poster-png')).toHaveJSProperty('naturalWidth', 1080)
  await page.context().setOffline(false)
  const [line, link] = (await page.getByLabel('发到微信的话').inputValue()).split('\n')
  expect(line).toBe(title + '，点开拆：')
  await expect(page).toHaveURL(link)

  await visitor.goto(link)
  await expect(visitor).toHaveTitle(title)
  await visitor.locator('#strip').click()
  await opened(visitor)
  // One tear, and both the memory and the thanks are there.
  await expect(visitor.getByRole('heading', { name: /半碗面都吃完了/ })).toBeVisible()
  await expect(visitor.getByText(/心情很差/)).toBeVisible()
  // The reader underlines one sentence in the letter itself.
  await expect(visitor.getByText('看完合上就好。喜欢哪一句，点一下能划线。')).toBeVisible()
  const picked = visitor.getByRole('button', { name: /上次你说只吃一口/ })
  await expect(visitor.getByRole('button', { name: '谢谢你。' })).toHaveCount(0)
  await picked.click()
  await expect(picked).toHaveAttribute('aria-pressed', 'true')
  await expect(visitor.getByRole('button', { name: '回一句', exact: true })).toHaveCount(0)
  await visitor.getByRole('button', { name: '看看划了线的信' }).click()
  await expect(visitor.getByRole('heading', { name: '划了线的信' })).toBeVisible()
  await expect(visitor.getByText('长按图片发给阿宁，不发也没关系。')).toBeVisible()
  await expect(visitor.locator('#png')).toHaveJSProperty('naturalWidth', 1080)
  await visitor.getByRole('button', { name: '也回一句话' }).click()
  await expect(visitor.locator('[data-line]')).toHaveCount(0)
  const reply = visitor.getByLabel('回给阿宁的话')
  await expect(reply).toHaveValue('“上次你说只吃一口…”这句，我很喜欢。')
  await reply.fill('那天其实我也在等你。')
  for (const suggestion of [/都不是/, /^收到啦$/]) {
    await visitor.getByRole('button', { name: suggestion }).click()
    await expect(reply).toHaveValue('那天其实我也在等你。')
  }
  await reply.fill('')
  await visitor.getByRole('button', { name: '收到啦', exact: true }).click()
  await expect(reply).toHaveValue('收到啦。')
  expect(await visitor.context().storageState()).toEqual({ cookies: [], origins: [] })
})

async function writeLetter(page: Page) {
  await page.locator('#memory').fill('那天我还没走。')
  await page.locator('#from').fill('小屿')
  await page.locator('#extras > summary').click()
  await page.locator('#to').fill('阿宁')
  await page.getByRole('button', { name: /包好/ }).click()
  await page.locator('#strip').click()
  await opened(page)
  await page.getByRole('button', { name: /^送出这/ }).click()
  await expect(page.getByText(/只发给 TA 一个人就好/)).toBeVisible()
  // The cover picture is made on arrival; the link waits behind a fold.
  await expect(page.getByAltText('封面图：小屿给你留了一句话')).toBeVisible()
  await expect(page.getByText('长按图片，发给阿宁。扫码就能拆开。')).toBeVisible()
  await expect(page.getByLabel('发到微信的话')).toBeHidden()
  await page.getByText('或者发链接').click()
  await expect(page.getByLabel('发到微信的话')).toBeVisible()
  return page.url()
}

test('share is a separate sender history entry and a clean link still opens sealed', async ({page, visitor}) => {
  await page.getByRole('button', { name: '给 TA 写一句' }).click()
  const outgoing = await writeLetter(page)
  expect(await page.evaluate(() => history.state)).toEqual({ giftShare: 'write', desk: expect.any(String) })
  await page.goBack()
  await expect(page.locator('#memory')).toHaveValue('那天我还没走。')
  await page.goForward()
  await expect(page.locator('#poster-png')).toBeVisible()
  await page.reload()
  await expect(page.locator('#poster-png')).toBeVisible()
  await page.getByRole('button', { name: '修改内容' }).click()
  await expect(page).toHaveURL(/#write$/)
  await expect(page.locator('#memory')).toHaveValue('那天我还没走。')
  await visitor.goto(outgoing)
  await expect(visitor.locator('#strip')).toBeVisible()
  await expect(visitor.locator('#share-text,.note')).toHaveCount(0)
  await visitor.locator('#strip').click()
  await opened(visitor)
  // Writing back is two optional links, in the open letter and on the last page.
  await expect(visitor.getByRole('button', { name: '也给小屿写一句' })).toBeVisible()
  await visitor.getByRole('button', { name: '收好啦' }).click()
  await visitor.getByRole('button', { name: '写给别人' }).click()
  await expect(visitor.getByRole('heading', { name: /想跟 TA 说点什么/ })).toBeVisible()
  await expect(visitor.locator('#to')).toHaveValue('')
  await visitor.getByRole('button', { name: '返回' }).click()
  await visitor.getByRole('button', { name: '也给小屿写一句' }).click()
  await expect(visitor.getByRole('heading', { name: '想跟小屿说句什么？' })).toBeVisible()
  await expect(visitor.locator('#to')).toHaveValue('小屿')
  await expect(visitor.locator('#from')).toHaveValue('阿宁')
  await visitor.locator('#memory').fill('我记住了。')
  await visitor.getByRole('button', { name: /包好/ }).click()
  await expect(visitor.getByRole('heading', { name: '阿宁给你回了一句话' })).toBeVisible()
  await expect(visitor.locator('.pack .from')).toHaveText('小屿 亲启')
  await visitor.locator('#strip').click()
  await opened(visitor)
  await visitor.getByRole('button', { name: /^送出这/ }).click()
  expect(await visitor.evaluate(() => history.state)).toEqual({ giftShare: 'received', desk: expect.any(String) })
  await expect(visitor).toHaveTitle('阿宁给你回了一句话')
  await expect(visitor.getByAltText('封面图：阿宁给你回了一句话')).toBeVisible()
  expect((await visitor.locator('#share-text').inputValue()).split('\n')[0]).toBe('阿宁给你回了一句话，点开拆：')
  const back = visitor.url()
  await visitor.reload()
  await expect(visitor).toHaveTitle('阿宁给你回了一句话')
  const reader = await visitor.context().browser()!.newPage()
  await reader.goto(back)
  await expect(reader).toHaveTitle('阿宁给你回了一句话')
  await expect(reader.getByRole('heading', { name: '阿宁给你回了一句话' })).toBeVisible()
  await reader.close()
  await visitor.getByRole('button', { name: '回到来信' }).click()
  await expect(visitor).toHaveURL(outgoing)
  await visitor.locator('#strip').click()
  await opened(visitor)
  await expect(visitor.locator('.note h1')).toHaveText('那天我还没走。')
  expect(await visitor.context().storageState()).toEqual({ cookies: [], origins: [] })
})

test('a letter to someone else and one back to the sender never share their words', async ({ page, visitor }) => {
  await page.getByRole('button', { name: '给 TA 写一句' }).click()
  await page.locator('#memory').fill('那天你把靠窗的位子让给我。')
  await page.locator('#from').fill('阿宁')
  await page.getByRole('button', { name: /包好/ }).click()
  await page.locator('#strip').click()
  await opened(page)
  await page.getByRole('button', { name: /^送出这/ }).click()
  await visitor.goto(page.url())
  await visitor.locator('#strip').click()
  await opened(visitor)
  const toOther = visitor.getByRole('button', { name: '写给别人' })
  const toSender = visitor.getByRole('button', { name: '也给阿宁写一句' })
  const back = visitor.getByRole('button', { name: '返回' })
  const value = (id: string) => visitor.locator('#' + id).inputValue()

  await toOther.click()
  await visitor.locator('#memory').fill('只给阿白看的一句。')
  await visitor.locator('#extras > summary').click()
  await visitor.locator('#to').fill('阿白')
  await visitor.locator('#body').fill('只给阿白的附言。')
  await visitor.locator('#hook').fill('阿白才懂的玩笑')
  await visitor.locator('#covers summary').click()
  await visitor.locator('[data-cover=scarf]').click()
  await back.click()

  // Nothing written for 阿白 may reach 阿宁, in the form or in the wrapped letter.
  await toSender.click()
  expect([await value('memory'), await value('body'), await value('hook'), await value('to')]).toEqual(['', '', '', '阿宁'])
  await visitor.locator('#memory').fill('那天的橘子是你剥的。')
  await visitor.locator('#from').fill('小屿')
  await back.click()
  await toOther.click()
  expect([await value('memory'), await value('body'), await value('hook'), await value('to')])
    .toEqual(['只给阿白看的一句。', '只给阿白的附言。', '阿白才懂的玩笑', '阿白'])
  await expect(visitor.locator('#extras')).toHaveAttribute('open')
  await expect(visitor.locator('#covers summary')).toContainText('忘还的围巾')
  await back.click()

  // Send the one to 阿宁; the unsent one to 阿白 is still there afterwards.
  await toSender.click()
  expect(await value('memory')).toBe('那天的橘子是你剥的。')
  await visitor.getByRole('button', { name: /包好/ }).click()
  await visitor.locator('#strip').click()
  await opened(visitor)
  await visitor.getByRole('button', { name: /^送出这/ }).click()
  await expect(visitor.locator('#poster-png')).toBeVisible()
  const sent = decodeGift(new URL(visitor.url()).hash)
  expect(sent).toMatchObject({ to: '阿宁', from: '小屿', memory: '那天的橘子是你剥的。', body: '', hook: '' })
  expect(sent!.meta).toMatch(/^\d{9}b$/)
  await visitor.getByRole('button', { name: '回到来信' }).click()
  await visitor.locator('#strip').click()
  await opened(visitor)
  await toOther.click()
  expect(await value('memory')).toBe('只给阿白看的一句。')
  expect(await visitor.context().storageState()).toEqual({ cookies: [], origins: [] })
})

test('words stay with the letter they answer when several letters pass through one tab', async ({ page }) => {
  const letter = (from: string, memory: string) =>
    encodeGift({ kind: 'lamp', to: '小屿', from, memory, body: '', hook: '', meta: '12222' })
  const ning = letter('阿宁', '那天你把靠窗的位子让给我。')
  const lan = letter('阿岚', '你在走廊陪我坐到天亮。')
  const ningAgain = letter('阿宁', '后来你又把伞给了我。')
  const value = (id: string) => page.locator('#' + id).inputValue()
  const open = async () => {
    await page.locator('#strip').click()
    await opened(page)
  }
  const arrive = async (hash: string) => {
    await page.evaluate(next => { location.hash = next }, hash)
    await open()
  }
  const answer = (name: string) => page.getByRole('button', { name: '我也记得一件，写给' + name }).click()
  const wrap = () => page.getByRole('button', { name: /包好/ }).click()

  // From 阿宁's letter, wrap one for 阿白 and stop on its share page.
  await page.goto('./' + ning)
  await open()
  await page.getByRole('button', { name: '写给别人' }).click()
  await page.locator('#memory').fill('只给阿白的一句。')
  await page.locator('#from').fill('小屿')
  await wrap()
  await open()
  await page.getByRole('button', { name: /^送出这/ }).click()
  await expect(page.locator('#poster-png')).toBeVisible()
  const toBai = page.url()

  // 阿岚's letter opens in the same tab, and an answer to it is left unwrapped.
  await arrive(lan)
  await answer('阿岚')
  await page.locator('#memory').fill('只给阿岚的一句。')
  await page.goBack()
  await expect(page).toHaveURL(toBai)
  await expect(page.locator('#poster-png')).toBeVisible()

  // Changing and wrapping 阿白's letter again keeps it 阿白's.
  await page.getByRole('button', { name: '修改内容' }).click()
  expect(await value('memory')).toBe('只给阿白的一句。')
  await page.locator('#memory').fill('只给阿白，改过一次。')
  await wrap()
  await open()
  await page.getByRole('button', { name: /^送出这/ }).click()
  expect(decodeGift(new URL(page.url()).hash)).toMatchObject({ memory: '只给阿白，改过一次。', from: '小屿' })
  await page.getByRole('button', { name: '回到来信' }).click()

  // The answer to 阿宁 starts blank, and what is sent holds only what was typed for it.
  await open()
  await answer('阿宁')
  expect([await value('memory'), await value('to'), await value('from')]).toEqual(['', '阿宁', '小屿'])
  await page.locator('#memory').fill('只给阿宁的一句。')

  // A second letter from the same person is another letter.
  await arrive(ningAgain)
  await answer('阿宁')
  expect(await value('memory')).toBe('')
  await page.locator('#memory').fill('答第二封。')
  await wrap()
  await open()
  await page.getByRole('button', { name: /^送出这/ }).click()
  expect(decodeGift(new URL(page.url()).hash)).toMatchObject({ to: '阿宁', memory: '答第二封。', body: '', hook: '' })

  // Each unsent answer is still waiting under its own letter.
  await arrive(ning)
  await answer('阿宁')
  expect(await value('memory')).toBe('只给阿宁的一句。')
  await arrive(lan)
  await answer('阿岚')
  expect(await value('memory')).toBe('只给阿岚的一句。')
  expect(await page.context().storageState()).toEqual({ cookies: [], origins: [] })
})

test('back and forward bring up the unsent words of the page they reach, and only 修改内容 edits a sent one', async ({ page }) => {
  const value = (id: string) => page.locator('#' + id).inputValue()
  const strip = page.locator('#strip')
  const send = async () => {
    await page.getByRole('button', { name: /包好/ }).click()
    await strip.click()
    await opened(page)
    await page.getByRole('button', { name: /^送出这/ }).click()
    await expect(page.locator('#poster-png')).toBeVisible()
    return decodeGift(new URL(page.url()).hash)
  }
  const fill = async (to: string, memory: string) => {
    if (await page.locator('#extras').getAttribute('open') === null) await page.locator('#extras > summary').click()
    await page.locator('#to').fill(to)
    await page.locator('#memory').fill(memory)
    await page.locator('#from').fill('小屿')
  }

  // Wrap one for 阿白, go back and write 阿宁's over it, then look at 阿白's again.
  await page.goto('./#write')
  await fill('阿白', '只给阿白的橘子。')
  expect(await send()).toMatchObject({ to: '阿白', memory: '只给阿白的橘子。' })
  const toBai = page.url()
  await page.goBack()
  await expect(page.locator('#memory')).toHaveValue('只给阿白的橘子。')
  await fill('阿宁', '只给阿宁的雨伞。')
  await page.goForward()
  await expect(page).toHaveURL(toBai)

  // Editing 阿白's from its own page works on a copy of it.
  await page.getByRole('button', { name: '修改内容' }).click()
  expect([await value('to'), await value('memory')]).toEqual(['阿白', '只给阿白的橘子。'])
  await page.locator('#memory').fill('只给阿白，改过一次。')
  expect(await send()).toMatchObject({ to: '阿白', memory: '只给阿白，改过一次。' })

  // Plain Back returns to 阿宁's unsent words, and those are what gets wrapped next.
  await page.goBack()
  await expect(page.locator('#memory')).toHaveValue('只给阿宁的雨伞。')
  expect(await value('to')).toBe('阿宁')
  expect(await send()).toMatchObject({ to: '阿宁', from: '小屿', memory: '只给阿宁的雨伞。', body: '', hook: '' })

  // An unsent letter on the write page survives answering someone else's in the same tab.
  await page.goBack()
  await fill('阿白', '还没包好的，给阿白。')
  const received = encodeGift({ kind: 'lamp', to: '小屿', from: '阿宁', memory: '那天你还没走。', body: '', hook: '', meta: '' })
  await page.evaluate(next => { location.hash = next }, received)
  await strip.click()
  await opened(page)
  await page.getByRole('button', { name: '我也记得一件，写给阿宁' }).click()
  await page.locator('#memory').fill('回给阿宁的一句。')
  expect(await send()).toMatchObject({ to: '阿宁', memory: '回给阿宁的一句。' })
  await page.evaluate(() => { location.hash = '#write' })
  await expect(page.locator('#memory')).toHaveValue('还没包好的，给阿白。')
  const last = await send()
  expect(last).toMatchObject({ to: '阿白', memory: '还没包好的，给阿白。' })
  // Written on the write page, so it is not a letter back.
  expect(last!.meta).toMatch(/^\d{9}l$/)

  // After a refresh only the address is left; Back returns to the letter it holds.
  await page.reload()
  await expect(page.locator('#poster-png')).toBeVisible()
  await page.goBack()
  await expect(page.locator('#memory')).toHaveValue('还没包好的，给阿白。')
  expect(await page.context().storageState()).toEqual({ cookies: [], origins: [] })
})

test('an edit begun after a refresh is kept, and going home never drops unsent words silently', async ({ page }) => {
  const memory = page.locator('#memory')
  const asked: string[] = []
  let leave = false
  page.on('dialog', dialog => { asked.push(dialog.message()); return leave ? dialog.accept() : dialog.dismiss() })
  const send = async () => {
    await page.getByRole('button', { name: /包好/ }).click()
    await page.locator('#strip').click()
    await opened(page)
    await page.getByRole('button', { name: /^送出这/ }).click()
    await expect(page.locator('#poster-png')).toBeVisible()
    return decodeGift(new URL(page.url()).hash)
  }
  const home = page.getByRole('button', { name: '回到首页' })
  await page.getByRole('button', { name: '给 TA 写一句' }).click()
  await memory.fill('只给阿白的橘子。')
  await page.locator('#from').fill('小屿')
  await send()

  // Refresh, start changing it, look at another letter, come back.
  await page.reload()
  await page.getByRole('button', { name: '修改内容' }).click()
  await memory.fill('只给阿白，刷新后改的。')
  await page.evaluate(next => { location.hash = next }, encodeGift({ kind: 'lamp', to: '小屿', from: '阿宁', memory: '那天你还没走。', body: '', hook: '', meta: '' }))
  await expect(page.locator('#strip')).toBeVisible()
  await page.goBack()
  await expect(memory).toHaveValue('只给阿白，刷新后改的。')
  expect(await send()).toMatchObject({ memory: '只给阿白，刷新后改的。', from: '小屿' })
  const toBai = page.url()

  // 阿宁's unsent words sit behind 阿白's share page. Changing 阿白's does not replace them.
  await page.goBack()
  await memory.fill('只给阿宁的雨伞。')
  await page.goForward()
  await expect(page).toHaveURL(toBai)
  await home.click()
  await expect(memory).toHaveValue('只给阿宁的雨伞。')
  expect(asked).toEqual(['写的内容还没包好，回首页就没有了。确定离开吗？'])
  expect(await send()).toMatchObject({ memory: '只给阿宁的雨伞。' })

  // Everything is wrapped now, so leaving asks nothing.
  leave = true
  await home.click()
  await expect(page.getByRole('heading', { name: '这一刻，你想起了谁？' })).toBeVisible()
  expect(asked).toHaveLength(1)
})

test('sharing an earlier envelope does not count newer words in the form as wrapped', async ({ page }) => {
  let asked = 0
  page.on('dialog', dialog => { asked++; return dialog.dismiss() })
  const memory = page.locator('#memory')
  const site = page.getByRole('link', { name: '岁岁有你 首页' })
  const payload = () => decodeGift(new URL(page.url()).hash)
  const sendOpened = async () => {
    await page.locator('#strip').click()
    await opened(page)
    await page.getByRole('button', { name: /^送出这/ }).click()
    await expect(page.locator('#poster-png')).toBeVisible()
  }
  await page.goto('./#write')
  await memory.fill('那条红围巾我还留着。')
  await page.locator('#from').fill('小屿')
  await page.getByRole('button', { name: /包好/ }).click()
  await page.locator('#strip').click()
  await opened(page)
  await page.getByRole('button', { name: '修改内容' }).click()
  await memory.fill('有花的那张卡片我也留着。')
  await page.getByRole('button', { name: '返回' }).click()
  await sendOpened()
  expect(payload()).toMatchObject({ memory: '那条红围巾我还留着。' })

  await page.goBack()
  await expect(memory).toHaveValue('有花的那张卡片我也留着。')
  await site.click()
  expect(asked).toBe(1)
  await page.getByRole('button', { name: '返回' }).click()
  expect(asked).toBe(2)
  await expect(memory).toHaveValue('有花的那张卡片我也留着。')
  await page.getByRole('button', { name: /包好/ }).click()
  await sendOpened()
  expect(payload()).toMatchObject({ memory: '有花的那张卡片我也留着。' })

  // Wrapped as it stands: both ways out agree that nothing would be lost.
  await page.goBack()
  await expect(memory).toHaveValue('有花的那张卡片我也留着。')
  await page.getByRole('button', { name: '返回' }).click()
  await expect(page.getByRole('heading', { name: '这一刻，你想起了谁？' })).toBeVisible()
  expect(asked).toBe(2)
})

test('leaving a sample or tapping the site name asks first only when words are unsent', async ({ page }) => {
  const asked: string[] = []
  page.on('dialog', dialog => { asked.push(dialog.type()); return dialog.dismiss() })
  await page.goto('./#little=lamp')
  await page.getByRole('button', { name: '用这张图写一件' }).click()
  await page.locator('#from').fill('小屿')
  const memory = page.locator('#memory')
  await memory.fill('那天你把伞给了我。')
  await page.getByRole('link', { name: '岁岁有你 首页' }).click()
  expect(asked).toEqual(['confirm'])
  await expect(memory).toHaveValue('那天你把伞给了我。')
  await page.getByRole('button', { name: '返回' }).click()
  await page.getByRole('button', { name: '回到年信' }).first().click()
  expect(asked).toHaveLength(2)
  await expect(page).toHaveURL(/#little=lamp$/)
  await page.getByRole('button', { name: '用这张图写一件' }).click()
  await expect(memory).toHaveValue('那天你把伞给了我。')
  // A name alone is not worth a question.
  await memory.fill('')
  await page.getByRole('link', { name: '岁岁有你 首页' }).click()
  await expect(page.getByRole('heading', { name: '这一刻，你想起了谁？' })).toBeVisible()
  expect(asked).toHaveLength(2)
})

test('the reader who tries a letter from the first screen comes back to that button', async ({ page }) => {
  const look = page.getByRole('button', { name: '先拆一封看看' })
  const strip = page.locator('#strip')
  for (const [width, height] of [[320, 568], [390, 664]]) {
    await page.setViewportSize({ width, height })
    await expect(look).toBeInViewport({ ratio: 1 })
    expect((await look.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    for (const way of ['button', 'back']) {
      await look.focus()
      await page.keyboard.press('Enter')
      await expect(strip).toBeVisible()
      if (way === 'back') await page.goBack()
      else {
        await page.getByRole('button', { name: '回到年信' }).first().focus()
        await page.keyboard.press('Enter')
      }
      await expect(look).toBeFocused()
      expect(await page.evaluate(() => scrollY)).toBe(0)
    }
  }
})

test('one suggestion at a time, and the first is about the picture the writer chose', async ({ page }) => {
  await page.goto('./#write')
  const hint = page.locator('#hint'), nudge = page.locator('#nudge')
  const ask = page.getByRole('button', { name: '给我个提示' })
  const cover = async (kind: string) => {
    await page.locator('#covers summary').click()
    await page.locator(`[data-cover=${kind}]`).click()
  }
  await expect(page.locator('#covers summary')).toContainText('剥好的橘子')
  await cover('scarf')
  await expect(page.locator('#extras')).not.toHaveAttribute('open')
  await expect(page.locator('#covers summary')).toBeFocused()
  await expect(hint).toBeEmpty()
  await ask.click()
  await expect(hint).toHaveText('有什么借来的小东西，你一直记到现在？')
  await cover('lamp')
  await expect(hint).toHaveText('有哪次陪伴，是你后来才发现的？')
  await page.locator('#memory').fill('新年快乐，万事如意')
  await expect(nudge).not.toBeEmpty()
  await expect(hint).toBeEmpty()
  await ask.click()
  await expect(hint).not.toBeEmpty()
  await expect(nudge).toBeEmpty()
  await expect(page.locator('#memory')).toHaveValue('新年快乐，万事如意')
})

test('a name or picture chosen before any words is kept', async ({ page }) => {
  await page.goto('./' + encodeGift({ kind: 'lamp', to: '小屿', from: '阿宁', memory: '那天你还没走。', body: '', hook: '', meta: '' }))
  await page.locator('#strip').click()
  await opened(page)
  const answer = page.getByRole('button', { name: '我也记得一件，写给阿宁' })
  await answer.click()
  await page.locator('#from').fill('屿哥')
  await page.locator('#extras > summary').click()
  await page.locator('#to').fill('宁宁')
  await page.locator('#covers summary').click()
  await page.locator('[data-cover=scarf]').click()
  await page.getByRole('button', { name: '返回' }).click()
  await answer.click()
  await expect(page.locator('#from')).toHaveValue('屿哥')
  await expect(page.locator('#to')).toHaveValue('宁宁')
  await expect(page.locator('#covers summary')).toContainText('忘还的围巾')
})

test('a mistake is explained beside its own field, and only an optional one opens the fold', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./#write')
  const warning = page.getByRole('alert')
  const wrap = page.getByRole('button', { name: /包好/ })
  const lines = '一\n二\n三\n四\n五\n六\n七'
  await page.locator('#from').fill('阿宁')
  await page.locator('#memory').fill(lines)
  await wrap.click()
  await expect(warning).toHaveText('最多 6 行，删掉几处换行再试试。')
  await expect(warning).toBeInViewport({ ratio: 1 })
  await expect(page.locator('#memory')).toBeFocused()
  await expect(page.locator('#memory + #warning')).toHaveCount(1)
  // Beside the field and on screen, not only focused.
  await expect(page.locator('#memory')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('#extras')).not.toHaveAttribute('open')
  await page.locator('#memory').fill('那天你说别急。')
  await expect(warning).toBeEmpty()
  await page.locator('#extras > summary').click()
  await page.locator('#body').fill(lines)
  await page.locator('#extras > summary').click()
  await wrap.click()
  await expect(page.locator('#extras')).toHaveAttribute('open')
  await expect(page.locator('#body')).toBeFocused()
  await expect(page.locator('#body + #warning')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('#body')).toBeInViewport({ ratio: 1 })
  // With the fold open the button is far below; the first field still comes back whole.
  await page.locator('#body').fill('')
  await page.locator('#memory').fill(lines)
  await wrap.click()
  await expect(page.locator('#memory + #warning')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('#memory')).toBeInViewport({ ratio: 1 })
})

test('writing from a direct example returns to that day after a share refresh', async ({page}) => {
  await page.goto('./#little=firework')
  await expect(page.locator('h1')).toHaveText('那晚的光，只有十秒。')
  await page.getByRole('button', { name: /用这张图写/ }).click()
  await writeLetter(page)
  await page.reload()
  await page.getByRole('button', { name: '回到年信' }).click()
  await expect(page.locator('[data-sample=firework]')).toBeFocused()
  await expect(page.locator('[data-sample=firework]')).toBeInViewport()
})

test('a friend can reply and the creator can collect the envelope in a new tab', async ({ page, visitor }) => {
  const message = '山海有相逢，新年一起爬山吧！🧧'
  await page.getByRole('button', { name: '做一本十五天祝福历' }).click()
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
  await owner.getByRole('button', { name: '收下祝福' }).click()

  await owner.getByRole('button', { name: '生成新春纪念图' }).click()
  const picture = owner.getByRole('img', { name: '小明的新春纪念图' })
  await expect(picture).toHaveAttribute('src', /^data:image\/jpeg/)
  await expect(picture).toHaveJSProperty('naturalWidth', 1080)
})

test('a gift filled by its maker and a helper reaches the recipient in one link', async ({ page, visitor }) => {
  await page.getByRole('button', { name: '做一本十五天祝福历' }).click()
  await page.getByRole('button', { name: /送给家人/ }).click()
  await page.getByLabel('收件人').fill('外婆')
  await page.getByLabel('你的署名').fill('小明')
  await page.getByLabel('开始日期').fill('2026-01-01')
  await page.getByRole('button', { name: '开始写祝福' }).click()
  await expect(page.getByRole('button', { name: '送出祝福历' })).toHaveCount(0)
  await page.locator('button.packet').first().click()
  await expect(page.getByLabel('你的署名')).toHaveValue('小明')
  await page.getByLabel('祝福内容').fill('外婆，我初二就到家！')
  await page.getByRole('button', { name: '放进红包' }).click()

  await page.getByRole('button', { name: '邀请亲友一起写' }).click()
  await visitor.goto((await shareLink(page)).href)
  await expect(visitor.getByText('小明 邀你一起给 外婆 写新春祝福')).toBeVisible()
  await visitor.locator('button.packet').nth(1).click()
  await visitor.getByLabel('你的署名').fill('表姐')
  await visitor.getByLabel('祝福内容').fill('外婆，给您带了新茶。')
  await visitor.getByRole('button', { name: '生成回信链接' }).click()
  await expect(visitor.getByText('把回信链接私发给 小明')).toBeVisible()
  const reply = await shareLink(visitor)
  await page.goto(reply.href)
  await page.getByRole('button', { name: '收进祝福历' }).click()
  await page.getByRole('button', { name: '送出祝福历' }).click()
  const gift = await shareLink(page)

  // The maker can look at the gift, but accepting it here would replace their draft.
  await page.getByRole('button', { name: '预览礼物' }).click()
  await expect(page.getByRole('button', { name: '把它送出去' })).toBeVisible()
  await expect(page.getByRole('button', { name: /收下/ })).toHaveCount(0)

  await visitor.goto(gift.href)
  await expect(visitor.getByText('小明 为你准备了 2 封祝福')).toBeVisible()
  await visitor.getByRole('button', { name: '收下祝福历' }).click()
  await visitor.locator('button.packet').first().click()
  await expect(visitor.getByText('外婆，我初二就到家！')).toBeVisible()
  await visitor.reload()
  await expect(visitor.getByText('外婆，你已收到 2 / 15 份祝福')).toBeVisible()
  await expect(visitor.getByText('已拆 1 / 15')).toBeVisible()
})

test('gift links return to the local calendar and identical greetings on different days stay distinct', async ({ page }) => {
  const cover = { id: newId(), recipient: '外婆', start: '2099-02-01', theme: 'plum' } as const
  const first = { id: newId(), day: 1, sender: '小明', message: '新年快乐！', opened: false }
  const second = { ...first, id: newId(), day: 2 }
  const draft = { ...cover, maker: '小明', entries: [first] }
  const original = './' + toHash(makeGift(draft))
  const local = new URL('#book=' + cover.id, page.url()).href

  await page.goto(original)
  await page.getByRole('button', { name: '收下祝福历' }).click()
  await expect(page).toHaveURL(local)
  await page.goto(original)
  await expect(page).toHaveURL(local)
  await expect(page.getByText('外婆，你已收到 1 / 15 份祝福')).toBeVisible()

  await page.goto('./' + toHash(makeGift({ ...draft, entries: [first, second] })))
  await page.getByRole('button', { name: '收下祝福', exact: true }).click()
  await expect(page).toHaveURL(local)
  await expect(page.getByText('外婆，你已收到 2 / 15 份祝福')).toBeVisible()
  await page.getByRole('button', { name: '邀请亲友', exact: true }).click()
  expect(fromHash((await shareLink(page)).hash)).toEqual({ kind: 'invite', ...cover, taken: [1, 2] })
  await expect(page).toHaveURL(local)
})

test('a failed gift save leaves the original link available for a retry', async ({ page }) => {
  const id = newId()
  const gift = makeGift({
    id, recipient: '外婆', maker: '小明', start: '2099-02-01', theme: 'plum',
    entries: [{ id: newId(), day: 1, sender: '小明', message: '新年快乐！', opened: false }],
  })
  const url = new URL(toHash(gift), page.url())
  await page.goto(url.href)
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError') }
  })
  await page.getByRole('button', { name: '收下祝福历' }).click()
  await expect(page.getByRole('dialog')).toContainText('浏览器无法保存')
  await expect(page).toHaveURL(url.href)
  await page.reload()
  await page.getByRole('button', { name: '收下祝福历' }).click()
  await expect(page).toHaveURL(new URL('#book=' + id, url).href)
})

test('a reply rebuilds a lost calendar, and a deleted letter can be collected again', async ({ page, visitor }) => {
  const reply = toHash({
    kind: 'reply', calendarId: newId(), recipient: '小明', cover: { start: '2099-02-01', theme: 'lantern' },
    entry: { id: newId(), day: 5, sender: '阿玲', message: '春天见！', opened: false },
  })
  await visitor.goto(new URL(reply, page.url()).href)
  await visitor.getByRole('button', { name: '我是小明，收进祝福历' }).click()
  await expect(visitor.getByText('小明，你已收到 1 / 15 份祝福')).toBeVisible()

  await visitor.getByRole('button', { name: /2099-02-05 待开启 阿玲/ }).click()
  await visitor.getByRole('button', { name: '删除这封祝福' }).click()
  await visitor.getByRole('button', { name: '确认删除' }).click()
  await expect(visitor.getByText('小明，你已收到 0 / 15 份祝福')).toBeVisible()

  await visitor.goto(new URL(reply, page.url()).href)
  await visitor.getByRole('button', { name: '收进祝福历', exact: true }).click()
  await expect(visitor.getByRole('button', { name: /2099-02-05 待开启 阿玲/ })).toBeVisible()
})

test('one letter on the last day promises only that day, even if copying is blocked', async ({ page, visitor }) => {
  await page.getByRole('button', { name: '做一本十五天祝福历' }).click()
  await page.getByRole('button', { name: /送给家人/ }).click()
  await page.getByLabel('收件人').fill('外婆')
  await page.getByLabel('你的署名').fill('小七')
  await page.getByLabel('开始日期').fill('2027-02-06')
  await page.getByRole('button', { name: '开始写祝福' }).click()
  await page.locator('button.packet').last().click()
  await page.getByLabel('祝福内容').fill('给你留了一碗汤圆。')
  await page.getByRole('button', { name: '放进红包' }).click()
  await page.getByRole('button', { name: '送出祝福历' }).click()
  const gift = await shareLink(page)
  await expect(page.locator('.share')).toContainText('第一封从 2027-02-20')
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
    document.execCommand = () => { throw new Error('copy blocked') }
  })
  await page.getByRole('button', { name: '复制文案和链接' }).click()
  await expect(page.getByText('请长按上面的链接复制')).toBeVisible()
  await expect(page.locator('.share textarea')).toHaveCount(0)
  await visitor.goto(gift.href)
  await expect(visitor.getByText('小七 为你准备了 1 封祝福')).toBeVisible()
  await expect(visitor.getByText(/第一封从 2027-02-20/)).toBeVisible()
})

test('a card opens directly from its URL in a different browser', async ({ page, visitor }) => {
  const message = '祝你岁岁平安，常有好事发生！'
  await page.getByRole('button', { name: '写张新春贺卡' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: '写张新春贺卡' })).toBeVisible()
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

test('pasting future replies twice keeps them sealed once and shares only their occupied days', async ({ page, visitor }) => {
  await page.getByRole('button', { name: '做一本十五天祝福历' }).click()
  await page.getByLabel('我的昵称').fill('阿南')
  await page.getByLabel('开始日期').fill('2099-02-01')
  await page.getByRole('button', { name: '创建并邀请' }).click()
  const url = await shareLink(page)
  const invite = fromHash(url.hash)
  if (invite?.kind !== 'invite') throw new Error('Expected an invitation link')
  await page.getByRole('button', { name: '查看我的祝福历' }).click()

  const entry = { id: newId(), day: 3, sender: '小葵', message: '等春天一起看花！', opened: false }
  const other = { ...entry, id: newId(), sender: '阿北' }
  // Two chat messages copied together, each with words around its link.
  const pasted = [entry, other].map(entry => {
    url.hash = toHash({ kind: 'reply', calendarId: invite.id, recipient: invite.recipient, entry })
    return entry.sender + '：红包写好啦，点开收下：\n' + url.href + '\n新年见！'
  }).join('\n')
  for (const result of ['收下 2 封新祝福', '之前已经收好了']) {
    await page.getByRole('button', { name: '导入回信' }).click()
    await page.getByLabel('回信链接').fill(pasted)
    await page.getByRole('button', { name: '收进祝福历' }).click()
    await expect(page.getByRole('dialog')).toContainText(result)
    await page.getByRole('button', { name: '知道了' }).click()
    await expect(page.getByText('你已收到 2 / 15 份祝福')).toBeVisible()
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
  expect(fromHash(refreshed.hash)).toEqual({ ...invite, taken: [3, 4] })
  await visitor.goto(refreshed.href)
  await expect(visitor.getByRole('button', { name: /2099-02-03 已有人选/ })).toBeDisabled()
  await expect(visitor.getByText(entry.sender)).toHaveCount(0)
  await expect(visitor.getByText(entry.message)).toHaveCount(0)
})

test('a batch that exceeds the last free slot saves nothing and a duplicate takes no space', async ({ page }) => {
  const calendarId = newId()
  const links = Array.from({ length: 16 }, (_, i) => new URL(toHash({
    kind: 'reply', calendarId, recipient: '小明', cover: { start: '2099-02-01', theme: 'plum' },
    entry: { id: newId(), day: Math.min(i + 1, 15), sender: '亲友' + (i + 1), message: '新年快乐！', opened: false },
  }), page.url()).href)
  async function paste(batch: string[]) {
    await page.getByRole('button', { name: '导入回信' }).click()
    await page.getByLabel('回信链接').fill(batch.join('\n'))
    await page.getByRole('button', { name: '收进祝福历' }).click()
  }
  await page.goto(links[0])
  await page.getByRole('button', { name: '我是小明，收进祝福历' }).click()
  await paste(links.slice(1, 14))
  await page.getByRole('button', { name: '知道了' }).click()
  await expect(page.getByText('你已收到 14 / 15 份祝福')).toBeVisible()

  await paste([links[14], '#v1='])
  await expect(page.getByRole('alert')).toContainText('请粘贴完整的回信链接')
  await page.reload()
  await expect(page.getByText('你已收到 14 / 15 份祝福')).toBeVisible()
  await paste(links.slice(14))
  await expect(page.getByRole('alert')).toContainText('本次没有导入任何回信')
  await expect(page.getByRole('alert')).toContainText('空位不足')
  await page.reload()
  await expect(page.getByText('你已收到 14 / 15 份祝福')).toBeVisible()
  await paste([links[0], links[15]])
  await expect(page.getByRole('dialog')).toContainText('收下 1 封新祝福')
  await page.getByRole('button', { name: '知道了' }).click()
  await expect(page.getByText('你已收到 15 / 15 份祝福')).toBeVisible()
  await expect(page.getByRole('button', { name: /2099-02-15 待开启 亲友16/ })).toBeVisible()
})

test('a damaged link offers a way home and a future card stays sealed', async ({ page }) => {
  await page.goto('./#v1=broken')
  await expect(page.getByRole('heading', { name: '链接无法打开' })).toBeVisible()
  await page.getByRole('button', { name: '回到首页' }).click()
  await expect(page.getByRole('region', { name: '别人还记得这些' })).toBeVisible()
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

test('a public letter never opens or modifies the corresponding future personal day', async ({ page }) => {
  const id = newId()
  const message = '只在未来开启的第十五封信'
  const gift = makeGift({
    id, recipient: '阿枝', maker: '小雨', start: '2099-02-01', theme: 'plum',
    entries: [{ id: newId(), day: 15, sender: '小雨', message, opened: false }],
  })
  await page.goto('./' + toHash(gift))
  await page.getByRole('button', { name: '收下祝福历' }).click()
  await expect(page.locator('button.packet')).toHaveCount(15)
  const saved = await page.context().storageState()
  await page.goto('./#little')
  await page.locator('[data-sample=firework]').click()
  await page.locator('#strip').click()
  await opened(page)
  await expect(page.getByRole('heading', { name: /一小簇金色的光/ })).toBeVisible()
  await page.getByRole('button', { name: '回到年信' }).click()
  await expect(page.locator('[data-sample=firework]')).toBeFocused()
  await page.goto('./#book=' + id)
  await expect(page.locator('[data-sample]')).toHaveCount(0)
  await page.locator('button.packet').last().click()
  await expect(page.getByText('还没到拆信的日子')).toBeVisible()
  await expect(page.getByText(/2099-02-15 北京时间零点开启/)).toBeVisible()
  await expect(page.getByText(message)).toHaveCount(0)
  expect(await page.context().storageState()).toEqual(saved)
})

test('keyboard users return to the same date and scroll position with motion reduced', async ({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  const packet=page.locator('[data-sample=firework]')
  await page.getByRole('button',{name:'看全部 15 封'}).press('Enter')
  await packet.scrollIntoViewIfNeeded()
  await packet.focus()
  const top=await packet.evaluate(el=>el.getBoundingClientRect().top)
  await page.keyboard.press('Enter')
  await expect(page.locator('.pack h1')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('#strip')).toBeFocused()
  await page.keyboard.press('Space')
  // With motion reduced the letter is simply open, and focus is on the memory.
  await expect(page.locator('.lift,.folding')).toHaveCount(0)
  await expect(page.locator('.note h1')).toBeFocused()
  await expect(page.locator('.rest')).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: '留张小签' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(packet).toBeFocused()
  await expect.poll(async()=>Math.abs(await packet.evaluate(el=>el.getBoundingClientRect().top)-top)).toBeLessThan(3)
})

test('one tear opens the whole letter, and a tap on the way finishes it', async ({ page }) => {
  await page.goto('./#little=lamp')
  // Observe the real click after the app handles it, before the 905ms cover
  // can disappear while the browser is waiting for another test command.
  const strip = page.locator('#strip')
  const opening = await strip.evaluateHandle(() => {
    const result = { focused: false, moved: [] as string[], tapped: false }
    document.addEventListener('click', () => {
      const folds = document.querySelectorAll('.fold.folding')
      if (folds.length !== 1) return
      result.focused = document.activeElement === document.querySelector('.note h1')
      result.moved = folds[0].getAnimations().flatMap((a) =>
        (a.effect as KeyframeEffect).getKeyframes().flatMap((k) => Object.keys(k)))
      const cover = document.querySelector<HTMLElement>('.lift')
      if (cover) {
        cover.click()
        result.tapped = true
      }
    }, { once: true })
    return result
  })
  await strip.click()
  const { focused, moved, tapped } = await opening.jsonValue()
  expect(tapped).toBe(true)
  expect(focused).toBe(true)
  expect(new Set(moved.filter((k) => !['offset', 'easing', 'composite', 'computedOffset'].includes(k)))).toEqual(new Set(['transform', 'opacity']))
  await expect(page.locator('.lift,.folding,.later')).toHaveCount(0)
  // Nothing to answer and nothing left to open.
  await expect(page.locator('.note h1')).toHaveText(/耳机/)
  await expect(page.locator('.rest')).toContainText('巧了，我也还没忙完')
  await expect(page.locator('.note button')).toHaveCount(0)
  await expect(page.locator('.note h1')).toBeFocused()

  // Left alone it finishes by itself, and tabbing on before it does keeps the reader's place.
  await page.reload()
  await page.locator('#strip').press('Enter')
  await page.keyboard.press('Tab')
  const save = page.getByRole('button', { name: '留张小签' })
  await expect(save).toBeFocused()
  await expect(page.locator('.lift,.folding')).toHaveCount(0)
  await page.waitForTimeout(1300)
  await expect(save).toBeFocused()
  // With the cover gone and the letter still unfolding, one press of a button is enough.
  await page.reload()
  // Pause during the click generated by Enter, before the fold can finish.
  await strip.evaluate(() => {
    document.addEventListener('click', () => {
      document.querySelector('.fold')!.getAnimations({ subtree: true }).forEach(a => a.pause())
    }, { once: true })
  })
  await strip.press('Enter')
  await expect(page.locator('.lift')).toHaveCount(0)
  await expect(page.locator('.fold.folding')).toHaveCount(1)
  await page.keyboard.press('Tab')
  await expect(save).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: '一张新春小签' })).toBeVisible()
  await page.reload()
  await page.locator('#strip').click()
  await expect(page.locator('.lift,.folding')).toHaveCount(0)
  // Coming back from another page shows it open at once.
  await save.click()
  await page.getByRole('button', { name: '回到信里' }).click()
  await expect(page.locator('.rest')).toBeVisible()
  await expect(page.locator('.folding')).toHaveCount(0)
})

test('a reader underlines one sentence by keyboard, and the reply starts from what they did', async ({ page, visitor }) => {
  await page.goto('./#write')
  await page.locator('#memory').fill('那天你说别急，我就真的不急了。')
  await page.locator('#extras > summary').click()
  await page.locator('#body').fill('谢谢你。后来每次着急都想起那句话。')
  await page.locator('#from').fill('阿宁')
  await page.getByRole('button', { name: /包好/ }).click()
  await page.locator('#strip').click()
  await opened(page)
  // The writer's own preview offers nothing to underline.
  await expect(page.locator('.pick')).toHaveCount(0)
  await page.getByRole('button', { name: /^送出这/ }).click()
  const link = page.url()

  for (const [mark, prefill] of [
    [null, ''],
    ['后来每次着急都想起那句话。', '“后来每次着急都想起那句话”这句，我很喜欢。'],
  ] as const) {
    await visitor.goto('about:blank')
    await visitor.goto(link)
    await visitor.locator('#strip').click()
    await opened(visitor)
    await expect(visitor.getByRole('button', { name: '谢谢你。' })).toHaveCount(0)
    if (mark) {
      const line = visitor.getByRole('button', { name: mark })
      await line.focus()
      await visitor.keyboard.press('Enter')
      await expect(line).toHaveAttribute('aria-pressed', 'true')
      // One at a time: Space on another moves the line, again takes it away.
      const other = visitor.getByRole('button', { name: '那天你说别急，我就真的不急了。' })
      await other.focus()
      await visitor.keyboard.press('Space')
      await expect(other).toHaveAttribute('aria-pressed', 'true')
      await expect(line).toHaveAttribute('aria-pressed', 'false')
      await visitor.keyboard.press('Space')
      await expect(visitor.locator('[aria-pressed=true]')).toHaveCount(0)
      await expect(visitor.getByRole('button', { name: '回一句', exact: true })).toBeVisible()
      await line.focus()
      await visitor.keyboard.press('Enter')
      await expect(visitor.getByRole('button', { name: '看看划了线的信' })).toBeVisible()
      await visitor.getByRole('button', { name: '留张小签' }).click()
      await visitor.getByRole('button', { name: '回到信里' }).click()
      await expect(visitor.getByRole('button', { name: mark })).toHaveAttribute('aria-pressed', 'true')
      await visitor.getByRole('button', { name: '看看划了线的信' }).click()
      await expect(visitor.locator('#png')).toHaveJSProperty('complete', true)
      await visitor.getByRole('button', { name: '也回一句话' }).click()
    } else {
      await visitor.getByRole('button', { name: '回一句', exact: true }).click()
    }
    await expect(visitor.getByLabel('回给阿宁的话')).toHaveValue(prefill)
    if (mark) continue
    await expect(visitor.getByRole('button', { name: /记得|忘了/ })).toHaveCount(0)
    await visitor.getByRole('button', { name: '谢谢你想着我' }).click()
    await expect(visitor.getByLabel('回给阿宁的话')).toHaveValue('谢谢你想着我。')
  }
  expect(await visitor.context().storageState()).toEqual({ cookies: [], origins: [] })
})

test('the lines the writer previews are the lines the reader gets, with or without word breaking', async ({ page, visitor }) => {
  // The rows as laid out, read from where each character sits.
  const rows = (p: Page) => p.evaluate(() => ['.note .hook', '.note h1', '.rest p'].map((part) => {
    const out: { y: number; text: string }[] = []
    const walk = document.createTreeWalker(document.querySelector(part)!, NodeFilter.SHOW_TEXT)
    for (let node = walk.nextNode() as Text | null; node; node = walk.nextNode() as Text | null) {
      for (let i = 0; i < node.length; i++) {
        const range = document.createRange()
        range.setStart(node, i)
        range.setEnd(node, i + 1)
        const box = range.getBoundingClientRect()
        if (!box.width) continue
        const last = out.at(-1)
        if (last && Math.abs(last.y - box.bottom) < 9) last.text += node.data[i]
        else out.push({ y: box.bottom, text: node.data[i] })
      }
    }
    return out.map((row) => row.text)
  }))
  for (const p of [page, visitor]) await p.emulateMedia({ reducedMotion: 'reduce' })
  const letters = [
    ['上次你说只吃一口，最后把我半碗面都吃完了。', '那天加班到十一点，你给我留了一盏灯和半个红薯。', '你管这叫一人一半？'],
    ['十个手指头都冻僵了……你说，手给我。', '你说「再吃一口」就把我的面吃完了！！谢谢你。', '你在火车站送我，车开了还一直跟着跑。'],
    ['W'.repeat(60), '妈，你每次挂电话都说没事，其实我听得出来。', '真的吗？'],
  ]
  for (const words of [true, false]) {
    if (!words) for (const p of [page, visitor]) await p.addInitScript(() => delete (Intl as any).Segmenter)
    for (const width of [320, 390]) {
      for (const p of [page, visitor]) await p.setViewportSize({ width, height: 700 })
      for (const [memory, body, hook] of letters) {
        await page.goto('about:blank')
        await page.goto('./#write')
        await page.locator('#memory').fill(memory)
        await page.locator('#from').fill('阿宁')
        await page.locator('#extras > summary').click()
        await page.locator('#body').fill(body)
        await page.locator('#hook').fill(hook)
        await page.getByRole('button', { name: /包好/ }).click()
        await page.getByRole('button', { name: '预览正文' }).click()
        const preview = await rows(page)
        await visitor.goto('about:blank')
        await visitor.goto(new URL('./', page.url()).href + encodeGift({ kind: 'noodle', to: '', from: '阿宁', memory, body, hook, meta: '12242' }))
        await visitor.locator('#strip').click()
        await opened(visitor)
        expect(await rows(visitor)).toEqual(preview)
        expect(await visitor.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
        if (words) for (const part of preview) if (part.length > 1 && !part[0].startsWith('W')) expect(part.at(-1)!.replace(/\p{P}/gu, '').length, part.join(' / ')).toBeGreaterThan(1)
      }
    }
  }
})

test('the cover says what the writer chose, through new words, another picture, a refresh and the reply', async ({ page, visitor }) => {
  const cover = (p: Page) => p.locator('.pack h1')
  const wrap = (p: Page) => p.getByRole('button', { name: /包好/ }).click()
  const share = async (p: Page) => {
    await p.getByRole('button', { name: '预览正文' }).click()
    await p.getByRole('button', { name: /^送出这/ }).click()
    await expect(p.locator('#poster-png')).toBeVisible()
    const title = await p.title()
    await expect(p.locator('#poster-png')).toHaveAttribute('alt', '封面图：' + title)
    expect((await p.locator('#share-text').inputValue()).split('\n')).toEqual([title + '，点开拆：', p.url()])
    return title
  }
  await page.goto('./#write')
  // Words that sound like a memory are not taken for one: the writer decides.
  await page.locator('#memory').fill('去年已经够忙了，今年好好休息')
  await page.locator('#from').fill('阿宁')
  await page.locator('#extras > summary').click()
  await page.locator('#to').fill('小屿')
  await expect(page.locator('#cover-line')).toHaveText('封面：小屿 亲启 · 阿宁给你留了一句话')
  await page.locator('#body').fill('有你在真好。')
  await expect(page.locator('#cover-line')).toHaveText('封面：小屿 亲启 · 阿宁给你留了几句话')
  await page.locator('#body').fill('')
  await wrap(page)
  await expect(cover(page)).toHaveAccessibleName('阿宁给你留了一句话')

  // Going on comes first and stands out; other words for the cover are there for who wants them.
  await expect(page.locator('.foot button')).toHaveText(['预览正文', '换成「我还记得」'])
  // One tap changes it; the button then offers the way back, and is still in focus.
  await page.getByRole('button', { name: '封面换成「我还记得」' }).click()
  await expect(cover(page)).toHaveAccessibleName('阿宁还记得一件小事')
  await expect(page.getByRole('button', { name: '封面换成「一句话」' })).toBeFocused()
  await expect(page.getByRole('status')).toHaveText('封面现在写着：阿宁还记得一件小事')

  await page.getByRole('button', { name: '修改内容' }).click()
  await page.locator('#memory').fill('你把橘子剥好，放在我手边。')
  await expect(page.locator('#cover-line')).toHaveText('封面：小屿 亲启 · 阿宁还记得一件小事')
  await page.locator('#covers summary').click()
  await page.locator('[data-cover=scarf]').click()
  await wrap(page)
  await expect(cover(page)).toHaveAccessibleName('阿宁还记得一件小事')
  await expect(page.locator('.stage img')).toHaveAttribute('alt', '忘还的围巾')
  expect(await share(page)).toBe('阿宁还记得一件小事')
  await page.reload()
  await page.getByRole('button', { name: '看封面' }).click()
  await expect(cover(page)).toHaveAccessibleName('阿宁还记得一件小事')
  await page.getByRole('button', { name: '封面换成「一句话」' }).click()
  await expect(cover(page)).toHaveAccessibleName('阿宁给你留了一句话')
  expect(await share(page)).toBe('阿宁给你留了一句话')
  const line = page.url()
  await page.getByRole('button', { name: '看封面' }).click()
  await page.getByRole('button', { name: '封面换成「我还记得」' }).click()
  expect(await share(page)).toBe('阿宁还记得一件小事')
  const thing = page.url()

  // The reader's cover is the one previewed, and an answer comes back in the same voice.
  for (const [url, title, back, question, answer, other] of [
    [line, '阿宁给你留了一句话', '也给阿宁写一句', '想跟阿宁说句什么？', '小屿给你回了一句话', '小屿也记得一件小事'],
    [thing, '阿宁还记得一件小事', '我也记得一件，写给阿宁', '你也记得一件和阿宁有关的小事吗？', '小屿也记得一件小事', '小屿给你回了一句话'],
  ]) {
    await visitor.goto('about:blank')
    await visitor.goto(url)
    await expect(cover(visitor)).toHaveAccessibleName(title)
    await expect(visitor).toHaveTitle(title)
    await visitor.locator('#strip').click()
    await opened(visitor)
    await expect(visitor.locator('.note .to')).toHaveText('小屿：')
    await visitor.getByRole('button', { name: back }).click()
    await expect(visitor.getByRole('heading', { name: question })).toBeVisible()
    await visitor.locator('#memory').fill('我也是。')
    await wrap(visitor)
    await expect(cover(visitor)).toHaveAccessibleName(answer)
    await visitor.getByRole('button', { name: other.endsWith('小事') ? '封面换成「我也记得」' : '封面换成「一句话」' }).click()
    await expect(cover(visitor)).toHaveAccessibleName(other)
  }
})

test('letters sent before keep every word they were sent with', async ({ page }) => {
  const letter = { kind: 'noodle', to: '小屿', from: '阿宁', memory: '那碗面我还记得。', body: '', hook: '' }
  for (const [meta, title] of [['', '阿宁给你留了一件去年没说的小事'], ['02033', '阿宁给你留了一件去年没说的小事'], ['r', '阿宁也记得一件小事'], ['02033r', '阿宁也记得一件小事']]) {
    const link = encodeGift({ ...letter, meta })
    expect(link).toMatch(/^#g2=/)
    await page.goto('about:blank')
    await page.goto('./' + link)
    await expect(page).toHaveTitle(title)
    await expect(page.locator('.pack h1')).toHaveAccessibleName(title)
    await expect(page.locator('.postmark')).toHaveCount(meta.startsWith('0') ? 1 : 0)
    await page.locator('#strip').click()
    await opened(page)
    await expect(page.locator('.note .to')).toHaveText('小屿，过年好！')
    await page.getByRole('button', { name: '就读到这里' }).click()
    await expect(page.getByRole('heading', { name: '小屿，新年快乐。' })).toBeVisible()
  }
  await page.goto('about:blank')
  await page.goto('./' + encodeGift({ ...letter, to: '', meta: '' }))
  await expect(page.locator('.pack .from')).toHaveText('一封新年信')
  await page.locator('#strip').click()
  await opened(page)
  await expect(page.locator('.note .to')).toHaveText('过年好！')

  // A new one says nothing the writer did not: no greeting where there is no name.
  await page.goto('about:blank')
  await page.goto('./' + encodeGift({ ...letter, to: '', meta: '202612242l' }))
  await expect(page.locator('.pack .from')).toHaveText('一封信')
  await page.locator('#strip').click()
  await opened(page)
  await expect(page.locator('.note .to')).toHaveCount(0)
  await page.getByRole('button', { name: '就读到这里' }).click()
  await expect(page.getByRole('heading', { name: '就读到这里。' })).toBeVisible()
})

test('the answer starts from the sentence underlined now, until the reader makes it theirs', async ({ page }) => {
  const reply = page.locator('#reply')
  const back = page.getByRole('button', { name: '回到信里' })
  const answerTo = async (key: string) => {
    await back.click()
    await page.locator('[data-pick="' + key + '"]').click()
    await page.getByRole('button', { name: '看看划了线的信' }).click()
    await page.getByRole('button', { name: '也回一句话' }).click()
  }
  const open = async (memory: string) => {
    await page.goto('about:blank')
    await page.goto('./' + encodeGift({ kind: 'noodle', to: '小屿', from: '阿宁', memory, body: '那天其实我心情很差。', hook: '', meta: '202612242m' }))
    await page.locator('#strip').click()
    await opened(page)
    await page.getByRole('button', { name: '回一句', exact: true }).click()
    await expect(reply).toHaveValue('')
  }
  await open('上次你说只吃一口。')
  await answerTo('memory:0')
  await expect(reply).toHaveValue('“上次你说只吃一口”这句，原来你还记得。')
  await answerTo('body:0')
  await expect(reply).toHaveValue('“那天其实我心情很差”这句，我看了好几遍。')
  // Taking the line away takes the quote with it.
  await back.click()
  await page.locator('[data-pick="body:0"]').click()
  await page.getByRole('button', { name: '回一句', exact: true }).click()
  await expect(reply).toHaveValue('')
  // Having forgotten is said only when the reader chooses to, and a choice stays.
  await page.getByRole('button', { name: '我都忘了' }).click()
  await answerTo('memory:0')
  await expect(reply).toHaveValue('我都忘了，你居然还记得。')

  // Their own words stay, and so does a field they emptied.
  for (const own of ['我那天也在等你。', '']) {
    await open('上次你说只吃一口，' + (own || '最后吃完了。'))
    await answerTo('memory:0')
    await reply.fill(own)
    await answerTo('body:0')
    await expect(reply).toHaveValue(own)
  }
})

test('a plain letter is never said to hold a memory, and nobody is asked for an answer', async ({ page, visitor }) => {
  // The letters here use none of these words, so any on screen would be the page's own.
  const claims = /小事|记得|去年|忘了|过年|新年|新春/
  const quiet = async (p: Page) => {
    const said = await p.locator('main, .foot, nav').evaluateAll((parts) => parts.map((part) =>
      [(part as HTMLElement).innerText, ...[...part.querySelectorAll('[aria-label],[alt],[download],textarea,input')].map((el) =>
        [el.getAttribute('aria-label'), el.getAttribute('alt'), el.getAttribute('download'), (el as HTMLInputElement).value].join(' '))].join(' ')).join(' '))
    expect(said + (p === page ? '' : await p.title())).not.toMatch(claims)
  }
  for (const [memory, hint] of [['今天看到这个，想给你看看。', '看完合上就好。喜欢哪一句，点一下能划线。'], ['万事如意！', '看完合上就好。']]) {
    await page.goto('about:blank')
    await page.goto('./#write')
    await page.locator('#memory').fill(memory)
    await page.locator('#from').fill('阿宁')
    await page.getByRole('button', { name: /包好/ }).click()
    await expect(page.locator('.pack h1')).toHaveAccessibleName('阿宁给你留了一句话')
    await page.getByRole('button', { name: '预览正文' }).click()
    await quiet(page)
    await page.getByRole('button', { name: '送出这封信' }).click()
    await expect(page.locator('#poster-png')).toBeVisible()
    await quiet(page)
    await visitor.goto('about:blank')
    await visitor.goto(page.url())
    await quiet(visitor)
    await visitor.locator('#strip').click()
    await opened(visitor)
    await expect(visitor.locator('.pick-hint')).toHaveText(hint)
    await quiet(visitor)
    if (memory.startsWith('今天')) {
      await visitor.locator('[data-pick]').click()
      await quiet(visitor)
      await visitor.getByRole('button', { name: '看看划了线的信' }).click()
      await quiet(visitor)
      await visitor.getByRole('button', { name: '也回一句话' }).click()
      await expect(visitor.locator('#reply')).toHaveValue('“今天看到这个，想给你看看”这句，我很喜欢。')
      await quiet(visitor)
      await visitor.getByRole('button', { name: '回到信里' }).click()
    }
    await visitor.getByRole('button', { name: '留张小签' }).click()
    await expect(visitor.getByRole('heading', { name: '一张小签' })).toBeVisible()
    await quiet(visitor)
    await visitor.getByRole('button', { name: '回到信里' }).click()
    await visitor.getByRole('button', { name: '就读到这里' }).click()
    await quiet(visitor)
    await visitor.getByRole('button', { name: '也给阿宁写一句' }).click()
    await expect(visitor.getByRole('heading', { name: '想跟阿宁说句什么？' })).toBeVisible()
  }
  // What the writer says themselves is theirs, word for word.
  const own = '新年快乐！去年那件小事，我还记得。'
  await visitor.goto('about:blank')
  await visitor.goto('./' + encodeGift({ kind: 'noodle', to: '小屿', from: '阿宁', memory: own, body: '过年好！', hook: '', meta: '202702060l' }))
  await visitor.locator('#strip').click()
  await opened(visitor)
  await expect(visitor.locator('.note h1')).toHaveText(own)
  await expect(visitor.locator('.rest p')).toHaveText('过年好！')
})

test('a wrapped letter counts as changed when its words move, or its picture, names or cover do', async ({ page }) => {
  let asked = 0
  page.on('dialog', dialog => { asked++; return dialog.dismiss() })
  const site = page.getByRole('link', { name: '岁岁有你 首页' })
  const edit = page.getByRole('button', { name: '修改内容' })
  await page.goto('./#write')
  await page.locator('#memory').fill('到家了。')
  await page.locator('#from').fill('阿宁')
  await page.locator('#extras > summary').click()
  await page.locator('#body').fill('你也早点睡。\n\n谢谢你。')
  await page.getByRole('button', { name: /包好/ }).click()
  await page.getByRole('button', { name: '预览正文' }).click()
  await page.getByRole('button', { name: '送出这封信' }).click()
  await expect(page.locator('#poster-png')).toBeVisible()
  await edit.click()
  // The same characters, but another letter: this used to be lost without a word.
  await page.locator('#memory').fill('到家了。\n\n你也早点睡。')
  await page.locator('#body').fill('谢谢你。')
  await site.click()
  expect(asked).toBe(1)
  await page.locator('#memory').fill('到家了。')
  await page.locator('#body').fill('你也早点睡。\n\n谢谢你。')
  // Each of these alone is a change, and undoing it is none.
  await page.locator('#to').fill('小屿')
  await site.click()
  expect(asked).toBe(2)
  await page.locator('#to').fill('')
  await page.locator('#covers summary').click()
  await page.locator('[data-cover=scarf]').click()
  await site.click()
  expect(asked).toBe(3)
  await page.locator('#covers summary').click()
  await page.locator('[data-cover=tangerine]').click()
  await page.getByRole('button', { name: /包好/ }).click()
  await page.getByRole('button', { name: '封面换成「我还记得」' }).click()
  await site.click()
  expect(asked).toBe(4)
  await page.getByRole('button', { name: '封面换成「几句话」' }).click()
  await site.click()
  await expect(page.getByRole('heading', { name: '这一刻，你想起了谁？' })).toBeVisible()
  expect(asked).toBe(4)
})

test('switching the cover keeps the time it was wrapped; wrapping again takes the new one', async ({ page }) => {
  // The writer's own midnight, wherever this runs: the last minute before New Year's Day.
  await page.clock.setFixedTime(new Date(2027, 1, 5, 23, 59))
  await page.goto('./#write')
  await page.locator('#memory').fill('上次你说只吃一口。')
  await page.locator('#from').fill('阿宁')
  await page.getByRole('button', { name: /包好/ }).click()
  const mark = page.locator('.postmark')
  await expect(mark).toHaveAccessibleName(/腊月廿九.*深夜写的/)
  await page.clock.setFixedTime(new Date(2027, 1, 6, 9, 1))
  for (const words of [['我还记得', '一件小事'], ['一句话', '一句话'], ['我还记得', '一件小事']]) {
    await page.getByRole('button', { name: '封面换成「' + words[0] + '」' }).click()
    await expect(page.locator('.pack h1')).toHaveAccessibleName(new RegExp(words[1] + '$'))
    await expect(mark).toHaveAccessibleName(/腊月廿九.*深夜写的/)
  }
  await page.getByRole('button', { name: '修改内容' }).click()
  await page.getByRole('button', { name: /包好/ }).click()
  await expect(page.locator('.pack h1')).toHaveAccessibleName('阿宁还记得一件小事')
  await expect(mark).toHaveAccessibleName(/正月初一.*白天写的/)
})

test('a device with a wrong year is told so, and nothing is wrapped with it', async ({ page }) => {
  await page.clock.setFixedTime(new Date(1980, 0, 6, 12))
  await page.goto('./#write')
  await page.locator('#memory').fill('上次你说只吃一口。')
  await page.locator('#from').fill('阿宁')
  await page.getByRole('button', { name: /包好/ }).click()
  await expect(page.getByText('这台设备的日期好像不对，调好再包。')).toBeVisible()
  await expect(page.locator('.pack')).toHaveCount(0)
  await page.clock.setFixedTime(new Date(2026, 11, 24, 12))
  await page.getByRole('button', { name: /包好/ }).click()
  await expect(page.locator('.pack h1')).toHaveAccessibleName('阿宁给你留了一句话')
})

test('a letter without a name brings no greeting of its own, unless it was sent before', async ({ page }) => {
  for (const [meta, by] of [['202612242l', ''], ['202612242m', ''], ['12242', '新年好'], ['', '新年好']]) {
    await page.goto('about:blank')
    await page.goto('./' + encodeGift({ kind: 'noodle', to: '', from: '', memory: '到家了。', body: '', hook: '', meta }))
    await page.locator('#strip').click()
    await opened(page)
    await expect(page.locator('.by b')).toHaveText(by)
    await expect(page.locator('.note .stamp')).toBeVisible()
  }
})

test('older browsers without Array.at or Intl.Segmenter can write, read, underline and keep a letter', async ({ browser, baseURL }) => {
  const word = 'HappyNewYearToYouMyDearestFriend2027!'
  for (const missing of [['at'], ['at', 'Segmenter']]) {
    const context = await browser.newContext({ reducedMotion: 'reduce', locale: 'zh-CN' })
    const page = await context.newPage()
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript((gone) => {
      delete (Array.prototype as { at?: unknown }).at
      if (gone.includes('Segmenter')) delete (Intl as { Segmenter?: unknown }).Segmenter
      // What the picture really draws, and how far right it reaches.
      const drawn: [string, number][] = ((window as unknown as { drawn: unknown }).drawn = [])
      const fill = CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText = function (text, x, y, max) {
        const width = Math.min(this.measureText(text).width, max ?? Infinity)
        if (this.canvas.width === 1080) drawn.push([text, x + (this.textAlign === 'center' ? width / 2 : this.textAlign === 'right' ? 0 : width)])
        return max === undefined ? fill.call(this, text, x, y) : fill.call(this, text, x, y, max)
      }
    }, missing)
    // One already sent, one being sent now.
    await page.goto(baseURL + encodeGift({ kind: 'noodle', to: '小屿', from: '阿宁', memory: '上次你说只吃一口。', body: '', hook: '', meta: '12242' }))
    await expect(page.locator('.pack h1')).toHaveAccessibleName('阿宁给你留了一件去年没说的小事')
    await page.locator('#strip').click()
    await opened(page)
    await expect(page.locator('.note h1')).toHaveText('上次你说只吃一口。')
    await page.goto('about:blank')
    await page.goto(baseURL + '#write')
    await page.locator('#memory').fill(word)
    await page.locator('#from').fill('阿宁')
    await page.getByRole('button', { name: /包好/ }).click()
    await page.getByRole('button', { name: '封面换成「我还记得」' }).click()
    await page.getByRole('button', { name: '预览正文' }).click()
    await page.getByRole('button', { name: '送出这件小事' }).click()
    await expect(page.locator('#poster-png')).toBeVisible()
    const url = page.url()
    await page.goto('about:blank')
    await page.goto(url)
    await page.locator('#strip').click()
    await opened(page)
    await page.locator('[data-pick]').click()
    await page.evaluate(() => { (window as unknown as { drawn: unknown[] }).drawn.length = 0 })
    await page.getByRole('button', { name: '看看划了线的信' }).click()
    await expect(page.locator('main img[src^="data:"],main img[src^="blob:"]')).toBeVisible()
    const drawn = await page.evaluate(() => (window as unknown as { drawn: [string, number][] }).drawn)
    const rows = drawn.filter(([text]) => text && word.includes(text))
    expect(rows.length).toBeGreaterThan(1)
    expect(rows.map(([text]) => text).join('')).toBe(word)
    // The paper's own margin is 106 on either side.
    for (const [text, right] of rows) expect(right, text).toBeLessThanOrEqual(1080 - 106)
    expect(errors).toEqual([])
    await context.close()
  }
})
