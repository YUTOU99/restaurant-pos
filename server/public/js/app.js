/**
 * 餐饮收银系统 - Web 前端主逻辑
 */

// ====== 全局状态 ======
let state = {
  currentOrder: null,   // 当前点菜订单
  currentTable: null,   // 当前选中桌台
};

// ====== 页面切换 ======
function switchPage(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`page-${page}`).classList.add('active');
  document.querySelector(`.nav-item[data-page="${page}"]`).classList.add('active');

  switch (page) {
    case 'tables': refreshTables(); break;
    case 'admin': renderAdminDashboard(); break;
  }
}

// ====== Toast 提示 ======
let toastTimer;

function showToast(msg, type = 'info') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.style.background = type === 'error' ? '#e74c3c' : type === 'success' ? '#27ae60' : '#333';
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
}

// ====== 格式化 ======
function fmtPrice(v) { return parseFloat(v || 0).toFixed(2); }

function fmtDate(d) {
  if (!d) return '-';
  return d.replace('T', ' ').substring(0, 16);
}

// ====== 1. 桌台总览 ======
async function refreshTables() {
  try {
    const [tables, dashboard] = await Promise.all([
      API.getTables(),
      API.getDashboard().catch(() => ({}))
    ]);

    // 统计
    const freeCount = tables.filter(t => t.status === 'free').length;
    const occupiedCount = tables.filter(t => t.status === 'occupied').length;
    document.getElementById('statsRow').innerHTML = `
      <div class="stat-card"><div class="num">${tables.length}</div><div class="label">总桌台</div></div>
      <div class="stat-card"><div class="num" style="color:var(--success)">${freeCount}</div><div class="label">空闲</div></div>
      <div class="stat-card"><div class="num" style="color:var(--danger)">${occupiedCount}</div><div class="label">占用</div></div>
      <div class="stat-card"><div class="num">¥${dashboard.today_revenue || '0.00'}</div><div class="label">今日营收</div></div>
    `;

    // 桌台网格
    const grid = document.getElementById('tableGrid');
    grid.innerHTML = tables.map(t => `
      <div class="table-card ${t.status}" onclick="onTableClick(${t.id}, '${t.status}')">
        <div class="table-name">${t.name}</div>
        <div class="table-cap">👥 ${t.capacity}人</div>
        <div class="table-status">${t.status === 'free' ? '空闲' : '占用'}</div>
      </div>
    `).join('');
  } catch (e) {
    showToast('加载桌台失败: ' + e.message, 'error');
  }
}

async function onTableClick(tableId, status) {
  if (status === 'free') {
    // 开台弹窗
    showModal(`
      <h3>开台 - ${document.querySelector(`[onclick*="${tableId}"]`)?.closest('.table-card')?.querySelector('.table-name')?.textContent || '桌台'}</h3>
      <div class="form-group"><label>就餐人数</label><input type="number" id="openPeople" value="2" min="1" max="20"/></div>
      <div class="btn-row">
        <button class="btn btn-outline" onclick="closeModal()">取消</button>
        <button class="btn btn-primary" onclick="doOpenTable(${tableId})">确认开台</button>
      </div>
    `);
  } else {
    // 查看占用桌台的订单
    const orders = await API.getOrders({ table_id: tableId, status: 'pending' }).catch(() => []);
    if (orders && orders.length > 0) {
      state.currentOrder = orders[0];
      loadOrderPage(orders[0]);
    } else {
      showToast('该桌台暂无订单', 'error');
    }
  }
}

async function doOpenTable(tableId) {
  const people = document.getElementById('openPeople')?.value || 2;
  try {
    const result = await API.createOrder({ table_id: tableId, people_count: parseInt(people) });
    closeModal();
    showToast('✅ 开台成功', 'success');
    refreshTables();
    // 进入点菜页面
    state.currentOrder = { id: result.id, table_id: tableId };
    switchPage('order');
    loadOrderPage(state.currentOrder);
  } catch (e) {
    showToast('开台失败: ' + e.message, 'error');
  }
}

