const api = require('../../api/packing');

Page({
  data: { list: [], loadError: '' },

  onShow() {
    this.load();
  },

  onPullDownRefresh() {
    this.load().finally(() => wx.stopPullDownRefresh());
  },

  load() {
    wx.showNavigationBarLoading();
    return api.pendingPortfolio()
      .then((list) => {
        this.setData({ list: list || [], loadError: '' });
      })
      .catch((err) => {
        this.setData({ list: [], loadError: (err && err.message) || '加载失败' });
      })
      .finally(() => wx.hideNavigationBarLoading());
  },

  review(e) {
    const id = e.currentTarget.dataset.id;
    const approve = e.currentTarget.dataset.approve === '1';
    api.reviewPortfolio(id, approve)
      .then(() => {
        wx.showToast({ title: approve ? '已通过' : '已拒绝', icon: 'success' });
        this.load();
      })
      .catch((err) => {
        wx.showToast({ title: (err && err.message) || '操作失败', icon: 'none' });
      });
  }
});
