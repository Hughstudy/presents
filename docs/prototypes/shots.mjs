// Screenshots for the PR discussion, taken in CI: the built site and the layout studies.
import { createServer } from 'node:http'
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { extname } from 'node:path'
import { chromium } from 'playwright'
const out = process.argv[2]
mkdirSync(out, { recursive: true })
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' }
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  try {
    if (path.includes('..')) throw 0
    const file = path.startsWith('/presents/') ? 'dist/' + (path.slice(10) || 'index.html') : path.slice(1)
    const body = readFileSync(file)
    res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' }).end(body)
  } catch { res.writeHead(404).end() }
}).listen(0, '127.0.0.1')
await new Promise((r) => server.once('listening', r))
const origin = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch()
const pages = [['site', '/presents/'], ...readdirSync('docs/prototypes').filter((f) => f.endsWith('.html')).map((f) => [f.slice(0, -5), '/docs/prototypes/' + f])]
for (const [width, height] of [[390, 844], [320, 568], [1280, 800]]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: width > 600 ? 1 : 2, isMobile: width < 600, hasTouch: width < 600, locale: 'zh-CN', reducedMotion: 'reduce' })
  for (const [name, path] of pages) {
    await page.goto(origin + path, { waitUntil: 'networkidle' })
    const m = await page.evaluate(() => {
      const box = (el) => el && Math.round(el.getBoundingClientRect().bottom)
      const go = document.querySelector('.go') || document.querySelector('.hero .primary, main .primary')
      return { overflow: document.documentElement.scrollWidth - innerWidth, height: document.documentElement.scrollHeight, h1: box(document.querySelector('h1')), cta: box(go) }
    })
    console.log(width, name, JSON.stringify(m))
    await page.screenshot({ path: `${out}/${name}-${width}.jpg`, type: 'jpeg', quality: 72 })
    if (width === 390) await page.screenshot({ path: `${out}/${name}-full.jpg`, type: 'jpeg', quality: 55, fullPage: true, scale: 'css' })
  }
  await page.close()
}
await browser.close()
server.close()
