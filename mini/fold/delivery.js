import { publicPath } from './work.js'
import { session } from './session.js'
import { layout } from './layout.js'
import { canvasNode, dimensions, render, repeatedTap, stop, topOfPage } from './view.js'
import { poster } from './art.js'

export function hideMenus() {
  wx.hideShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] })
}

export function neutral() {
  return { title: '岁岁有你', path: '/pages/fold/index', imageUrl: '/art/fold/neutral.png' }
}

const title = '有一句话，折起来给你'
const failure = '图片没做好，再试一次'
const unavailable = '现在无法打开分享，请稍后再试'
const supports = name => typeof wx[name] === 'function' && (!wx.canIUse || wx.canIUse(name))

// A return trip or retry with the same draft is still a different request.
let serial = 0
function begin(page, stage) {
  const job = page.job = { stage, work: page.work, id: ++serial }
  return job
}

function current(page, job) {
  return job && job === page.job && job.stage === page.data.stage &&
    job.work === page.work && page.owner === session() && job.work.rev === page.owner.draft.rev
}

export function withdraw(page) {
  if (!page.job) return
  page.job = null
  page.setData({ file: '', imageWords: '', ready: false, ticket: 0, cover: '', approved: false })
}

function fromImage(page, event) {
  const job = page.job
  return current(page, job) && job.stage === 'image' &&
    String(job.id) === String(event.currentTarget.dataset.ticket) && !!page.data.file
}

export const delivery = {
  image(e) {
    if (repeatedTap(this, e) || !this.work || !['done', 'image'].includes(this.data.stage)) return
    const job = begin(this, 'image')
    stop(this)
    const failed = () => {
      if (current(this, job)) this.setData({ file: '', error: failure, ready: false })
    }
    const canSend = supports('showShareImageMenu')
    const canSave = supports('saveImageToPhotosAlbum')
    this.setData({ stage: 'image', ticket: job.id, file: '', ready: false, busy: false,
      words: '', error: '', note: '', canSend, canSave }, () => {
      if (!current(this, job)) return
      topOfPage()
      if (!canSend && !canSave) return this.setData({ error: '微信暂不支持分享或保存图片，仍可当面拆。' })
      if (!wx.canvasToTempFilePath) return failed()
      canvasNode(this, '#output', canvas => {
        if (!current(this, job)) return
        try {
          // A quick tap can precede the first selector callback on S3.
          if (!this.sheet) {
            const { width, scale } = dimensions()
            this.sheet = layout(canvas.getContext('2d'), job.work.text, width, scale)
          }
          poster(canvas, this.sheet, job.work.fold)
          wx.canvasToTempFilePath({
            canvas, fileType: 'png', x: 0, y: 0, width: canvas.width, height: canvas.height,
            destWidth: canvas.width, destHeight: canvas.height,
            success: ({ tempFilePath }) => {
              if (!current(this, job)) return
              if (!tempFilePath) return failed()
              this.setData({ file: tempFilePath, imageWords: job.work.text })
            },
            fail: failed,
          }, this)
        } catch { failed() }
      })
    })
  },
  imageLoaded(e) { if (fromImage(this, e)) this.setData({ ready: true }) },
  imageFailed(e) {
    if (fromImage(this, e)) this.setData({ file: '', ready: false, error: failure })
  },
  useImage(e) {
    if (!fromImage(this, e) || !this.data.ready || this.data.busy || repeatedTap(this, e)) return
    const job = this.job
    const save = e.currentTarget.dataset.action === 'save'
    if (!(save ? this.data.canSave : this.data.canSend)) return
    this.setData({ busy: true, note: '' })
    const complete = () => { if (current(this, job)) this.setData({ busy: false }) }
    const fail = error => {
      if (!save && error && /cancel/i.test(error.errMsg)) return
      if (current(this, job)) this.setData({ note: save ? '未保存，可以返回作品' : unavailable })
    }
    const saved = () => { if (current(this, job)) this.setData({ note: '已保存到相册' }) }
    try {
      if (save) wx.saveImageToPhotosAlbum({ filePath: this.data.file, success: saved, fail, complete })
      else wx.showShareImageMenu({ path: this.data.file, needShowEntrance: false, fail, complete })
    } catch { fail(); complete() }
  },
  preview() {
    if (this.data.stage !== 'done' || !publicPath(this.work)) return
    const job = begin(this, 'preview')
    const approved = this.reviewed === this.work
    render(this, this.work, approved, { stage: job.stage, ticket: job.id, approved,
      cover: '/art/fold/' + this.work.fold + '.png', title, note: '', coverReady: false })
  },
  coverState(e) {
    const job = this.job
    if (current(this, job) && job.stage === 'preview' && String(job.id) === String(e.currentTarget.dataset.ticket)) {
      this.setData({ coverReady: e.type === 'load', note: e.type === 'load' ? '' : unavailable })
    }
  },
  onShareAppMessage(e) {
    const job = this.job
    if (!current(this, job) || job.stage !== 'preview' || this.reviewed !== job.work ||
        !this.data.opened || !this.data.approved || !this.data.coverReady || this.data.paperError ||
        !e || e.from !== 'button' || !e.target || e.target.id !== 'send-' + job.id) return neutral()
    const path = publicPath(job.work)
    return path ? { title, path, imageUrl: '/art/fold/' + job.work.fold + '.png' } : neutral()
  },
}
