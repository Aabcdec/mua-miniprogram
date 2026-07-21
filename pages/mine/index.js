const api = require('../../api/packing');

const ROLE_MAP = { boss: '老板', staff: '员工', assistant: '助理' };

Page({
  data: {
    muaId: '',
    muaName: '',
    roleLabel: '',
    roleCode: '',
    teamId: '',
    isAssistant: false,
    showDispatch: false,
    showWallet: false
  },
  onShow() {
    const app = getApp();
    const gd = (app && app.globalData) || {};
    const role = gd.role || api.getRole();
    const roleCode = gd.roleCode || wx.getStorageSync('mua_role_code') || role;
    const isAssistant = role === 'assistant' || roleCode === 'assistant';
    this.setData({
      muaId: gd.muaId || api.getMuaId(),
      muaName: gd.muaName || wx.getStorageSync('mua_name') || '化妆师',
      roleLabel: ROLE_MAP[role] || role || '成员',
      roleCode,
      teamId: gd.teamId || api.getTeamId(),
      isAssistant,
      showDispatch: !isAssistant,
      showWallet: !isAssistant
    });
  },
  goBoxes() {
    wx.navigateTo({ url: '/pages/boxes/index' });
  },
  goPoster() {
    wx.navigateTo({ url: '/pages/poster/index' });
  },
  goSchedule() {
    wx.navigateTo({ url: '/pages/schedule/settings' });
  },
  goWallet() {
    wx.navigateTo({ url: '/pages/wallet/index' });
  },
  goComplaints() {
    wx.navigateTo({ url: '/pages/evaluation/complaints' });
  },
  goPortfolio() {
    wx.navigateTo({ url: '/pages/evaluation/portfolio' });
  },
  goTeam() {
    wx.switchTab({ url: '/pages/team/overview' });
  },
  goDispatch() {
    wx.navigateTo({ url: '/pages/team/dispatch' });
  }
});
