import { layout } from './layout.js'
import { cover, paper } from './art.js'

export function dimensions() {
  const screen = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
  const prefs = wx.getAppBaseInfo ? wx.getAppBaseInfo() : screen
  return { width: screen.windowWidth, height: screen.windowHeight,
    scale: Math.max(1, (prefs.fontSizeSetting || 16) / 16), ratio: Math.min(screen.pixelRatio || 2, 3) }
}

export function canvasNode(page, selector, done) {
  wx.createSelectorQuery().in(page).select(selector).fields({ node: true }).exec(res => {
    done(res && res[0] && res[0].node)
  })
}

export function render(page, work, opened, patch = {}) {
  const token = page.frame = {}
  const screen = dimensions()
  const failed = () => {
    if (token === page.frame) page.setData({ drawing: false, paperError: true })
  }
  page.setData({ ...patch, drawing: false, paperError: false, opened, words: opened ? work.text : '',
    scale: screen.scale, shape: work.fold === 'boat' ? '纸船' : '纸花' }, () => {
    if (page.frame !== token) return
    canvasNode(page, '#paper', canvas => {
      if (page.frame !== token) return
      if (!canvas) return failed()
      try {
        const c = canvas.getContext('2d')
        const sheet = layout(c, work.text, screen.width, screen.scale)
        const { width, height } = sheet
        canvas.width = Math.round(width * screen.ratio)
        canvas.height = Math.round(height * screen.ratio)
        c.scale(screen.ratio, screen.ratio)
        if (opened) paper(c, sheet, work.fold)
        else cover(c, work.fold, width, height)
        page.sheet = sheet
        page.setData({ drawing: true, width, height })
      } catch { failed() }
    })
  })
}