// ====== 2. 点菜 ======
async function loadOrderPage(order) {
  const container = document.getElementById('orderContainer');
  if (!order || !order.id) {
    container.innerHTML = `<div class="order-empty"><p>👆 请先在 <a href="#" onclick="switchPage('tables')">桌台总览</a> 中点击空闲桌台开台</p></div>`;
    return;
  }

  // 获取订单详情
  const detail = order.items ? order : await API.getOrder(order.id);
  state.currentOrder = detail;

  const tableName = detail.table_name || `桌台${detail.table_id}`;
  document.getElementById('orderTableInfo').textContent = `${tableName} | ${detail.people_count || 1}人`;

  // 获取分类和菜品
  const [categories, menuItems] = await Promise.all([
    API.getCategories(),
    API.getMenu({ status: 'on' })
  ]);

  let selectedCat = categories[0];
  const filteredItems = menuItems.filter(m => m.category_id === selectedCat?.id);

  container.innerHTML = `
    <div class="order-categories" id="orderCategories">
      ${categories.map(c => `
        <div class="cat-item ${c.id === selectedCat?.id ? 'active' : ''}"
             onclick="selectCategory(${c.id})">${c.name}</div>
      `).join('')}
    </div>
    <div class="order-items" id="orderItems">
      ${filteredItems.map(m => {
        const sel = (detail.items || []).find(i => i.menu_item_id === m.id);
        const qty = sel ? sel.quantity : 0;
        return `<div class="menu-card" onclick="addToOrder(${m.id}, '${m.name}', ${m.price})">
          <div class="menu-name">${m.name} ${qty > 0 ? `<span class="menu-badge">${qty}</span>` : ''}</div>
          <div class="menu-price">¥${fmtPrice(m.price)}</div>
        </div>`;
      }).join('')}
    </div>
    <div class="order-sidebar" id="orderSidebar">
      <div class="order-sidebar-header">🛒 已选菜品</div>
      <div class="order-sidebar-list" id="orderSelectedList"></div>
      <div class="order-sidebar-footer">
        <div class="total-row"><span>合计</span><span class="price" id="orderTotalPrice">¥0.00</span></div>
        <button class="btn btn-primary" onclick="submitOrder()">确认下单</button>
      </div>
    </div>
  `;

  updateOrderSidebar();
}

function selectCategory(catId) {
  document.querySelectorAll('.cat-item').forEach(c => c.classList.remove('active'));
  document.querySelector(`.cat-item[onclick*="${catId}"]`)?.classList.add('active');
  // Re-render items
  const items = document.getElementById('orderItems');
  const detail = state.currentOrder;
  API.getMenu({ category_id: catId, status: 'on' }).then(menuItems => {
    items.innerHTML = menuItems.map(m => {
      const sel = (detail?.items || []).find(i => i.menu_item_id === m.id);
      const qty = sel ? sel.quantity : 0;
      return `<div class="menu-card" onclick="addToOrder(${m.id}, '${m.name}', ${m.price})">
        <div class="menu-name">${m.name} ${qty > 0 ? `<span class="menu-badge">${qty}</span>` : ''}</div>
        <div class="menu-price">¥${fmtPrice(m.price)}</div>
      </div>`;
    }).join('');
  });
}

async function addToOrder(menuItemId, name, price) {
  if (!state.currentOrder?.id) return;
  // Optimistic UI update - add to local items list
  let items = state.currentOrder.items || [];
  const existing = items.find(i => i.menu_item_id === menuItemId && !i.is_gift);
  if (existing) {
    existing.quantity++;
    existing.subtotal = parseFloat((existing.unit_price * existing.quantity).toFixed(2));
  } else {
    items.push({
      menu_item_id: menuItemId,
      item_name: name,
      unit_price: price,
      quantity: 1,
      subtotal: price,
      is_gift: 0,
      item_discount: 1.0
    });
  }
  updateOrderSidebar();
  showToast(`✅ 已添加「${name}」`, 'success');
}

function updateOrderSidebar() {
  const list = document.getElementById('orderSelectedList');
  if (!list) return;
  const items = state.currentOrder?.items || [];
  const total = items.filter(i => !i.is_gift).reduce((s, i) => s + parseFloat(i.subtotal || 0), 0);

  list.innerHTML = items.map((item, idx) => `
    <div class="order-selected-item">
      <span class="name">${item.is_gift ? '🎁 ' : ''}${item.item_name || item.item_name_debug || '菜品'}</span>
      <span style="color:var(--primary);font-weight:600;margin:0 8px;">¥${fmtPrice(item.subtotal)}</span>
      <div class="qty-ctrl">
        <button onclick="adjustQty(${idx}, -1)">−</button>
        <span>${item.quantity}</span>
        <button onclick="adjustQty(${idx}, 1)">+</button>
      </div>
    </div>
  `).join('');
  document.getElementById('orderTotalPrice').textContent = `¥${fmtPrice(total)}`;
}

function adjustQty(idx, delta) {
  const items = state.currentOrder.items || [];
  if (idx < 0 || idx >= items.length) return;
  items[idx].quantity += delta;
  if (items[idx].quantity <= 0) {
    items.splice(idx, 1);
  } else {
    items[idx].subtotal = parseFloat((items[idx].unit_price * items[idx].quantity).toFixed(2));
  }
  updateOrderSidebar();
}

