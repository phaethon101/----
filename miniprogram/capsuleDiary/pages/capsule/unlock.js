Page({
  data: {
    passphrase: ''
  },
  onPassInput(e) {
    this.setData({ passphrase: e.detail.value || '' })
  },
  unlock() {
    wx.showToast({ title: '解锁成功（占位）', icon: 'none' })
  },
  backToCalendar() {
    wx.navigateBack()
  }
})
