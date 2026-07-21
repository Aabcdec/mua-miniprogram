const api = require('../../api/packing');

const ROLE_MAP = { boss: '老板', staff: '员工', assistant: '助理' };

Page({
  data: { teamName: '', members: [], loadError: '' },

  onShow() {
    this.load();
  },

  load() {
    const teamId = api.getTeamId();
    wx.showNavigationBarLoading();
    api.teamDetail(teamId)
      .then((data) => {
        const members = (data.members || []).map((m) => ({
          ...m,
          roleLabel: ROLE_MAP[m.role] || m.role || '成员'
        }));
        this.setData({
          teamName: data.teamName || teamId,
          members,
          loadError: ''
        });
      })
      .catch((err) => {
        this.setData({ members: [], loadError: (err && err.message) || '加载失败' });
      })
      .finally(() => wx.hideNavigationBarLoading());
  }
});