async function submitOrder() {
  const items = state.currentOrder.items || [];
  if (items.length === 0) { showToast('请先选择菜品', 'error'); return; }

  try {
    // Send only new items that don't have an id (local items vs server items)
    const newItems = items.filter(i => !i.menu_item_id || !i.id).map(i => ({
      menu_item_id: i.menu_item_id,
      quantity: i.quantity
    }));

    // For existing items, update quantities
    const existingItems = items.filter(i => i.id);
    for (const item of existingItems) {
      await API.updateOrderItem(state.currentOrder.id, item.id, { quantity: item.quantity });
    }

    if (newItems.length > 0) {
      await API.addOrderItems(state.currentOrder.id, { items: newItems });
    }

    showToast('✅ 下单成功', 'success');
    state.currentOrder = await API.getOrder(state.currentOrder.id);
    refreshTables();
    // Stay on order page but show success
  } catch (e) {
    showToast('下单失败: ' + e.message, 'error');
  }
}

// ====== 弹窗 ======
function showModal(html) {
  const existing = document.querySelector('.modal-overlay');
  if (existing) existing.remove();
  const div = document.createElement('div');
  div.className = 'modal-overlay';
  div.innerHTML = `<div class="modal-box">${html}</div>`;
  div.addEventListener('click', (e) => { if (e.target === div) closeModal(); });
  document.body.appendChild(div);
}

function closeModal() {
  document.querySelector('.modal-overlay')?.remove();
}

// ====== 3. 买单 ======
// Called when clicking a table card for occupied tables
async function loadCheckout(orderId) {
  try {
    const order = await API.getOrder(orderId);
    renderCheckout(order);
  } catch (e) {
    showToast('加载订单失败: ' + e.message, 'error');
  }
}

function renderCheckout(order) {
  switchPage('checkout');
  const container = document.getElementById('checkoutContainer');
  const items = order.items || [];
  const totalAmount = items.filter(i => !i.is_gift).reduce((s, i) => s + parseFloat(i.subtotal || 0), 0);
  const discount = order.discount || 1.0;
  const discountAmount = parseFloat((totalAmount * (1 - discount)).toFixed(2));
  const finalAmount = parseFloat((totalAmount * discount).toFixed(2));

  container.innerHTML = `
    <div class="checkout-card">
      <h3>${order.table_name || '桌台' + order.table_id} · 订单 ${order.order_no}</h3>
      ${items.map(i => `
        <div class="checkout-item">
          <span class="name">${i.is_gift ? '🎁 ' : ''}${i.item_name}</span>
          <span class="qty">×${i.quantity}</span>
          <span class="price">¥${fmtPrice(i.subtotal)}</span>
          <div class="actions">
            <button class="btn btn-xs btn-outline" onclick="checkoutDeleteItem(${order.id}, ${i.id})">删除</button>
            <button class="btn btn-xs btn-warning" onclick="checkoutGiftItem(${order.id}, ${i.id})">赠送</button>
            <button class="btn btn-xs btn-outline" onclick="checkoutItemDiscount(${order.id}, ${i.id})">打折</button>
          </div>
        </div>
      `).join('')}

      <div style="margin-top:16px;padding-top:12px;border-top:1px solid var(--border);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span>整单折扣</span>
          <span>
            ${discount < 1 ? `<span style="color:var(--warning);font-weight:600;">${(discount * 100).toFixed(0)}折</span>` : '无折扣'}
            <button class="btn btn-xs btn-outline" onclick="checkoutSetDiscount(${order.id})" style="margin-left:8px;">设置</button>
          </span>
        </div>
      </div>

      <div class="checkout-total">
        ${discount < 1 ? `<span class="orig">¥${fmtPrice(totalAmount)}</span>` : ''}
        <span>合计: <span class="final">¥${fmtPrice(finalAmount)}</span></span>
      </div>

      <div class="pay-options">
        <button class="btn btn-success" onclick="doPay(${order.id}, 'cash')">💵 现金支付</button>
        <button class="btn" style="background:#07c160;color:#fff;" onclick="doPay(${order.id}, 'wechat')">💚 微信支付</button>
        <button class="btn" style="background:#1677ff;color:#fff;" onclick="doPay(${order.id}, 'alipay')">💙 支付宝</button>
        <button class="btn btn-outline" onclick="API.cancelOrder(${order.id}).then(()=>{showToast('订单已取消','success');switchPage('tables')})">取消订单</button>
      </div>
    </div>
  `;
}

async function checkoutDeleteItem(orderId, itemId) {
  if (!confirm('确定删除此菜品？')) return;
  try {
    await API.deleteOrderItem(orderId, itemId);
    const order = await API.getOrder(orderId);
    renderCheckout(order);
    showToast('菜品已删除', 'success');
  } catch (e) { showToast(e.message, 'error'); }
}

