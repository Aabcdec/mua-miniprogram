const api = require('../../api/packing');

Page({
  data: { muaId: '' },
  onShow() {
    this.setData({ muaId: api.getMuaId() });
  },
  goBoxes() {
    wx.navigateTo({ url: '/pages/boxes/index' });
  },
  goPoster() {
    wx.navigateTo({ url: '/pages/poster/index' });
  },
  goSchedule() {
    wx.navigateTo({ url: '/pages/schedule/settings' });
  }
});
