// Offline smoke test. Compiles real WXML/WXSS, maps controls onto Chromium,
// and dispatches their bound events to the native Page handlers in each tab.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { chromium } from 'playwright'
import { lifetime, makeTestStore } from '../mini/private/offline.js'

const compiler = createRequire(import.meta.url)('miniprogram-compiler')
const root = process.cwd() + '/mini'
const output = process.argv[2] || '.local/private-card'
mkdirSync(output, { recursive: true })
const pages = JSON.parse(readFileSync(root + '/app.json')).pages
const templates = compiler.wxmlToJs(root)
const styles = compiler.wxssToJs(root)
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH })
let time = Date.now()
const store = makeTestStore(() => 'demo_' + randomBytes(16).toString('hex'), () => time)

async function client(role) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' })
  // The only shared state is the in-memory service in Node. No network traffic.
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== 'https://offline.invalid') return route.abort()
    if (url.pathname === '/') return route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><html lang="zh-CN"><style>
        body{margin:0;background:#faf9f6;font-family:system-ui}
        wx-page,wx-view,wx-button,wx-label{display:block}
        wx-button{box-sizing:border-box;position:relative;text-align:center;padding:0 14px;cursor:pointer}
        input,textarea{background:none;box-sizing:border-box;border:none;resize:none;padding:0;font:inherit}
        img{object-fit:contain}header{background:#192028;color:white;font-size:13px;padding:7px;text-align:center}
      </style><header>小程序编译预览 · 离线模拟 · ${role}</header><main></main></html>`,
    })
    if (!/^\/[a-z/]+\.(js|png)$/.test(url.pathname)) return route.abort()
    return route.fulfill({ path: root + url.pathname })
  })
  if (role === '写信端') await page.exposeFunction('createTest', draft => store.create(draft))
  await page.exposeFunction('readTest', id => store.read(id))
  await page.goto('https://offline.invalid/')
  await page.evaluate(async ({ templates, styles, pages }) => {
    window.__transformRpx__ = n => n * window.innerWidth / 750
    const style = new Function('global', styles)({})
    const template = new Function('global', templates)({})
    const main = document.querySelector('main')
    const controls = { 'wx-image': 'img', 'wx-input': 'input', 'wx-textarea': 'textarea', 'wx-label': 'label' }
    let app, definition
    window.App = obj => { app = obj }
    window.getApp = () => app
    window.Page = obj => { definition = obj }
    window.wx = {
      getAccountInfoSync: () => ({ miniProgram: { envVersion: 'develop' } }),
      getDeviceInfo: () => ({ platform: 'devtools' }),
      getRandomValues: () => { throw Error('Use injected transport') },
      getStorageSync: () => undefined, hideShareMenu: () => {},
      navigateTo: ({ url }) => { window.destination = url },
      reLaunch: ({ url }) => { window.destination = url },
    }
    await import('/app.js')
    app.onLaunch()
    if (!app.offlineCards) throw Error('Simulator gate unexpectedly closed')
    app.offlineCards = { create: window.createTest, read: window.readTest }
    const definitions = {}
    for (const file of pages) {
      await import('/' + file + '.js')
      definitions[file] = definition
    }
    function node(t, instance) {
      if (typeof t === 'string' || typeof t === 'number') return document.createTextNode(t)
      const el = document.createElement(controls[t.tag] || t.tag)
      for (const [k, v] of Object.entries(t.attr || {})) {
        if (k === 'value') el.value = v
        else if (k === 'disabled') el.disabled = !!v
        else el.setAttribute(k, v)
      }
      if (el.hasAttribute('bindtap')) el.onclick = event => {
        if (!el.disabled) instance[el.getAttribute('bindtap')](event)
      }
      if (el.hasAttribute('bindinput')) el.oninput = () => {
        instance[el.getAttribute('bindinput')]({ currentTarget: el, detail: { value: el.value } })
      }
      for (const child of t.children || []) el.append(node(child, instance))
      return el
    }
    window.visit = async path => {
      const url = new URL(path, location.origin)
      const file = url.pathname.slice(1)
      document.querySelectorAll('style').forEach((el, i) => { if (i) el.remove() })
      style('app.wxss')('')
      style(file + '.wxss')('')
      const render = template(file + '.wxml')
      const page = { ...definitions[file], data: structuredClone(definitions[file].data),
        setData(patch) {
          Object.assign(this.data, patch)
          main.replaceChildren(node(render(this.data), this))
        },
      }
      window.destination = ''
      await page.onLoad?.(Object.fromEntries(url.searchParams))
      page.onShow?.()
      window.scrollTo(0, 0)
    }
  }, { templates, styles, pages })
  return page
}

const visit = (page, path) => page.evaluate(p => window.visit(p), path)
const tap = (page, caption) => page.getByText(caption, { exact: true }).click({ timeout: 3500 })
async function shot(page, name) {
  await page.evaluate(() => Promise.all(Array.from(document.images, i => i.decode())))
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.screenshot({ path: output + '/' + name + '.png' })
  console.log('PASS', name, '390x844')
}

try {
  const a = await client('写信端')
  await visit(a, '/' + pages[0])
  await shot(a, '01-home')
  await tap(a, '写张贺卡 · 离线试写')
  await visit(a, await a.evaluate(() => window.destination))
  const draft = { to: '小满', message: '新的一年，愿你有空看落日，\n也有一起追日落的人。\n等春天来，我们再去骑车吧！', from: '阿禾' }
  for (const [field, value] of Object.entries(draft)) await a.locator('#' + field).fill(value, { timeout: 3500 })
  await shot(a, '02-write')
  await tap(a, '预览贺卡')
  assert.equal(await a.locator('.wish').textContent({ timeout: 2500 }), draft.message)
  await shot(a, '03-preview')
  await tap(a, '生成测试路径')
  const path = await a.locator('.path').textContent({ timeout: 2500 })
  assert.match(path, /^\/pages\/card\/index\?id=demo_[a-f0-9]{32}$/)
  await shot(a, '04-path')
  await tap(a, '模拟收件人打开')
  assert.equal(await a.evaluate(() => window.destination), path)
  await a.context().close()
  const b = await client('收信端')
  assert.deepEqual(await b.context().storageState(), { cookies: [], origins: [] })
  await visit(b, path)
  assert.equal(await b.locator('.wish').count(), 0)
  await shot(b, '05-receive')
  await tap(b, '拆开贺卡')
  for (const [selector, content] of [['.recipient', '致 ' + draft.to], ['.wish', draft.message], ['.sender', '来自 ' + draft.from]]) {
    assert.equal(await b.locator(selector).textContent({ timeout: 2500 }), content)
  }
  await shot(b, '06-open')
  console.log('PASS sender closed, clean receiver, exact recipient/message/signature, path only')
  time += lifetime
  await visit(b, path)
  assert.match(await b.locator('main').textContent(), /过期/)
  await shot(b, '07-expired')
  await tap(b, '回到祝福历')
  assert.equal(await b.evaluate(() => window.destination), '/' + pages[0])
  console.log('PASS return to calendar. Offline simulation only. No WeChat client or delivery.')
} finally {
  await browser.close()
}
