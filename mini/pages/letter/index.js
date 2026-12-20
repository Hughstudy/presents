import { lookupSample, remember, shareSample } from '../../sample.js'

Page({
  data: { sample: null, open: false },
  onLoad(query) {
    const sample = lookupSample(query.sample)
    if (!sample) wx.hideShareMenu()
    this.setData({ sample })
  },
  openLetter() {
    const { sample } = this.data
    if (!sample) return
    this.setData({ open: true })
    remember(sample.day)
  },
  onShareAppMessage() {
    const { sample } = this.data
    return sample ? shareSample(sample.day) : { path: '/pages/home/index', title: '岁岁有你' }
  },
  home() {
    if (getCurrentPages().length > 1) wx.navigateBack()
    else wx.reLaunch({ url: '/pages/home/index' })
  },
})
