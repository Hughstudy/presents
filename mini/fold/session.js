import { blank } from './work.js'

// Process memory only. A recipient entry never holds a reference to an
// author's text, undo history, preview or export.
let current
export function session() {
  if (!current) current = { draft: blank(), previous: null, reduced: false }
  return current
}
export function discard() { current = null }
export function makeAnother() {
  const start = () => wx.navigateTo({ url: '/pages/fold/index' })
  if (!current || !current.draft.text) {
    discard()
    return start()
  }
  wx.showActionSheet({
    itemList: ['继续上次制作', '放弃并新建'],
    success({ tapIndex }) {
      if (tapIndex === 1) discard()
      if (tapIndex === 0 || tapIndex === 1) start()
    },
  })
}
