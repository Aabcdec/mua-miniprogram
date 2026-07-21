const api = require('../../api/packing');

const ASSIGN_LABEL = {
  pending_accept: '待接单',
  accepted: '已接单',
  rejected: '已拒单',
  pending_manual: '待派单',
  pending_grab: '待抢单'
};

Page({
  data: {
    loading: true,
    order: null,
    error: ''
  },

  onLoad(query) {
    const orderId = query.orderId || query.order_id || '';
    if (!orderId) {
      this.setData({ loading: false, error: '缺少订单号' });
      return;
    }
    this.orderId = orderId;
    this.load();
  },

  mapOrder(data) {
    return {
      ...data,
      assignStatusLabel: ASSIGN_LABEL[data.assignStatus] || data.assignStatus || '-'
    };
  },

  load() {
    this.setData({ loading: true, error: '' });
    api.getOrderDetail(this.orderId)
      .then((data) => {
        this.setData({ order: this.mapOrder(data), loading: false });
        wx.setNavigationBarTitle({ title: data.customerName || '订单详情' });
      })
      .catch((err) => {
        this.setData({
          loading: false,
          error: (err && err.message) || '加载失败'
        });
      });
  },

  runAction(fn, okMsg) {
    wx.showLoading({ title: '提交中' });
    fn()
      .then(() => {
        wx.hideLoading();
        if (okMsg) wx.showToast({ title: okMsg, icon: 'success' });
        this.load();
      })
      .catch((err) => {
        wx.hideLoading();
        wx.showToast({ title: (err && err.message) || '失败', icon: 'none' });
      });
  },

  onAccept() {
    const order = this.data.order;
    if (!order || !order.canAccept) return;
    wx.showModal({
      title: '确认接单',
      content: `订单 ${order.orderId}`,
      success: (res) => {
        if (!res.confirm) return;
        this.runAction(() => api.acceptOrder(order.orderId), '已接单');
      }
    });
  },

  onReject() {
    const order = this.data.order;
    if (!order || !order.canAccept) return;
    wx.showModal({
      title: '拒单原因',
      editable: true,
      placeholderText: '填写拒单原因',
      success: (res) => {
        if (!res.confirm) return;
        const reason = res.content || '档期冲突';
        this.runAction(() => api.rejectOrder(order.orderId, reason), '已拒单');
      }
    });
  },

  onGrab() {
    const order = this.data.order;
    if (!order || !order.canGrab) return;
    wx.showModal({
      title: '确认抢单',
      content: `订单 ${order.orderId}`,
      success: (res) => {
        if (!res.confirm) return;
        this.runAction(() => api.grabOrder(order.orderId), '抢单成功');
      }
    });
  },

  onInService() {
    const order = this.data.order;
    if (!order || order.status !== 'departed') return;
    this.runAction(() => api.markInService(order.orderId), '已开始服务');
  },

  onComplete() {
    const order = this.data.order;
    if (!order || order.completed) return;
    wx.showLoading({ title: '提交中' });
    api.completeOrder(order.orderId)
      .then((data) => {
        wx.hideLoading();
        wx.showModal({
          title: '服务已完成',
          content: '核销码：' + (data.verifyCode || '--') + '\n请告知客户用于评价',
          showCancel: false
        });
        this.load();
      })
      .catch((err) => {
        wx.hideLoading();
        wx.showToast({ title: (err && err.message) || '失败', icon: 'none' });
      });
  },

  onCopyCode() {
    const code = this.data.order && this.data.order.verifyCode;
    if (!code) return;
    wx.setClipboardData({ data: String(code) });
  }
});
