import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { demo, groups } from '../mini/fold/catalog.js'
import { blank, edit, selection, snapshot, problem, publicPath, receive } from '../mini/fold/work.js'
import { layout } from '../mini/fold/layout.js'

test('the published v1 pairs and order stay pinned, all 36 public paths stand alone', () => {
  // SHA-256 of the ordered [key, ...lines] rows in thanks.v1.json at 9ed8037.
  assert.equal(createHash('sha256').update(JSON.stringify(groups)).digest('hex'),
    '0a7da199d6a85de6c72e3101497f3c832ef3e21fe93932daae6481d919d0c27e')
  const paths = new Set()
  for (const [key, ...lines] of groups) lines.forEach((text, i) => {
    for (const fold of ['boat', 'flower']) {
      const sid = key + '.' + i
      const path = publicPath(selection(sid, fold))
      assert.equal(path, '/pages/unfold/index?v=1&sid=' + sid + '&fold=' + fold)
      paths.add(path)
      const query = Object.fromEntries(new URLSearchParams(path!.split('?')[1]))
      const work = receive({ ...query, text: 'ignored' })
      assert.equal(work?.text, text)
      assert.equal(publicPath(work), path)
    }
  })
  assert.equal(paths.size, 36)
  for (const bad of [{ v: '01' }, { v: 1 }, { sid: 'a1.2' }, { sid: 'constructor' }, { fold: null }, { fold: 'chair' }]) {
    assert.equal(receive({ v: '1', sid: demo, fold: 'boat', ...bad }), null)
  }
})

test('edits never regain a public ID by text equality and do not change completed work', () => {
  const initial = snapshot(selection(demo, 'boat'))!
  const edited = edit(initial, initial.text.replace('说', '提'))
  assert.equal(edited.fold, 'boat')
  assert.equal(edited.sid, null)
  assert.equal(publicPath(edit(edited, initial.text)), null)
  assert.equal(publicPath(edit(blank(), initial.text)), null)
  assert.equal(publicPath({ ...initial, text: edited.text }), null)
  assert.equal(initial.text, '我随口一说，你却记得那么认真。')
  assert.ok(Object.isFrozen(initial))
})

test('input keeps spaces, markup and full rejected pastes, normalizing only newlines', () => {
  const exact = ' <b> \r\nA\r🌿  '
  assert.equal(edit(blank(), exact).text, ' <b> \nA\n🌿  ')
  for (const raw of ['🌿'.repeat(80), '一\n\n\n四', '谢']) assert.equal(problem(raw), '')
  for (const raw of ['\u0000\u061c\u3164', '\u200b\ufe0f \n', '🌿'.repeat(81), '一\n\n\n四\n']) {
    const draft = edit(blank(), raw)
    assert.equal(draft.text, raw)
    assert.equal(snapshot(draft), null)
  }
})

test('paper grows, preserves blank lines and keeps a family emoji on one line', () => {
  const c = { font: '', measureText: (s: string) => ({ width: Array.from(s).length * parseInt(c.font) }) }
  const sheet = layout(c, '字'.repeat(80), 320)
  assert.equal(sheet.height, 440)
  assert.deepEqual(layout(c, '我随口一说，你却记得那么认真。', 375).lines, ['我随口一说，', '你却记得那么认真。'])
  assert.deepEqual(layout(c, '我随口一说，你却记得那么认真。', 320, 1.3).lines, ['我随口一说，', '你却记得', '那么认真。'])
  assert.deepEqual(layout(c, 'A\n\nB', 320).lines, ['A', '', 'B'])
  const family = '👨‍👩‍👧‍👦'
  assert.ok(layout(c, '字字字字字字' + family, 320).lines.some(line => line.includes(family)))
})
