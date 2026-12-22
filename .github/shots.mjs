// Temporary, for the review of PR #3: pictures and timing of an opened letter, as base64 log lines.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname } from 'node:path'
import { chromium, webkit } from 'playwright'
import { encodeGift } from '../gift/link.js'
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp' }
const server = createServer((req, res) => {
  try {
    const path = new URL(req.url, 'http://x').pathname.slice(1) || 'index.html'
    if (path.includes('..')) throw 0
    const body = readFileSync('dist/' + path)
    res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream' }).end(body)
  } catch { res.writeHead(404).end() }
}).listen(0, '127.0.0.1')
await new Promise((r) => server.once('listening', r))
const base = 'http://127.0.0.1:' + server.address().port + '/'
const letter = encodeGift({ kind: 'noodle', to: '小满', from: '阿禾', memory: '面分了两碗，\n两半溏心蛋都在我这碗。', body: '那天面试又没过。谢谢你没问我考得怎么样，光顾着往我碗里夹。', hook: '你管这叫一人一半？', meta: '12222' })
const shot = async (page, name) => (await page.screenshot({ type: 'jpeg', quality: 72 })).toString('base64').match(/.{1,8000}/g).forEach((line, i) => console.log(`@@IMG ${name} ${i} ${line}`))
for (const type of [chromium, webkit]) {
  const browser = await type.launch()
  for (const [width, height] of [[390, 844], [390, 664], [320, 568]]) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'zh-CN' })
    await page.goto(base + letter)
    await page.locator('#strip').waitFor()
    await page.evaluate(() => document.fonts.ready)
    const start = Date.now()
    await page.locator('#strip').tap()
    if (type === chromium && height === 844) { await page.waitForTimeout(560); await shot(page, 'opening-390') }
    await page.locator('.folding').waitFor({ state: 'detached' })
    const flat = Date.now() - start
    await page.waitForTimeout(600)
    console.log(type.name(), width, height, 'open after', flat, 'ms', JSON.stringify(await page.evaluate(() => {
      const bottom = (s) => Math.round(document.querySelector(s).getBoundingClientRect().bottom)
      return { memory: bottom('.note h1'), by: bottom('.by'), action: bottom('.choices'), over: document.documentElement.scrollWidth - innerWidth }
    })))
    if (type === chromium) {
      await shot(page, `letter-${width}x${height}`)
      await page.locator('[data-go=reply]').tap()
      if (height !== 844) await shot(page, `reply-${width}`)
    }
    await page.close()
  }
  await browser.close()
}
server.close()
