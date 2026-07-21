const api = require('../../api/packing');

Page({
  data: {
    date: '',
    sceneType: 'fixed',
    zones: [],
    boxList: [],
    activeBoxId: '',
    overview: false,
    items: [],
    visibleItems: [],
    uncheckedCount: 0,
    missingItems: [],
    customItems: [],
    boxOverrides: {},
    verifyVisible: false,
    verifyDone: 0,
    verifyTotal: 0,
    allBoxesVerified: false,
    canDepart: false,
    footerText: '🚗 确认并出发'
  },

  onLoad(query) {
    this.setData({ date: query.date || api.todayStr() });
    this.loadPacking();
  },

  loadPacking() {
    const muaId = api.getMuaId();
    const { date } = this.data;
    wx.showLoading({ title: '智能装箱中' });
    api.getPackingToday(muaId, date)
      .then((data) => {
        const boxList = (data.boxList || []).map((b) => ({
          ...b,
          isVerified: !!b.isVerified
        }));
        const items = (data.items || []).map((it) => ({
          ...it,
          is_unique: it.is_unique || it.isUnique,
          is_common: it.is_common || it.isCommon,
          is_portable: it.is_portable || it.isPortable,
          checked: false,
          assignedBoxId: it.assignedBoxId || it.defaultTab
        }));
        const activeBoxId = boxList.length ? boxList[0].boxId : '';
        this.setData({
          sceneType: data.sceneType || 'fixed',
          zones: data.zones || [],
          boxList,
          items,
          activeBoxId,
          missingItems: data.missingItems || [],
          customItems: data.customItems || [],
          verifyDone: data.verifyProgressDone || 0,
          verifyTotal: data.verifyProgressTotal || boxList.length,
          allBoxesVerified: !!data.allBoxesVerified
        });
        this.refreshVisible();
        this.refreshFooter();
      })
      .catch((err) => wx.showToast({ title: err.message || '加载失败', icon: 'none' }))
      .finally(() => wx.hideLoading());
  },

  refreshVisible() {
    const { items, activeBoxId, overview } = this.data;
    const visibleItems = overview
      ? items
      : items.filter((i) => i.assignedBoxId === activeBoxId);
    const uncheckedCount = items.filter((i) => !i.checked).length;
    this.setData({ visibleItems, uncheckedCount });
  },

  refreshFooter() {
    const { uncheckedCount, allBoxesVerified, verifyDone, verifyTotal } = this.data;
    let footerText = '🚗 确认并出发';
    let canDepart = uncheckedCount === 0;
    if (uncheckedCount > 0) {
      footerText = `还有 ${uncheckedCount} 件未装包`;
      canDepart = false;
    } else if (!allBoxesVerified) {
      footerText = `核验箱子 ${verifyDone}/${verifyTotal}`;
      canDepart = true; // 可点开核验弹窗
    }
    this.setData({ footerText, canDepart });
  },

  toggleOverview() {
    this.setData({ overview: !this.data.overview });
    this.refreshVisible();
  },

  switchBox(e) {
    this.setData({ activeBoxId: e.currentTarget.dataset.id, overview: false });
    this.refreshVisible();
  },

  toggleItem(e) {
    const id = e.currentTarget.dataset.id;
    const items = this.data.items.map((it) =>
      it.itemId === id ? { ...it, checked: !it.checked } : it
    );
    this.setData({ items });
    this.refreshVisible();
    this.refreshFooter();
  },

  toggleSelectAll() {
    const { items, activeBoxId, overview } = this.data;
    const target = overview ? items : items.filter((i) => i.assignedBoxId === activeBoxId);
    const allChecked = target.length && target.every((i) => i.checked);
    const ids = new Set(target.map((i) => i.itemId));
    const next = items.map((it) =>
      ids.has(it.itemId) ? { ...it, checked: !allChecked } : it
    );
    this.setData({ items: next });
    this.refreshVisible();
    this.refreshFooter();
  },

  moveItem(e) {
    const id = e.currentTarget.dataset.id;
    const { boxList, items, boxOverrides } = this.data;
    if (boxList.length < 2) return;
    const item = items.find((i) => i.itemId === id);
    if (!item) return;
    const idx = boxList.findIndex((b) => b.boxId === item.assignedBoxId);
    const nextBox = boxList[(idx + 1) % boxList.length];
    const overrides = { ...boxOverrides, [id]: nextBox.boxId };
    const nextItems = items.map((it) => {
      if (it.itemId !== id) return it;
      return {
        ...it,
        assignedBoxId: nextBox.boxId,
        assignedBoxName: nextBox.boxName,
        assignedBoxIcon: nextBox.boxIcon
      };
    });
    wx.vibrateShort({ type: 'light' });
    wx.showToast({ title: `已移到 ${nextBox.boxName}`, icon: 'none' });
    this.setData({ items: nextItems, boxOverrides: overrides });
    this.refreshVisible();
  },

  onMissing() {
    wx.showModal({
      title: '缺货上报',
      editable: true,
      placeholderText: '输入缺货物品名称',
      success: (res) => {
        if (!res.confirm) return;
        const name = (res.content || '').trim();
        if (!name) return;
        const matched = this.data.items.find((i) => i.itemName.includes(name) || name.includes(i.itemName));
        api.reportMissing({
          muaId: api.getMuaId(),
          date: this.data.date,
          missingItemIds: matched ? [matched.itemId] : [],
          customItems: matched ? [] : [{ name, note: '手动上报' }]
        }).then(() => {
          wx.showToast({ title: '已上报', icon: 'success' });
          this.loadPacking();
        }).catch((err) => wx.showToast({ title: err.message || '失败', icon: 'none' }));
      }
    });
  },

  onConfirm() {
    if (this.data.uncheckedCount > 0) {
      wx.showToast({ title: this.data.footerText, icon: 'none' });
      return;
    }
    this.setData({ verifyVisible: true });
  },

  onVerifyClose() {
    this.setData({ verifyVisible: false });
  },

  onVerifyProgress(e) {
    const { done, total, allVerified, boxId } = e.detail;
    const boxList = this.data.boxList.map((b) =>
      b.boxId === boxId ? { ...b, isVerified: true } : b
    );
    this.setData({
      boxList,
      verifyDone: done,
      verifyTotal: total,
      allBoxesVerified: !!allVerified
    });
    this.refreshFooter();
  },

  submitConfirm(extra = {}) {
    const payload = {
      muaId: api.getMuaId(),
      date: this.data.date,
      confirmedItems: this.data.items.map((i) => i.itemId),
      missingItems: this.data.missingItems || [],
      customItems: this.data.customItems || [],
      boxOverrides: this.data.boxOverrides,
      boxVerifyType: extra.boxVerifyType || 'digital',
      boxVerifyCode: extra.boxVerifyCode || '',
      skipPassword: extra.skipPassword || '',
      forceSkip: !!extra.forceSkip,
      skipUnverifiedBoxes: !!extra.skipUnverifiedBoxes
    };
    wx.showLoading({ title: '提交中' });
    api.confirmPacking(payload)
      .then(() => {
        wx.hideLoading();
        wx.showToast({ title: '已准备就绪', icon: 'success' });
        this.setData({ verifyVisible: false });
        setTimeout(() => wx.navigateBack({ delta: 1 }), 500);
      })
      .catch((err) => {
        wx.hideLoading();
        wx.showToast({ title: err.message || '失败', icon: 'none', duration: 2500 });
      });
  },

  onVerifySuccess() {
    if (!this.data.allBoxesVerified) {
      wx.showToast({ title: '请继续核验其余箱子', icon: 'none' });
      return;
    }
    this.submitConfirm({});
  },

  onVerifySkip(e) {
    this.submitConfirm({
      boxVerifyType: 'skip',
      forceSkip: true,
      skipUnverifiedBoxes: true,
      skipPassword: e.detail.skipPassword
    });
  }
});
