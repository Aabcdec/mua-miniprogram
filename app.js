const config = require('./config');
const api = require('./api/packing');

function saveAuth(app, data) {
  if (!data) return;
  app.globalData.token = data.token || '';
  app.globalData.muaId = data.muaId || config.muaId;
  app.globalData.muaName = data.muaName || '';
  app.globalData.role = data.role || '';
  app.globalData.roleCode = data.roleCode || data.role || '';
  app.globalData.teamId = data.teamId || config.teamId;
  wx.setStorageSync('auth_token', app.globalData.token);
  wx.setStorageSync('mua_id', app.globalData.muaId);
  wx.setStorageSync('mua_name', app.globalData.muaName);
  wx.setStorageSync('mua_role', app.globalData.role);
  wx.setStorageSync('mua_role_code', app.globalData.roleCode);
  wx.setStorageSync('team_id', app.globalData.teamId);
}

App({
  globalData: {
    muaId: config.muaId,
    muaName: '',
    role: '',
    roleCode: '',
    teamId: config.teamId,
    token: '',
    baseUrl: config.baseUrl
  },
  onLaunch() {
    const storedId = wx.getStorageSync('mua_id');
    const storedToken = wx.getStorageSync('auth_token');
    const storedName = wx.getStorageSync('mua_name');
    const storedRole = wx.getStorageSync('mua_role');
    const storedRoleCode = wx.getStorageSync('mua_role_code');
    const storedTeam = wx.getStorageSync('team_id');
    if (storedId) this.globalData.muaId = storedId;
    if (storedToken) this.globalData.token = storedToken;
    if (storedName) this.globalData.muaName = storedName;
    if (storedRole) this.globalData.role = storedRole;
    if (storedRoleCode) this.globalData.roleCode = storedRoleCode;
    if (storedTeam) this.globalData.teamId = storedTeam;

    const loginCode = config.loginCode || 'boss001';
    api.login(loginCode)
      .then((data) => saveAuth(this, data))
      .catch((err) => {
        console.warn('login failed', err && err.message);
      });
  },
  saveAuth(data) {
    saveAuth(this, data);
  }
});
