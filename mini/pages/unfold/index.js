import { receive } from '../../fold/work.js'
import { render } from '../../fold/view.js'

Page({
  data: { scale: 1, valid: false },
  onLoad(query) {
    wx.hideShareMenu()
    this.frame = null
    this.work = receive(query)
    this.setData({ valid: !!this.work, opened: false, words: '', drawing: false })
  },
  onReady() { if (this.work) this.replay() },
  onUnload() { this.frame = null },
  replay() { render(this, this.work, false) },
  read() { render(this, this.work, true) },
})
