// Run against the normal production build. No deployed site, test account or network service required.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { readFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { chromium, webkit } from 'playwright'
import { stories } from '../gift/stories.js'
import { decodeGift } from '../gift/link.js'
import { coverTitle, letterLines, postmark, replyFor, shareText } from '../gift/words.js'

// Optional QR decoder for the cover picture, installed outside the project:
// npm install --prefix .local/qr --no-save --ignore-scripts jsqr@1.4.0
const require = createRequire(import.meta.url)
let jsQR = null
for (const id of ['jsqr', process.cwd() + '/.local/qr/node_modules/jsqr']) {
  try {
    jsQR = require(id)
    break
  } catch {
    /* try the next location */
  }
}
// GIFT_ENGINES=chromium skips WebKit where it is not installed.
const engines = (process.env.GIFT_ENGINES || 'chromium,webkit').split(',')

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
  hook: '挥手那么用力，怕我看不见？',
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
// The letter opens on its picture and a guess, then the memory; the rest
// waits behind "还有一句". A tap during a fold only finishes it, so wait it out.
async function guess(p, answer = 'yes') {
  await p.locator('[data-guess=' + answer + ']').click()
  await p.locator('.folding').waitFor({ state: 'detached' })
  await p.locator('.memory h1').waitFor()
}
// Everything optional on the writing page waits behind "再加一点".
async function extras(p) {
  if (!(await p.locator('#extras').evaluate((el) => el.open))) await p.locator('#extras > summary').click()
}
async function unfold(p) {
  if (await p.locator('[data-guess]').count()) await guess(p)
  if (await p.locator('.more').count()) await go(p, 'more')
  await p.locator('.folding').waitFor({ state: 'detached' })
  await p.locator('.rest').waitFor()
}
const link = async (p) => (await p.locator('#share-text').inputValue()).match(/https?:\/\/\S+$/)[0]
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
    // A picture that is not made yet (no src) or is folded away has nothing to decode.
    await page.evaluate(() =>
      Promise.all(
        [...document.images]
          .filter((img) => img.getAttribute('src') && img.checkVisibility())
          .map((img) => img.decode()),
      ),
    )
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name)
    if (main) await page.screenshot({ path: output + '/' + name + '.png' })
  }
  const a = await client(true)
  // Record every string drawn on a canvas, to prove the cover picture never carries the letter.
  await a.addInitScript(() => {
    const drawn = (window.__drawn = [])
    const fill = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
      drawn.push(String(text))
      return fill.call(this, text, ...rest)
    }
  })
  await a.goto(base)
  const entry = a.locator('.year-letters')
  await entry.waitFor()
  assert.equal(await a.locator('section.year-letters').count(), 1)
  assert.equal(await a.locator('.shelf, .little-entry, .packet, .calendar').count(), 0)
  assert.equal(await a.locator('[data-sample]').count(), 15)
  // The first screen: one remembered line, its picture and the main button.
  if (height >= 568)
    assert.ok(await a.locator('.home .primary').evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight))
  await a.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)))
  await capture(a, '00-home')
  assert.equal(await a.title(), '岁岁有你 · 一件我还记得的小事')
  await a.getByRole('button', { name: '写一件小事给 TA' }).click()
  await a.getByRole('heading', { name: /去年有没有一个很小的瞬间/ }).waitFor()
  assert.equal(new URL(a.url()).hash, '#write')
  assert.equal(await a.locator('.cover-grid img').count(), 0)
  await go(a, 'return')
  await a.locator('.year-letters').waitFor()
  assert.equal(a.url(), base)
  assert.equal(await a.locator('[data-sample]:visible').count(), 3)
  await a.locator('.all').click()
  const tiles = await a.locator('[data-sample]').evaluateAll((cards) =>
    cards.map((card) => ({
      kind: card.dataset.sample,
      day: card.querySelector('time').textContent,
      line: card.querySelector('strong').textContent,
      date: card.querySelector('time').dateTime,
      width: card.offsetWidth,
      end: card.scrollWidth,
      src: card.querySelector('img').src,
    })),
  )
  const labels = '初一 初二 初三 初四 初五 初六 初七 初八 初九 初十 十一 十二 十三 十四 元宵'.split(' ')
  for (const [i, card] of tiles.entries()) {
    assert.equal(card.day, labels[i])
    assert.equal(card.line, stories[i].hook.join(''))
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
  assert.equal(await a.locator('h1').textContent(), '看到这幅画，你猜到是哪件事了吗？')
  await guess(a)
  assert.match(await a.locator('h1').textContent(), /耳机/)
  assert.equal(await a.locator('[data-go=write]').count(), 0)
  await unfold(a)
  await go(a, 'write')
  assert.match(await a.locator('#covers summary').textContent(), /留灯/)
  assert.equal(await a.locator('.panel .small').first().textContent(), '写一件就够。TA 在意的是你记得，不是文笔。')
  assert.equal(await a.locator('#hook').getAttribute('placeholder'), '你管这叫一人一半？')
  // One question and a name; the optional fields are folded away.
  assert.deepEqual(
    await a.locator('#compose input, #compose textarea').evaluateAll((els) =>
      els.filter((el) => el.checkVisibility()).map((el) => el.id),
    ),
    ['memory', 'from'],
  )
  if (height >= 568)
    assert.ok(await a.locator('#from').evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight))
  await capture(a, '02-write-first')
  await extras(a)
  for (const k of ['memory', 'body', 'hook', 'to', 'from']) await a.locator('#' + k).fill(draft[k])
  assert.equal(await a.locator('#hook-count').textContent(), draft.hook.length + ' / 24')
  // The teasing line takes no part in the stock-wish nudge or the cover match.
  await a.locator('#hook').fill('新年快乐，万事如意！下雨了吗')
  assert.equal(await a.locator('#nudge').textContent(), '')
  assert.match(await a.locator('#covers summary').textContent(), /留灯/)
  await a.locator('#hook').fill(draft.hook)
  // The name for the reader shows on the cover line as it is typed.
  assert.equal(await a.locator('#to').getAttribute('placeholder'), '你平时怎么叫 TA')
  assert.equal(await a.locator('#cover-line').textContent(), '封面：小屿 亲启 · 阿宁给你留了一件去年没说的小事')
  await a.locator('#to').fill('')
  assert.equal(await a.locator('#cover-line').textContent(), '封面：阿宁给你留了一件去年没说的小事。写上称呼，更像只给 TA 的信')
  await a.locator('#to').fill(draft.to)
  await capture(a, '02-write')
  await a.locator('button[type=submit]').click()
  await capture(a, '03-preview')
  assert.ok(!(await a.locator('.sheet').count()))
  assert.equal(await a.locator('.pack h1').textContent(), coverTitle(draft))
  await go(a, 'read')
  await guess(a)
  assert.equal(await a.locator('h1').textContent(), draft.memory)
  await go(a, 'write')
  assert.equal(await a.locator('#body').inputValue(), draft.body)
  await a.locator('button[type=submit]').click()
  await go(a, 'read')
  assert.equal(await a.locator('[data-go=share]').count(), 0)
  await unfold(a)
  await go(a, 'share')
  // The cover picture is the default: it appears without a tap, within two seconds.
  await a.getByText('正在包好封面…').or(a.locator('#poster-png:not([hidden])')).waitFor()
  await a.locator('#poster-png:not([hidden])').waitFor({ timeout: 2000 })
  assert.equal(await a.locator('#poster-hint').textContent(), '长按图片，发给' + draft.to + '。扫码就能拆开。')
  assert.equal(await a.locator('#poster-status').textContent(), '')
  assert.equal(await a.locator('#share-text').isVisible(), false)
  const drawn = (await a.evaluate(() => window.__drawn)).join('\n')
  for (const secret of [...draft.memory.split('\n'), ...draft.body.split('\n'), draft.hook])
    assert.ok(!drawn.includes(secret), secret)
  await capture(a, '04-share')
  await a.locator('#by-link summary').click()
  await a.locator('#share-text').waitFor()
  await capture(a, '04-share-link')
  const url = await link(a)
  assert.ok(url.startsWith(base + '#g2='))
  const sent = decodeGift(new URL(url).hash)
  // The link carries when it was wrapped: MMDD and a time of day, never the year or the hour.
  assert.match(sent.meta, /^\d{4}[0-3]$/)
  assert.ok(postmark(sent.meta))
  assert.deepEqual(sent, { ...draft, meta: sent.meta })
  assert.equal(await a.locator('#share-text').inputValue(), shareText(draft, url))
  // WeChat's own "send to friend" menu forwards the address and title of this page.
  assert.equal(a.url(), url)
  assert.equal(await a.title(), coverTitle(draft))
  if (engine === 'chromium') {
    await go(a, 'copyText')
    await a.getByText(/已复制。去微信里粘贴/).waitFor()
    assert.equal(await a.evaluate(() => navigator.clipboard.readText()), shareText(draft, url))
    await go(a, 'copyLink')
    await a.getByText(/链接已复制/).waitFor()
    assert.ok((await a.evaluate(() => navigator.clipboard.readText())) === url)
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
  // In-app browsers that refuse the Clipboard API may still copy a selection.
  await go(a, 'copyLink')
  await a.getByText(/链接已复制/).waitFor()
  const selected = (e) => e.value.slice(e.selectionStart, e.selectionEnd)
  assert.equal(await a.locator('#share-text').evaluate(selected), url)
  await a.evaluate(() => (document.execCommand = () => false))
  await go(a, 'copyText')
  await a.getByText(/自动复制失败/).waitFor()
  assert.ok(
    await a.locator('#share-text').evaluate((e) => e.selectionStart === 0 && e.selectionEnd === e.value.length),
  )
  await go(a, 'copyLink')
  await a.getByText(/长按选中的链接/).waitFor()
  assert.equal(await a.locator('#share-text').evaluate(selected), url)
  await capture(a, '05-copy-fallback')
  if (main || width === 320) {
    const poster = a.locator('#poster-png:not([hidden])')
    await poster.waitFor()
    assert.deepEqual(await poster.evaluate((i) => [i.naturalWidth, i.naturalHeight]), [1080, 1440])
    assert.equal(await poster.getAttribute('alt'), '封面图：' + coverTitle(draft))
    await capture(a, '05-poster')
    const saved = a.waitForEvent('download')
    await a.locator('#poster-dl').click()
    const file = await saved
    assert.equal(await file.failure(), null)
    if (main) await file.saveAs(output + '/cover-image.png')
    if (jsQR) {
      // Read the QR code back from the bottom-left corner of the picture.
      const [w, h, b64] = await poster.evaluate((img) => {
        const c = document.createElement('canvas')
        c.width = c.height = 460
        const ctx = c.getContext('2d')
        ctx.drawImage(img, 40, 980, 460, 460, 0, 0, 460, 460)
        const bytes = ctx.getImageData(0, 0, 460, 460).data
        let text = ''
        for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
        return [460, 460, btoa(text)]
      })
      const code = jsQR(new Uint8ClampedArray(Buffer.from(b64, 'base64')), w, h)
      assert.equal(code?.data, url)
    }
    // Leaving the share page restores the writing page's own address.
    await go(a, 'cover')
    assert.notEqual(a.url(), url)
    await go(a, 'read')
    await unfold(a)
    await go(a, 'share')
    assert.equal(await a.locator('#poster-png').getAttribute('src'), await poster.getAttribute('src'))
  }
  await a.context().close()

  const b = await client(true)
  assert.deepEqual(await b.context().storageState(), { cookies: [], origins: [] })
  await b.goto(url)
  await b.locator('#strip').waitFor()
  await b.reload()
  await b.locator('#strip').waitFor()
  assert.ok(!(await b.locator('body').innerText()).includes(draft.body))
  // The title, which WeChat shows when the page is forwarded, holds the sender's name only.
  assert.equal(await b.title(), coverTitle(draft))
  assert.equal(await b.getByRole('heading', { level: 1 }).textContent(), coverTitle(draft))
  assert.equal(await b.locator('.pack .from').textContent(), draft.to + ' 亲启')
  assert.deepEqual(await b.locator('.postmark span').allTextContents(), postmark(decodeGift(new URL(url).hash).meta))
  assert.equal(await b.locator('[data-go=swap],[data-go=share],[data-go=write]').count(), 0)
  await capture(b, '06-received')
  if (width < 600) await b.locator('#strip').tap()
  else await b.locator('#strip').press('Space')
  if (width !== 390) assert.equal(await b.locator('.lift').count(), 0)
  await b.locator('.lift').waitFor({ state: 'detached' })
  // First the picture, greeting, teasing line and a guess; no memory yet.
  assert.equal(await b.locator('.note h1').textContent(), '看到这幅画，你猜到是哪件事了吗？')
  assert.ok(!(await b.locator('body').innerText()).includes(draft.memory.split('\n')[0]))
  await capture(b, '07-guess')
  await b.locator('[data-guess=yes]').click()
  // Focus moves to the memory as it appears.
  assert.ok(await b.locator('.memory h1').evaluate((el) => el === document.activeElement))
  if (width === 390) {
    // With motion on, the memory folds down; a tap mid-way finishes it at once.
    assert.equal(await b.locator('.memory.folding').count(), 1)
    await b.locator('.print').click()
  }
  await b.locator('.folding').waitFor({ state: 'detached' })
  assert.equal(await b.locator('.said').textContent(), '看看是不是这一件：')
  assert.equal(await b.locator('.note h1').textContent(), draft.memory)
  assert.equal(await b.locator('.note .hook').textContent(), draft.hook)
  // First the memory alone, then the rest after "还有一句".
  assert.equal(await b.locator('.note p, .by, [data-go=reply]').count(), 0)
  await capture(b, '07-memory')
  await go(b, 'more')
  await b.locator('.note p').waitFor()
  assert.equal(await b.locator('.note p').textContent(), draft.body)
  assert.ok((await b.locator('.by').textContent()).includes(draft.from))
  assert.ok(await b.locator('.rest').evaluate((el) => el === document.activeElement))
  await b.locator('[data-go=reply]').waitFor()
  await b.locator('.folding').waitFor({ state: 'detached' })
  await b.waitForTimeout(400)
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
  // Back in the letter, nothing is folded again.
  assert.equal(await b.locator('.more').count(), 0)
  // The reader underlines one sentence in the letter: the teasing line, memory and body
  // offer every real sentence, one at a time.
  await b.getByText('哪一句让你觉得，这是写给你的？点一下那句。').waitFor()
  const lines = letterLines(draft)
  assert.deepEqual(await b.locator('[data-pick]').allTextContents(), lines.map((line) => line.text))
  await b.locator('[data-pick="body:0"]').click()
  await b.locator('[data-pick="memory:0"]').click()
  assert.equal(await b.locator('[data-pick][aria-pressed=true]').count(), 1)
  assert.equal(await b.locator('[data-pick="memory:0"]').getAttribute('aria-pressed'), 'true')
  await b.getByRole('button', { name: '把划了线的信发给' + draft.from }).waitFor()
  await b.waitForTimeout(350)
  await capture(b, '08-underline')
  const plainPrint = await b.evaluate(() => document.querySelector('#png')?.src)
  await go(b, 'marked')
  await b.getByRole('heading', { name: '划了线的信' }).waitFor()
  await b.locator('#png[src]').waitFor()
  assert.equal(await b.locator('#png').evaluate((i) => i.naturalWidth), 1080)
  // The memory wraps over two rows here; both get the red stroke, and the picture differs from the plain one.
  assert.notEqual(await b.locator('#png').getAttribute('src'), plainPrint)
  const redRows = await b.locator('#png').evaluate((img) => {
    const c = document.createElement('canvas')
    c.width = img.naturalWidth
    c.height = img.naturalHeight
    const ctx = c.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const rows = []
    for (let y = 600; y < c.height - 200; y++) {
      const px = ctx.getImageData(106, y, 300, 1).data
      let red = 0
      for (let i = 0; i < px.length; i += 4) if (px[i] > 200 && px[i + 1] < 90 && px[i + 2] < 60) red++
      if (red > 150) rows.push(y)
    }
    // Count separate bands of red.
    return rows.filter((y, i) => i === 0 || y - rows[i - 1] > 20).length
  })
  assert.equal(redRows, 2)
  await capture(b, '08-marked')
  const markedFile = b.waitForEvent('download')
  await b.locator('#dl').click()
  assert.equal(await (await markedFile).failure(), null)
  if (main) await (await markedFile).saveAs(output + '/marked-letter.png')
  await go(b, 'reply')
  assert.equal(await b.locator('[data-line]').count(), 0)
  assert.equal(await b.locator('#reply').inputValue(), replyFor(lines.find((line) => line.part === 'memory')))
  await b.locator('[data-quick=remember]').click()
  assert.equal(await b.locator('#reply').inputValue(), '原来你还记得。')
  await capture(b, '09-which-line')
  await b.locator('[data-quick=none]').click()
  assert.equal(await b.locator('#reply').inputValue(), '')
  await go(b, 'copy')
  await b.getByText(/先选一句/).waitFor()
  await b.locator('#reply').fill('我那天看见你啦！')
  if (engine === 'chromium') {
    await go(b, 'copy')
    await b.getByText(/已复制/).waitFor()
    assert.ok((await b.evaluate(() => navigator.clipboard.readText())) === '我那天看见你啦！')
  }
  await b.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await b.evaluate(() => (document.execCommand = () => false))
  await go(b, 'copy')
  await b.getByText(/长按文字/).waitFor()
  await capture(b, '09-reply')
  await go(b, 'finish')
  assert.deepEqual(await b.locator('.final [data-go^=write]').allTextContents(), ['我也记得一件，写给' + draft.from, '写给别人'])
  await capture(b, '10-end')
  await go(b, 'read')
  await go(b, 'finish')
  assert.deepEqual(await b.context().storageState(), { cookies: [], origins: [] })
  await b.context().close()

  if (width === 390) {
    const p = await client()
    await p.goto(base + '#gift1=broken')
    await p.getByText('这份礼物没能打开').waitFor()
    await p.goto(base + '#g2=broken')
    await p.getByText('这份礼物没能打开').waitFor()
    await capture(p, '10-broken')
    await go(p, 'browse')
    await p.locator('[data-sample=noodle]').click()
    await go(p, 'write')
    await p.locator('#memory').fill('换图不换字')
    await extras(p)
    await p.locator('#covers summary').click()
    await p.locator('[data-cover=scarf]').click()
    assert.match(await p.locator('#covers summary').textContent(), /忘还的围巾/)
    assert.equal(await p.locator('#memory').inputValue(), '换图不换字')
    // A cover the writer picked stays, whatever the story mentions.
    await p.locator('#memory').fill('那天下大雨，你把伞给了我')
    assert.match(await p.locator('#covers summary').textContent(), /忘还的围巾/)
    await p.locator('#memory').fill('')
    await p.locator('#memory').evaluate((el) => {
      const event = new Event('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'clipboardData', { value: { getData: () => '春'.repeat(61) } })
      el.dispatchEvent(event)
    })
    await p.getByText(/没有粘贴/).waitFor()
    await p.locator('#memory').fill('一\n二\n三\n四\n五\n六\n七')
    await p.locator('button[type=submit]').click()
    // The name is asked for first: the cover says who remembered.
    await p.getByText(/署个名吧/).waitFor()
    assert.ok(await p.locator('#from').evaluate((el) => el === document.activeElement))
    await p.locator('#from').fill('元宝')
    await p.locator('button[type=submit]').click()
    await p.getByText(/最多 6 行/).waitFor()
    await p.locator('#memory').fill(special)
    await p.locator('button[type=submit]').click()
    await go(p, 'read')
    await unfold(p)
    // A browser that cannot export a canvas still sends by link.
    await p.evaluate(() => (HTMLCanvasElement.prototype.toDataURL = () => 'data:,'))
    await go(p, 'share')
    await p.getByText('暂时生成不了图片，发链接也一样。').waitFor()
    assert.equal(await p.locator('#by-link').evaluate((el) => el.open), true)
    await p.locator('#share-text').waitFor()
    assert.equal(await p.locator('#poster-png').isVisible(), false)
    const custom = await link(p)
    assert.equal(decodeGift(new URL(custom).hash)?.kind, 'scarf')
    const recipient = await client()
    await recipient.goto(custom)
    await recipient.locator('#strip').click()
    await recipient.keyboard.press('Escape')
    await recipient.locator('.lift').waitFor({ state: 'detached' })
    await guess(recipient, 'no')
    assert.equal(await recipient.locator('.said').textContent(), '是这一件：')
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
    const long = await client()
    await long.goto(base + '#write')
    await extras(long)
    for (const [field, value] of Object.entries({
      from: '一年四季一年四季', to: '春夏秋冬春夏秋冬',
      memory: '那次下雨回家你把伞往我这边挪了挪。'.repeat(4).slice(0, 60),
      body: '谢谢你，这些细节我一直记得。'.repeat(8).slice(0, 96),
      hook: '你还记得那把伞吗？'.repeat(3).slice(0, 24),
    })) await long.locator('#' + field).fill(value)
    await long.locator('button[type=submit]').click()
    // An 8-character name for the reader still fits on the cover.
    assert.equal(await long.locator('.pack .from').textContent(), '春夏秋冬春夏秋冬 亲启')
    assert.ok(
      await long.locator('.pack .from').evaluate((el) => {
        const box = el.getBoundingClientRect(), body = el.parentElement.getBoundingClientRect()
        return el.scrollWidth <= el.clientWidth + 1 && box.left >= body.left && box.right <= body.right
      }),
    )
    await capture(long, '03-long-cover')
    await go(long, 'read')
    await unfold(long)
    await go(long, 'share')
    const longUrl = await link(long)
    assert.ok(longUrl.length > 560)
    await long.locator('#poster-png:not([hidden])').evaluate((image) => image.decode())
    if (jsQR) {
      // Rasterize at the displayed width on a 2x phone, not the source width.
      for (const image of [long.locator('#poster-png')]) {
        const [w, h, bytes] = await image.evaluate((img) => {
          const c = document.createElement('canvas')
          c.width = img.clientWidth * 2
          c.height = img.clientHeight * 2
          const ctx = c.getContext('2d')
          ctx.drawImage(img, 0, 0, c.width, c.height)
          const pixels = ctx.getImageData(0, 0, c.width, c.height).data
          let binary = ''
          for (let i = 0; i < pixels.length; i += 32768)
            binary += String.fromCharCode(...pixels.subarray(i, i + 32768))
          return [c.width, c.height, btoa(binary)]
        })
        assert.equal(jsQR(new Uint8ClampedArray(Buffer.from(bytes, 'base64')), w, h)?.data, longUrl)
      }
    }
    await long.context().close()
    const previous = await client()
    const oldLink =
      '#gift1=' +
      Buffer.from(JSON.stringify(['lamp', '小屿', '阿宁', '那盏灯。', '谢谢你。'])).toString('base64url')
    await previous.goto(base + oldLink)
    await previous.locator('#strip').press('Enter')
    await guess(previous)
    await previous.getByRole('heading', { name: '那盏灯。' }).waitFor()
    // Links made before the name was required open with a neutral sender.
    await previous.goto(
      base + '#gift1=' + Buffer.from(JSON.stringify(['lamp', '', '', '那盏灯。', ''])).toString('base64url'),
    )
    await previous.getByRole('heading', { name: coverTitle({ from: '' }) }).waitFor()
    assert.equal(await previous.title(), coverTitle({ from: '' }))
    assert.equal(await previous.locator('.pack .from').textContent(), '一封新年信')
    assert.equal(await previous.locator('.postmark').count(), 0)
    await previous.locator('#strip').press('Enter')
    await guess(previous, 'no')
    // No body: the rest opens with the memory.
    assert.equal(await previous.locator('.more').count(), 0)
    // No teasing line in an old letter, and none is made up.
    assert.equal(await previous.locator('.note .hook').count(), 0)
    assert.equal(await previous.locator('.by b').textContent(), '新年好')
    // Without a sender's name there is no one to write back to by name.
    assert.equal(await previous.locator('[data-go=writeBack]').count(), 0)
    assert.equal(await previous.locator('.foot [data-go=write]').textContent(), '我也写一件')
    await previous.context().close()
    // #write opens straight on the question, nudges stock wishes and matches a cover.
    const writer = await client()
    await writer.goto(base + '#write')
    await writer.getByRole('heading', { name: /去年有没有一个很小的瞬间/ }).waitFor()
    assert.equal(await writer.locator('#nudge').textContent(), '')
    await writer.locator('#memory').fill('祝你新年快乐，身体健康，万事如意！')
    await writer.getByText('加一个只有你们知道的细节？比如那天在哪、TA 说了什么。').waitFor()
    await capture(writer, '11-nudge')
    await writer.locator('#memory').fill('那天下大雨，你把伞都偏到我这边')
    assert.equal(await writer.locator('#nudge').textContent(), '')
    assert.match(await writer.locator('#covers summary').textContent(), /偏过来的伞/)
    // Leaving reloads the home page, so an unsent draft asks first.
    let asked = ''
    writer.once('dialog', (dialog) => {
      asked = dialog.message()
      dialog.dismiss()
    })
    await go(writer, 'return')
    assert.match(asked, /还没包好/)
    assert.equal(await writer.locator('#memory').inputValue(), '那天下大雨，你把伞都偏到我这边')
    await extras(writer)
    await writer.locator('#covers summary').click()
    await writer.keyboard.press('Escape')
    assert.equal(await writer.locator('#covers').evaluate((el) => el.open), false)
    assert.equal(await writer.locator('#memory').inputValue(), '那天下大雨，你把伞都偏到我这边')
    await writer.locator('#from').fill('小川')
    await writer.locator('button[type=submit]').click()
    await writer.getByRole('heading', { name: coverTitle({ from: '小川' }) }).waitFor()
    await go(writer, 'write')
    await writer.keyboard.press('Escape')
    await writer.locator('#strip').waitFor()
    await go(writer, 'write')
    await go(writer, 'cover')
    await go(writer, 'read')
    await unfold(writer)
    await go(writer, 'share')
    assert.equal(decodeGift(new URL(await link(writer)).hash)?.kind, 'umbrella')
    await go(writer, 'home')
    await writer.locator('.year-letters').waitFor()
    assert.equal(writer.url(), base)
    await writer.context().close()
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
    engine === 'chromium' ? 'clipboard text, link and reply' : 'manual copy',
    'home entry, write, preview, share address and title, copy fallbacks,',
    main || width === 320 ? 'cover picture' + (jsQR ? ' with decoded QR,' : ' (QR decode skipped: no jsqr),') : '',
    'clean reader, reload, two-step reading, PNG, which-line reply, close',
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
  await writer.locator('.all').click()
  const urls = new Set()
  for (const story of stories) {
    const id = story.kind
    const sample = writer.locator('[data-sample="' + id + '"]')
    await sample.click()
    await writer.locator('.stage img').evaluate((el) => el.decode())
    assert.equal(await writer.locator('h1').textContent(), story.hook.join(''))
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
    await guess(writer)
    assert.equal(await writer.locator('.note h1').textContent(), story.memory)
    assert.equal(await writer.locator('.note .hook').textContent(), story.hook.join(''))
    assert.equal(await writer.locator('.note p').count(), 0)
    await unfold(writer)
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
    assert.match(await writer.locator('#covers summary').textContent(), new RegExp(story.title))
    const memory = '那天，' + story.memory
    await writer.locator('#memory').fill(memory)
    await writer.locator('#from').fill(story.from)
    await extras(writer)
    await writer.locator('#to').fill(story.to)
    await writer.locator('button[type=submit]').click()
    await go(writer, 'read')
    await unfold(writer)
    await go(writer, 'share')
    const sent = await link(writer)
    assert.equal(decodeGift(new URL(sent).hash)?.kind, id)
    assert.ok(sent.startsWith(base + '#g2='))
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
    await reader.goto(sent)
    await reader.locator('.stage img').evaluate((el) => el.decode())
    assert.deepEqual([...images], [image])
    assert.equal(await reader.locator('.note,.shelf').count(), 0)
    await reader.locator('#strip').press('Enter')
    await guess(reader)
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
    if (!engines.includes(engine)) {
      console.log('SKIP', engine, '(not in GIFT_ENGINES)')
      continue
    }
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