async function checkoutGiftItem(orderId, itemId) {
  try {
    await API.updateOrderItem(orderId, itemId, { is_gift: 1 });
    const order = await API.getOrder(orderId);
    renderCheckout(order);
    showToast('已标记为赠送', 'success');
  } catch (e) { showToast(e.message, 'error'); }
}

function checkoutItemDiscount(orderId, itemId) {
  showModal(`
    <h3>单品打折</h3>
    <div class="form-group"><label>折扣率 (0.5-1.0)</label>
      <input type="number" id="itemDiscountRate" value="0.8" min="0.5" max="1" step="0.05"/></div>
    <div class="btn-row">
      <button class="btn btn-outline" onclick="closeModal()">取消</button>
      <button class="btn btn-primary" onclick="doItemDiscount(${orderId}, ${itemId})">确认</button>
    </div>
  `);
}

async function doItemDiscount(orderId, itemId) {
  const rate = parseFloat(document.getElementById('itemDiscountRate').value);
  if (rate < 0.01 || rate > 1) { showToast('折扣率无效', 'error'); return; }
  closeModal();
  try {
    await API.updateOrderItem(orderId, itemId, { item_discount: rate, quantity: null, is_gift: null });
    const order = await API.getOrder(orderId);
    renderCheckout(order);
    showToast('单品打折成功', 'success');
  } catch (e) { showToast(e.message, 'error'); }
}

function checkoutSetDiscount(orderId) {
  showModal(`
    <h3>整单折扣</h3>
    <div class="form-group"><label>折扣率 (0.01-1.00)</label>
      <input type="number" id="orderDiscountRate" value="0.85" min="0.01" max="1" step="0.05"/></div>
    <div class="btn-row">
      <button class="btn btn-outline" onclick="closeModal()">取消</button>
      <button class="btn btn-primary" onclick="doOrderDiscount(${orderId})">确认</button>
    </div>
  `);
}

async function doOrderDiscount(orderId) {
  const rate = parseFloat(document.getElementById('orderDiscountRate').value);
  if (rate < 0.01 || rate > 1) { showToast('折扣率无效', 'error'); return; }
  closeModal();
  try {
    await API.setDiscount(orderId, { discount: rate });
    const order = await API.getOrder(orderId);
    renderCheckout(order);
    showToast('整单折扣成功', 'success');
  } catch (e) { showToast(e.message, 'error'); }
}

async function doPay(orderId, method) {
  if (!confirm(`确定使用 ${method === 'cash' ? '现金' : method === 'wechat' ? '微信' : '支付宝'} 支付吗？`)) return;
  try {
    await API.payOrder(orderId, { method });
    showToast('✅ 支付成功！', 'success');
    refreshTables();
    // Show success page
    document.getElementById('checkoutContainer').innerHTML = `
      <div style="text-align:center;padding:80px 20px;">
        <div style="font-size:64px;margin-bottom:16px;">✅</div>
        <h2 style="color:var(--success);margin-bottom:8px;">支付成功</h2>
        <p style="color:var(--text-light);margin-bottom:24px;">订单已完结，桌台已释放</p>
        <button class="btn btn-primary" onclick="switchPage('tables')">返回桌台总览</button>
      </div>
    `;
  } catch (e) {
    showToast('支付失败: ' + e.message, 'error');
  }
}

// ====== On table click for occupied tables ======
// Override the onTableClick behavior for occupied tables
const originalOnTableClick = onTableClick;
onTableClick = async function(tableId, status) {
  if (status === 'free') {
    return originalOnTableClick(tableId, status);
  }
  // Load the active order for checking out
  const orders = await API.getOrders({ table_id: tableId, status: 'pending' }).catch(() => []);
  if (orders && orders.length > 0) {
    renderCheckout(orders[0]);
  } else {
    showToast('该桌台暂无订单', 'error');
  }
};

// ====== 4. 后台管理 ======
let adminState = {};

function switchAdmin(page) {
  document.querySelectorAll('.admin-nav-item').forEach(n => n.classList.remove('active'));
  document.querySelector(`.admin-nav-item[data-admin="${page}"]`).classList.add('active');

  switch (page) {
    case 'dashboard': renderAdminDashboard(); break;
    case 'tables': renderAdminTables(); break;
    case 'categories': renderAdminCategories(); break;
    case 'menu': renderAdminMenu(); break;
    case 'inventory': renderAdminInventory(); break;
    case 'reports': renderAdminReports(); break;
  }
}

