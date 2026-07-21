const config = require('../config');

function request(url, method = 'GET', data = {}) {
  const app = getApp();
  const baseUrl = (app && app.globalData && app.globalData.baseUrl) || config.baseUrl;
  return new Promise((resolve, reject) => {
    wx.request({
      url: baseUrl + url,
      method,
      data,
      header: { 'content-type': 'application/json' },
      success(res) {
        const body = res.data;
        if (res.statusCode >= 200 && res.statusCode < 300 && body && body.code === 0) {
          resolve(body.data);
        } else {
          reject(new Error((body && body.msg) || '请求失败'));
        }
      },
      fail(err) {
        reject(err);
      }
    });
  });
}

function todayStr() {
  const d = new Date();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function getMuaId() {
  const app = getApp();
  return (app && app.globalData && app.globalData.muaId) || config.muaId;
}

module.exports = {
  request,
  todayStr,
  getMuaId,
  getWorkbenchToday(muaId, date) {
    return request(`/api/mua/workbench/today?mua_id=${muaId}&date=${date}`, 'GET');
  },
  getPackingToday(muaId, date) {
    return request(`/api/mua/packing/today?mua_id=${muaId}&date=${date}`, 'GET');
  },
  confirmPacking(payload) {
    return request('/api/mua/packing/confirm', 'POST', payload);
  },
  reportMissing(payload) {
    return request('/api/mua/packing/missing', 'POST', payload);
  },
  listBoxes(muaId) {
    return request(`/api/mua/box/list?mua_id=${muaId}`, 'GET');
  },
  createBox(payload) {
    return request('/api/mua/box/create', 'POST', payload);
  },
  bindBox(payload) {
    return request('/api/mua/box/bind_nfc', 'POST', payload);
  },
  deleteBox(muaId, boxId) {
    return request(`/api/mua/box/delete?mua_id=${muaId}&box_id=${boxId}`, 'POST');
  },
  verifyBox(payload) {
    return request('/api/mua/box/verify', 'POST', payload);
  },
  generatePoster(muaId, theme) {
    return request(`/api/mua/poster/generate?mua_id=${muaId}&theme=${theme || 'simple'}`, 'GET');
  },
  getNewOrders(muaId) {
    return request(`/api/mua/orders/new?mua_id=${muaId}`, 'GET');
  },
  markOrdersRead(muaId, orderId) {
    const q = orderId ? `&order_id=${orderId}` : '';
    return request(`/api/mua/orders/read?mua_id=${muaId}${q}`, 'POST');
  },
  wsUrl(muaId) {
    const app = getApp();
    const base = (app && app.globalData && app.globalData.baseUrl) || config.baseUrl;
    return base.replace(/^http/, 'ws') + `/ws/mua?mua_id=${muaId}`;
  },
  getScheduleOverview(muaId, viewType, targetDate, refresh) {
    let q = `/api/mua/schedule/overview?mua_id=${muaId}&view_type=${viewType || 'week'}`;
    if (targetDate) q += `&target_date=${targetDate}`;
    if (refresh) q += '&refresh=true';
    return request(q, 'GET');
  },
  lockSlot(payload) {
    return request('/api/mua/schedule/lock_slot', 'POST', payload);
  },
  setRestDay(payload) {
    return request('/api/mua/schedule/rest_day', 'POST', payload);
  },
  getScheduleSettings(muaId) {
    return request(`/api/mua/schedule/settings?mua_id=${muaId}`, 'GET');
  },
  updateScheduleSettings(payload) {
    return request('/api/mua/schedule/settings', 'POST', payload);
  }
};
