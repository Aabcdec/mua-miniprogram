const config = require('./config');

App({
  globalData: {
    muaId: config.muaId,
    baseUrl: config.baseUrl
  },
  onLaunch() {
    const stored = wx.getStorageSync('mua_id');
    if (stored) {
      this.globalData.muaId = stored;
    }
  }
});
