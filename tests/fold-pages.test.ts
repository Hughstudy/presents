import assert from 'node:assert/strict'
import test from 'node:test'
import { discard } from '../mini/fold/session.js'
import { publicPath } from '../mini/fold/work.js'

const pages: any[] = []
const frames = new Map<number, () => void>()
const drawn: string[] = []
let serial = 0
const context = new Proxy({
  createLinearGradient: () => ({ addColorStop() {} }),
  fillText: (s: string) => drawn.push(s),
  measureText: (s: string) => ({ width: Array.from(s).length * 28 }),
}, { get: (target, prop) => Reflect.get(target, prop) ?? (() => {}) })
const canvas = {
  getContext: () => context,
  requestAnimationFrame(fn: () => void) { frames.set(++serial, fn); return serial },
  cancelAnimationFrame(id: number) { frames.delete(id) },
}
const wx: any = {
  getWindowInfo: () => ({ windowWidth: 375, windowHeight: 664 }),
  hideShareMenu() {},
  createSelectorQuery: () => ({
    in() { return this }, select() { return this }, fields() { return this },
    exec(fn: Function) { fn([{ node: canvas }]) },
  }),
}
Object.assign(globalThis, { Page: (p: object) => pages.push(p), wx })
await import('../mini/pages/fold/index.js')
await import('../mini/pages/unfold/index.js')

function page(id = 0, query = {}) {
  const p = { ...pages[id], data: { ...pages[id].data },
    setData(patch: object, cb?: Function) { Object.assign(this.data, patch); cb?.() } }
  p.onLoad(query)
  p.onReady()
  return p
}
const tap = (dataset = {}) => ({ currentTarget: { dataset } })
const input = (value: string) => ({ detail: { value } })

test.beforeEach(() => { discard(); frames.clear(); drawn.length = 0 })

test('trial keeps only form. Three picker rounds, cancel, adopt, undo and explicit re-adoption', () => {
  const p = page()
  p.reduce()
  p.trial()
  p.switchFold(tap({ fold: 'boat' }))
  assert.equal(publicPath(p.sampleWork), null)
  p.write()
  assert.equal(p.data.text, '')
  p.input(input('字'.repeat(81)))
  p.finish()
  assert.equal(p.data.stage, 'edit')
  p.input(input(' 自己写\n🌿 '))
  p.picker()
  const seen = new Set()
  for (let i = 0; i < 3; i++) {
    for (const { key, line } of p.data.options) {
      seen.add(line)
      p.alternate(tap({ key }))
      seen.add(p.data.options.find((x: any) => x.key === key).line)
      p.alternate(tap({ key }))
    }
    p.next()
  }
  assert.equal(seen.size, 18)
  const choose = () => p.adopt(tap({ sid: 'a1.0' }))
  wx.showModal = (m: any) => m.success({ confirm: false })
  choose()
  assert.equal(p.data.stage, 'picker')
  wx.showModal = (m: any) => m.success({ confirm: true })
  choose()
  assert.equal(p.owner.draft.fold, 'boat')
  p.undo()
  assert.equal(p.data.text, ' 自己写\n🌿 ')
  assert.equal(p.data.origin, 'custom')
  p.picker()
  choose()
  const original = p.data.text
  p.input(input(original + '！'))
  p.input(input(original))
  p.finish()
  assert.equal(publicPath(p.work), null)
  p.continueEdit()
  p.picker()
  choose()
  p.finish()
  assert.equal(publicPath(p.work), '/pages/unfold/index?v=1&sid=a1.0&fold=boat')
  p.read()
  p.hand()
  assert.deepEqual([p.data.words, p.data.text, p.data.opened], ['', '', false])
  p.read()
  assert.equal(p.data.words, original)
  p.done()
  assert.equal(p.data.stage, 'done')
})

test('skip cancels the current request, late frames cannot reopen a sealed gift', () => {
  const p = page(1, { v: '1', sid: 'b1.1', fold: 'flower' })
  assert.deepEqual(drawn, [])
  p.open()
  const late = frames.get(serial)!
  p.open()
  assert.equal(frames.size, 1)
  p.read()
  assert.equal(p.data.words, '跟你聊过，心里轻松多了。')
  p.replay()
  late()
  assert.equal(p.data.words, '')
  assert.equal(frames.size, 0)
  p.open()
  p.onHide()
  assert.equal(p.data.opened, true)
  assert.equal(p.data.busy, false)
  assert.equal(frames.size, 0)
})

test('paper turns finish in sequence, with ink hidden until the last gates', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 100 })
  const p = page()
  const tick = (ms: number) => {
    t.mock.timers.tick(ms)
    const fn = frames.get(serial)!
    frames.delete(serial)
    fn()
  }
  for (const fold of ['flower', 'boat']) {
    p.adopt(tap())
    p.switchFold(tap({ fold }))
    p.finish()
    tick(2599)
    assert.equal(p.data.busy, true)
    tick(1)
    assert.equal(p.data.busy, false)
    drawn.length = 0
    p.hand()
    p.open()
    const duration = fold === 'boat' ? 3400 : 3200
    for (let i = 0; i < 7; i++) {
      tick(duration / 10)
      assert.deepEqual(drawn, [])
    }
    tick(duration * .3 - 1)
    assert.equal(p.data.busy, true)
    assert.equal(p.data.words, '')
    assert.equal(drawn.join(''), p.work.text)
    tick(1)
    assert.equal(p.data.words, p.work.text)
    assert.equal(p.data.opened, true)
    assert.equal(frames.size, 0)
    p.done()
    p.continueEdit()
  }
})

