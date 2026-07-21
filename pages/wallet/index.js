const api = require('../../api/packing');

Page({
  data: {
    isAssistant: false,
    isBoss: false,
    available: '0',
    pending: '0',
    frozen: '0',
    realName: '',
    bankCardNo: '',
    bindName: '',
    bindCard: '',
    withdrawAmount: '',
    withdrawList: [],
    loadError: ''
  },

  onShow() {
    const isAssistant = api.isAssistant();
    this.setData({ isAssistant, isBoss: api.isBoss() });
    if (isAssistant) return;
    this.loadWallet();
    if (api.isBoss()) {
      this.loadWithdrawList();
    }
  },

  loadWallet() {
    wx.showNavigationBarLoading();
    return api.wallet()
      .then((data) => {
        this.setData({
          available: String(data.available != null ? data.available : 0),
          pending: String(data.pending != null ? data.pending : 0),
          frozen: String(data.frozen != null ? data.frozen : 0),
          realName: data.realName || '',
          bankCardNo: data.bankCardNo || '',
          bindName: data.realName || '',
          loadError: ''
        });
      })
      .catch((err) => {
        this.setData({ loadError: (err && err.message) || '加载失败' });
      })
      .finally(() => wx.hideNavigationBarLoading());
  },

  loadWithdrawList() {
    return api.withdrawList(api.getTeamId())
      .then((list) => {
        this.setData({ withdrawList: list || [] });
      })
      .catch(() => {});
  },

  onBindName(e) { this.setData({ bindName: e.detail.value }); },
  onBindCard(e) { this.setData({ bindCard: e.detail.value }); },
  onWithdrawAmount(e) { this.setData({ withdrawAmount: e.detail.value }); },

  doBind() {
    const { bindName, bindCard } = this.data;
    if (!bindName || !bindCard) {
      wx.showToast({ title: '请填写实名与卡号', icon: 'none' });
      return;
    }
    api.bindCard(bindName, bindCard)
      .then(() => {
        wx.showToast({ title: '绑定成功', icon: 'success' });
        this.loadWallet();
      })
      .catch((err) => {
        wx.showToast({ title: (err && err.message) || '绑定失败', icon: 'none' });
      });
  },

  doWithdraw() {
    const amount = parseFloat(this.data.withdrawAmount);
    if (!amount || amount < 100) {
      wx.showToast({ title: '提现不少于100元', icon: 'none' });
      return;
    }
    wx.showModal({
      title: '确认提现',
      content: `申请提现 ¥${amount}`,
      success: (res) => {
        if (!res.confirm) return;
        api.withdraw(amount)
          .then(() => {
            wx.showToast({ title: '已提交', icon: 'success' });
            this.setData({ withdrawAmount: '' });
            this.loadWallet();
            if (this.data.isBoss) this.loadWithdrawList();
          })
          .catch((err) => {
            wx.showToast({ title: (err && err.message) || '提现失败', icon: 'none' });
          });
      }
    });
  },

  reviewWithdraw(e) {
    const reqId = e.currentTarget.dataset.id;
    const approve = e.currentTarget.dataset.approve === '1';
    api.reviewWithdraw(reqId, approve)
      .then(() => {
        wx.showToast({ title: approve ? '已通过' : '已拒绝', icon: 'success' });
        this.loadWithdrawList();
        this.loadWallet();
      })
      .catch((err) => {
        wx.showToast({ title: (err && err.message) || '操作失败', icon: 'none' });
      });
  }
});
