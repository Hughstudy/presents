import { currentStore } from '../../private/cards.js'
import { DAYS } from '../../shared/calendar.js'
import { lookupSample, openedDays, samplePath, shareSample } from '../../sample.js'

Page({
  data: { tiles: [] },
  onShow() {
    const opened = openedDays()
    const tiles = []
    for (let day = 1; day <= DAYS; day++) {
      const { label, date, print } = lookupSample(String(day))
      tiles.push({ day, label, date, print, opened: opened.includes(day) })
    }
    this.setData({ tiles, canWrite: !!currentStore() })
  },
  write() {
    if (currentStore()) wx.navigateTo({ url: '/pages/write/index' })
  },
  receive(event) {
    const sample = lookupSample(String(event.currentTarget.dataset.day))
    if (sample) wx.navigateTo({ url: samplePath(sample.day) })
  },
  onShareAppMessage() {
    return shareSample(1)
  },
})
