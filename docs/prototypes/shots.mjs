// Temporary, for the PR discussion only: pictures and measurements of the built site.
// Pictures go to the job log as base64 lines, so the job needs no write access.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname } from 'node:path'
import { chromium, webkit } from 'playwright'
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' }
const server = createServer((req, res) => {
  try {
    const path = new URL(req.url, 'http://x').pathname
    if (!path.startsWith('/presents/') || path.includes('..')) throw 0
    const file = path.slice(10) || 'index.html'
    const body = readFileSync('dist/' + file)
    res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' }).end(body)
  } catch { res.writeHead(404).end() }
}).listen(0, '127.0.0.1')
await new Promise((r) => server.once('listening', r))
const base = 'http://127.0.0.1:' + server.address().port + '/presents/'
const emit = (name, buffer) => {
  const lines = buffer.toString('base64').match(/.{1,8000}/g)
  lines.forEach((line, i) => console.log(`@@IMG ${name} ${i} ${line}`))
}
const engine = process.argv[2] || 'chromium'
const browser = await (engine === 'webkit' ? webkit : chromium).launch()
const open = (width, height) => browser.newPage({ viewport: { width, height }, deviceScaleFactor: width > 600 ? 1 : 2, isMobile: width < 600, hasTouch: width < 600, locale: 'zh-CN', reducedMotion: 'reduce' })
const shot = async (page, name, full = false) => emit(`${name}-${engine}`, await page.screenshot({ type: 'jpeg', quality: 70, fullPage: full, scale: full ? 'css' : 'device' }))
const bottoms = (page, list) => page.evaluate((list) => ({ over: document.documentElement.scrollWidth - innerWidth, h: document.documentElement.scrollHeight, ...Object.fromEntries(list.map((s) => [s, Math.round(document.querySelector(s)?.getBoundingClientRect().bottom ?? -1)])) }), list)
for (const [width, height] of [[390, 844], [390, 664], [320, 568], [1280, 800]]) {
  const page = await open(width, height)
  await page.goto(base, { waitUntil: 'networkidle' })
  console.log(engine, width, height, 'home', JSON.stringify(await bottoms(page, ['blockquote', '.line', '.home .primary', '.look'])))
  await shot(page, `home-${width}x${height}`)
  await page.reload({ waitUntil: 'networkidle' })
  // The same screen with one more line of explanation, as it was in round 3.
  await page.locator('.ask h1').evaluate((h1) => h1.insertAdjacentHTML('afterend', '<p style="margin-top:4px;font-size:15px;line-height:1.6;color:var(--soft)">写成一封信发给 TA，点开就能拆，不用注册。</p>'))
  console.log(engine, width, height, 'home with explanation', JSON.stringify(await bottoms(page, ['.home .primary', '.look'])))
  await shot(page, `more-${width}x${height}`)
  await page.reload({ waitUntil: 'networkidle' })
  if (height === 844 || width === 1280) await shot(page, `home-full-${width}`, true)
  if (height === 844) {
    await page.locator('.all').click()
    await page.waitForLoadState('networkidle')
    await shot(page, 'home-all-390', true)
  }
  await page.goto('about:blank')
  await page.goto(base + '#write', { waitUntil: 'networkidle' })
  console.log(engine, width, height, 'write', JSON.stringify(await bottoms(page, ['#memory', '#from', '#compose .full'])))
  await shot(page, `write-${width}x${height}`)
  if (height === 844) {
    await page.locator('#extras > summary').click()
    await shot(page, 'write-open-390', true)
    await page.locator('#memory').fill('那天下大雨，你把伞都偏到我这边')
    await page.locator('#from').fill('小川')
    await page.locator('#compose .full').click()
    await page.locator('#strip').click()
    await page.locator('[data-guess=yes]').click()
    const start = Date.now()
    await page.locator('[data-go=share]').click()
    const shown = await page.locator('#poster-png:not([hidden])').waitFor({ timeout: 40000 }).then(() => true, () => false)
    console.log(engine, 'cover picture shown', shown, Date.now() - start, 'ms', await page.locator('#poster-status').textContent())
  }
  await page.close()
}
await browser.close()
server.close()
