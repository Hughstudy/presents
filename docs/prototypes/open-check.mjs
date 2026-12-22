// Temporary: taps and time from the first tap to the memory, for each way of opening.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname } from 'node:path'
import { chromium, webkit } from 'playwright'
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp' }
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
    await page.goto(`${base}?way=${way}&letter=${letter}&thanks=tap`)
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
  // The same tear and the same words, with the thanks after the memory or under one more fold.
  for (const letter of ['noodle', 'photo', 'lamp']) for (const thanks of ['on', 'tap']) for (const [width, height] of [[390, 664], [320, 568]]) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
    await page.goto(`${base}?way=B&letter=${letter}&thanks=${thanks}`)
    await page.addStyleTag({ content: '.switch{display:none}' })
    await page.locator('.strip').tap()
    await page.locator('#app[data-seen]').waitFor()
    await page.waitForTimeout(300)
    console.log(type.name(), letter, thanks === 'on' ? '感谢接在后面' : '再揭一层', width + 'x' + height, JSON.stringify(await page.evaluate(() => ({ 原句底: Math.round(document.querySelector('.note h1').getBoundingClientRect().bottom), 最后一行底: Math.round((document.querySelector('.by') || document.querySelector('.more')).getBoundingClientRect().bottom), 页高: document.documentElement.scrollHeight }))))
    if (type === chromium && letter !== 'photo') {
      const lines = (await page.screenshot({ type: 'jpeg', quality: 70 })).toString('base64').match(/.{1,8000}/g)
      lines.forEach((line, i) => console.log(`@@IMG open-${letter}-${thanks}-${width} ${i} ${line}`))
    }
    await page.close()
  }
  // Opening the next line from the keyboard while the paper is still unfolding keeps focus there.
  const fast = await browser.newPage({ viewport: { width: 390, height: 664 } })
  await fast.goto(`${base}?way=B&letter=noodle&thanks=tap`)
  await fast.locator('.strip').focus()
  await fast.keyboard.press('Enter')
  await fast.locator('[data-more]').waitFor()
  const during = await fast.evaluate(() => !!document.querySelector('.folding'))
  await fast.locator('[data-more]').press('Enter')
  await fast.waitForTimeout(1500)
  const kept = await fast.evaluate(() => document.activeElement.tagName)
  console.log(type.name(), '展开途中按键', during, '折完后焦点', kept)
  if (kept !== 'P') process.exitCode = 1
  await browser.close()
}
server.close()
