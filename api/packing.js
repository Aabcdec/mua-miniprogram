const config = require('../config');

const AUTH_TOKEN_KEY = 'auth_token';

function getToken() {
  try {
    const app = getApp();
    if (app && app.globalData && app.globalData.token) {
      return app.globalData.token;
    }
  } catch (e) {
    // getApp may fail during module init
  }
  return wx.getStorageSync(AUTH_TOKEN_KEY) || '';
}

function request(url, method = 'GET', data = {}) {
  const app = getApp();
  const baseUrl = (app && app.globalData && app.globalData.baseUrl) || config.baseUrl;
  const token = getToken();
  const header = { 'content-type': 'application/json' };
  if (token) {
    header['X-Auth-Token'] = token;
  }
  return new Promise((resolve, reject) => {
    wx.request({
      url: baseUrl + url,
      method,
      data,
      header,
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

function getTeamId() {
  const app = getApp();
  return (app && app.globalData && app.globalData.teamId) || config.teamId;
}

function getRole() {
  const app = getApp();
  return (app && app.globalData && app.globalData.role) || '';
}

function isBoss() {
  return getRole() === 'boss';
}

function isAssistant() {
  return getRole() === 'assistant';
}

module.exports = {
  request,
  todayStr,
  getMuaId,
  getTeamId,
  getRole,
  isBoss,
  isAssistant,
  getToken,
  login(loginCode) {
    return request('/api/auth/login', 'POST', { loginCode: loginCode || config.loginCode });
  },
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
  },
  teamOverview(teamId, date) {
    const d = date || todayStr();
    return request(`/api/mua/team/${teamId}/overview?date=${d}`, 'GET');
  },
  teamHeatmap(teamId, startDate) {
    const s = startDate || todayStr();
    return request(`/api/mua/team/${teamId}/heatmap?startDate=${s}`, 'GET');
  },
  teamDetail(teamId) {
    return request(`/api/mua/team/${teamId}`, 'GET');
  },
  swapRest(teamId, fromMuaId, toMuaId, date) {
    return request(`/api/mua/team/${teamId}/swap_rest`, 'POST', {
      fromMuaId,
      toMuaId,
      date
    });
  },
  completeOrder(orderId) {
    return request('/api/mua/order/complete', 'POST', { orderId });
  },
  getOrderDetail(orderId) {
    return request(`/api/mua/order/detail?order_id=${orderId}`, 'GET');
  },
  complaints(muaId) {
    const q = muaId ? `?muaId=${muaId}` : '';
    return request(`/api/mua/evaluation/complaints${q}`, 'GET');
  },
  pendingPortfolio(muaId) {
    const q = muaId ? `?muaId=${muaId}` : '';
    return request(`/api/mua/portfolio/pending${q}`, 'GET');
  },
  reviewPortfolio(id, approve) {
    return request('/api/mua/portfolio/review', 'POST', { id, approve });
  },
  appealEvaluation(evalId, note) {
    return request('/api/mua/evaluation/appeal', 'POST', { evalId, note });
  },
  wallet(userId) {
    const q = userId ? `?userId=${userId}` : '';
    return request(`/api/mua/wallet${q}`, 'GET');
  },
  bindCard(realName, bankCardNo) {
    return request('/api/mua/wallet/bind', 'POST', { realName, bankCardNo });
  },
  withdraw(amount) {
    return request('/api/mua/wallet/withdraw', 'POST', { amount });
  },
  withdrawList(teamId) {
    return request(`/api/mua/wallet/withdraw/list?teamId=${teamId}`, 'GET');
  },
  reviewWithdraw(reqId, approve) {
    return request('/api/mua/wallet/withdraw/review', 'POST', { reqId, approve });
  },
  settle(orderId) {
    return request('/api/mua/wallet/settle', 'POST', { orderId });
  },
  acceptOrder(orderId) {
    return request('/api/mua/order/accept', 'POST', { orderId });
  },
  rejectOrder(orderId, reason) {
    return request('/api/mua/order/reject', 'POST', { orderId, reason });
  },
  grabOrder(orderId) {
    return request('/api/mua/order/grab', 'POST', { orderId });
  },
  assignOrder(orderId, muaId) {
    return request('/api/mua/order/assign', 'POST', { orderId, muaId });
  },
  markInService(orderId) {
    return request('/api/mua/order/in_service', 'POST', { orderId });
  },
  updateAssignStrategy(teamId, assignStrategy) {
    return request(`/api/mua/team/${teamId}/assign_strategy`, 'POST', { assignStrategy });
  },
  pendingPool(teamId) {
    return request(`/api/mua/team/${teamId}/pending_pool`, 'GET');
  },
  assignMonitor(teamId, date) {
    const d = date || todayStr();
    return request(`/api/mua/team/${teamId}/assign_monitor?date=${d}`, 'GET');
  },
  complaintTickets(muaId) {
    const q = muaId ? `?muaId=${muaId}` : '';
    return request(`/api/mua/complaint/tickets${q}`, 'GET');
  },
  resolveComplaint(ticketId, status, note) {
    return request('/api/mua/complaint/resolve', 'POST', { ticketId, status, note });
  }
};