async function renderAdminDashboard() {
  try {
    const d = await API.getDashboard();
    document.getElementById('adminContent').innerHTML = `
      <div class="admin-card">
        <h3>📊 经营概览</h3>
        <div class="stats-row" style="margin-top:16px;">
          <div class="stat-card"><div class="num" style="color:var(--success)">¥${d.today_revenue}</div><div class="label">今日营收</div></div>
          <div class="stat-card"><div class="num">${d.today_orders}</div><div class="label">今日订单</div></div>
          <div class="stat-card"><div class="num" style="color:var(--warning)">${d.pending_orders}</div><div class="label">待支付</div></div>
          <div class="stat-card"><div class="num" style="color:var(--danger)">${d.occupied_tables}</div><div class="label">占用桌台</div></div>
        </div>
        ${d.top_sales && d.top_sales.length > 0 ? `
        <h3 style="margin-top:24px;">🏆 今日热销 Top 5</h3>
        <table class="data-table">
          <tr><th>#</th><th>菜品</th><th>销量</th></tr>
          ${d.top_sales.map((s, i) => `<tr><td>${i+1}</td><td>${s.item_name}</td><td>${s.qty}</td></tr>`).join('')}
        </table>` : ''}
      </div>
    `;
  } catch (e) { document.getElementById('adminContent').innerHTML = `<div class="admin-card">加载失败: ${e.message}</div>`; }
}

async function renderAdminTables() {
  const tables = await API.getTables();
  document.getElementById('adminContent').innerHTML = `
    <div class="admin-card"><div class="admin-card-header"><h3>🪑 桌台列表</h3><button class="btn btn-sm btn-primary" onclick="adminAddTable()">+ 新增</button></div>
    <table class="data-table">
      <tr><th>名称</th><th>容纳</th><th>状态</th><th>操作</th></tr>
      ${tables.map(t => `<tr>
        <td>${t.name}</td><td>${t.capacity}人</td>
        <td><span style="color:${t.status === 'free' ? 'var(--success)' : 'var(--danger)'}">${t.status === 'free' ? '空闲' : '占用'}</span></td>
        <td><button class="btn btn-xs btn-outline" onclick="adminEditTable(${t.id},'${t.name}',${t.capacity})">编辑</button>
            <button class="btn btn-xs btn-danger" onclick="adminDeleteTable(${t.id})">删除</button></td>
      </tr>`).join('')}
    </table></div>
  `;
}

function adminAddTable() {
  showModal(`<h3>新增桌台</h3><div class="form-group"><label>名称</label><input id="aTableName" placeholder="如: 大厅1号"/></div>
    <div class="form-group"><label>容纳人数</label><input type="number" id="aTableCap" value="4"/></div>
    <div class="btn-row"><button class="btn btn-outline" onclick="closeModal()">取消</button>
    <button class="btn btn-primary" onclick="doAdminAddTable()">保存</button></div>`);
}
async function doAdminAddTable() {
  try {
    const name = document.getElementById('aTableName').value;
    const cap = parseInt(document.getElementById('aTableCap').value);
    await API.addTable({ name, capacity: cap });
    closeModal(); showToast('新增成功', 'success'); renderAdminTables();
  } catch (e) { showToast(e.message, 'error'); }
}

function adminEditTable(id, name, cap) {
  showModal(`<h3>编辑桌台</h3><div class="form-group"><label>名称</label><input id="aTableName" value="${name}"/></div>
    <div class="form-group"><label>容纳人数</label><input type="number" id="aTableCap" value="${cap}"/></div>
    <div class="btn-row"><button class="btn btn-outline" onclick="closeModal()">取消</button>
    <button class="btn btn-primary" onclick="doAdminEditTable(${id})">保存</button></div>`);
}
async function doAdminEditTable(id) {
  try {
    await API.updateTable(id, { name: document.getElementById('aTableName').value, capacity: parseInt(document.getElementById('aTableCap').value) });
    closeModal(); showToast('修改成功', 'success'); renderAdminTables();
  } catch (e) { showToast(e.message, 'error'); }
}
async function adminDeleteTable(id) {
  if (!confirm('确定删除？')) return;
  try { await API.deleteTable(id); showToast('已删除', 'success'); renderAdminTables(); } catch (e) { showToast(e.message, 'error'); }
}

async function renderAdminCategories() {
  const cats = await API.getCategories();
  document.getElementById('adminContent').innerHTML = `
    <div class="admin-card"><div class="admin-card-header"><h3>📂 分类列表</h3><button class="btn btn-sm btn-primary" onclick="adminAddCat()">+ 新增</button></div>
    <table class="data-table">
      <tr><th>名称</th><th>菜品数</th><th>操作</th></tr>
      ${cats.map(c => `<tr><td>${c.name}</td><td>${c.menu_count || 0}</td>
        <td><button class="btn btn-xs btn-outline" onclick="adminEditCat(${c.id},'${c.name}')">编辑</button>
            <button class="btn btn-xs btn-danger" onclick="adminDeleteCat(${c.id})">删除</button></td>
      </tr>`).join('')}
    </table></div>
  `;
}
function adminAddCat() { showModal(`<h3>新增分类</h3><div class="form-group"><label>名称</label><input id="aCatName" placeholder="如: 热菜"/></div>
  <div class="btn-row"><button class="btn btn-outline" onclick="closeModal()">取消</button>
  <button class="btn btn-primary" onclick="doAdminAddCat()">保存</button></div>`); }
