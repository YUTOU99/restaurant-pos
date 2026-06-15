/**
 * API 请求客户端
 */
const API = {
  base: '', // Same origin

  async get(path) {
    const r = await fetch(`${this.base}${path}`);
    const d = await r.json();
    if (d.code !== 0) throw new Error(d.message || '请求失败');
    return d.data;
  },

  async post(path, body) {
    const r = await fetch(`${this.base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const d = await r.json();
    if (d.code !== 0) throw new Error(d.message || '请求失败');
    return d.data || { message: d.message };
  },

  async put(path, body) {
    const r = await fetch(`${this.base}${path}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const d = await r.json();
    if (d.code !== 0) throw new Error(d.message || '请求失败');
    return d.data || { message: d.message };
  },

  async del(path) {
    const r = await fetch(`${this.base}${path}`, { method: 'DELETE' });
    const d = await r.json();
    if (d.code !== 0) throw new Error(d.message || '请求失败');
    return d.data || { message: d.message };
  },

  // 桌台
  getTables() { return this.get('/api/tables'); },
  addTable(data) { return this.post('/api/tables', data); },
  updateTable(id, data) { return this.put(`/api/tables/${id}`, data); },
  deleteTable(id) { return this.del(`/api/tables/${id}`); },

  // 分类
  getCategories() { return this.get('/api/categories'); },
  addCategory(data) { return this.post('/api/categories', data); },
  updateCategory(id, data) { return this.put(`/api/categories/${id}`, data); },
  deleteCategory(id) { return this.del(`/api/categories/${id}`); },

  // 菜品
  getMenu(params) { return this.get(`/api/menu${params ? '?' + new URLSearchParams(params) : ''}`); },
  addMenuItem(data) { return this.post('/api/menu', data); },
  updateMenuItem(id, data) { return this.put(`/api/menu/${id}`, data); },
  deleteMenuItem(id) { return this.del(`/api/menu/${id}`); },

  // 订单
  getOrders(params) { return this.get(`/api/orders${params ? '?' + new URLSearchParams(params) : ''}`); },
  getOrder(id) { return this.get(`/api/orders/${id}`); },
  createOrder(data) { return this.post('/api/orders', data); },
  addOrderItems(id, data) { return this.post(`/api/orders/${id}/items`, data); },
  updateOrderItem(orderId, itemId, data) { return this.put(`/api/orders/${orderId}/items/${itemId}`, data); },
  deleteOrderItem(orderId, itemId) { return this.del(`/api/orders/${orderId}/items/${itemId}`); },
  setDiscount(id, data) { return this.put(`/api/orders/${id}/discount`, data); },
  payOrder(id, data) { return this.post(`/api/orders/${id}/pay`, data); },
  cancelOrder(id) { return this.put(`/api/orders/${id}/cancel`); },

  // 食材
  getIngredients() { return this.get('/api/ingredients'); },
  addIngredient(data) { return this.post('/api/ingredients', data); },
  updateIngredient(id, data) { return this.put(`/api/ingredients/${id}`, data); },
  deleteIngredient(id) { return this.del(`/api/ingredients/${id}`); },
  linkMenuIngredient(data) { return this.post('/api/ingredients/link-menu', data); },

  // 库存
  inventoryIn(data) { return this.post('/api/inventory/in', data); },
  getInventoryIn(params) { return this.get(`/api/inventory/in${params ? '?' + new URLSearchParams(params) : ''}`); },
  getInventoryOut(params) { return this.get(`/api/inventory/out${params ? '?' + new URLSearchParams(params) : ''}`); },

  // 报表
  getDashboard() { return this.get('/api/reports/dashboard'); },
  getDailyReports(params) { return this.get(`/api/reports/daily${params ? '?' + new URLSearchParams(params) : ''}`); },
  getMonthlyReports(params) { return this.get(`/api/reports/monthly${params ? '?' + new URLSearchParams(params) : ''}`); },
  getSales(params) { return this.get(`/api/reports/sales${params ? '?' + new URLSearchParams(params) : ''}`); },
};
