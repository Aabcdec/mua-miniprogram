const api = require('../../api/packing');

const TICKET_STATUS = {
  pending: '待处理',
  processing: '处理中',
  resolved: '已解决',
  rejected: '已驳回',
  escalated: '已升级'
};

Page({
  data: {
    list: [],
    loadError: '',
    mode: 'tickets'
  },

  onShow() {
    this.load();
  },

  mapTicket(item) {
    return {
      ...item,
      kind: 'ticket',
      statusLabel: TICKET_STATUS[item.status] || item.status,
      created: item.createdAt ? String(item.createdAt).slice(0, 16).replace('T', ' ') : ''
    };
  },

  mapEval(item) {
    return {
      ...item,
      kind: 'eval',
      scoreText: `${item.scoreSkill}/${item.scoreCommunication}/${item.scorePunctuality}`,
      created: item.createdAt ? String(item.createdAt).slice(0, 16).replace('T', ' ') : ''
    };
  },

  load() {
    wx.showNavigationBarLoading();
    return api.complaintTickets()
      .then((list) => {
        const rows = (list || []).map((item) => this.mapTicket(item));
        this.setData({ list: rows, loadError: '', mode: 'tickets' });
      })
      .catch(() => {
        return api.complaints()
          .then((list) => {
            const rows = (list || []).map((item) => this.mapEval(item));
            this.setData({ list: rows, loadError: '', mode: 'eval' });
          })
          .catch((err) => {
            this.setData({ list: [], loadError: (err && err.message) || '加载失败', mode: 'eval' });
          });
      })
      .finally(() => wx.hideNavigationBarLoading());
  },

  doResolve(e) {
    const ticketId = e.currentTarget.dataset.id;
    wx.showActionSheet({
      itemList: ['标记处理中', '标记已解决'],
      success: (res) => {
        const status = res.tapIndex === 0 ? 'processing' : 'resolved';
        wx.showModal({
          title: status === 'processing' ? '处理备注' : '解决说明',
          editable: true,
          placeholderText: '选填备注',
          success: (modal) => {
            if (!modal.confirm) return;
            api.resolveComplaint(ticketId, status, modal.content || '')
              .then(() => {
                wx.showToast({ title: '已更新', icon: 'success' });
                this.load();
              })
              .catch((err) => {
                wx.showToast({ title: (err && err.message) || '失败', icon: 'none' });
              });
          }
        });
      }
    });
  },

  doAppeal(e) {
    const evalId = e.currentTarget.dataset.id;
    wx.showModal({
      title: '申诉说明',
      editable: true,
      placeholderText: '填写申诉备注',
      success: (res) => {
        if (!res.confirm) return;
        const note = res.content || '已联系客户处理';
        api.appealEvaluation(evalId, note)
          .then(() => {
            wx.showToast({ title: '已提交申诉', icon: 'success' });
            this.load();
          })
          .catch((err) => {
            wx.showToast({ title: (err && err.message) || '失败', icon: 'none' });
          });
      }
    });
  }
});
