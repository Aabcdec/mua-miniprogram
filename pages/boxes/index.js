const api = require('../../api/packing');

Page({
  data: { boxes: [] },

  onShow() {
    this.load();
  },

  load() {
    api.listBoxes(api.getMuaId())
      .then((list) => this.setData({ boxes: list || [] }))
      .catch((e) => wx.showToast({ title: e.message || '加载失败', icon: 'none' }));
  },

  onAdd() {
    wx.showModal({
      title: '新箱子名称',
      editable: true,
      placeholderText: '如：黑色主箱',
      success: (res) => {
        if (!res.confirm) return;
        const name = (res.content || '').trim();
        if (!name) {
          wx.showToast({ title: '请输入名称', icon: 'none' });
          return;
        }
        api.createBox({
          muaId: api.getMuaId(),
          boxName: name,
          boxIcon: '🧳',
          boxCapacity: 'medium'
        }).then(() => {
          wx.showToast({ title: '已创建', icon: 'success' });
          this.load();
        }).catch((e) => wx.showToast({ title: e.message || '创建失败', icon: 'none' }));
      }
    });
  },

  bindNfc(e) {
    const boxId = e.currentTarget.dataset.id;
    // 开发调试：模拟 NFC UID
    wx.showModal({
      title: '绑定 NFC',
      editable: true,
      placeholderText: '输入 NFC UID，如 NFC_TAG_BOX_X',
      success: (res) => {
        if (!res.confirm) return;
        const uid = (res.content || '').trim() || `NFC_TAG_${boxId}`;
        api.bindBox({ muaId: api.getMuaId(), boxId, nfcUid: uid })
          .then(() => {
            wx.showToast({ title: 'NFC已绑定', icon: 'success' });
            this.load();
          })
          .catch((err) => wx.showToast({ title: err.message || '绑定失败', icon: 'none' }));
      }
    });
  },

  bindQr(e) {
    const boxId = e.currentTarget.dataset.id;
    wx.scanCode({
      success: (res) => {
        api.bindBox({
          muaId: api.getMuaId(),
          boxId,
          qrcodeContent: res.result
        }).then(() => {
          wx.showToast({ title: '扫码已绑定', icon: 'success' });
          this.load();
        }).catch((err) => wx.showToast({ title: err.message || '绑定失败', icon: 'none' }));
      },
      fail: () => {
        const fallback = `mua-box:${boxId}`;
        api.bindBox({ muaId: api.getMuaId(), boxId, qrcodeContent: fallback })
          .then(() => {
            wx.showToast({ title: `已绑 ${fallback}`, icon: 'none' });
            this.load();
          })
          .catch((err) => wx.showToast({ title: err.message || '绑定失败', icon: 'none' }));
      }
    });
  },

  onDelete(e) {
    const boxId = e.currentTarget.dataset.id;
    wx.showModal({
      title: '确认删除',
      content: '将软删除该箱子并解绑 NFC',
      success: (res) => {
        if (!res.confirm) return;
        api.deleteBox(api.getMuaId(), boxId)
          .then(() => {
            wx.showToast({ title: '已删除', icon: 'success' });
            this.load();
          })
          .catch((err) => wx.showToast({ title: err.message || '删除失败', icon: 'none' }));
      }
    });
  }
});
