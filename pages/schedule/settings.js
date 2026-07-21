const api = require('../../api/packing');

function mapSlot(s) {
  const st = s.status;
  let action = '';
  let actionText = '';
  let cls = 'slot-muted';
  let title = s.label || st;
  if (st === 'available') {
    cls = 'slot-free';
    title = '可预约';
    action = 'lock';
    actionText = '锁定';
  } else if (st === 'locked_by_mua') {
    cls = 'slot-locked';
    title = '已锁定 · ' + (s.label || '');
    action = 'unlock';
    actionText = '解锁';
  } else if (st === 'booked') {
    cls = 'slot-booked';
    title = (s.customerName || '') + ' · ' + (s.templateName || '已预约');
  } else if (st === 'pending_payment') {
    cls = 'slot-pending';
    title = '待支付 · ' + (s.customerName || '');
  }
  return Object.assign({}, s, { cls, title, action, actionText });
}

Page({
  data: {
    dailyMaxOrders: 5,
    advanceBookingDays: 14,
    advanceOptions: [7, 14, 30],
    restDates: [],
    restDateInput: '',
    lockDate: '',
    lockSlots: [],
    saving: false
  },

  onShow() {
    const today = api.todayStr();
    this.setData({ lockDate: this.data.lockDate || today });
    this.load();
    this.loadLockDay();
  },

  load() {
    api.getScheduleSettings(api.getMuaId())
      .then((data) => {
        this.setData({
          dailyMaxOrders: data.dailyMaxOrders || 5,
          advanceBookingDays: data.advanceBookingDays || 14,
          restDates: data.restDates || []
        });
      })
      .catch((err) => wx.showToast({ title: (err && err.message) || '加载失败', icon: 'none' }));
  },

  loadLockDay() {
    const date = this.data.lockDate || api.todayStr();
    api.getScheduleOverview(api.getMuaId(), 'day', date, true)
      .then((data) => {
        const day = (data.days || [])[0] || {};
        this.setData({
          lockSlots: (day.slots || []).map(mapSlot),
          lockDate: day.date || date
        });
      })
      .catch(() => this.setData({ lockSlots: [] }));
  },

  onMaxChange(e) {
    const v = parseInt(e.detail.value, 10);
    if (!Number.isNaN(v)) this.setData({ dailyMaxOrders: v });
  },

  pickAdvance(e) {
    this.setData({ advanceBookingDays: Number(e.currentTarget.dataset.days) });
  },

  onRestInput(e) {
    this.setData({ restDateInput: e.detail.value });
  },

  onLockDateChange(e) {
    this.setData({ lockDate: e.detail.value }, () => this.loadLockDay());
  },

  addRest() {
    const date = (this.data.restDateInput || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      wx.showToast({ title: '日期格式 YYYY-MM-DD', icon: 'none' });
      return;
    }
    api.setRestDay({ muaId: api.getMuaId(), date, rest: true, reason: '休息' })
      .then(() => {
        wx.showToast({ title: '已添加休息日', icon: 'success' });
        this.setData({ restDateInput: '' });
        this.load();
        this.loadLockDay();
      })
      .catch((err) => wx.showToast({ title: (err && err.message) || '失败', icon: 'none' }));
  },

  removeRest(e) {
    const date = e.currentTarget.dataset.date;
    api.setRestDay({ muaId: api.getMuaId(), date, rest: false })
      .then(() => {
        wx.showToast({ title: '已取消', icon: 'success' });
        this.load();
        this.loadLockDay();
      });
  },

  onSlotAction(e) {
    const { action, time, end } = e.currentTarget.dataset;
    if (!action) return;
    api.lockSlot({
      muaId: api.getMuaId(),
      date: this.data.lockDate,
      startTime: time,
      endTime: end,
      lockReason: action === 'lock' ? '锁定' : '',
      action
    }).then(() => {
      wx.showToast({ title: action === 'lock' ? '已锁定' : '已解锁', icon: 'success' });
      this.loadLockDay();
    }).catch((err) => {
      wx.showToast({ title: (err && err.message) || '操作失败', icon: 'none' });
    });
  },

  markDayRest() {
    const date = this.data.lockDate;
    wx.showModal({
      title: '设为休息日',
      content: date + ' 全天不可预约？',
      success: (res) => {
        if (!res.confirm) return;
        api.setRestDay({ muaId: api.getMuaId(), date, rest: true, reason: '休息' })
          .then(() => {
            wx.showToast({ title: '已设为休息', icon: 'success' });
            this.load();
            this.loadLockDay();
          });
      }
    });
  },

  save() {
    this.setData({ saving: true });
    api.updateScheduleSettings({
      muaId: api.getMuaId(),
      dailyMaxOrders: this.data.dailyMaxOrders,
      advanceBookingDays: this.data.advanceBookingDays
    }).then(() => {
      wx.showToast({ title: '已保存', icon: 'success' });
      this.load();
    }).catch((err) => {
      wx.showToast({ title: (err && err.message) || '保存失败', icon: 'none' });
    }).finally(() => this.setData({ saving: false }));
  }
});
