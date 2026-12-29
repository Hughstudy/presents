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

test('both folds run to rest at 720 and 1000 ms, with no ink drawn early on opening', t => {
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
    tick(719)
    assert.equal(p.data.busy, true)
    tick(1)
    assert.equal(p.data.busy, false)
    drawn.length = 0
    p.hand()
    p.open()
    for (let i = 0; i < 4; i++) {
      assert.deepEqual(drawn, [])
      tick(250)
    }
    assert.equal(p.data.words, p.work.text)
    assert.equal(p.data.opened, true)
    assert.equal(frames.size, 0)
    p.done()
    p.continueEdit()
  }
})
