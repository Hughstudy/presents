import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import { chromium } from '@playwright/test'
import { build } from 'vite'

// Exercise the real Pages bundle at the repository subpath. No live site,
// network requests, clipboard access, or browser installation during tests.
const chrome = [process.env.PLAYWRIGHT_EXECUTABLE_PATH, '/usr/bin/google-chrome', chromium.executablePath()]
  .find(p => p && existsSync(p))

test('Web paper gifts open from home, preserve selection and keep edits out of links', {
  skip: chrome ? false : 'No local Chromium executable',
  timeout: 60000,
}, async t => {
  const output = await build({ logLevel: 'error', build: { write: false } })
  const bundle = Array.isArray(output) ? output[0] : output
  if (!('output' in bundle)) throw Error('Expected a Vite build')
  const base = 'https://offline.invalid/presents/'
  const browser = await chromium.launch({ executablePath: chrome })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(8000)
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.route('**/*', route => {
    const url = route.request().url().split('#')[0]
    if (!url.startsWith(base)) return route.abort()
    const file = url.slice(base.length) || 'index.html'
    const asset = bundle.output.find(a => a.fileName === file)
    if (!asset) return route.abort()
    const contentType = file.endsWith('.html') ? 'text/html; charset=utf-8' :
      file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' :
      file.endsWith('.png') ? 'image/png' : 'image/webp'
    const data = asset.type === 'chunk' ? asset.code : asset.source
    return route.fulfill({ contentType, body: typeof data === 'string' ? data : Buffer.from(data) })
  })
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  const button = (id: string) => page.locator('[data-do="' + id + '"]')
  const press = (id: string) => button(id).press('Enter')
  await page.goto(base)
  await page.getByRole('link', { name: '折纸送心意' }).click()
  await button('boat').click()
  await press('open')
  const text = '我随口一说，你却记得那么认真。'
  assert.equal(await page.locator('.scene p').textContent(), text)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await press('adopt')
  await press('fold')
  await press('preview')
  assert.equal(await button('copy').count(), 0)
  await press('read')
  await press('copy')
  const url = await page.getByLabel('互动链接', { exact: true }).inputValue()
  assert.equal(url, base + '#fold=1/a1.0/boat')
  await press('done')
  await press('edit')
  await page.locator('textarea').fill(text + '！')
  await page.locator('textarea').fill(text)
  await press('fold')
  assert.equal(await button('preview').count(), 0)
  assert.equal(page.url(), base + '#fold')
  await press('image')
  await page.locator('a[download][href]').waitFor()
  assert.equal(await page.locator('main img').evaluate((img: HTMLImageElement) => img.naturalWidth), 1200)
  await page.setViewportSize({ width: 375, height: 730 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(url)
  await button('open').waitFor()
  assert.equal(await page.locator('.scene p').textContent(), '')
  await button('open').click()
  await button('skip').click()
  assert.equal(await page.locator('.scene p').textContent(), text)
  await press('close')
  assert.equal(await page.locator('.scene p').textContent(), '')
  assert.deepEqual(errors, [])
})
