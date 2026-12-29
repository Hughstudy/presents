import { receive } from '../../fold/work.js'
import { makeAnother, session } from '../../fold/session.js'
import { render, settle, stop } from '../../fold/view.js'

Page({
  data: { scale: 1, valid: false },
  onLoad(query) {
    wx.hideShareMenu()
    stop(this)
    this.work = receive(query)
    this.setData({ valid: !!this.work, opened: false, reduced: session().reduced, words: '', drawing: false })
  },
  onReady() { if (this.work) this.replay() },
  onResize() { if (this.frame) render(this, this.work, this.frame.opened) },
  onHide() { settle(this) },
  onUnload() { stop(this) },
  open() { if (this.work && !this.data.busy && !this.data.opened) render(this, this.work, true, {}, 'fold') },
  replay() { if (this.work) render(this, this.work, false) },
  read() { if (this.work) render(this, this.work, true) },
  makeAnother,
})
