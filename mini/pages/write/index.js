import { currentStore, limits, normalize, shareCard } from '../../private/cards.js'

Page({
  data: {
    enabled: false, limits, to: '', from: '', message: '', count: 0,
    card: null, path: '', busy: false, error: '',
  },
  onLoad() {
    wx.hideShareMenu()
    this.setData({ enabled: !!currentStore() })
  },
  input(event) {
    const key = event.currentTarget.dataset.key
    if (this.data.card || !Object.keys(limits).includes(key)) return
    const value = event.detail.value
    this.setData({ [key]: value, error: '', count: key === 'message' ? value.length : this.data.count })
  },
  preview() {
    if (!currentStore()) return
    try {
      this.setData({ card: normalize(this.data), path: '', error: '' })
    } catch (error) {
      this.setData({ error: error.message === 'long'
        ? '称呼和署名各限 16 字，祝福限 180 字。'
        : '请填好收信人、祝福和署名。' })
    }
  },
  edit() {
    if (!this.data.busy) this.setData({ card: null, path: '', error: '' })
  },
  async generate() {
    const { card, path, busy } = this.data
    if (busy || path || !card) return
    this.setData({ busy: true, error: '' })
    try {
      const id = await currentStore().create(card)
      this.setData({ path: shareCard(id).path })
    } catch (error) {
      this.setData({ error: error && error.message === 'full'
        ? '测试空间已满，等旧贺卡过期后再试。'
        : '生成失败，内容还在，请重试。' })
    } finally {
      this.setData({ busy: false })
    }
  },
  receive() {
    if (!this.data.path || !currentStore()) return
    wx.navigateTo({
      url: this.data.path,
      fail: () => this.setData({ error: '暂时打不开，请再试一次。' }),
    })
  },
  home() {
    wx.reLaunch({ url: '/pages/home/index' })
  },
})
