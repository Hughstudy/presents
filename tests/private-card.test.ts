import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { limits, normalize, shareCard } from '../mini/private/cards.js'
import { lifetime, capacity, makeTestStore, simulatorStore } from '../mini/private/offline.js'

const draft = { to: '小满', from: '阿禾', message: '见字如面\n一起去骑车吧！' }
const key = (i: number) => 'demo_' + i.toString(16).padStart(32, '0')

test('private routes have only an opaque id, no sharing controls or user screenshot', () => {
  assert.deepEqual(shareCard(key(1)), {
    title: '送你一张新春贺卡', path: '/pages/card/index?id=' + key(1), imageUrl: '/art/share.png',
  })
  for (const id of ['abc', key(1) + '&name=Bob', key(1) + '\n', 'demo_' + 'g'.repeat(32)]) {
    assert.throws(() => shareCard(id))
  }
  for (const page of ['card', 'write']) {
    assert.doesNotMatch(readFileSync('mini/pages/' + page + '/index.wxml', 'utf8'), /open-type/)
    assert.doesNotMatch(readFileSync('mini/pages/' + page + '/index.js', 'utf8'), /onShare|StorageSync/)
  }
})

test('development tools gate fails closed even with a direct page link', async () => {
  const api = (envVersion: string, platform: string) => ({
    getAccountInfoSync: () => ({ miniProgram: { envVersion } }),
    getDeviceInfo: () => ({ platform }),
    getRandomValues: ({ success, length }: { success: (o: object) => void, length: number }) =>
      success({ randomValues: new Uint8Array(length).fill(10).buffer }),
  })
  for (const env of ['release', 'trial', '', 'unknown']) assert.equal(simulatorStore(api(env, 'devtools')), null)
  for (const platform of ['android', 'ios', '']) assert.equal(simulatorStore(api('develop', platform)), null)
  assert.equal(simulatorStore({}), null)
  assert.equal(simulatorStore({ ...api('develop', 'devtools'), getRandomValues: undefined }), null)
  const store = simulatorStore(api('develop', 'devtools'))
  assert.ok(store)
  assert.equal(await store.create(draft), 'demo_' + '0a'.repeat(16))
  await assert.rejects(store.create(draft), /invalid/)
})

test('adapter copies validated data and enforces capacity, expiry and loss on restart', async () => {
  let time = 0, n = 0
  const store = makeTestStore(() => key(++n), () => time)
  for (const [name, size] of Object.entries(limits)) {
    await assert.rejects(store.create({ ...draft, [name]: '  ' }), /empty/)
    await assert.rejects(store.create({ ...draft, [name]: 'x'.repeat(size + 1) }), /long/)
    assert.doesNotThrow(() => normalize({ ...draft, [name]: 'x'.repeat(size) }))
  }
  const source = { ...draft, message: '  ' + draft.message + '  ', extra: 'drop' }
  const id = await store.create(source)
  source.message = 'changed'
  const copy = await store.read(id)
  assert.deepEqual(copy, draft)
  Object.assign(copy, { from: 'changed' })
  assert.deepEqual(await store.read(id), draft)
  await assert.rejects(makeTestStore(() => key(1)).read(id), /missing/)
  await assert.rejects(store.read('broken'), /invalid/)
  for (let i = 1; i < capacity; i++) await store.create(draft)
  await assert.rejects(store.create(draft), /full/)
  time = lifetime
  await assert.rejects(store.read(id), /expired/)
  assert.deepEqual(await store.read(await store.create(draft)), draft)
})

test('native writer retries without losing text, reader handles missing and failed reads', async () => {
  type Page = {
    data: { card: object | null, error: string, path: string, status: string, enabled: boolean }
    setData: (data: object) => void
    onLoad: (query?: object) => Promise<void>
    preview: () => void
    generate: () => Promise<void>
    edit: () => void
    loadCard: () => Promise<void>
  }
  const pages: Page[] = []
  let available = false, writes = 0, reads = 0
  const services = {
    async create() {
      if (++writes === 1) throw Error('sensitive trace')
      return key(writes)
    },
    async read() {
      if (++reads === 1) throw Error('sensitive trace')
      if (reads === 3) throw Error('missing')
      return draft
    },
  }
  const runtime = globalThis as typeof globalThis & { Page?: (p: Page) => void, getApp?: () => object, wx?: object }
  runtime.Page = p => {
    p.setData = patch => Object.assign(p.data, patch)
    pages.push(p)
  }
  runtime.wx = { hideShareMenu() {} }
  runtime.getApp = () => ({ offlineCards: available ? services : null })
  try {
    for (const route of ['write', 'card']) await import('../mini/pages/' + route + '/index.js')
    const [writer, reader] = pages
    await writer.onLoad()
    assert.equal(writer.data.enabled, false)
    await reader.onLoad({ id: key(2) })
    assert.match(reader.data.error, /模拟器/)
    available = true
    await writer.onLoad()
    writer.preview()
    assert.match(writer.data.error, /填好/)
    writer.setData(draft)
    writer.preview()
    await writer.generate()
    assert.match(writer.data.error, /重试/)
    assert.deepEqual(writer.data.card, draft)
    await Promise.all([writer.generate(), writer.generate()])
    assert.equal(writes, 2)
    assert.equal(writer.data.path, shareCard(key(2)).path)
    writer.edit()
    assert.equal(writer.data.path, '')
    assert.equal(writer.data.card, null)
    for (const bad of [{}, { id: key(2), name: 'other' }]) {
      await reader.onLoad(bad)
      assert.match(reader.data.error, /路径/)
    }
    assert.equal(reads, 0)
    await reader.onLoad({ id: key(2) })
    assert.equal(reader.data.status, 'retry')
    assert.doesNotMatch(reader.data.error, /trace/)
    await reader.loadCard()
    assert.deepEqual(reader.data.card, draft)
    await reader.onLoad({ id: key(3) })
    assert.match(reader.data.error, /没有找到/)
    assert.equal(reader.data.card, null)
  } finally {
    delete runtime.Page
    delete runtime.wx
    delete runtime.getApp
  }
})
