const api = require('../../api/packing');

const ROLE_MAP = { boss: '老板', staff: '员工', assistant: '助理' };
const STRATEGY_OPTIONS = ['auto_balanced', 'auto_score', 'manual_only', 'grab'];
const STRATEGY_LABELS = {
  auto_balanced: '自动均衡',
  auto_score: '自动评分',
  manual_only: '仅手动派单',
  grab: '抢单模式'
};

Page({
  data: {
    teamId: '',
    teamName: '',
    date: '',
    booked: 0,
    capacity: 0,
    saturation: 0,
    bookingOpen: true,
    members: [],
    memberNames: [],
    fromIndex: 0,
    toIndex: 0,
    swapDate: '',
    loadError: '',
    isBoss: false,
    assignStrategy: '',
    strategyLabels: STRATEGY_OPTIONS.map((k) => STRATEGY_LABELS[k]),
    strategyIndex: 0,
    pendingCount: 0,
    monitor: null
  },

  onShow() {
    const teamId = api.getTeamId();
    const date = api.todayStr();
    this.setData({
      teamId,
      date,
      swapDate: date,
      isBoss: api.isBoss()
    });
    this.loadOverview();
  },

  onPullDownRefresh() {
    this.loadOverview().finally(() => wx.stopPullDownRefresh());
  },

  loadOverview() {
    const { teamId, date, isBoss } = this.data;
    wx.showNavigationBarLoading();
    const tasks = [
      api.teamOverview(teamId, date),
      api.teamDetail(teamId),
      api.pendingPool(teamId).catch(() => [])
    ];
    if (isBoss) {
      tasks.push(api.assignMonitor(teamId, date).catch(() => null));
    }
    return Promise.all(tasks)
      .then(([overview, teamDetail, pool, monitor]) => {
        const members = (overview.members || []).map((m) => ({
          ...m,
          roleLabel: ROLE_MAP[m.role] || m.role || '成员'
        }));
        const assignStrategy = teamDetail.assignStrategy || 'auto_balanced';
        const strategyIndex = Math.max(0, STRATEGY_OPTIONS.indexOf(assignStrategy));
        this.setData({
          teamName: overview.teamName || teamId,
          booked: overview.booked || 0,
          capacity: overview.capacity || 0,
          saturation: overview.saturation || 0,
          bookingOpen: overview.bookingOpen !== false,
          members,
          memberNames: members.map((m) => m.muaName || m.muaId),
          assignStrategy,
          strategyIndex,
          pendingCount: (pool || []).length,
          monitor: monitor || null,
          loadError: ''
        });
      })
      .catch((err) => {
        this.setData({ loadError: (err && err.message) || '加载失败' });
      })
      .finally(() => wx.hideNavigationBarLoading());
  },

  onDateChange(e) {
    const date = e.detail.value;
    this.setData({ date }, () => this.loadOverview());
  },

  onSwapDateChange(e) {
    this.setData({ swapDate: e.detail.value });
  },

  onFromChange(e) {
    this.setData({ fromIndex: Number(e.detail.value) || 0 });
  },

  onToChange(e) {
    this.setData({ toIndex: Number(e.detail.value) || 0 });
  },

  onStrategyChange(e) {
    if (!this.data.isBoss) return;
    const strategyIndex = Number(e.detail.value) || 0;
    const assignStrategy = STRATEGY_OPTIONS[strategyIndex];
    wx.showLoading({ title: '保存中' });
    api.updateAssignStrategy(this.data.teamId, assignStrategy)
      .then(() => {
        wx.hideLoading();
        wx.showToast({ title: '策略已更新', icon: 'success' });
        this.setData({ strategyIndex, assignStrategy });
      })
      .catch((err) => {
        wx.hideLoading();
        wx.showToast({ title: (err && err.message) || '保存失败', icon: 'none' });
      });
  },

  doSwap() {
    const { members, fromIndex, toIndex, swapDate, teamId } = this.data;
    if (!members.length) return;
    if (fromIndex === toIndex) {
      wx.showToast({ title: '请选择不同成员', icon: 'none' });
      return;
    }
    const from = members[fromIndex];
    const to = members[toIndex];
    wx.showModal({
      title: '确认换休',
      content: `${from.muaName} ↔ ${to.muaName}\n日期 ${swapDate}`,
      success: (res) => {
        if (!res.confirm) return;
        api.swapRest(teamId, from.muaId, to.muaId, swapDate)
          .then(() => {
            wx.showToast({ title: '换休成功', icon: 'success' });
            this.loadOverview();
          })
          .catch((err) => {
            wx.showToast({ title: (err && err.message) || '换休失败', icon: 'none' });
          });
      }
    });
  },

  goMembers() {
    wx.navigateTo({ url: '/pages/team/members' });
  },

  goDispatch() {
    wx.navigateTo({ url: '/pages/team/dispatch' });
  }
});
