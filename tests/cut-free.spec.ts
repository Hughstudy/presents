import { readFile } from 'node:fs/promises'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { middle, tilt } from '../gift/cut-paper.js'
import { faceArrived } from './cut-tools.ts'

test.use({ reducedMotion: 'reduce' })

const key = 'suisui:cut-free:v1'
const verseButton = (page: Page) => page.locator('.writing #edit-verse')
type Draft = { open: boolean, text: string, name: string, paper: number, shadow: number, steps: { cuts: number[][], keep: number }[] } | null

async function defaultVerse(page: Page) {
  const button = verseButton(page)
  await expect(button).toHaveAttribute('data-verse', /^.{5}，.{5}$/u)
  return (await button.getAttribute('data-verse'))!
}

async function enter(page: Page, mobile: boolean) {
  if (mobile) await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./#cut-free')
  await expect(page.locator('#board')).toBeVisible()
  // Where a point of the folded paper is on the screen.
  async function at(x: number, y: number) {
    const box = (await page.locator('#board').boundingBox())!, k = box.width / 280
    const c = Math.cos(tilt) * 1.15, s = Math.sin(tilt) * 1.15
    return [box.x + k * (140 + (x - 100) * c - (y - 100) * s), box.y + k * (middle(1.15) + (x - 100) * s + (y - 100) * c)]
  }
  const press = async (selector: string) => {
    const button = page.locator(selector)
    if (mobile) await button.tap()
    else await button.click()
  }
  return {
    press,
    async tap(x: number, y: number) {
      const [u, v] = await at(x, y)
      if (mobile) await page.touchscreen.tap(u, v)
      else await page.mouse.click(u, v)
    },
    // A finger on the phone, a mouse on the desktop.
    async drag(from: number[], to: number[]) {
      const [[a, b], [c, d]] = [await at(from[0], from[1]), await at(to[0], to[1])]
      const path = Array.from({ length: 9 }, (_, i) => ({ x: a + (c - a) * i / 8, y: b + (d - b) * i / 8 }))
      if (!mobile) {
        await page.mouse.move(a, b)
        await page.mouse.down()
        for (const p of path) await page.mouse.move(p.x, p.y)
        return page.mouse.up()
      }
      const touch = await page.context().newCDPSession(page)
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [path[0]] })
      for (const p of path.slice(1)) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] })
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    },
    async cut() {
      await expect(page.locator('#go')).toHaveText('剪下去')
      await press('#go')
      await expect(page.locator('#go')).toHaveText(/展开/)
      await expect(page.locator('#go')).toBeEnabled()
    },
    draft: (): Promise<Draft> => page.evaluate(k => JSON.parse(localStorage.getItem(k)!), key),
    board: () => page.locator('.table canvas:not([id])').evaluate((c: HTMLCanvasElement) => c.toDataURL()),
  }
}

// Dots from fold to fold. The last one takes the tip of the paper off.
const row = [[120, 0], [120, 32], [120, 64], [120, 95]]

test('single taps place, move, turn, resize, cut, undo, restart and unfold', async ({ page, isMobile }) => {
  const { press, tap, cut, draft, board } = await enter(page, isMobile)
  await expect(page.locator('#go')).toBeDisabled()
  const plain = await board()
  await tap(100, 4)
  await cut()
  expect((await draft())!.steps[0].cuts[0]).toEqual([0, expect.any(Number), 0, 18, 0])
  await press('[data-shape="5"]')
  await tap(60, 30)
  await tap(150, 60)
  await press('[data-turn="15"]')
  await press('[data-turn="15"]')
  await press('[data-turn="-15"]')
  await press('[data-size="1.15"]')
  await press('[data-size="0.87"]')
  await press('[data-size="1.15"]')
  await press('[data-shape="4"]')
  await cut()
  const [shape, x, y, size, turn] = (await draft())!.steps[1].cuts[0]
  expect(shape).toBe(4)
  expect(Math.hypot(x - 150, y - 60)).toBeLessThan(2)
  expect(size).toBeGreaterThan(18)
  expect(Math.abs(turn - (Math.atan2(y, x) * 180 / Math.PI + 15))).toBeLessThan(2)

  // A shape that is put aside changes nothing.
  await tap(80, 30)
  await press('#cancel')
  expect((await draft())!.steps).toHaveLength(2)
  // No paper there any more.
  await tap(150, 60)
  for (let i = 0; i < 8; i++) await press('[data-size="0.87"]')
  await press('#go')
  await expect(page.locator('#status')).toContainText('这里没有纸')
  await expect(page.locator('#status')).toBeInViewport({ ratio: 1 })
  await press('#cancel')

  const two = await board()
  await press('#undo')
  expect(await board()).not.toBe(two)
  await press('#clear')
  expect(await board()).toBe(plain)
  await expect(page.locator('#go')).toBeDisabled()
  await tap(100, 50)
  await cut()
  await press('#undo')
  expect(await board()).toBe(plain)
  // The sheet from before the restart is still there.
  await press('#undo')
  await press('#go')
  await expect(page.locator('#hint')).toHaveText('1 刀，剪出了 4 个花孔。')
  await press('#refold')
  await tap(200, 100)
  await cut()
  await press('#go')
  await expect(page.locator('#hint')).toHaveText('2 刀，剪出了 4 个花孔、8 处花边。')
})

