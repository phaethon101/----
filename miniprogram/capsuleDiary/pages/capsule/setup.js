Page({
  data: {
    unlockDate: '请选择'
  },
  onDateChange(e) {
    this.setData({ unlockDate: e.detail.value })
  },
  confirmSeal() {
    wx.showToast({ title: '已封存（占位）', icon: 'none' })
  },
  goUnlock() {
    wx.navigateTo({ url: '/capsuleDiary/pages/capsule/unlock' })
  }
})
