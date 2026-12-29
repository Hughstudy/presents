import { demo } from '../../fold/catalog.js'
import { blank, selection, snapshot, edit, problem } from '../../fold/work.js'
import { render } from '../../fold/view.js'

Page({
  data: { stage: 'sample', scale: 1 },
  onLoad() { wx.hideShareMenu() },
  onReady() { render(this, selection(demo, 'flower'), true) },
  onUnload() { this.frame = null },
  write() {
    this.frame = null
    this.draft = blank()
    this.setData({ stage: 'edit' })
  },
  input(e) {
    this.draft = edit(this.draft, e.detail.value)
    this.setData({ warning: '' })
  },
  finish() {
    const work = snapshot(this.draft)
    if (!work) return this.setData({ warning: problem(this.draft.text) })
    render(this, work, true, { stage: 'read' })
  },
})
