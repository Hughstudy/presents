import { receive } from '../../fold/work.js'
import { makeAnother, session } from '../../fold/session.js'
import { render, repeatedTap, settle, stop } from '../../fold/view.js'
import { hideMenus, neutral } from '../../fold/delivery.js'

Page({
  data: { scale: 1, valid: false },
  onLoad(query) {
    hideMenus()
    this.enter(query)
    // A fresh chat entry can reuse the current page. A plain foreground
    // event must leave the reader where they stopped.
    this.arrival = options => {
      if (options.path !== 'pages/unfold/index' && options.path !== '/pages/unfold/index') return
      if (typeof getCurrentPages === 'function' && getCurrentPages().slice(-1)[0] !== this) return
      if ([1007, 1008, 1044].includes(options.scene)) this.enter(options.query)
    }
    if (wx.onAppShow && wx.offAppShow) wx.onAppShow(this.arrival)
  },
  enter(query) {
    stop(this)
    this.lastTap = null
    this.work = receive(query)
    this.sheet = null
    this.setData({ valid: !!this.work, opened: false, busy: false, paperError: false,
      reduced: session().reduced, words: '', drawing: false, shape: '' })
    if (this.ready && this.work) this.replay()
  },
  onReady() { this.ready = true; this.replay() },
  onResize() { if (this.frame) render(this, this.work, this.frame.opened) },
  onHide() { settle(this) },
  onUnload() {
    stop(this)
    if (wx.offAppShow && wx.onAppShow) wx.offAppShow(this.arrival)
  },
  onShareAppMessage: neutral,
  open(e) { if (this.work && !this.data.busy && !this.data.opened && !repeatedTap(this, e)) render(this, this.work, true, {}, 'fold') },
  replay(e) { if (this.work && !repeatedTap(this, e)) render(this, this.work, false) },
  read(e) { if (this.work && (!repeatedTap(this, e) || this.data.busy)) render(this, this.work, true) },
  makeAnother(e) { if (!repeatedTap(this, e)) makeAnother() },
})