async function doAdminAddCat() {
  try { await API.addCategory({ name: document.getElementById('aCatName').value }); closeModal(); showToast('新增成功', 'success'); renderAdminCategories(); }
  catch (e) { showToast(e.message, 'error'); }
}
function adminEditCat(id, name) { showModal(`<h3>编辑分类</h3><div class="form-group"><label>名称</label><input id="aCatName" value="${name}"/></div>
  <div class="btn-row"><button class="btn btn-outline" onclick="closeModal()">取消</button>
  <button class="btn btn-primary" onclick="doAdminEditCat(${id})">保存</button></div>`); }
async function doAdminEditCat(id) { try { await API.updateCategory(id, { name: document.getElementById('aCatName').value }); closeModal(); showToast('修改成功', 'success'); renderAdminCategories(); } catch (e) { showToast(e.message, 'error'); } }
async function adminDeleteCat(id) { if (!confirm('确定删除？')) return; try { await API.deleteCategory(id); showToast('已删除', 'success'); renderAdminCategories(); } catch (e) { showToast(e.message, 'error'); } }

async function renderAdminMenu() {
  const [items, cats] = await Promise.all([API.getMenu(), API.getCategories()]);
  document.getElementById('adminContent').innerHTML = `
    <div class="admin-card"><div class="admin-card-header"><h3>🍜 菜品列表</h3><button class="btn btn-sm btn-primary" onclick="adminAddMenuItem()">+ 新增</button></div>
    <table class="data-table">
      <tr><th>名称</th><th>分类</th><th>售价</th><th>状态</th><th>操作</th></tr>
      ${items.map(m => `<tr>
        <td>${m.name}</td><td>${m.category_name || '-'}</td><td>¥${fmtPrice(m.price)}</td>
        <td><span style="color:${m.status === 'on' ? 'var(--success)' : 'var(--danger)'}">${m.status === 'on' ? '上架' : '下架'}</span></td>
        <td><button class="btn btn-xs btn-outline" onclick="adminToggleMenu(${m.id})">${m.status === 'on' ? '下架' : '上架'}</button>
            <button class="btn btn-xs btn-outline" onclick="adminEditMenuItem(${m.id},'${m.name}',${m.price},${m.category_id})">编辑</button>
            <button class="btn btn-xs btn-danger" onclick="adminDeleteMenuItem(${m.id})">删除</button></td>
      </tr>`).join('')}
    </table></div>
  `;
}
async function adminToggleMenu(id) { try { await API.updateMenuItem(id, {}); showToast('操作成功', 'success'); renderAdminMenu(); } catch (e) { showToast(e.message, 'error'); } }

function adminAddMenuItem() {
  API.getCategories().then(cats => {
    showModal(`<h3>新增菜品</h3>
      <div class="form-group"><label>名称</label><input id="aMenuName" placeholder="如: 宫保鸡丁"/></div>
      <div class="form-group"><label>售价 (元)</label><input type="number" id="aMenuPrice" step="0.01" value="38"/></div>
      <div class="form-group"><label>分类</label><select id="aMenuCat">${cats.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}</select></div>
      <div class="btn-row"><button class="btn btn-outline" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="doAdminAddMenuItem()">保存</button></div>`);
  });
}
async function doAdminAddMenuItem() {
  try { await API.addMenuItem({ name: document.getElementById('aMenuName').value, price: parseFloat(document.getElementById('aMenuPrice').value), category_id: parseInt(document.getElementById('aMenuCat').value) }); closeModal(); showToast('新增成功', 'success'); renderAdminMenu(); } catch (e) { showToast(e.message, 'error'); }
}
function adminEditMenuItem(id, name, price, catId) {
  API.getCategories().then(cats => {
    showModal(`<h3>编辑菜品</h3>
      <div class="form-group"><label>名称</label><input id="aMenuName" value="${name}"/></div>
      <div class="form-group"><label>售价</label><input type="number" id="aMenuPrice" step="0.01" value="${price}"/></div>
      <div class="form-group"><label>分类</label><select id="aMenuCat">${cats.map(c => `<option value="${c.id}" ${c.id === catId ? 'selected' : ''}>${c.name}</option>`).join('')}</select></div>
      <div class="btn-row"><button class="btn btn-outline" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="doAdminEditMenuItem(${id})">保存</button></div>`);
  });
}
async function doAdminEditMenuItem(id) {
  try { await API.updateMenuItem(id, { name: document.getElementById('aMenuName').value, price: parseFloat(document.getElementById('aMenuPrice').value), category_id: parseInt(document.getElementById('aMenuCat').value) }); closeModal(); showToast('修改成功', 'success'); renderAdminMenu(); } catch (e) { showToast(e.message, 'error'); }
}
async function adminDeleteMenuItem(id) { if (!confirm('确定删除？')) return; try { await API.deleteMenuItem(id); showToast('已删除', 'success'); renderAdminMenu(); } catch (e) { showToast(e.message, 'error'); } }

