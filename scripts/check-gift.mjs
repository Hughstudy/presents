// Run against the normal production build. No deployed site, test account or network service required.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { readFileSync, mkdirSync } from 'node:fs'
import { chromium, webkit } from 'playwright'
import { stories } from '../gift/stories.js'
import { decodeGift } from '../gift/link.js'

const output = process.argv[2] || '.local/gift-results'
mkdirSync(output, { recursive: true })
const mime = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript',
  css: 'text/css',
  webp: 'image/webp',
  png: 'image/png',
  svg: 'image/svg+xml',
}
const server = createServer((req, res) => {
  const file = req.url.replace(/^\/(?:presents\/)?/, '') || 'index.html'
  if (file === 'index.html' || /^assets\/[\w.-]+$/.test(file)) {
    try {
      const body = readFileSync('dist/' + file)
      res.writeHead(200, { 'Content-Type': mime[file.split('.').pop()] }).end(body)
      return
    } catch {
      /* no HTML fallback for missing assets */
    }
  }
  res.writeHead(404).end()
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port
const draft = {
  kind: 'lamp',
  to: '小屿',
  from: '阿宁',
  memory: '我走到楼下才发现，\n你还在窗口冲我挥手。',
  body: '那天真的特别冷。\n谢谢你，等我上了车才走。',
}
const special = '“别急” 🍊\n<img src=x>#?&+ / 100%'
const oldMessage = '过年一起去看海。'
const old =
  '#v1=' +
  Buffer.from(JSON.stringify(['c', '小满', '阿禾', oldMessage, 'plum', '2020-01-01'])).toString('base64url')
const go = (p, target) =>
  p
    .locator('[data-go="' + target + '"]')
    .first()
    .click()
const problems = []

async function suite(browser, engine, width, height, path) {
  const base = origin + path
  const main = width === 390 && engine === 'chromium'
  const client = async (granted = false) => {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 600,
      isMobile: width < 600,
      locale: 'zh-CN',
      permissions: granted && engine === 'chromium' ? ['clipboard-read', 'clipboard-write'] : [],
      reducedMotion: width === 390 ? 'no-preference' : 'reduce',
    })
    page.setDefaultTimeout(6000)
    page.on('pageerror', () => problems.push('page exception'))
    page.on('response', (response) => {
      if (response.status() >= 400) problems.push('HTTP ' + response.status())
    })
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url())
      if (url.origin !== origin || url.search || !url.pathname.startsWith(path)) {
        problems.push('unexpected request')
        return route.abort()
      }
      return route.continue()
    })
    return page
  }
  async function capture(page, name) {
    await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())))
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name)
    if (main) await page.screenshot({ path: output + '/' + name + '.png' })
  }
  const a = await client(true)
  await a.goto(base)
  const entry = a.locator('.year-letters')
  await entry.waitFor()
  assert.equal(await a.locator('section.calendar').count(), 1)
  assert.equal(await a.locator('.shelf, .little-entry, .packet').count(), 0)
  assert.equal(await a.locator('[data-sample]').count(), 15)
  assert.ok(await entry.evaluate((el) => el.getBoundingClientRect().top < innerHeight))
  await a.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)))
  await capture(a, '00-home')
  const tiles = await a.locator('[data-sample]').evaluateAll((cards) =>
    cards.map((card) => ({
      kind: card.dataset.sample,
      day: card.querySelector('strong').textContent,
      date: card.querySelector('time').dateTime,
      width: card.offsetWidth,
      end: card.scrollWidth,
      src: card.querySelector('img').src,
    })),
  )
  const labels = '初一 初二 初三 初四 初五 初六 初七 初八 初九 初十 十一 十二 十三 十四 元宵'.split(' ')
  for (const [i, card] of tiles.entries()) {
    assert.equal(card.day, labels[i])
    assert.equal(card.date, '2027-02-' + String(i + 6).padStart(2, '0'))
    assert.equal(card.kind, stories[i].kind)
    assert.ok(card.src.startsWith(base + 'assets/' + card.kind + '-'))
    assert.ok(card.end <= card.width + 1)
  }
  assert.equal(new Set(tiles.map((t) => t.src)).size, 15)
  if (engine === 'chromium' || width === 320) {
    const name = engine === 'chromium' ? 'home-' : 'webkit-'
    await a.screenshot({ path: output + '/' + name + width + '.png' })
    await a.screenshot({ path: output + '/list-' + name + width + '.png', fullPage: true })
  }
  await a.locator('[data-sample=noodle]').click()
  await a.locator('#strip').waitFor()
  await capture(a, '01-demo')
  await go(a, 'browse')
  await a.locator('[data-sample=lamp]').click()
  await a.locator('.lamp #strip').waitFor()
  await a.locator('#strip').focus()
  await a.keyboard.press('Enter')
  await a.locator('.lift').waitFor({ state: 'detached' })
  assert.match(await a.locator('h1').textContent(), /耳机/)
  await go(a, 'write')
  for (const k of ['memory', 'body', 'to', 'from']) await a.locator('#' + k).fill(draft[k])
  await capture(a, '02-write')
  await a.locator('button[type=submit]').click()
  await capture(a, '03-preview')
  assert.ok(!(await a.locator('.sheet').count()))
  await go(a, 'read')
  assert.equal(await a.locator('h1').textContent(), draft.memory)
  await go(a, 'write')
  assert.equal(await a.locator('#body').inputValue(), draft.body)
  await a.locator('button[type=submit]').click()
  await go(a, 'read')
  await go(a, 'share')
  await capture(a, '04-share')
  const link = await a.locator('#link').inputValue()
  assert.ok(link.startsWith(base + '#gift1='))
  assert.deepEqual(decodeGift(new URL(link).hash), draft)
  if (engine === 'chromium') {
    await go(a, 'copyLink')
    await a.getByText(/链接已复制/).waitFor()
    assert.ok((await a.evaluate(() => navigator.clipboard.readText())) === link)
  }
  await a.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw Error('denied')
        },
      },
    }),
  )
  await go(a, 'copyLink')
  await a.getByText(/自动复制失败/).waitFor()
  assert.ok(
    await a.locator('#link').evaluate((e) => e.selectionStart === 0 && e.selectionEnd === e.value.length),
  )
  await capture(a, '05-copy-fallback')
  await a.context().close()

  const b = await client(true)
  assert.deepEqual(await b.context().storageState(), { cookies: [], origins: [] })
  await b.goto(link)
  await b.locator('#strip').waitFor()
  await b.reload()
  await b.locator('#strip').waitFor()
  assert.ok(!(await b.locator('body').innerText()).includes(draft.body))
  assert.ok(!(await b.title()).includes(draft.to))
  assert.equal(await b.locator('[data-go=swap],[data-go=share]').count(), 0)
  await capture(b, '06-received')
  if (width < 600) await b.locator('#strip').tap()
  else await b.locator('#strip').press('Space')
  if (width !== 390) assert.equal(await b.locator('.lift').count(), 0)
  await b.locator('.lift').waitFor({ state: 'detached' })
  assert.equal(await b.locator('.note h1').textContent(), draft.memory)
  assert.equal(await b.locator('.note p').textContent(), draft.body)
  assert.ok((await b.locator('.by').textContent()).includes(draft.from))
  await capture(b, '07-open')
  await go(b, 'save')
  await b.locator('#png[src]').waitFor()
  await capture(b, '08-print')
  assert.equal(await b.locator('#png').evaluate((i) => i.naturalWidth), 1080)
  const pending = b.waitForEvent('download')
  await b.locator('#dl').click()
  const download = await pending
  assert.equal(await download.failure(), null)
  if (main) await download.saveAs(output + '/gift-print.png')
  await go(b, 'read')
  await go(b, 'reply')
  await b.locator('#reply').fill('我那天看见你啦！')
  if (engine === 'chromium') {
    await go(b, 'copy')
    await b.getByText(/已复制/).waitFor()
    assert.ok((await b.evaluate(() => navigator.clipboard.readText())) === '我那天看见你啦！')
  }
  await b.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await go(b, 'copy')
  await b.getByText(/长按文字/).waitFor()
  await capture(b, '09-reply')
  await go(b, 'finish')
  await go(b, 'read')
  await go(b, 'finish')
  assert.deepEqual(await b.context().storageState(), { cookies: [], origins: [] })
  await b.context().close()

  if (width === 390) {
    const p = await client()
    await p.goto(base + '#gift1=broken')
    await p.getByText('这份礼物没能打开').waitFor()
    await capture(p, '10-broken')
    await go(p, 'browse')
    await p.locator('[data-sample=noodle]').click()
    await go(p, 'write')
    await p.locator('#memory').fill('换图不换字')
    await p.locator('#art-choice').selectOption('scarf')
    assert.equal(await p.locator('#memory').inputValue(), '换图不换字')
    await p.locator('#memory').fill('')
    await p.locator('#memory').evaluate((el) => {
      const event = new Event('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'clipboardData', { value: { getData: () => '春'.repeat(61) } })
      el.dispatchEvent(event)
    })
    await p.getByText(/没有粘贴/).waitFor()
    await p.locator('#memory').fill('一\n二\n三\n四\n五\n六\n七')
    await p.locator('button[type=submit]').click()
    await p.getByText(/最多 6 行/).waitFor()
    await p.locator('#memory').fill(special)
    await p.locator('button[type=submit]').click()
    await go(p, 'read')
    await go(p, 'share')
    const custom = await p.locator('#link').inputValue()
    const recipient = await client()
    await recipient.goto(custom)
    await recipient.locator('#strip').click()
    await recipient.keyboard.press('Escape')
    await recipient.locator('.lift').waitFor({ state: 'detached' })
    assert.equal(await recipient.locator('.note h1').textContent(), special)
    assert.equal(await recipient.locator('.note h1 img,.note p').count(), 0)
    assert.equal(await recipient.locator('.note .to').textContent(), '过年好！')
    await recipient.context().close()
    await p.context().close()
    const unknown = await client()
    const invalidTuple = Buffer.from(JSON.stringify(['mystery', '', '', '一件事', ''])).toString('base64url')
    await unknown.goto(base + '#gift1=' + invalidTuple)
    await unknown.getByText('这份礼物没能打开').waitFor()
    await unknown.goto(base + '#little=unknown')
    await unknown.getByText('这份礼物没能打开').waitFor()
    await go(unknown, 'browse')
    await unknown.locator('.year-letters').waitFor()
    await unknown.goto(base + '#little')
    await unknown.waitForURL(base)
    await unknown.locator('.year-letters').waitFor()
    assert.equal(await unknown.locator('[data-sample]').count(), 15)
    await unknown.goto(base + '#little=umbrella')
    await unknown.locator('#strip').waitFor()
    assert.equal(await unknown.locator('.stage img').getAttribute('alt'), '偏过来的伞')
    await go(unknown, 'browse')
    await unknown.waitForFunction(() => document.activeElement?.dataset?.sample === 'umbrella')
    await unknown.context().close()
    const previous = await client()
    const oldLink =
      '#gift1=' +
      Buffer.from(JSON.stringify(['lamp', '小屿', '阿宁', '那盏灯。', '谢谢你。'])).toString('base64url')
    await previous.goto(base + oldLink)
    await previous.locator('#strip').press('Enter')
    await previous.getByRole('heading', { name: '那盏灯。' }).waitFor()
    await previous.context().close()
    const legacy = await client()
    await legacy.goto(base + old)
    await legacy.getByRole('button', { name: '拆开贺卡' }).click()
    await legacy.getByText(oldMessage, { exact: true }).waitFor()
    await legacy.context().close()
    const book = await client()
    await book.goto(base + '#book=missing')
    await book.getByRole('heading', { name: '找不到这本祝福历' }).waitFor()
    await book.context().close()
  }
  console.log(
    'PASS',
    engine,
    width,
    path,
    engine === 'chromium' ? 'clipboard link and reply' : 'manual copy',
    'write, preview, link, copy fallback, clean reader, reload, PNG, reply, close',
    width === 390
      ? 'special characters, invalid, paste limit, optional fields, legacy v1/book'
      : 'reduced motion',
  )
}

