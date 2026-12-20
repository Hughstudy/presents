import { currentStore, normalize, validId } from '../../private/cards.js'

Page({
  data: { status: 'loading', card: null, error: '' },
  onLoad(query) {
    wx.hideShareMenu()
    if (!currentStore()) {
      this.setData({ status: 'error', error: '离线贺卡仅可在开发模拟器中打开。' })
      return
    }
    if (!query || Object.keys(query).length !== 1 || !validId(query.id)) {
      this.setData({ status: 'error', error: '路径不完整，请检查后重新打开。' })
      return
    }
    this.id = query.id
    return this.loadCard()
  },
  async loadCard() {
    this.setData({ status: 'loading', card: null, error: '' })
    try {
      this.setData({ card: normalize(await currentStore().read(this.id)), status: 'sealed' })
    } catch (error) {
      const code = error && error.message
      if (code === 'expired' || code === 'missing') {
        this.setData({ status: 'error', error: code === 'expired'
          ? '这张贺卡已过期，请重新生成测试路径。'
          : '没有找到这张贺卡，离线测试重启后需要重新生成。' })
      } else {
        this.setData({ status: 'retry', error: '暂时读不到这张贺卡，请再试一次。' })
      }
    }
  },
  openLetter() {
    if (this.data.status === 'sealed') this.setData({ status: 'open' })
  },
  home() {
    wx.reLaunch({ url: '/pages/home/index' })
  },
})