test('every control is easy to touch at 320 px and with large text', async ({ page, isMobile }) => {
  const { press, tap, cut } = await enter(page, isMobile)
  await page.setViewportSize({ width: 320, height: 568 })
  async function check(state: string) {
    for (const percent of ['100%', '130%', '200%']) {
      await page.evaluate(size => { document.documentElement.style.fontSize = size }, percent)
      const small = await page.evaluate(() => Array.from(document.querySelectorAll('a,button,#board,textarea,input,summary'), b => [b.textContent, b.getBoundingClientRect()] as const)
        .filter(([, b]) => b.width && (b.width < 44 || b.height < 44 || b.left < 0 || b.right > innerWidth)).map(([t, b]) => `${t} ${b.width} ${b.height}`))
      expect(small, `${state} ${percent}`).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${state} ${percent}`).toBe(true)
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = '' })
  }
  await check('empty')
  // The backgrounds add nothing to scroll to.
  const extra = () => page.evaluate(() => document.documentElement.scrollHeight -
    Math.max(innerHeight, Math.ceil(document.querySelector('main')!.getBoundingClientRect().bottom + scrollY + 20)))
  expect(await extra()).toBeLessThanOrEqual(1)
  await tap(120, 50)
  await check('placed')
  // Everything needed to cut is on the first screen of a small phone.
  expect(await page.locator('#status').evaluate(b => b.getBoundingClientRect().bottom)).toBeLessThan(568)
  await press('#cancel')
  await press('#random')
  await check('suggested')
  await press('#cancel')
  await press('[data-shape="3"]')
  for (const [x, y] of row) {
    await tap(x, y)
    await press('[data-size="1.15"]')
    await cut()
  }
  await expect(page.locator('#swap')).toBeVisible()
  await check('split')
  await press('#go')
  await check('open')
  expect(await extra()).toBeLessThanOrEqual(1)
  await press('#write')
  await check('note')
  await page.locator('textarea').fill('想你')
  await press('#fold-letter')
  await expect(page.locator('#sign')).toBeVisible()
  await check('sign')
  await press('#make')
  await expect(page.locator('#picture-view summary')).toBeVisible()
  await check('sealed')
  await press('#picture-view summary')
  await expect(page.locator('#print img')).toBeVisible()
  await check('picture')
})

test('dragging moves, turns and resizes a shape without scrolling the page', async ({ page, isMobile }) => {
  const { press, drag, cut, draft } = await enter(page, isMobile)
  const grip = () => page.locator('#grip circle').evaluate(c => [+c.getAttribute('cx')!, +c.getAttribute('cy')!])
  // The first touch places a shape, and it follows the finger from there.
  await drag([60, 30], [140, 60])
  const [x, y] = await grip()
  await drag([x, y], [140, 120])
  await cut()
  const first = (await draft())!.steps[0].cuts[0]
  expect(Math.hypot(first[1] - 140, first[2] - 60)).toBeLessThan(2)
  expect(first[4]).toBe(90)
  expect(Math.abs(first[3] - 41)).toBeLessThan(3)
  // Near a fold it lies down on the fold. Further in, it stays free.
  await drag([60, 20], [70, 67])
  await cut()
  const second = (await draft())!.steps[1].cuts[0]
  expect(second[1]).toBe(second[2])
  expect(second[4]).toBe(45)
  await press('[data-shape="3"]')
  await drag([170, 90], [170, 12])
  await cut()
  expect((await draft())!.steps[2].cuts[0][2]).toBeGreaterThan(8)
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('a second finger does not stop the first one', async ({ page }) => {
  await enter(page, false)
  const box = (await page.locator('#board').boundingBox())!
  const place = () => page.locator('#gone path').getAttribute('transform')
  await page.mouse.move(box.x + box.width * .5, box.y + box.height * .35)
  await page.mouse.down()
  // Another finger touches the board and leaves it again.
  await page.locator('#board').evaluate(board => {
    for (const type of ['pointerdown', 'pointerup', 'lostpointercapture']) {
      board.dispatchEvent(new PointerEvent(type, { pointerId: 77, pointerType: 'touch', isPrimary: false, bubbles: true, clientX: 40, clientY: 300 }))
    }
  })
  const before = await place()
  await page.mouse.move(box.x + box.width * .7, box.y + box.height * .35)
  const after = await place()
  expect(after).not.toBe(before)
  await page.mouse.up()
  await page.mouse.move(box.x + 30, box.y + 30)
  expect(await place()).toBe(after)
})

test('what is cut off falls in the colour of the paper', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  // Hold the fall still, to have a look at it.
  await page.addInitScript(() => addEventListener('animationstart', event => {
    for (const a of (event.target as Element).getAnimations()) a.pause()
  }, true))
  const { press, tap, cut } = await enter(page, isMobile)
  await press('[data-paper="1"]')
  await tap(120, 50)
  await cut()
  const scrap = page.locator('#scraps path')
  await expect(scrap).toHaveCount(1)
  await expect(scrap).toHaveCSS('fill', 'rgb(50, 141, 128)')
  await expect(scrap).toHaveCSS('animation-name', 'fall')
})

test('the keyboard alone can cut, and a shape can leave a fold', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Keyboard')
  const { draft } = await enter(page, false)
  await page.locator('[data-shape="2"]').press('Enter')
  const board = page.locator('#board')
  await board.press('Enter')
  await expect(page.locator('#status')).toContainText('菱形放在折痕中间')
  for (let i = 0; i < 30; i++) await board.press('ArrowUp')
  for (let i = 0; i < 2; i++) await board.press('ArrowDown')
  await board.press('ArrowRight')
  await page.locator('[data-turn="15"]').press('Enter')
  await board.press('Enter')
  await expect(page.locator('#go')).toHaveText('展开看看')
  const [, x, y] = (await draft())!.steps[0].cuts[0]
  expect([x, y]).toEqual([132, 4])
  await board.press('Enter')
  await board.press('Escape')
  await expect(page.locator('#go')).toHaveText('展开看看')
  await page.locator('#random').press('Enter')
  // The button has gone, and the focus must not fall off the page with it.
  await expect(board).toBeFocused()
  await board.press('Enter')
  await expect(page.locator('#go')).toBeEnabled()
  await page.locator('#go').press('Enter')
  await expect(page.locator('#refold')).toBeVisible()
})

test('a split keeps the bigger part, a tap keeps the other, and a reload remembers the choice', async ({ page, isMobile }) => {
  const { press, tap, cut, draft, board } = await enter(page, isMobile)
  await press('[data-shape="3"]')
  for (const [x, y] of row) {
    await tap(x, y)
    await press('[data-size="1.15"]')
    await cut()
  }
  await expect(page.locator('#status')).toContainText('剪成了 2 块，留下大的')
  const big = await board()
  await press('#swap')
  const tip = await board()
  expect(tip).not.toBe(big)
  expect((await draft())!.steps[3].keep).toBe(1)
  await press('#swap')
  expect(await board()).toBe(big)
  // A tap on the outline of the part that fell does the same.
  await tap(60, 30)
  expect(await board()).toBe(tip)
  // Now there is paper only at the tip, before and after a reload.
  await tap(50, 20)
  await cut()
  await expect(page.locator('#swap')).toBeHidden()
  const after = await board()
  await page.reload()
  // This sheet has a thin spot, and naming it must not push the greeting away.
  await expect(page.locator('#status')).toHaveText('上次剪到这儿，接着来吧。圈出的 1 处很细，真纸容易断。')
  expect(await board()).toBe(after)
  await press('#undo')
  await press('#undo')
  expect((await draft())!.steps).toHaveLength(3)
})

test('a warning about the kept part says which part was kept', async ({ page, isMobile }) => {
  const { press, tap, cut } = await enter(page, isMobile)
  await press('[data-shape="3"]')
  // Close to the fold at the tip, so that only the smaller part is thin.
  await tap(60, 19.5)
  await cut()
  for (const [x, y] of row) {
    await tap(x, y)
    await press('[data-size="1.15"]')
    await cut()
  }
  await expect(page.locator('#go')).toHaveText('展开看看')
  await press('#swap')
  await expect(page.locator('#go')).toHaveText('照样展开')
  await expect(page.locator('#status')).toHaveText('换成留这一块了，再点可以换回来。圈出的 1 处很细，真纸容易断。')
})

test('thin paper is marked and named before unfolding', async ({ page, isMobile }) => {
  const { press, tap, cut } = await enter(page, isMobile)
  await press('[data-shape="3"]')
  await tap(120, 40)
  await cut()
  await expect(page.locator('#go')).toHaveText('展开看看')
  await tap(158, 40)
  await cut()
  await expect(page.locator('#go')).toHaveText('照样展开')
  await expect(page.locator('#status')).toContainText('圈出的 1 处很细')
  await expect(page.locator('#thin circle')).toHaveCount(1)
  await press('#go')
  await expect(page.locator('#refold')).toBeVisible()
  await press('#refold')
  await expect(page.locator('#status')).toContainText('圈出的 1 处很细')
  await press('#undo')
  await expect(page.locator('#go')).toHaveText('展开看看')
  await expect(page.locator('#thin circle')).toHaveCount(0)
})

test('random shapes wait for a yes, leave the maker’s cuts alone and go in one undo', async ({ page, isMobile }) => {
  const { press, tap, cut, draft, board } = await enter(page, isMobile)
  await press('[data-shape="5"]')
  await tap(110, 0)
  await cut()
  const mine = (await draft())!.steps, before = await board()
  await press('#random')
  const outlines = () => page.locator('#waiting').innerHTML()
  const first = await outlines()
  expect(await page.locator('#waiting g').count()).toBeGreaterThan(3)
  await press('#other')
  expect(await outlines()).not.toBe(first)
  // A tap on the paper does not take the suggestion away by accident.
  await tap(120, 50)
  await expect(page.locator('#status')).toContainText('还没剪')
  expect((await draft())!.steps).toEqual(mine)
  expect(await board()).toBe(before)
  await press('#cancel')
  await expect(page.locator('#waiting g')).toHaveCount(0)
  await press('#random')
  await cut()
  const { steps } = (await draft())!
  expect(steps).toHaveLength(2)
  expect(steps[0]).toEqual(mine[0])
  expect(steps[1].cuts.length).toBeGreaterThan(3)
  await expect(page.locator('#go')).toHaveText('展开看看')
  await press('#undo')
  expect(await board()).toBe(before)
})

test('leaving keeps the flower and the words, and another sheet clears them', async ({ page, isMobile }) => {
  const { press, tap, cut, draft, board } = await enter(page, isMobile)
  await press('[data-paper="1"]')
  await tap(120, 60)
  await cut()
  await press('#go')
  await press('#write')
  const verse = await defaultVerse(page)
  await page.locator('textarea').fill('给你的窗')
  await press('#back')
  const open = await board()
  // Back from a finished flower, the way it was lost before.
  await page.getByRole('link', { name: '岁岁有你 首页' }).click()
  await expect(page.locator('main.home')).toBeVisible()
  await page.goBack()
  await expect(page.locator('h1').first()).toHaveText('你的窗花，开了')
  expect(await board()).toBe(open)
  await press('#write')
  await expect(page.locator('textarea')).toHaveValue('给你的窗')
  await expect(verseButton(page)).toHaveAttribute('data-verse', verse)
  await press('#fold-letter')
  await press('#make')
  await expect(page.locator('#print img')).toHaveAttribute('alt', '青碧窗花，宣纸上竖题' + verse + '，窗影梅枝，给你的窗')
  page.once('dialog', d => d.accept())
  await press('#again')
  expect(await draft()).toBeNull()
  await expect(page.locator('#go')).toBeDisabled()
  await page.reload()
  await expect(page.locator('#go')).toBeDisabled()

  // A broken draft must not break the page.
  for (const bad of ['{', '{"v":1,"text":"","steps":[{"cuts":[[9,0,0,18,0]],"keep":0}]}', '{"v":1,"text":"","steps":5}', '{"v":2}']) {
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, bad])
    await page.reload()
    await expect(page.locator('#go')).toBeDisabled()
  }
})

test('choosing a verse saves it, while invalid or cancelled edits leave the choice intact', async ({ page, isMobile }) => {
  const { press, tap, cut } = await enter(page, isMobile)
  await tap(120, 60)
  await cut()
  await press('#go')
  await press('#write')
  const edit = verseButton(page)
  await expect(edit).toHaveAccessibleName('编辑题词')
  await expect(edit).toContainText('改题词')
  const original = await defaultVerse(page)
  const picker = page.locator('#verse-picker')
  const options = picker.locator('#verse-options button')
  await press('#edit-verse')
  await expect(picker).toBeVisible()
  await expect(options).toHaveCount(4)
  await expect(picker.locator('#verse-options [aria-pressed=true]')).toHaveText(original)
  const first = await options.allTextContents()
  await press('#more-verses')
  await expect(options).toHaveCount(4)
  const batch = await options.allTextContents()
  expect(new Set(batch).size).toBe(4)
  expect(batch.some(value => first.includes(value))).toBe(false)
  const [choice] = batch
  expect(choice).toMatch(/^.{5}，.{5}$/u)
  await press('#verse-options button:first-child')
  await expect(picker).toBeHidden()
  await expect(edit).toHaveAttribute('data-verse', choice)

  await press('#edit-verse')
  await press('#own-verse')
  const input = picker.locator('#verse-text')
  const apply = picker.locator('#apply-verse')
  await expect(input).toHaveValue(choice)
  await input.fill('一二三四五六七八，春风')
  await expect(apply).toBeDisabled()
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  await expect(picker.locator('#verse-help')).toContainText('每列一至七字')
  await input.fill('小窗迎春风，灯火照归人')
  await expect(apply).toBeEnabled()
  await expect(input).toHaveAttribute('aria-invalid', 'false')
  await press('#cancel-verse')
  await expect(picker).toBeHidden()
  await expect(edit).toHaveAttribute('data-verse', choice)
  await page.reload()
  await press('#write')
  await expect(edit).toHaveAttribute('data-verse', choice)
  await page.locator('.table textarea').fill('春日见')
  await press('#fold-letter')
  await press('#make')
  await expect(page.locator('#print img')).toHaveAttribute('alt', '朱红窗花，宣纸上竖题' + choice + '，窗影梅枝，春日见')
})

test('the maker picks a shadow, writes on the paper and adds a name to the seal after folding', async ({ page, isMobile }) => {
  const { press, tap, cut, draft, board } = await enter(page, isMobile)
  const shown = (id: string) => page.locator(id).evaluate((c: HTMLCanvasElement) => c.toDataURL())
  await tap(120, 60)
  await cut()
  const flower = await board()
  await expect(page.locator('#root')).toHaveAttribute('data-at', 'table')
  const seen = new Set<string>()
  for (const [i, name] of ['梅枝', '竹影', '小猫'].entries()) {
    await press(`[data-shadow="${i}"]`)
    await expect(page.locator('#shadows [aria-pressed=true]')).toHaveText(name)
    seen.add(await shown('#desk'))
    expect((await draft())!.shadow).toBe(i)
    // The title and the hint stay easy to read wherever the shadow falls.
    const worst = await page.evaluate(() => {
      const desk = document.querySelector('#desk') as HTMLCanvasElement, scale = desk.width / desk.getBoundingClientRect().width
      const light = (rgb: ArrayLike<number>) => [.2126, .7152, .0722].reduce((sum, k, i) => {
        const v = rgb[i] / 255
        return sum + k * (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
      }, 0)
      return Math.min(...Array.from(document.querySelectorAll('.intro h1, #hint, nav a, nav button'), text => {
        const box = text.getBoundingClientRect(), ink = light(getComputedStyle(text).color.match(/\d+/g)!.map(Number))
        const { data } = desk.getContext('2d')!.getImageData((box.left + scrollX) * scale, (box.top + scrollY) * scale, box.width * scale, box.height * scale)
        let dark = 1
        for (let p = 0; p < data.length; p += 4) dark = Math.min(dark, light([data[p], data[p + 1], data[p + 2]]))
        return (dark + .05) / (ink + .05)
      }))
    })
    expect(worst, name).toBeGreaterThan(4.5)
  }
  expect(seen.size).toBe(3)
  // The shadow is not part of the sheet.
  expect(await board()).toBe(flower)
  await press('#go')
  await expect(page.locator('#root')).toHaveAttribute('data-at', 'window')
  const cat = await shown('#window')
  await press('[data-shadow="1"]')
  expect(await shown('#window')).not.toBe(cat)
  await press('[data-shadow="2"]')
  expect(await shown('#window')).toBe(cat)

  await press('#write')
  const verse = await defaultVerse(page)
  const inscription = '朱红窗花，宣纸上竖题' + verse
  const pageArt = page.locator('.table')
  await expect(pageArt).toHaveCount(1)
  const paper = pageArt.locator('canvas#stationery')
  const name = page.locator('input#sign'), message = pageArt.locator('.writing textarea')
  await expect(paper).toBeVisible()
  await expect(pageArt.locator('#sign, #stamp')).toHaveCount(0)
  await expect(name).toBeHidden()
  await expect(page.locator('#stamp')).toBeHidden()
  const area = (await paper.boundingBox())!
  await expect(message).toBeEditable()
  for (const field of [message, verseButton(page)]) {
    const rect = (await field.boundingBox())!
    expect(rect.x).toBeGreaterThanOrEqual(area.x - 1)
    expect(rect.y).toBeGreaterThanOrEqual(area.y - 1)
    expect(rect.x + rect.width).toBeLessThanOrEqual(area.x + area.width + 1)
    expect(rect.y + rect.height).toBeLessThanOrEqual(area.y + area.height + 1)
  }
  await message.fill('窗外的猫也想你')
  await press('#fold-letter')
  await expect(page.locator('main')).toHaveAttribute('data-mode', 'sign')
  await expect(message).toBeHidden()
  await expect(name).toBeEditable()
  await expect(name).toHaveAttribute('maxlength', '20')
  await expect(name).toHaveValue('')
  await expect(page.locator('canvas#stamp')).toBeVisible()
  await press('#make')
  const height = () => page.locator('#print img').evaluate((i: HTMLImageElement) => i.naturalHeight)
  await expect(page.locator('#print img')).toHaveAttribute('alt', inscription + '，窗影小猫，窗外的猫也想你')
  const plain = await height()
  await press('#edit')
  await expect(message).toHaveValue('窗外的猫也想你')
  await press('#fold-letter')
  const unsignedSeal = await shown('#stamp')
  await name.fill('小满 给外婆')
  await expect.poll(() => shown('#stamp')).not.toBe(unsignedSeal)
  await press('#unfold-letter')
  await expect(message).toHaveValue('窗外的猫也想你')
  await expect(verseButton(page)).toHaveAttribute('data-verse', verse)
  await press('#fold-letter')
  await expect(name).toHaveValue('小满 给外婆')
  await page.reload()
  await expect(page.locator('#root')).toHaveAttribute('data-at', 'window')
  await expect(page.locator('#shadows [aria-pressed=true]')).toHaveText('小猫')
  await press('#write')
  await expect(verseButton(page)).toHaveAttribute('data-verse', verse)
  await press('#fold-letter')
  await expect(name).toHaveValue('小满 给外婆')
  await press('#make')
  await expect(page.locator('#print img')).toHaveAttribute('alt', inscription + '，印章小满 给外婆，窗影小猫，窗外的猫也想你')
  expect(await height()).toBe(plain)
  page.once('dialog', d => d.accept())
  await press('#again')
  expect(await draft()).toBeNull()
  await expect(page.locator('#shadows [aria-pressed=true]')).toHaveText('梅枝')
})

test('a browser that cannot keep a draft says so at once', async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError') }
  })
  const { press, tap, cut } = await enter(page, isMobile)
  await expect(page.locator('#keep')).toContainText('存不了草稿')
  await tap(120, 60)
  await cut()
  await press('#go')
  await press('#write')
  await expect(page.locator('#hint')).toContainText('存不了草稿')
})

test('a draft that stops being saved is no longer promised', async ({ page, isMobile }) => {
  const { press, tap, cut } = await enter(page, isMobile)
  await tap(120, 60)
  await cut()
  await press('#go')
  await press('#write')
  await expect(page.locator('#hint')).toContainText('留言也存在这台设备上')
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError') } })
  await page.locator('.writing textarea').fill('小满，春日见')
  await expect(page.locator('#hint')).toContainText('存不了草稿')
})

test('a picture on its way is dropped when the name seal changes', async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.toBlob
    // First come, first served. The desk may draw the next picture ahead.
    const waiting: (() => Promise<void>)[] = []
    Reflect.set(window, 'waiting', waiting)
    HTMLCanvasElement.prototype.toBlob = function (done, ...args) {
      if (this.width !== 1200) return real.call(this, done, ...args)
      waiting.push(() => new Promise<void>(resolve => real.call(this, blob => { done(blob); resolve() }, ...args)))
    }
  })
  const started = () => page.waitForFunction(() => Reflect.get(window, 'waiting').length)
  const finish = async () => {
    await started()
    await page.evaluate(() => Reflect.get(window, 'waiting').shift()())
  }
  const { press, tap, cut } = await enter(page, isMobile)
  await tap(120, 60)
  await cut()
  await press('#go')
  await press('#write')
  await page.locator('textarea').fill('想起你')
  await press('#fold-letter')
  await press('#make')
  await expect(page.locator('#make')).toBeDisabled()
  await started()
  await page.locator('#sign').fill('小满')
  await expect(page.locator('#make')).toBeEnabled()
  await expect(page.locator('#make')).toHaveText('盖印封信')
  await finish()
  await expect(page.locator('#print img')).toHaveCount(0)
  await press('#make')
  await finish()
  await expect(page.locator('#print img')).toHaveAttribute('alt', /印章小满，窗影梅枝，想起你$/)
})

test('a picture that fails late does not spoil the next one', async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.toBlob
    const exports: ((fail: boolean) => void)[] = []
    Reflect.set(window, 'exports', exports)
    HTMLCanvasElement.prototype.toBlob = function (done, ...args) {
      if (this.width !== 1200) return real.call(this, done, ...args)
      exports.push(fail => fail ? done(null) : real.call(this, done, ...args))
    }
  })
  const started = (n: number) => page.waitForFunction(n => Reflect.get(window, 'exports').length >= n, n)
  const { press, tap, cut } = await enter(page, isMobile)
  await tap(120, 60)
  await cut()
  await press('#go')
  await press('#write')
  await page.locator('textarea').fill('第一封')
  await press('#fold-letter')
  await press('#make')
  await started(1)
  await press('#unfold-letter')
  await page.locator('textarea').fill('第二封')
  await press('#fold-letter')
  await press('#make')
  await started(2)
  await page.evaluate(() => {
    const [first, second] = Reflect.get(window, 'exports')
    first(true)
    setTimeout(second, 100)
  })
  await expect(page.locator('#print img')).toHaveAttribute('alt', /第二封$/)
  await expect(page.locator('#seal-status')).toHaveText('')
  // The file behind 「保存成品图」 still exists.
  expect(await page.locator('.image-actions [download]').evaluate((a: HTMLAnchorElement) =>
    fetch(a.href).then(file => file.blob()).then(file => file.size, () => 0))).toBeGreaterThan(10_000)
})

test('the second tap of a double tap does not skip the animation that the first one starts', async ({ page, isMobile }) => {
  const { press, tap, cut } = await enter(page, isMobile)
  const main = page.locator('main')
  const twice = async (button: Locator) => {
    const { x, y, width, height } = (await button.boundingBox())!
    for (const pause of [300, 0]) {
      if (isMobile) await page.touchscreen.tap(x + width / 2, y + height / 2)
      else await page.mouse.click(x + width / 2, y + height / 2)
      await page.waitForTimeout(pause)
    }
  }
  await tap(120, 60)
  await cut()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.waitForTimeout(400)
  await twice(page.locator('#go'))
  await expect(main).toHaveAttribute('data-mode', 'turn')
  await press('#skip')
  await expect(main).toHaveAttribute('data-mode', 'open')
  await press('#write')
  await page.locator('textarea').fill('春日见')
  await press('#fold-letter')
  await expect(page.locator('.paper-fold')).toHaveCount(0)
  await page.locator('#make').scrollIntoViewIfNeeded()
  // The desk draws the picture in the pause before the tap.
  await page.waitForTimeout(1500)
  await twice(page.locator('#make'))
  await expect(main).toHaveAttribute('data-sealing', 'carve')
  await press('#make')
  await expect(main).toHaveAttribute('data-mode', 'preview')
})

test('an animation that was broken off does not shorten the pause before the next one can be skipped', async ({ page, isMobile }) => {
  const { press, tap, cut } = await enter(page, isMobile)
  const main = page.locator('main')
  await tap(120, 60)
  await cut()
  await page.waitForTimeout(400)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await press('#go')
  await expect(main).toHaveAttribute('data-mode', 'turn')
  await page.waitForTimeout(450)
  await press('#motion')
  await expect(main).toHaveAttribute('data-mode', 'open')
  await press('#motion')
  // One call, so that a slow test machine cannot use up the time in between.
  const early = await page.evaluate(async () => {
    const [main, refold, skip] = ['main', '#refold', '#skip'].map(s => document.querySelector<HTMLElement>(s)!)
    refold.click()
    await new Promise(done => setTimeout(done, 550))
    skip.click()
    return main.dataset.mode
  })
  expect(early).toBe('turn')
  await press('#skip')
  await expect(main).toHaveAttribute('data-mode', 'cut')
})

test('the slow unfolding can be skipped and lands on the same sheet, and the picture stays on the device', async ({ page, isMobile }) => {
  const { press, tap, cut, board } = await enter(page, isMobile)
  await tap(120, 60)
  await cut()
  await press('#go')
  const still = await board()
  await press('#refold')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await press('#go')
  await expect(page.locator('#skip')).toBeVisible()
  await expect(page.locator('#refold')).toBeVisible({ timeout: 8000 })
  expect(await board()).toBe(still)
  await press('#refold')
  await press('#skip')
  await press('#go')
  await press('#skip')
  expect(await board()).toBe(still)

  await faceArrived(page)
  const network: string[] = []
  page.on('request', r => { if (/^https?:/.test(r.url())) network.push(r.url()) })
  await press('#write')
  await page.locator('textarea').fill('想起你')
  await press('#fold-letter')
  await expect(page.locator('main')).toHaveAttribute('data-mode', 'sign', { timeout: 8000 })
  await press('#make')
  await expect(page.locator('main')).toHaveAttribute('data-mode', 'preview', { timeout: 8000 })
  await expect(page.locator('#print img')).toHaveJSProperty('naturalWidth', 1200)
  const pending = page.waitForEvent('download')
  await press('[download]')
  const bytes = await readFile(await (await pending).path())
  expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  expect(network).toEqual([])
  expect(page.url()).toMatch(/#cut-free$/)
})

test('the fixed places remain available, and switching modes does not drop a flower unasked', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./')
  await page.getByRole('link', { name: '剪窗花' }).click()
  await expect(page.locator('[data-site]')).toHaveCount(6)
  await page.locator('[data-site="0"]').click()
  page.once('dialog', d => d.dismiss())
  await page.locator('#free').click()
  await expect(page.locator('[data-site]')).toHaveCount(6)
  await expect(page.locator('#undo')).toBeEnabled()
  page.once('dialog', d => d.accept())
  await page.locator('#free').click()
  await expect(page.locator('#board')).toBeVisible()
  await page.getByRole('link', { name: '剪窗花' }).click()
  await expect(page.locator('[data-site]')).toHaveCount(6)
  await page.goBack()
  await expect(page.locator('#board')).toBeVisible()
})
