/**
 * API 请求工具模块
 * 封装所有后台接口调用
 */

const app = getApp();

/**
 * 基础请求
 */
function request(url, method = 'GET', data = {}) {
  return app.request(url, method, data);
}

// ==================== 桌台 API ====================

/** 获取所有桌台列表（含状态、当前订单） */
function getTables() {
  return request('/tables');
}

/** 新增桌台 */
function addTable(name, capacity = 4) {
  return request('/tables', 'POST', { name, capacity });
}

/** 修改桌台 */
function updateTable(id, data) {
  return request(`/tables/${id}`, 'PUT', data);
}

/** 删除桌台 */
function deleteTable(id) {
  return request(`/tables/${id}`, 'DELETE');
}

/** 更新桌台状态 */
function updateTableStatus(id, status) {
  return request(`/tables/${id}/status`, 'PUT', { status });
}

// ==================== 分类 API ====================

/** 获取全部分类 */
function getCategories() {
  return request('/categories');
}

/** 新增分类 */
function addCategory(name) {
  return request('/categories', 'POST', { name });
}

/** 修改分类 */
function updateCategory(id, data) {
  return request(`/categories/${id}`, 'PUT', data);
}

/** 删除分类 */
function deleteCategory(id) {
  return request(`/categories/${id}`, 'DELETE');
}

// ==================== 菜品 API ====================

/** 获取菜品列表 */
function getMenuItems(params = {}) {
  return request('/menu', 'GET', params);
}

/** 获取单个菜品详情 */
function getMenuItem(id) {
  return request(`/menu/${id}`);
}

/** 新增菜品 */
function addMenuItem(data) {
  return request('/menu', 'POST', data);
}

/** 修改菜品 */
function updateMenuItem(id, data) {
  return request(`/menu/${id}`, 'PUT', data);
}

/** 删除菜品 */
function deleteMenuItem(id) {
  return request(`/menu/${id}`, 'DELETE');
}

// ==================== 订单 API ====================

/** 获取订单列表 */
function getOrders(params = {}) {
  return request('/orders', 'GET', params);
}

/** 获取订单详情（含菜品明细、支付记录） */
function getOrderDetail(id) {
  return request(`/orders/${id}`);
}

/** 开台（创建空订单） */
function createOrder(table_id, people_count) {
  return request('/orders', 'POST', { table_id, people_count });
}

/** 订单添加菜品 */
function addOrderItems(orderId, items) {
  return request(`/orders/${orderId}/items`, 'POST', { items });
}

/** 修改订单菜品 */
function updateOrderItem(orderId, itemId, data) {
  return request(`/orders/${orderId}/items/${itemId}`, 'PUT', data);
}

/** 删除订单菜品 */
function deleteOrderItem(orderId, itemId) {
  return request(`/orders/${orderId}/items/${itemId}`, 'DELETE');
}

/** 整单折扣 */
function setOrderDiscount(orderId, discount) {
  return request(`/orders/${orderId}/discount`, 'PUT', { discount });
}

/** 支付买单 */
function payOrder(orderId, method, amount) {
  return request(`/orders/${orderId}/pay`, 'POST', { method, amount });
}

/** 取消订单 */
function cancelOrder(orderId) {
  return request(`/orders/${orderId}/cancel`, 'PUT');
}

// ==================== 食材 API ====================

/** 获取食材列表 */
function getIngredients() {
  return request('/ingredients');
}

/** 获取食材详情 */
function getIngredient(id) {
  return request(`/ingredients/${id}`);
}

/** 新增食材 */
function addIngredient(data) {
  return request('/ingredients', 'POST', data);
}

/** 修改食材 */
function updateIngredient(id, data) {
  return request(`/ingredients/${id}`, 'PUT', data);
}

/** 删除食材 */
function deleteIngredient(id) {
  return request(`/ingredients/${id}`, 'DELETE');
}

/** 食材关联菜品 */
function linkMenuIngredient(ingredientId, menuItemId, quantity) {
  return request(`/ingredients/${ingredientId}/link-menu`, 'POST', {
    menu_item_id: menuItemId,
    quantity_per_serving: quantity
  });
}

/** 删除关联 */
function unlinkMenuIngredient(linkId) {
  return request(`/ingredients/link-menu/${linkId}`, 'DELETE');
}

// ==================== 出入库 API ====================

/** 入库登记 */
function inventoryIn(data) {
  return request('/inventory/in', 'POST', data);
}

/** 查询入库记录 */
function getInventoryIn(params = {}) {
  return request('/inventory/in', 'GET', params);
}

/** 查询出库记录 */
function getInventoryOut(params = {}) {
  return request('/inventory/out', 'GET', params);
}

// ==================== 报表 API ====================

/** 每日报表 */
function getDailyReport(params = {}) {
  return request('/reports/daily', 'GET', params);
}

/** 每月报表 */
function getMonthlyReport(year) {
  return request('/reports/monthly', 'GET', { year });
}

/** 菜品销量排行 */
function getSalesRank(params = {}) {
  return request('/reports/sales', 'GET', params);
}

/** 食材消耗报表 */
function getIngredientUsage(params = {}) {
  return request('/reports/ingredient-usage', 'GET', params);
}

/** 仪表盘概览 */
function getDashboard() {
  return request('/reports/dashboard');
}

// ==================== 文件上传 ====================

/** 上传菜品图片 */
function uploadMenuImage(filePath) {
  return new Promise((resolve, reject) => {
    wx.uploadFile({
      url: app.globalData.baseUrl + '/upload/menu',
      filePath,
      name: 'file',
      success(res) {
        const data = JSON.parse(res.data);
        if (data.code === 0) resolve(data.data);
        else reject(data);
      },
      fail: reject
    });
  });
}

module.exports = {
  // 桌台
  getTables, addTable, updateTable, deleteTable, updateTableStatus,
  // 分类
  getCategories, addCategory, updateCategory, deleteCategory,
  // 菜品
  getMenuItems, getMenuItem, addMenuItem, updateMenuItem, deleteMenuItem,
  // 订单
  getOrders, getOrderDetail, createOrder, addOrderItems,
  updateOrderItem, deleteOrderItem, setOrderDiscount,
  payOrder, cancelOrder,
  // 食材
  getIngredients, getIngredient, addIngredient, updateIngredient, deleteIngredient,
  linkMenuIngredient, unlinkMenuIngredient,
  // 出入库
  inventoryIn, getInventoryIn, getInventoryOut,
  // 报表
  getDailyReport, getMonthlyReport, getSalesRank, getIngredientUsage, getDashboard,
  // 上传
  uploadMenuImage
};
