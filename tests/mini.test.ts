import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync, existsSync } from 'node:fs'
import { samples, festival, themes, dayLabel } from '../src/festival.ts'
import { dayDate } from '../src/data.ts'
import { lookupSample, shareSample } from '../mini/sample.js'

test('every public share resolves from its path alone and agrees with the Web calendar', () => {
  for (const [index, [sender, message]] of samples.entries()) {
    const day = index + 1
    const { path, imageUrl } = shareSample(day)
    assert.equal(path, '/pages/letter/index?sample=' + day)
    const sample = lookupSample(path.split('=')[1])
    assert.ok(sample)
    assert.equal(sample.sender, sender)
    assert.equal(sample.message, message)
    assert.equal(sample.label, dayLabel(festival, day))
    assert.equal(sample.date, dayDate(festival, day).slice(5).replace('-', '.'))
    assert.ok(existsSync('mini' + imageUrl))
    assert.ok(existsSync('mini/art/' + sample.print.art + '.png'))
    assert.equal(themes.plum.pattern.length, 6)
  }
})

test('invalid sample links never open another message', () => {
  for (const key of ['', '01', '16', '0', '-1', '2.5', '1&name=someone', '2\n', 'NaN']) {
    assert.equal(lookupSample(key), null)
  }
  assert.throws(() => shareSample(0))
  assert.throws(() => shareSample(16))
})

test('native pages load a received sample without local data and handle a failed save', async () => {
  type NativePage = {
    data: { sample: ReturnType<typeof lookupSample>, open: boolean, tiles: { day: number }[] }
    setData: (patch: object) => void
    onShow: () => void
    receive: (event: { currentTarget: { dataset: { day: number } } }) => void
    onLoad: (query: { sample: string }) => void
    openLetter: () => void
    onShareAppMessage: () => { path: string }
  }
  const registered: NativePage[] = []
  const runtime = globalThis as typeof globalThis & { wx?: object, Page?: (page: NativePage) => void }
  let route = '', warned = false
  runtime.Page = page => {
    page.setData = patch => Object.assign(page.data, patch)
    registered.push(page)
  }
  runtime.wx = {
    navigateTo: ({ url }: { url: string }) => { route = url },
    getStorageSync: () => undefined,
    setStorageSync: () => { throw Error('no space') },
    showToast: () => { warned = true },
  }
  try {
    const { pages } = JSON.parse(readFileSync('mini/app.json', 'utf8'))
    for (const page of pages) await import('../mini/' + page + '.js')
    const [home, letter] = registered
    home.onShow()
    assert.equal(home.data.tiles.length, 15)
    home.receive({ currentTarget: { dataset: { day: 5 } } })
    assert.equal(route, '/pages/letter/index?sample=5')
    letter.onLoad({ sample: route.split('=')[1] })
    assert.equal(letter.data.open, false)
    assert.equal(letter.data.sample?.message, samples[4][1])
    assert.equal(letter.onShareAppMessage().path, route)
    letter.openLetter()
    assert.equal(letter.data.open, true)
    assert.equal(warned, true)
  } finally {
    delete runtime.Page
    delete runtime.wx
  }
})
