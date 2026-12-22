// Temporary: taps and time from the first tap to the memory, for each way of opening.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname } from 'node:path'
import { chromium, webkit } from 'playwright'
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml' }
const server = createServer((req, res) => {
  try {
    const path = new URL(req.url, 'http://x').pathname
    if (path.includes('..') || !/^\/(docs\/prototypes|gift)\//.test(path)) throw 0
    res.writeHead(200, { 'Content-Type': mime[extname(path)] }).end(readFileSync('.' + path))
  } catch { res.writeHead(404).end() }
}).listen(0, '127.0.0.1')
await new Promise((r) => server.once('listening', r))
const base = 'http://127.0.0.1:' + server.address().port + '/docs/prototypes/open.html'
for (const type of [chromium, webkit]) {
  const browser = await type.launch()
  for (const reducedMotion of ['no-preference', 'reduce'])
    for (const letter of ['noodle', 'lamp'])
      for (const way of ['A', 'B', 'C']) {
        const page = await browser.newPage({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion })
        await page.goto(`${base}?way=${way}&letter=${letter}`)
        await page.locator('.strip').tap()
        if (way === 'A') await page.locator('[data-guess]').first().tap()
        await page.locator('#app[data-seen]').waitFor()
        console.log(type.name(), reducedMotion, letter, way, await page.locator('#log').textContent())
        if (type === chromium && reducedMotion === 'reduce') {
          const b = (await page.screenshot({ type: 'jpeg', quality: 70 })).toString('base64')
          b.match(/.{1,8000}/g).forEach((l, i) => console.log(`@@IMG open-${letter}-${way} ${i} ${l}`))
        }
        await page.close()
      }
  await browser.close()
}
server.close()
