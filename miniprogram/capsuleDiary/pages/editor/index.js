Page({
  data: {
    title: '',
    body: '',
    wordCount: 0
  },
  onTitleInput(e) {
    this.setData({ title: e.detail.value || '' })
  },
  onBodyInput(e) {
    const body = e.detail.value || ''
    this.setData({ body, wordCount: body.length })
  },
  saveDraft() {
    wx.showToast({ title: '草稿已保存（占位）', icon: 'none' })
  },
  goCapsule() {
    wx.navigateTo({ url: '/capsuleDiary/pages/capsule/setup' })
  }
})