async function allStories(browser, engine) {
  const base = origin + '/presents/'
  const writer = await browser.newPage({
    viewport: { width: 390, height: 844 },
    locale: 'zh-CN',
    reducedMotion: 'reduce',
    hasTouch: true,
    isMobile: true,
  })
  writer.setDefaultTimeout(6000)
  writer.on('pageerror', () => problems.push('writer'))
  await writer.goto(base)
  await writer.locator('.year-letters').waitFor()
  const urls = new Set()
  for (const story of stories) {
    const id = story.kind
    const sample = writer.locator('[data-sample="' + id + '"]')
    await sample.click()
    await writer.locator('.stage img').evaluate((el) => el.decode())
    assert.equal(await writer.locator('.stage img').getAttribute('alt'), story.title)
    const image = await writer.locator('.stage img').evaluate((el) => el.src)
    assert.ok(image.startsWith(base + 'assets/' + id + '-'))
    urls.add(image)
    assert.equal(await writer.locator('.note').count(), 0)
    assert.ok(
      await writer.locator('#strip').evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight),
    )
    if (engine === 'chromium') await writer.screenshot({ path: output + '/cover-' + id + '.png' })
    await writer.locator('#strip').tap()
    assert.equal(await writer.locator('.note h1').textContent(), story.memory)
    assert.equal(await writer.locator('.note p').first().textContent(), story.body)
    assert.equal(await writer.locator('.note p').last().textContent(), story.sign)
    if (engine === 'chromium') {
      await writer.locator('.print img').evaluate((el) => el.decode())
      await writer.screenshot({ path: output + '/open-' + id + '.png', fullPage: true })
      await go(writer, 'save')
      await writer.locator('#png[src]').evaluate((el) => el.decode())
      const file = writer.waitForEvent('download')
      await writer.locator('#dl').click()
      await (await file).saveAs(output + '/example-' + id + '.png')
      await go(writer, 'read')
    }
    await go(writer, 'write')
    assert.match(await writer.locator('.chosen').textContent(), new RegExp(story.title))
    const memory = '那天，' + story.memory
    await writer.locator('#memory').fill(memory)
    await writer.locator('#from').fill(story.from)
    await writer.locator('#to').fill(story.to)
    await writer.locator('button[type=submit]').click()
    await go(writer, 'read')
    await go(writer, 'share')
    const link = await writer.locator('#link').inputValue()
    assert.equal(decodeGift(new URL(link).hash)?.kind, id)
    assert.ok(link.startsWith(base + '#gift1='))
    const reader = await browser.newPage({
      viewport: { width: 320, height: 568 },
      hasTouch: true,
      isMobile: true,
      locale: 'zh-CN',
      reducedMotion: 'reduce',
    })
    reader.setDefaultTimeout(6000)
    const images = new Set()
    reader.on('pageerror', () => problems.push('reader'))
    reader.on('request', (req) => {
      if (!req.url().startsWith(base) || req.url().includes('?')) problems.push('unexpected URL')
      if (/\.(svg|webp)$/.test(req.url())) images.add(req.url())
    })
    await reader.goto(link)
    await reader.locator('.stage img').evaluate((el) => el.decode())
    assert.deepEqual([...images], [image])
    assert.equal(await reader.locator('.note,.shelf').count(), 0)
    await reader.locator('#strip').press('Enter')
    assert.equal(await reader.locator('.note h1').textContent(), memory)
    assert.equal(await reader.locator('.lift').count(), 0)
    assert.equal(await reader.locator('.by b').textContent(), '—— ' + story.from)
    await go(reader, 'save')
    const png = reader.locator('#png[src]')
    await png.evaluate((el) => el.decode())
    assert.ok(
      await png.evaluate((el) => {
        const c = document.createElement('canvas')
        c.width = 1080
        c.height = 520
        const ctx = c.getContext('2d')
        ctx.drawImage(el, 0, 0)
        const section = ctx.getImageData(320, 70, 440, 390).data
        return (
          el.naturalWidth === 1080 &&
          el.naturalHeight > 950 &&
          new Set(new Uint32Array(section.buffer)).size > 300
        )
      }),
    )
    const pending = reader.waitForEvent('download')
    await reader.locator('#dl').click()
    const download = await pending
    assert.equal(await download.failure(), null)
    if (engine === 'chromium') await download.saveAs(output + '/print-' + id + '.png')
    assert.equal(images.size, 1)
    await reader.context().close()
    await go(writer, 'browse')
    await writer.waitForFunction((kind) => document.activeElement?.dataset?.sample === kind, id)
    assert.equal(await writer.locator('.year-letters [data-sample]').count(), 15)
    console.log(
      'PASS',
      engine,
      id,
      'demo, write, isolated reader fetched exactly one illustration, PNG download',
    )
  }
  assert.equal(urls.size, 15)
  await writer.context().close()
}

try {
  for (const [engine, type, executablePath] of [
    ['chromium', chromium, process.env.PLAYWRIGHT_EXECUTABLE_PATH],
    ['webkit', webkit, process.env.WEBKIT_EXECUTABLE_PATH],
  ]) {
    const browser = await type.launch({ executablePath })
    try {
      for (const args of [
        [390, 844, '/'],
        [320, 568, '/presents/'],
        [360, 640, '/'],
        [430, 932, '/presents/'],
        [1280, 900, '/'],
      ])
        await suite(browser, engine, ...args)
      await allStories(browser, engine)
    } finally {
      await browser.close()
    }
  }
  assert.deepEqual(problems, [])
  console.log('PASS no unexpected network requests, query strings, HTTP errors or unhandled page errors')
} finally {
  server.close()
}