async function renderAdminInventory() {
  const [ings, inRecords, outRecords] = await Promise.all([
    API.getIngredients(),
    API.getInventoryIn({ page: 1, page_size: 10 }),
    API.getInventoryOut({ page: 1, page_size: 10 })
  ]);
  document.getElementById('adminContent').innerHTML = `
    <div class="admin-card"><div class="admin-card-header"><h3>📦 食材管理</h3>
      <div><button class="btn btn-sm btn-primary" onclick="adminAddIngredient()">+ 新增食材</button>
      <button class="btn btn-sm btn-success" onclick="adminInInventory()" style="margin-left:8px;">📥 入库</button></div></div>
    <table class="data-table">
      <tr><th>食材</th><th>库存</th><th>单位</th><th>单价</th><th>操作</th></tr>
      ${ings.map(i => `<tr><td>${i.name}</td><td>${i.stock_quantity}</td><td>${i.unit}</td><td>¥${fmtPrice(i.unit_price)}</td>
        <td><button class="btn btn-xs btn-outline" onclick="adminEditIngredient(${i.id},'${i.name}',${i.stock_quantity},'${i.unit}',${i.unit_price})">编辑</button>
            <button class="btn btn-xs btn-danger" onclick="adminDeleteIngredient(${i.id})">删除</button></td>
      </tr>`).join('')}
    </table></div>
    <div class="admin-card"><div class="admin-card-header"><h3>📥 最近入库</h3></div>
    <table class="data-table">
      <tr><th>食材</th><th>数量</th><th>总额</th><th>供应商</th><th>时间</th></tr>
      ${(inRecords.list || []).map(r => `<tr><td>${r.ingredient_name}</td><td>${r.quantity}${r.unit}</td><td>¥${fmtPrice(r.total_amount)}</td><td>${r.supplier || '-'}</td><td>${fmtDate(r.created_at)}</td></tr>`).join('')}
      ${(inRecords.list || []).length === 0 ? '<tr><td colspan="5" style="text-align:center;color:var(--text-light)">暂无记录</td></tr>' : ''}
    </table></div>
    <div class="admin-card"><div class="admin-card-header"><h3>📤 最近出库</h3></div>
    <table class="data-table">
      <tr><th>食材</th><th>消耗量</th><th>成本</th><th>关联菜品</th><th>时间</th></tr>
      ${(outRecords.list || []).map(r => `<tr><td>${r.ingredient_name}</td><td>${r.quantity}${r.unit}</td><td>¥${fmtPrice(r.total_cost)}</td><td>${r.menu_name || '-'}</td><td>${fmtDate(r.created_at)}</td></tr>`).join('')}
      ${(outRecords.list || []).length === 0 ? '<tr><td colspan="5" style="text-align:center;color:var(--text-light)">暂无记录</td></tr>' : ''}
    </table></div>
  `;
}

function adminAddIngredient() {
  showModal(`<h3>新增食材</h3>
    <div class="form-group"><label>名称</label><input id="aIngName" placeholder="如: 鸡腿肉"/></div>
    <div class="form-group"><label>库存</label><input type="number" id="aIngQty" value="0"/></div>
    <div class="form-group"><label>单位</label><input id="aIngUnit" value="斤"/></div>
    <div class="form-group"><label>单价 (元)</label><input type="number" id="aIngPrice" step="0.01" value="0"/></div>
    <div class="btn-row"><button class="btn btn-outline" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="doAdminAddIngredient()">保存</button></div>`);
}
async function doAdminAddIngredient() {
  try { await API.addIngredient({ name: document.getElementById('aIngName').value, stock_quantity: parseFloat(document.getElementById('aIngQty').value), unit: document.getElementById('aIngUnit').value, unit_price: parseFloat(document.getElementById('aIngPrice').value) }); closeModal(); showToast('新增成功', 'success'); renderAdminInventory(); } catch (e) { showToast(e.message, 'error'); }
}
function adminEditIngredient(id, name, qty, unit, price) {
  showModal(`<h3>编辑食材</h3>
    <div class="form-group"><label>名称</label><input id="aIngName" value="${name}"/></div>
    <div class="form-group"><label>库存</label><input type="number" id="aIngQty" value="${qty}"/></div>
    <div class="form-group"><label>单价</label><input type="number" id="aIngPrice" step="0.01" value="${price}"/></div>
    <div class="btn-row"><button class="btn btn-outline" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="doAdminEditIngredient(${id})">保存</button></div>`);
}
async function doAdminEditIngredient(id) {
  try { await API.updateIngredient(id, { name: document.getElementById('aIngName').value, stock_quantity: parseFloat(document.getElementById('aIngQty').value), unit_price: parseFloat(document.getElementById('aIngPrice').value) }); closeModal(); showToast('修改成功', 'success'); renderAdminInventory(); } catch (e) { showToast(e.message, 'error'); }
}
async function adminDeleteIngredient(id) { if (!confirm('确定删除？')) return; try { await API.deleteIngredient(id); showToast('已删除', 'success'); renderAdminInventory(); } catch (e) { showToast(e.message, 'error'); } }

