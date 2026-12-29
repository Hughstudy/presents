import { layout } from './layout.js'
import { frame } from './art.js'

export function dimensions() {
  const screen = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
  const prefs = wx.getAppBaseInfo ? wx.getAppBaseInfo() : screen
  return { width: screen.windowWidth, height: screen.windowHeight,
    scale: Math.max(1, (prefs.fontSizeSetting || 16) / 16), ratio: Math.min(screen.pixelRatio || 2, 3) }
}

// An action may replace the control under a finger. Suppress only the
// second tap in that spot, leaving other controls (including skip) live.
export function repeatedTap(page, event) {
  if (!event || typeof event.timeStamp !== 'number') return false
  const touch = (event.changedTouches && event.changedTouches[0]) || event
  const x = touch.clientX === undefined ? event.detail && event.detail.x : touch.clientX
  const y = touch.clientY === undefined ? event.detail && event.detail.y : touch.clientY
  const last = page.lastTap
  const time = event.timeStamp
  page.lastTap = { x, y, time }
  return last && time >= last.time && time - last.time < 550 &&
    Math.abs(x - last.x) < 20 && Math.abs(y - last.y) < 20
}

export function topOfPage() {
  if (wx.pageScrollTo) wx.pageScrollTo({ scrollTop: 0, duration: 0 })
}

export function canvasNode(page, selector, done) {
  wx.createSelectorQuery().in(page).select(selector).fields({ node: true }).exec(res => {
    done(res && res[0] && res[0].node)
  })
}

// Each render owns its pending selector and frame loop. A new entry, skip or
// navigation invalidates both, even if the next work has identical words.
export function stop(page) {
  const run = page.frame
  page.frame = null
  if (run && run.id != null && run.canvas.cancelAnimationFrame) run.canvas.cancelAnimationFrame(run.id)
}

export function render(page, work, opened, patch = {}, motion = '') {
  stop(page)
  page.sheet = null
  const run = page.frame = { work, opened }
  const screen = dimensions()
  const stage = patch.stage || page.data.stage
  const sample = stage === 'sample'
  const resetScroll = stage !== page.data.stage || (!sample && opened !== page.data.opened)
  const moving = motion && !page.data.reduced
  const done = (failed = false) => {
    if (run !== page.frame) return
    run.id = null
    page.setData({ drawing: !failed, busy: false, paperError: failed, opened,
      words: opened ? work.text : '' })
    if (opened && !failed && (stage === 'done' || stage === 'preview')) {
      page.reviewed = work
      if (stage === 'preview') page.setData({ approved: true })
    }
  }
  const width = Math.min(420, screen.width - (screen.width < 360 ? 32 : 44))
  page.setData({ ...patch, width, height: page.data.height || 405, scale: screen.scale,
    drawing: !!moving && !!page.data.drawing, paperError: false, busy: !!moving, opening: !!moving && opened, movePaper: !!moving,
    opened: false, words: '', shape: work.fold === 'boat' ? '纸船' : '纸花' }, () => {
    if (page.frame !== run) return
    if (resetScroll) topOfPage()
    canvasNode(page, '#paper', canvas => {
      if (page.frame !== run) return
      if (!canvas) return done(true)
      try {
        const c = canvas.getContext('2d')
        const sheet = layout(c, work.text, screen.width, screen.scale)
        if (sample) sheet.height = Math.max(220, 120 + sheet.lines.length * sheet.leading,
          Math.min(405, screen.height - 276 * screen.scale))
        page.sheet = sheet
        const height = sheet.height
        const w = Math.round(width * screen.ratio)
        const h = Math.round(height * screen.ratio)
        // Avoid clearing the backing store between a sealed frame and the
        // first animation frame on the same canvas.
        if (page.surface !== canvas || canvas.width !== w || canvas.height !== h) {
          canvas.width = w
          canvas.height = h
          c.scale(screen.ratio, screen.ratio)
          page.surface = canvas
        }
        run.canvas = canvas
        const finish = () => {
          frame(c, sheet, work.fold, opened ? 1 : 0)
          done()
        }
        // A long final letter must not push the opening action below a
        // screenful of empty background. The folded object keeps its scale.
        const compact = !sample && screen.height < 620 && width <= 331
        const coverHeight = Math.min(height, compact ? 354 : 405)
        page.setData({ height, coverHeight })
        if (!moving || !canvas.requestAnimationFrame) return finish()
        const opening = work.fold === 'boat' ? 3400 : 3200
        const duration = motion === 'edge' ? 320 : opened ? opening : 2600
        const start = Date.now()
        function tick() {
          if (run !== page.frame) return
          try {
            const t = Math.max(0, Math.min(1, (Date.now() - start) / duration))
            if (t >= 1) return finish()
            const position = motion === 'edge' ? 1 - .27 * Math.sin(Math.PI * t) ** 2 : opened ? t : 1 - t
            frame(c, sheet, work.fold, position, motion === 'edge')
            run.id = canvas.requestAnimationFrame(tick)
          } catch { done(true) }
        }
        tick()
        if (run.id != null) page.setData({ drawing: true })
      } catch { done(true) }
    })
  })
}

export function settle(page) {
  const run = page.frame
  if (run && page.data.busy) render(page, run.work, run.opened)
}
