// Serve only the built static files under the repository path. No SPA fallback.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { extname } from 'node:path'
import { chromium } from 'playwright'

const require = createRequire(import.meta.url)
const jpeg = require('jpeg-js')
const jsQR = require('jsqr')
const output = process.argv[2] || '.local/pages-check'
mkdirSync(output, { recursive: true })
const mime = {
  '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp',
  '.bin': 'application/octet-stream',
}
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  const file = path === '/presents/' ? 'index.html' : path.slice('/presents/'.length)
  if (path.startsWith('/presents/') && /^[\w./-]+$/.test(file) && !file.includes('..') && mime[extname(file)]) {
    try {
      const bytes = readFileSync('dist/' + file)
      res.writeHead(200, { 'Content-Type': mime[extname(file)] }).end(bytes)
      return
    } catch { /* Missing file must fail, including mislocated assets. */ }
  }
  res.writeHead(404).end()
})
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH })
try {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port + '/presents/'
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'zh-CN', reducedMotion: 'reduce' })
  const errors = [], types = new Set()
  await page.route('**/*', route => {
    if (route.request().url().startsWith(base)) return route.continue()
    errors.push('Outside repository path')
    return route.abort()
  })
  page.on('response', response => {
    if (!response.ok()) errors.push('HTTP ' + response.status())
    types.add(response.request().resourceType())
  })
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(5000)
  const btn = name => page.getByRole('button', { name, exact: true })
  await page.goto(base)
  await btn('写张新春贺卡').waitFor()
  await page.evaluate(() => document.fonts.ready)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.screenshot({ path: output + '/pages-home.png' })
  for (const type of ['stylesheet', 'script', 'image']) assert.ok(types.has(type), type)
  console.log('PASS /presents/ static assets and 390x844 home')

  // Frozen v1 tuple layout independent of the current encoder. Fictional data only.
  const legacy = parts => base + '#v1=' + Buffer.from(JSON.stringify(parts)).toString('base64url')
  const message = '新的一年，一起去看更多日落吧！'
  const card = legacy(['c', '小满', '阿禾', message, 'plum', '2020-01-01'])
  await page.goto(card)
  await page.reload()
  await btn('分享贺卡').click()
  assert.equal(await page.getByLabel('分享链接').inputValue(), card)
  await btn('关闭').click()
  await btn('拆开贺卡').click()
  await page.getByText(message, { exact: true }).waitFor()
  await page.screenshot({ path: output + '/pages-legacy.png' })
  console.log('PASS v1 card reload, exact re-share hash and opening')

  const reply = legacy(['r', '小满', '1234567890abcdef', 'abcdef1234567890', 1, '阿禾', message, '2020-01-01', 'plum'])
  await page.goto(reply)
  await page.reload()
  await page.getByRole('button', { name: /收进祝福历$/ }).click()
  await page.reload()
  await page.locator('button.packet').first().click()
  await btn('收下祝福').click()
  await btn('生成新春纪念图').click()
  await page.locator('.keepsake img').waitFor()
  const pending = page.waitForEvent('download')
  await page.locator('.keepsake a[download]').click()
  const file = output + '/pages-keepsake.jpg'
  await (await pending).saveAs(file)
  const image = jpeg.decode(readFileSync(file), { useTArray: true })
  assert.equal(image.width, 1080)
  const qr = jsQR(new Uint8ClampedArray(image.data), image.width, image.height)
  assert.equal(qr?.data, base)
  assert.deepEqual(errors, [])
  console.log('PASS v1 reply reload, local collection reload, downloaded JPEG', image.width, image.height)
  console.log('PASS QR decodes to', qr.data, 'without query/hash. No page or HTTP errors.')
} finally {
  server.close()
  await browser.close()
}
