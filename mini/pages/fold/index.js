import { demo, groups, theme } from '../../fold/catalog.js'
import { publicPath, blank, selection, snapshot, edit, problem } from '../../fold/work.js'
import { session, discard } from '../../fold/session.js'
import { render, repeatedTap, settle, stop, topOfPage } from '../../fold/view.js'
import { delivery, hideMenus, withdraw } from '../../fold/delivery.js'

const count = text => Array.from(text).length
const example = fold => ({ ...blank(fold), text: selection(demo, fold).text })

Page({
  data: { stage: 'sample', scale: 1, theme, fold: 'flower', reduced: false },
  ...delivery,
  onLoad() { hideMenus() },
  onReady() { this.restore() },
  onShow() {
    if (this.owner && (this.owner !== session() || (this.hiddenDraft && this.hiddenDraft !== this.owner.draft))) this.restore()
    this.hiddenDraft = null
  },
  onResize() {
    const run = this.frame
    if (run) render(this, run.work, run.opened)
  },
  onHide() {
    if (this.owner) this.hiddenDraft = this.owner.draft
    settle(this)
  },
  onUnload() { this.closed = true; this.job = null; stop(this) },

  restore() {
    withdraw(this)
    this.owner = session()
    this.variants = {}
    this.round = 0
    this.work = this.reviewed = null
    this.setData({ reduced: this.owner.reduced })
    if (this.owner.draft.text) this.editor(false)
    else this.sample()
  },
  sample() {
    const fold = this.owner.draft.fold
    this.sampleWork = example(fold)
    render(this, this.sampleWork, true, { stage: 'sample', fold, text: '', trial: false })
  },
  trial() {
    if (this.data.busy || this.data.stage !== 'sample') return
    render(this, this.sampleWork, !this.data.opened, { trial: true }, 'fold')
  },
  write() {
    if (!['sample', 'picker'].includes(this.data.stage)) return
    if (this.data.stage === 'picker' && this.source === 'edit') return this.editor(true)
    this.owner.draft = blank(this.owner.draft.fold)
    this.editor(true)
  },
  editor(focus) {
    withdraw(this)
    stop(this)
    this.work = this.reviewed = null
    const d = this.owner.draft
    this.setData({ stage: 'edit', changedFold: false, opened: false, drawing: false, words: '', busy: false,
      text: d.text, fold: d.fold, origin: d.origin, warning: d.text ? problem(d.text) : '',
      undoable: !!this.owner.previous, count: count(d.text), focus, keyboard: false })
  },
  input(e) {
    if (this.data.stage !== 'edit') return
    const d = edit(this.owner.draft, e.detail.value)
    if (d === this.owner.draft) return
    this.owner.draft = d
    this.owner.previous = null
    // Do not replace the native input value or move the cursor during IME composition.
    this.setData({ count: count(d.text), origin: d.origin, warning: problem(d.text), undoable: false })
  },
  focused() { this.setData({ keyboard: true }) },
  blurred() { this.setData({ keyboard: false, focus: false }) },
  dismiss() { wx.hideKeyboard() },
  switchFold(e) {
    const fold = e.currentTarget.dataset.fold
    if (!['sample', 'edit'].includes(this.data.stage) || this.data.busy || this.data.fold === fold) return
    const d = this.owner.draft
    if (this.data.stage === 'sample') {
      this.owner.draft = blank(fold)
      this.sampleWork = example(fold)
      render(this, this.sampleWork, this.data.opened, { fold }, this.data.opened ? 'edge' : '')
    } else {
      this.owner.previous = d
      this.owner.draft = { ...d, fold, rev: d.rev + 1 }
      this.setData({ fold, changedFold: true, undoable: true })
    }
  },
  undo() {
    if (!this.owner.previous) return
    this.owner.draft = { ...this.owner.previous, rev: this.owner.draft.rev + 1 }
    this.owner.previous = null
    this.editor(false)
  },
  picker() {
    if (!['sample', 'edit'].includes(this.data.stage)) return
    this.source = this.data.stage
    stop(this)
    this.list()
    topOfPage()
  },
  list() {
    const start = this.round * 3
    const options = groups.slice(start, start + 3).map(([key, a, b]) => {
      const other = this.variants[key]
      return { key, sid: key + (other ? '.1' : '.0'), line: other ? b : a }
    })
    this.setData({ stage: 'picker', options, round: this.round })
  },
  alternate(e) {
    const key = e.currentTarget.dataset.key
    this.variants[key] = !this.variants[key]
    this.list()
  },
  next() {
    this.round = (this.round + 1) % 3
    this.list()
    topOfPage()
  },
  back() {
    if (this.source === 'edit') this.editor(false)
    else this.sample()
  },
  adopt(e) {
    const d = this.owner.draft
    if (!['sample', 'picker'].includes(this.data.stage)) return
    const chosen = selection(e.currentTarget.dataset.sid || demo, d.fold)
    const stage = this.data.stage
    const use = () => {
      if (this.closed || !chosen || d !== this.owner.draft || stage !== this.data.stage || session() !== this.owner) return
      this.owner.previous = d.text ? d : null
      this.owner.draft = { ...chosen, rev: d.rev + 1 }
      this.editor(false)
    }
    if (!d.text) return use()
    if (chosen && d.origin === 'catalog' && d.sid === chosen.sid) return this.editor(false)
    wx.showModal({ title: '换成这句精选？', content: '原稿：' + d.text + '\n\n精选：' + chosen.text,
      confirmText: '替换', cancelText: '保留原稿', success: r => { if (r.confirm) use() } })
  },
  leave() {
    const d = this.owner.draft
    const reset = () => {
      if (this.closed || this.owner !== session() || d !== this.owner.draft || this.data.stage !== 'edit') return
      discard()
      this.restore()
    }
    if (!this.owner.draft.text) return reset()
    wx.showModal({ title: '放弃这份草稿？', content: '离开后这份草稿不会保留。',
      cancelText: '继续写', confirmText: '放弃这份', confirmColor: '#913f30',
      success: r => { if (r.confirm) reset() } })
  },
  finish() {
    if (this.data.busy || this.data.stage !== 'edit') return
    const d = this.owner.draft
    const work = snapshot(d)
    if (!work) return this.setData({ warning: problem(d.text) })
    const close = () => {
      if (this.closed || this.owner !== session() || this.owner.draft !== d || this.data.stage !== 'edit') return
      this.work = work
      render(this, work, false, { stage: 'done', text: '', options: [], interactive: !!publicPath(work) }, 'fold')
    }
    if (this.data.keyboard) wx.hideKeyboard({ complete: close })
    else close()
  },
  continueEdit() { this.editor(false) },
  hand(e) { if (this.work && !repeatedTap(this, e)) render(this, this.work, false, { stage: 'hand', text: '', options: [] }) },
  done(e) {
    if (repeatedTap(this, e)) return
    withdraw(this)
    if (this.work) render(this, this.work, false, { stage: 'done' })
  },
  open(e) {
    if (this.work && !this.data.busy && !this.data.opened && !repeatedTap(this, e)) render(this, this.work, true, {}, 'fold')
  },
  read(e) { if (this.work && (!repeatedTap(this, e) || this.data.busy)) render(this, this.work, true) },
  replay(e) { if (this.work && !repeatedTap(this, e)) render(this, this.work, false, {}, this.data.stage === 'done' ? 'fold' : '') },
  reduce() {
    this.owner.reduced = !this.data.reduced
    this.setData({ reduced: this.owner.reduced })
    settle(this)
  },
})
