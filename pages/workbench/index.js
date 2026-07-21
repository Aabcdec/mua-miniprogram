const api = require('../../api/packing');
const notify = require('../../utils/notify');

function mondayOf(dateStr) {
  const d = new Date(dateStr.replace(/-/g, '/'));
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return fmt(d);
}

function fmt(d) {
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function shortRange(weekRange) {
  if (!weekRange || weekRange.indexOf('~') < 0) return weekRange || '';
  const parts = weekRange.split('~').map((s) => s.trim());
  const a = parts[0].slice(5).replace('-', '/');
  const b = parts[1].slice(5).replace('-', '/');
  return `${a} - ${b}`;
}

Page({
  data: {
    muaName: '',
    date: '',
    todayStr: '',
    isToday: true,
    totalItems: 0,
    packingStatus: 'pending',
    packingReady: false,
    hasUnconfirmed: false,
    orders: [],
    loadError: '',
    unreadCount: 0,
    newOrders: [],
    bellOpen: false,
    muted: false,
    wsStatus: '未连接',
    viewMode: 'week',
    weekLabel: '本周',
    weekRangeText: '',
    weekMonday: '',
    thisWeekMonday: '',
    nextWeekMonday: '',
    canPrevWeek: false,
    canNextWeek: false,
    scheduleDays: [],
    dayAppointments: [],
    selectedDate: '',
    flashDate: '',
    maxCapacity: 5
  },

  onShow() {
    notify.unlockAudio();
    const muted = !!wx.getStorageSync('order_mute');
    const today = api.todayStr();
    const selectedDate = this.data.selectedDate || today;
    this.setData({
      muted,
      todayStr: today,
      selectedDate,
      isToday: selectedDate === today
    });
    this.loadData();
    this.loadSchedule(true);
    this.refreshUnread();
    this.connectWs();
    this.startPolling();
  },

  onHide() {
    this.stopPolling();
  },

  onUnload() {
    this.stopPolling();
    this.closeWs();
  },

  onPullDownRefresh() {
    Promise.all([this.loadData(), this.loadSchedule(true)])
      .finally(() => wx.stopPullDownRefresh());
  },

  loadData() {
    const muaId = api.getMuaId();
    const date = api.todayStr();
    const app = getApp();
    const baseUrl = (app && app.globalData && app.globalData.baseUrl) || '';
    wx.showNavigationBarLoading();
    return api.getWorkbenchToday(muaId, date)
      .then((data) => {
        const orders = (data.orders || []).map((o) => Object.assign({}, o, {
          completed: !!o.completed || o.status === 'completed' || o.status === 'done'
        }));
        this.setData({
          muaName: data.muaName || muaId,
          date: data.date || date,
          todayStr: data.date || date,
          totalItems: data.totalItems || 0,
          packingStatus: data.packingStatus || 'pending',
          packingReady: !!data.packingReady,
          hasUnconfirmed: !!data.hasUnconfirmed,
          orders,
          loadError: ''
        });
      })
      .catch((err) => {
        const msg = (err && err.message) ? err.message : '网络请求失败';
        this.setData({
          orders: [],
          totalItems: 0,
          loadError: `无法连接 ${baseUrl}\n${msg}`
        });
      })
      .finally(() => wx.hideNavigationBarLoading());
  },

  loadSchedule(force) {
    const muaId = api.getMuaId();
    const today = api.todayStr();
    const viewType = this.data.viewMode === 'week' ? 'week' : 'day';
    const target = viewType === 'week'
      ? (this.data.weekMonday || today)
      : (this.data.selectedDate || today);
    return api.getScheduleOverview(muaId, viewType, target, !!force)
      .then((data) => {
        const days = (data.days || []).map((d) => this.decorateDay(d, data.maxCapacity));
        const thisMon = data.thisWeekMonday;
        const weekMon = data.weekMonday || thisMon;
        const isThis = weekMon === thisMon;
        let selectedDate = this.data.selectedDate || data.today || today;
        let dayAppointments = [];

        if (viewType === 'day') {
          const day = days.find((x) => x.date === selectedDate) || days[0];
          selectedDate = (day && day.date) || selectedDate;
          dayAppointments = this.extractAppointments((day && day.slots) || []);
        }

        this.setData({
          weekMonday: weekMon,
          thisWeekMonday: thisMon,
          nextWeekMonday: data.nextWeekMonday,
          canPrevWeek: !!data.canPrevWeek,
          canNextWeek: !!data.canNextWeek,
          weekLabel: isThis ? '本周' : '下周',
          weekRangeText: shortRange(data.weekRange),
          scheduleDays: days,
          selectedDate,
          isToday: selectedDate === today,
          todayStr: today,
          dayAppointments,
          maxCapacity: data.maxCapacity || 5
        });
      })
      .catch((err) => {
        wx.showToast({ title: (err && err.message) || '日程加载失败', icon: 'none' });
      });
  },

  decorateDay(d, maxCap) {
    const max = maxCap || d.maxCapacity || 5;
    const full = !!d.full || (d.totalOrders || 0) >= max;
    const over = !!d.overCapacity;
    return Object.assign({}, d, {
      full,
      over,
      flash: d.date === this.data.flashDate,
      orderText: d.isRestDay ? '休息' : ((d.totalOrders || 0) + '单'),
      tag: over ? ('⚠️超额') : (full ? '🈵满' : (d.statusTag || '')),
      active: d.date === this.data.selectedDate
    });
  },

  extractAppointments(slots) {
    return (slots || [])
      .filter((s) => s.status === 'booked' || s.status === 'pending_payment')
      .map((s) => {
        const pending = s.status === 'pending_payment';
        const mins = Math.ceil((s.countdownSeconds || 0) / 60);
        return {
          orderId: s.orderId || '',
          timeRange: s.timeRange || s.time,
          status: s.status,
          cls: pending ? 'slot-pending' : 'slot-booked',
          title: pending
            ? ('⏳ 待支付（' + mins + 'min）· ' + (s.customerName || ''))
            : ((s.customerName || '客户') + ' · ' + (s.templateName || '')),
          sub: (s.address || '').slice(0, 20)
        };
      });
  },

  goOrderDetail(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) {
      wx.showToast({ title: '暂无订单号', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/pages/order/detail?orderId=' + id });
  },

  switchMode(e) {
    const mode = e.currentTarget.dataset.mode;
    if (mode === this.data.viewMode) return;
    const today = api.todayStr();
    const patch = { viewMode: mode };
    if (mode === 'day') {
      patch.selectedDate = this.data.selectedDate || today;
      patch.isToday = (patch.selectedDate === today);
    }
    this.setData(patch, () => this.loadSchedule(true));
  },

  prevWeek() {
    if (!this.data.canPrevWeek) return;
    this.setData({ weekMonday: this.data.thisWeekMonday, viewMode: 'week' }, () => this.loadSchedule(true));
  },

  nextWeek() {
    if (!this.data.canNextWeek) return;
    this.setData({ weekMonday: this.data.nextWeekMonday, viewMode: 'week' }, () => this.loadSchedule(true));
  },

  jumpToday() {
    const today = api.todayStr();
    this.setData({
      weekMonday: this.data.thisWeekMonday || mondayOf(today),
      selectedDate: today,
      isToday: true,
      viewMode: 'day'
    }, () => this.loadSchedule(true));
  },

  onTapWeekDay(e) {
    const date = e.currentTarget.dataset.date;
    const today = api.todayStr();
    this.setData({
      selectedDate: date,
      isToday: date === today,
      viewMode: 'day'
    }, () => this.loadSchedule(true));
  },

  refreshUnread(playIfNew) {
    return api.getNewOrders(api.getMuaId())
      .then((list) => {
        const prev = this.data.unreadCount;
        const next = (list || []).length;
        this.setData({ newOrders: list || [], unreadCount: next });
        if (playIfNew && next > prev) {
          notify.playNewOrderSound(this.data.muted);
        }
        return list;
      })
      .catch(() => []);
  },

  connectWs() {
    this.closeWs();
    const url = api.wsUrl(api.getMuaId());
    this.setData({ wsStatus: '连接中…' });
    this._socketTask = wx.connectSocket({
      url,
      success: () => {},
      fail: () => this.setData({ wsStatus: 'WS失败·轮询' })
    });
    wx.onSocketOpen(() => this.setData({ wsStatus: '实时在线' }));
    wx.onSocketError(() => this.setData({ wsStatus: 'WS失败·轮询' }));
    wx.onSocketClose(() => this.setData({ wsStatus: '已断开·轮询' }));
    wx.onSocketMessage((res) => {
      try {
        const msg = JSON.parse(res.data || '{}');
        if (msg.event === 'new_order') {
          this.handleNewOrderPush(msg);
        }
      } catch (e) {
        // ignore
      }
    });
  },

  closeWs() {
    try {
      if (this._socketTask) {
        this._socketTask.close({});
        this._socketTask = null;
      }
      wx.closeSocket({ fail() {} });
    } catch (e) {
      // ignore
    }
  },

  handleNewOrderPush(msg) {
    const list = this.data.newOrders.slice();
    list.unshift({
      orderId: msg.orderId,
      customerName: msg.customer,
      templateName: msg.templateName,
      bookingDate: msg.bookingDate,
      bookingTime: msg.bookingTime,
      depositAmount: msg.depositAmount
    });
    this.setData({
      newOrders: list.slice(0, 20),
      unreadCount: this.data.unreadCount + 1,
      flashDate: msg.bookingDate || ''
    }, () => {
      if (msg.playVoice !== false) {
        notify.playNewOrderSound(this.data.muted);
      } else {
        wx.vibrateShort({ type: 'medium' });
      }
      this.loadData();
      this.loadSchedule(true);
      setTimeout(() => this.setData({ flashDate: '' }), 1800);
    });
  },

  startPolling() {
    this.stopPolling();
    this._pollTimer = setInterval(() => {
      this.refreshUnread(true);
    }, 10000);
  },

  stopPolling() {
    if (this._pollTimer) {
      clearInterval(this._pollTimer);
      this._pollTimer = null;
    }
  },

  openBell() {
    notify.unlockAudio();
    this.setData({ bellOpen: true });
    this.refreshUnread(false);
  },

  closeBell() {
    this.setData({ bellOpen: false });
  },

  markAllRead() {
    api.markOrdersRead(api.getMuaId())
      .then(() => {
        this.setData({ unreadCount: 0, newOrders: [], bellOpen: false });
        wx.showToast({ title: '已全部已读', icon: 'success' });
      });
  },

  onTapNewOrder(e) {
    const id = e.currentTarget.dataset.id;
    api.markOrdersRead(api.getMuaId(), id).then(() => this.refreshUnread(false));
    wx.showToast({ title: '订单 ' + id, icon: 'none' });
  },

  toggleMute() {
    const muted = !this.data.muted;
    wx.setStorageSync('order_mute', muted ? 1 : 0);
    this.setData({ muted });
    wx.showToast({ title: muted ? '已静音' : '已开启语音', icon: 'none' });
  },

  goPacking() {
    const date = this.data.date || api.todayStr();
    wx.navigateTo({ url: `/pages/packing/prep?date=${date}` });
  },

  goScheduleSettings() {
    wx.navigateTo({ url: '/pages/schedule/settings' });
  },

  onCompleteOrder(e) {
    const orderId = e.currentTarget.dataset.id;
    if (!orderId) return;
    const orders = this.data.orders.map((o) => {
      if (o.orderId === orderId) return Object.assign({}, o, { completing: true });
      return o;
    });
    this.setData({ orders });
    api.completeOrder(orderId)
      .then((data) => {
        wx.showModal({
          title: '服务已完成',
          content: '核销码：' + (data.verifyCode || '--') + '\n请告知客户用于评价',
          showCancel: false
        });
        const updated = this.data.orders.map((o) => {
          if (o.orderId === orderId) {
            return Object.assign({}, o, {
              completed: true,
              completing: false,
              verifyCode: data.verifyCode
            });
          }
          return o;
        });
        this.setData({ orders: updated });
      })
      .catch((err) => {
        const reset = this.data.orders.map((o) => {
          if (o.orderId === orderId) return Object.assign({}, o, { completing: false });
          return o;
        });
        this.setData({ orders: reset });
        wx.showToast({ title: (err && err.message) || '操作失败', icon: 'none' });
      });
  }
});