function adminInInventory() {
  API.getIngredients().then(ings => {
    showModal(`<h3>📥 食材入库</h3>
      <div class="form-group"><label>选择食材</label><select id="invIngId">${ings.map(i => `<option value="${i.id}">${i.name}</option>`).join('')}</select></div>
      <div class="form-group"><label>入库数量</label><input type="number" id="invQty" step="0.1" value="10"/></div>
      <div class="form-group"><label>采购单价</label><input type="number" id="invPrice" step="0.01" value="15"/></div>
      <div class="form-group"><label>供应商</label><input id="invSupplier" placeholder="可选"/></div>
      <div class="btn-row"><button class="btn btn-outline" onclick="closeModal()">取消</button><button class="btn btn-success" onclick="doAdminInInventory()">确认入库</button></div>`);
  });
}
async function doAdminInInventory() {
  try {
    await API.inventoryIn({
      ingredient_id: parseInt(document.getElementById('invIngId').value),
      quantity: parseFloat(document.getElementById('invQty').value),
      unit_price: parseFloat(document.getElementById('invPrice').value),
      supplier: document.getElementById('invSupplier').value
    });
    closeModal(); showToast('入库成功', 'success'); renderAdminInventory();
  } catch (e) { showToast(e.message, 'error'); }
}

async function renderAdminReports() {
  const today = new Date().toISOString().split('T')[0];
  const [daily, monthly, sales] = await Promise.all([
    API.getDailyReports({ start_date: today, end_date: today }).catch(() => ({ list: [], totals: {} })),
    API.getMonthlyReports().catch(() => []),
    API.getSales().catch(() => [])
  ]);
  document.getElementById('adminContent').innerHTML = `
    <div class="admin-card"><h3>📈 今日营收</h3>
      ${daily.totals ? `<div class="stats-row">
        <div class="stat-card"><div class="num" style="color:var(--success)">¥${fmtPrice(daily.totals.total_revenue)}</div><div class="label">营收</div></div>
        <div class="stat-card"><div class="num" style="color:var(--warning)">¥${fmtPrice(daily.totals.total_cost)}</div><div class="label">成本</div></div>
        <div class="stat-card"><div class="num" style="color:var(--primary)">¥${fmtPrice(daily.totals.total_profit)}</div><div class="label">利润</div></div>
        <div class="stat-card"><div class="num">${daily.totals.order_count}</div><div class="label">订单数</div></div>
      </div>` : '<p style="color:var(--text-light)">暂无今日数据</p>'}
    </div>
    <div class="admin-card"><h3>📆 本月报表</h3>
      <table class="data-table"><tr><th>月份</th><th>营收</th><th>成本</th><th>利润</th><th>订单数</th></tr>
        ${(monthly.length > 0 ? monthly : []).map(m => `<tr><td>${m.month}</td><td>¥${fmtPrice(m.total_revenue)}</td><td>¥${fmtPrice(m.total_cost)}</td><td>¥${fmtPrice(m.total_profit)}</td><td>${m.order_count}</td></tr>`).join('')}
        ${monthly.length === 0 ? '<tr><td colspan="5" style="text-align:center;color:var(--text-light)">暂无数据</td></tr>' : ''}
      </table>
    </div>
    <div class="admin-card"><h3>🏆 销量排行 Top 10</h3>
      <table class="data-table"><tr><th>#</th><th>菜品</th><th>销量</th><th>金额</th></tr>
        ${sales.slice(0, 10).map((s, i) => `<tr><td>${i+1}</td><td>${s.item_name}</td><td>${s.total_quantity}</td><td>¥${fmtPrice(s.total_amount)}</td></tr>`).join('')}
        ${sales.length === 0 ? '<tr><td colspan="4" style="text-align:center;color:var(--text-light)">暂无销售数据</td></tr>' : ''}
      </table>
    </div>
  `;
}

// ====== 初始化 ======
document.addEventListener('DOMContentLoaded', () => {
  refreshTables();
});
