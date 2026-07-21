const api = require('../../api/packing');

const THEMES = {
  simple: { bg: '#ffffff', accent: '#1a1a1a', sub: '#666666', tagBg: '#f3f1ed', tagText: '#333333', name: '简约白' },
  luxury: { bg: '#1a1612', accent: '#d4af37', sub: '#cbb98a', tagBg: '#2a241c', tagText: '#e8d5b5', name: '轻奢金' },
  wedding: { bg: '#fff5f7', accent: '#b83280', sub: '#9d4e6c', tagBg: '#ffe4ec', tagText: '#9d174d', name: '婚礼粉' }
};

Page({
  data: {
    theme: 'simple',
    themes: [
      { id: 'simple', name: '简约白' },
      { id: 'luxury', name: '轻奢金' },
      { id: 'wedding', name: '婚礼粉' }
    ],
    bookingUrl: '',
    canvasW: 300,
    canvasH: 520,
    poster: null
  },

  onLoad() {
    this.loadPoster('simple');
  },

  onShareAppMessage() {
    const p = this.data.poster || {};
    return {
      title: `${p.muaName || '化妆师'}的预约入口`,
      path: `/pages/workbench/index`,
      imageUrl: this._tempPath || ''
    };
  },

  switchTheme(e) {
    const id = e.currentTarget.dataset.id;
    this.setData({ theme: id });
    this.loadPoster(id);
  },

  loadPoster(theme) {
    wx.showLoading({ title: '生成海报' });
    api.generatePoster(api.getMuaId(), theme)
      .then((data) => {
        this.setData({
          poster: data,
          bookingUrl: data.bookingUrl,
          themes: data.themes || this.data.themes
        });
        return this.drawPoster(data, theme);
      })
      .catch((e) => wx.showToast({ title: e.message || '生成失败', icon: 'none' }))
      .finally(() => wx.hideLoading());
  },

  async drawPoster(data, themeId) {
    const theme = THEMES[themeId] || THEMES.simple;
    const query = wx.createSelectorQuery();
    const canvas = await new Promise((resolve) => {
      query.select('#posterCanvas')
        .fields({ node: true, size: true })
        .exec((res) => resolve(res[0]));
    });
    if (!canvas || !canvas.node) return;

    const canvasNode = canvas.node;
    const ctx = canvasNode.getContext('2d');
    const dpr = wx.getSystemInfoSync().pixelRatio || 2;
    const w = this.data.canvasW;
    const h = this.data.canvasH;
    canvasNode.width = w * dpr;
    canvasNode.height = h * dpr;
    ctx.scale(dpr, dpr);

    // background
    ctx.fillStyle = theme.bg;
    roundRect(ctx, 0, 0, w, h, 16);
    ctx.fill();

    // cover
    const cover = await loadImage(canvasNode, data.coverUrl);
    if (cover) {
      ctx.save();
      roundRect(ctx, 16, 16, w - 32, 180, 12);
      ctx.clip();
      ctx.drawImage(cover, 16, 16, w - 32, 180);
      ctx.restore();
    }

    // avatar
    const avatar = await loadImage(canvasNode, data.avatarUrl);
    if (avatar) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(48, 220, 28, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(avatar, 20, 192, 56, 56);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(48, 220, 28, 0, Math.PI * 2);
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.fillStyle = theme.accent;
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(data.muaName || '', 88, 214);
    ctx.fillStyle = theme.sub;
    ctx.font = '12px sans-serif';
    ctx.fillText(`⭐ ${data.rating || 4.9} · ${data.yearsExp || 5}年经验`, 88, 234);

    // tags
    let tx = 16;
    let ty = 265;
    ctx.font = '11px sans-serif';
    (data.tags || []).slice(0, 6).forEach((tag) => {
      const tw = ctx.measureText(tag).width + 16;
      if (tx + tw > w - 16) {
        tx = 16;
        ty += 26;
      }
      ctx.fillStyle = theme.tagBg;
      roundRect(ctx, tx, ty, tw, 22, 11);
      ctx.fill();
      ctx.fillStyle = theme.tagText;
      ctx.fillText(tag, tx + 8, ty + 15);
      tx += tw + 6;
    });

    // qr
    const qrSrc = 'data:image/png;base64,' + data.qrcodeBase64;
    const qr = await loadImage(canvasNode, qrSrc);
    const qrSize = 120;
    const qx = (w - qrSize) / 2;
    const qy = 330;
    if (qr) {
      ctx.drawImage(qr, qx, qy, qrSize, qrSize);
    }
    ctx.fillStyle = theme.accent;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(data.guideText || '长按识别 · 立即预约', w / 2, qy + qrSize + 22);

    ctx.fillStyle = theme.sub;
    ctx.font = '11px sans-serif';
    ctx.fillText(`${data.platformName || '美匠预约'} · 已服务 ${data.serviceCount || 0}+ 位顾客`, w / 2, h - 24);
    ctx.textAlign = 'left';

    // export temp for share
    const temp = await new Promise((resolve, reject) => {
      wx.canvasToTempFilePath({
        canvas: canvasNode,
        success: (res) => resolve(res.tempFilePath),
        fail: reject
      });
    });
    this._tempPath = temp;
  },

  saveAlbum() {
    if (!this._tempPath) {
      wx.showToast({ title: '海报未就绪', icon: 'none' });
      return;
    }
    wx.saveImageToPhotosAlbum({
      filePath: this._tempPath,
      success: () => wx.showToast({ title: '已保存相册', icon: 'success' }),
      fail: () => {
        wx.authorize({
          scope: 'scope.writePhotosAlbum',
          complete: () => {
            wx.saveImageToPhotosAlbum({
              filePath: this._tempPath,
              success: () => wx.showToast({ title: '已保存相册', icon: 'success' }),
              fail: () => wx.showToast({ title: '请授权相册权限', icon: 'none' })
            });
          }
        });
      }
    });
  }
});

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImage(canvas, src) {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    // remote images need getImageInfo first for local path
    if (/^https?:\/\//.test(src)) {
      wx.getImageInfo({
        src,
        success: (info) => {
          const img = canvas.createImage();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = info.path;
        },
        fail: () => resolve(null)
      });
      return;
    }
    const img = canvas.createImage();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