test('only the reviewed public button for this visit can return a chat card', () => {
  const p = page()
  const fallback = { title: '岁岁有你', path: '/pages/fold/index', imageUrl: '/art/fold/neutral.png' }
  const send = (ticket = p.data.ticket) => p.onShareAppMessage({ from: 'button', target: { id: 'send-' + ticket } })
  const preview = () => {
    p.preview()
    p.coverState({ ...tap({ ticket: p.data.ticket }), type: 'load' })
  }
  p.reduce()
  p.adopt(tap())
  p.finish()
  preview()
  assert.deepEqual(send(), fallback)
  const ticket = p.data.ticket
  p.read()
  assert.deepEqual(p.onShareAppMessage({ from: 'menu' }), fallback)
  assert.deepEqual(send(), { title: '有一句话，折起来给你', path: '/pages/unfold/index?v=1&sid=a1.0&fold=flower',
    imageUrl: '/art/fold/flower.png' })
  p.done()
  preview()
  assert.deepEqual(send(ticket), fallback)
  assert.ok(send().path.includes('sid=a1.0'))
  p.replay()
  assert.deepEqual(send(), fallback)
  p.done()
  p.continueEdit()
  p.input(input('我随口一提，你却记得那么认真。'))
  p.finish()
  p.preview()
  assert.equal(p.data.stage, 'done')
  assert.deepEqual(send(ticket), fallback)
})

test('image callbacks and permission failures are isolated by visit, snapshot and retry', () => {
  const requests: any[] = []
  wx.canvasToTempFilePath = (job: any) => requests.push(job)
  const menus: any[] = []
  wx.showShareImageMenu = (opts: any) => menus.push(opts)
  wx.saveImageToPhotosAlbum = (opts: any) => { opts.fail(); opts.complete() }
  const p = page()
  p.reduce()
  p.write()
  p.input(input('第一版'))
  p.finish()
  p.sheet = null // Image action overtook the paper selector callback.
  p.image()
  assert.equal(requests[0].width, 1200)
  assert.equal(requests[0].height, requests[0].destHeight)
  p.done()
  p.image()
  const old = tap({ action: 'send', ticket: p.data.ticket })
  p.done()
  p.continueEdit()
  p.input(input('第二版'))
  p.finish()
  p.image()
  p.image({ timeStamp: 1000, detail: { x: 100, y: 522 } })
  const event = tap({ action: 'send', ticket: p.data.ticket })
  requests[3].success({ tempFilePath: 'current.png' })
  requests[2].fail()
  requests[1].success({ tempFilePath: 'old.png' })
  requests[0].fail()
  assert.equal(p.data.file, 'current.png')
  p.useImage(event)
  assert.equal(menus.length, 0)
  p.imageLoaded(event)
  p.useImage(old)
  p.useImage({ ...event, timeStamp: 1357, detail: { x: 101, y: 521 } })
  assert.equal(menus.length, 0)
  p.useImage({ ...event, timeStamp: 1400, detail: { x: 180, y: 521 } })
  const [menu] = menus
  assert.equal(menu.needShowEntrance, false)
  assert.equal(menu.path, 'current.png')
  menu.fail({ errMsg: 'showShareImageMenu:fail cancel' })
  menu.complete()
  assert.equal(p.data.note, '')
  p.useImage(tap({ action: 'save', ticket: p.data.ticket }))
  assert.match(p.data.note, /未保存/)
  p.done()
  assert.equal(p.data.file, '')
  assert.equal(p.work.text, '第二版')
})

test('warm chat entries reset A→B→invalid→A, ordinary resume does not replay or inherit drafts', () => {
  const A = { v: '1', sid: 'a1.0', fold: 'boat' }
  const B = { v: '1', sid: 'b1.1', fold: 'flower', text: 'ignored' }
  const p = page(1, A)
  const arrive = (query: object, scene = 1007) => p.arrival({ path: 'pages/unfold/index', query, scene })
  p.read()
  arrive(A, 1001)
  assert.equal(p.data.words, '我随口一说，你却记得那么认真。')
  arrive(B)
  assert.equal(p.data.words, '')
  p.read()
  assert.equal(p.data.words, '跟你聊过，心里轻松多了。')
  arrive({ ...B, v: '01' })
  assert.equal(p.data.words, '')
  assert.equal(p.data.valid, false)
  arrive(A)
  assert.equal(p.data.opened, false)
  assert.equal(p.work.fold, 'boat')
  p.read()
  arrive(A)
  assert.equal(p.data.words, '')
  assert.equal(p.onShareAppMessage().path, '/pages/fold/index')
})

test('dismissing the leave dialog keeps the words, only explicit confirmation discards', () => {
  const p = page()
  p.write()
  p.input(input('留住这句'))
  let dialog: any
  wx.showModal = (m: any) => { dialog = m }
  p.leave()
  dialog.success({ cancel: true })
  assert.equal(p.owner.draft.text, '留住这句')
  p.leave()
  p.input(input('新版本'))
  dialog.success({ confirm: true })
  assert.equal(p.owner.draft.text, '新版本')
  p.leave()
  dialog.success({ confirm: true })
  assert.equal(p.owner.draft.text, '')
  assert.equal(p.data.stage, 'sample')
})

test('repeated picker taps still return to the original editor and keep the draft', () => {
  const p = page()
  p.write()
  p.input(input(' 这句要留下。'))
  const original = p.owner.draft
  p.picker()
  p.picker()
  p.write()
  assert.equal(p.data.stage, 'edit')
  assert.equal(p.owner.draft, original)
  assert.equal(p.data.text, original.text)
})
