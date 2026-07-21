const api = require('../../api/packing');

const ASSIGN_LABEL = {
  pending_accept: '待接单',
  accepted: '已接单',
  rejected: '已拒单',
  pending_manual: '待派单',
  pending_grab: '待抢单'
};

const STATUS_LABEL = {
  deposit_paid: '已付押金',
  preparing: '准备中'
};

Page({
  data: {
    list: [],
    members: [],
    memberNames: [],
    loadError: '',
    isBoss: false
  },

  onShow() {
    this.setData({ isBoss: api.isBoss() });
    this.load();
  },

  onPullDownRefresh() {
    this.load().finally(() => wx.stopPullDownRefresh());
  },

  load() {
    const teamId = api.getTeamId();
    wx.showNavigationBarLoading();
    const tasks = [api.pendingPool(teamId)];
    if (this.data.isBoss) {
      tasks.push(api.teamDetail(teamId));
    }
    return Promise.all(tasks)
      .then(([pool, teamDetail]) => {
        const members = ((teamDetail && teamDetail.members) || [])
          .filter((m) => m.role !== 'assistant');
        const list = (pool || []).map((item) => ({
          ...item,
          assignLabel: ASSIGN_LABEL[item.assignStatus] || item.assignStatus || '-',
          statusLabel: STATUS_LABEL[item.status] || item.status || '-',
          canGrab: item.assignStatus === 'pending_grab',
          canAssign: item.assignStatus === 'pending_manual' || item.assignStatus === 'pending_accept'
        }));
        this.setData({
          list,
          members,
          memberNames: members.map((m) => m.muaName || m.muaId),
          loadError: ''
        });
      })
      .catch((err) => {
        this.setData({ list: [], loadError: (err && err.message) || '加载失败' });
      })
      .finally(() => wx.hideNavigationBarLoading());
  },

  goDetail(e) {
    const orderId = e.currentTarget.dataset.id;
    if (!orderId) return;
    wx.navigateTo({ url: `/pages/order/detail?orderId=${orderId}` });
  },

  onGrab(e) {
    const orderId = e.currentTarget.dataset.id;
    if (!orderId) return;
    wx.showModal({
      title: '确认抢单',
      content: `订单 ${orderId}`,
      success: (res) => {
        if (!res.confirm) return;
        wx.showLoading({ title: '提交中' });
        api.grabOrder(orderId)
          .then(() => {
            wx.hideLoading();
            wx.showToast({ title: '抢单成功', icon: 'success' });
            this.load();
          })
          .catch((err) => {
            wx.hideLoading();
            wx.showToast({ title: (err && err.message) || '失败', icon: 'none' });
          });
      }
    });
  },

  onAssign(e) {
    const orderId = e.currentTarget.dataset.id;
    const { members, memberNames } = this.data;
    if (!orderId || !members.length) {
      wx.showToast({ title: '暂无可用成员', icon: 'none' });
      return;
    }
    wx.showActionSheet({
      itemList: memberNames,
      success: (res) => {
        const member = members[res.tapIndex];
        if (!member) return;
        wx.showLoading({ title: '派单中' });
        api.assignOrder(orderId, member.muaId)
          .then(() => {
            wx.hideLoading();
            wx.showToast({ title: '派单成功', icon: 'success' });
            this.load();
          })
          .catch((err) => {
            wx.hideLoading();
            wx.showToast({ title: (err && err.message) || '失败', icon: 'none' });
          });
      }
    });
  }
});
