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
  // The two paths where a reader stops to choose wait four seconds, a stand-in for thinking
  // and not a measurement of anyone.
  for (const [letter, way, clue, pause] of [['noodle', 'A', 0, 0], ['noodle', 'A', 0, 4000], ['noodle', 'B', 0, 0], ['noodle', 'C', 0, 0], ['noodle', 'C', 1, 4000], ['lamp', 'A', 0, 4000], ['lamp', 'B', 0, 0]]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true })
    await page.goto(`${base}?way=${way}&letter=${letter}`)
    const focus = () => page.evaluate(() => document.activeElement.className || document.activeElement.tagName)
    let trail = ''
    if (clue) { await page.locator('.clue').tap(); trail += ' clue→' + (await focus()); await page.waitForTimeout(pause) }
    await page.locator('.strip').tap()
    if (way === 'A') { await page.waitForTimeout(pause); await page.locator('[data-guess]').first().tap() }
    await page.locator('#app[data-seen]').waitFor()
    trail += ' memory→' + (await focus())
    const line = await page.locator('#log').textContent()
    await page.locator('[data-more]').tap()
    console.log(type.name(), letter, way, clue ? '先看线索' : '', pause ? '停 4 秒' : '不停', line, trail, 'more→' + (await focus()))
    await page.close()
  }
  await browser.close()
}
server.close()
