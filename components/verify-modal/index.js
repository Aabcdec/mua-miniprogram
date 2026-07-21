const config = require('../../config');
const api = require('../../api/packing');

Component({
  properties: {
    visible: { type: Boolean, value: false },
    boxList: { type: Array, value: [] },
    date: { type: String, value: '' }
  },

  observers: {
    'visible, boxList'(visible, boxList) {
      if (!visible) return;
      const pending = (boxList || []).filter((b) => b.mustVerify !== false);
      const cur = pending.find((b) => !b.isVerified) || pending[0] || {};
      const done = pending.filter((b) => b.isVerified).length;
      this.setData({
        mode: 'scan',
        pendingBoxes: pending,
        currentBox: cur,
        done,
        total: pending.length,
        allVerified: pending.length > 0 && done >= pending.length,
        digitalCode: '',
        phoneTail: '',
        skipPwd: ''
      });
    }
  },

  data: {
    mode: 'scan',
    pendingBoxes: [],
    currentBox: {},
    done: 0,
    total: 0,
    allVerified: false,
    digitalCode: '',
    phoneTail: '',
    skipPwd: ''
  },

  methods: {
    noop() {},
    onClose() { this.triggerEvent('close'); },
    backScan() { this.setData({ mode: 'scan' }); },
    showDigital() { this.setData({ mode: 'digital', digitalCode: '' }); },
    showManual() { this.setData({ mode: 'manual', phoneTail: '' }); },
    showSkip() { this.setData({ mode: 'skip', skipPwd: '' }); },
    onDigitalInput(e) { this.setData({ digitalCode: (e.detail.value || '').trim() }); },
    onPhoneInput(e) { this.setData({ phoneTail: (e.detail.value || '').trim() }); },
    onSkipInput(e) { this.setData({ skipPwd: (e.detail.value || '').trim() }); },

    doVerify(verifyType, verifyCode, phoneTail) {
      const box = this.data.currentBox;
      if (!box || !box.boxId) {
        wx.showToast({ title: '没有待核验箱子', icon: 'none' });
        return;
      }
      wx.showLoading({ title: '核验中' });
      api.verifyBox({
        muaId: api.getMuaId(),
        date: this.data.date || api.todayStr(),
        boxId: box.boxId,
        verifyType,
        verifyCode: verifyCode || '',
        phoneTail: phoneTail || ''
      }).then((res) => {
        wx.hideLoading();
        wx.showToast({ title: `已核验 ${res.progressText}`, icon: 'success' });
        this.triggerEvent('progress', {
          boxId: box.boxId,
          done: res.done,
          total: res.total,
          allVerified: res.allVerified
        });
        const pending = this.data.pendingBoxes.map((b) =>
          b.boxId === box.boxId ? { ...b, isVerified: true } : b
        );
        const next = pending.find((b) => !b.isVerified);
        this.setData({
          pendingBoxes: pending,
          currentBox: next || box,
          done: res.done,
          total: res.total,
          allVerified: !!res.allVerified,
          mode: 'scan'
        });
        if (res.allVerified) {
          this.triggerEvent('success', {});
        }
      }).catch((err) => {
        wx.hideLoading();
        wx.vibrateLong();
        wx.showToast({ title: err.message || '核验失败', icon: 'none' });
      });
    },

    submitDigital() {
      const code = this.data.digitalCode;
      if (!code) {
        wx.showToast({ title: '请输入数字码', icon: 'none' });
        return;
      }
      this.doVerify('digital', code);
    },

    submitManual() {
      this.doVerify('manual', '', this.data.phoneTail);
    },

    submitSkip() {
      const pwd = this.data.skipPwd || config.skipPassword || '2468';
      this.triggerEvent('skip', { skipPassword: pwd });
    },

    onScan() {
      wx.scanCode({
        success: (res) => this.doVerify('qrcode', res.result || ''),
        fail: () => {
          const box = this.data.currentBox;
          if (box && box.boxId) {
            this.doVerify('qrcode', `mua-box:${box.boxId}`);
          }
        }
      });
    },

    onNfc() {
      const box = this.data.currentBox;
      // 开发期：直接用该箱绑定的 NFC 模拟值
      const code = box && box.boxId ? `NFC_TAG_${box.boxId}` : 'NFC_TAG_BOX_001';
      // 种子数据 NFC 为 NFC_TAG_BOX_001 格式
      const seedMap = {
        BOX_001: 'NFC_TAG_BOX_001',
        BOX_002: 'NFC_TAG_BOX_002',
        BOX_003: 'NFC_TAG_BOX_003'
      };
      this.doVerify('nfc', seedMap[box.boxId] || code);
    },

    onAllDone() {
      this.triggerEvent('success', {});
    }
  }
});
