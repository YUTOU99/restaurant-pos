/**
 * 订单管理路由 - /api/orders (SQLite 版)
 * 开台、点菜、修改订单、买单、支付
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const dayjs = require('dayjs');
const { v4: uuidv4 } = require('uuid');

function generateOrderNo() {
  const now = dayjs().format('YYYYMMDDHHmmss');
  const rand = Math.random().toString(36).substring(2, 10).toUpperCase();
  return `${now}${rand}`;
}

/** GET /api/orders - 获取订单列表 */
router.get('/', async (req, res) => {
  try {
    const { table_id, status, date } = req.query;
    let sql = `SELECT o.*, t.name AS table_name
               FROM orders o LEFT JOIN tables t ON t.id = o.table_id WHERE 1=1`;
    const params = [];
    if (table_id) { sql += ' AND o.table_id = ?'; params.push(table_id); }
    if (status) { sql += ' AND o.status = ?'; params.push(status); }
    if (date) { sql += ' AND DATE(o.created_at) = ?'; params.push(date); }
    sql += ' ORDER BY o.created_at DESC';
    res.json({ code: 0, data: db.query(sql, params) });
  } catch (err) {
    console.error('获取订单列表失败:', err);
    res.status(500).json({ code: 500, message: '获取订单列表失败' });
  }
});

/** GET /api/orders/:id - 订单详情 */
router.get('/:id', async (req, res) => {
  try {
    const order = db.get(`SELECT o.*, t.name AS table_name, t.capacity
      FROM orders o LEFT JOIN tables t ON t.id = o.table_id WHERE o.id = ?`, [req.params.id]);
    if (!order) return res.json({ code: 404, message: '订单不存在' });
    order.items = db.query(`SELECT oi.*, mi.image AS item_image
      FROM order_items oi LEFT JOIN menu_items mi ON mi.id = oi.menu_item_id
      WHERE oi.order_id = ? ORDER BY oi.id ASC`, [req.params.id]);
    order.payments = db.query(
      'SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC', [req.params.id]);
    res.json({ code: 0, data: order });
  } catch (err) {
    console.error('获取订单详情失败:', err);
    res.status(500).json({ code: 500, message: '获取订单详情失败' });
  }
});

/** POST /api/orders - 开台 */
router.post('/', async (req, res) => {
  try {
    const { table_id, people_count } = req.body;
    if (!table_id) return res.json({ code: 400, message: '请选择桌台' });
    const table = db.get('SELECT * FROM tables WHERE id = ?', [table_id]);
    if (!table) return res.json({ code: 404, message: '桌台不存在' });
    if (table.status === 'occupied') return res.json({ code: 400, message: '该桌台已占用' });

    const id = db.transaction(() => {
      const orderNo = generateOrderNo();
      const r = db.query('INSERT INTO orders (table_id, order_no, people_count, status) VALUES (?,?,?,?)',
        [table_id, orderNo, people_count || 1, 'pending']);
      db.query('UPDATE tables SET status = ? WHERE id = ?', ['occupied', table_id]);
      return r.insertId;
    });

    res.json({ code: 0, data: { id }, message: '开台成功' });
  } catch (err) {
    console.error('开台失败:', err);
    res.status(500).json({ code: 500, message: '开台失败' });
  }
});

/** POST /api/orders/:id/items - 添加菜品 */
router.post('/:id/items', async (req, res) => {
  try {
    const orderId = req.params.id;
    const { items } = req.body;
    if (!items || !items.length) return res.json({ code: 400, message: '请选择菜品' });

    db.transaction(() => {
      for (const item of items) {
        const mi = db.get('SELECT id, name, price FROM menu_items WHERE id = ? AND status = ?',
          [item.menu_item_id, 'on']);
        if (!mi) continue;
        const qty = item.quantity || 1;
        const subtotal = parseFloat((mi.price * qty).toFixed(2));
        const exist = db.get(
          'SELECT id, quantity FROM order_items WHERE order_id = ? AND menu_item_id = ? AND is_gift = 0',
          [orderId, item.menu_item_id]);
        if (exist) {
          const newQty = exist.quantity + qty;
          db.query('UPDATE order_items SET quantity = ?, subtotal = ? WHERE id = ?',
            [newQty, parseFloat((mi.price * newQty).toFixed(2)), exist.id]);
        } else {
          db.query('INSERT INTO order_items (order_id, menu_item_id, item_name, unit_price, quantity, subtotal) VALUES (?,?,?,?,?,?)',
            [orderId, mi.id, mi.name, mi.price, qty, subtotal]);
        }
      }
      recalcTotal(orderId);
    });
    res.json({ code: 0, message: '菜品添加成功' });
  } catch (err) {
    console.error('添加菜品失败:', err);
    res.status(500).json({ code: 500, message: '添加菜品失败' });
  }
});

/** PUT /api/orders/:id/items/:itemId - 修改菜品 */
router.put('/:id/items/:itemId', async (req, res) => {
  try {
    const { id, itemId } = req.params;
    const { quantity, is_gift, item_discount } = req.body;
    db.transaction(() => {
      const oi = db.get('SELECT * FROM order_items WHERE id = ? AND order_id = ?', [itemId, id]);
      if (!oi) throw new Error('菜品不存在');
      if (quantity !== undefined) {
        if (quantity <= 0) {
          db.query('DELETE FROM order_items WHERE id = ? AND order_id = ?', [itemId, id]);
        } else {
          db.query('UPDATE order_items SET quantity = ?, subtotal = ?, is_gift = ?, item_discount = ? WHERE id = ?',
            [quantity, parseFloat((oi.unit_price * quantity).toFixed(2)), is_gift || 0, item_discount || 1.0, itemId]);
        }
      } else if (is_gift !== undefined) {
        db.query('UPDATE order_items SET is_gift = ?, subtotal = 0 WHERE id = ?', [is_gift, itemId]);
      }
      recalcTotal(id);
    });
    res.json({ code: 0, message: '菜品修改成功' });
  } catch (err) {
    console.error('修改菜品失败:', err);
    res.status(500).json({ code: 500, message: '修改菜品失败' });
  }
});

/** DELETE /api/orders/:id/items/:itemId - 删除菜品 */
router.delete('/:id/items/:itemId', async (req, res) => {
  try {
    db.transaction(() => {
      db.query('DELETE FROM order_items WHERE id = ? AND order_id = ?', [req.params.itemId, req.params.id]);
      recalcTotal(req.params.id);
    });
    res.json({ code: 0, message: '菜品已移除' });
  } catch (err) {
    console.error('删除菜品失败:', err);
    res.status(500).json({ code: 500, message: '删除菜品失败' });
  }
});

/** PUT /api/orders/:id/discount - 整单折扣 */
router.put('/:id/discount', async (req, res) => {
  try {
    const { discount } = req.body;
    if (discount < 0.01 || discount > 1.0) return res.json({ code: 400, message: '折扣率范围为 0.01~1.00' });
    db.query('UPDATE orders SET discount = ? WHERE id = ?', [discount, req.params.id]);
    db.transaction(() => recalcTotal(req.params.id));
    res.json({ code: 0, message: '折扣设置成功' });
  } catch (err) {
    console.error('设置折扣失败:', err);
    res.status(500).json({ code: 500, message: '设置折扣失败' });
  }
});

/** POST /api/orders/:id/pay - 支付买单 */
router.post('/:id/pay', async (req, res) => {
  try {
    const { method, amount } = req.body;
    if (!method) return res.json({ code: 400, message: '请选择支付方式' });
    if (!['cash', 'wechat', 'alipay'].includes(method)) return res.json({ code: 400, message: '无效的支付方式' });

    db.transaction(() => {
      const order = db.get('SELECT * FROM orders WHERE id = ? AND status = ?', [req.params.id, 'pending']);
      if (!order) throw new Error('订单不存在或已支付');

      const payAmount = amount || order.final_amount || order.total_amount;
      db.query('INSERT INTO payments (order_id, amount, method) VALUES (?, ?, ?)',
        [req.params.id, payAmount, method]);
      db.query(`UPDATE orders SET status = ?, final_amount = ?, paid_at = datetime('now','localtime') WHERE id = ?`,
        ['paid', payAmount, req.params.id]);
      db.query(`UPDATE tables SET status = 'free' WHERE id = (SELECT table_id FROM orders WHERE id = ?)`,
        [req.params.id]);

      // 自动出库
      const orderItems = db.query('SELECT * FROM order_items WHERE order_id = ?', [req.params.id]);
      for (const oi of orderItems) {
        if (oi.is_gift) continue;
        const menuIngredients = db.query('SELECT * FROM menu_ingredients WHERE menu_item_id = ?', [oi.menu_item_id]);
        for (const mi of menuIngredients) {
          const totalConsume = parseFloat((mi.quantity * oi.quantity).toFixed(4));
          if (totalConsume <= 0) continue;
          const ing = db.get('SELECT * FROM ingredients WHERE id = ?', [mi.ingredient_id]);
          if (!ing) continue;
          const totalCost = parseFloat((totalConsume * ing.unit_price).toFixed(2));
          db.query('INSERT INTO inventory_out (order_id, ingredient_id, menu_item_id, quantity, total_cost) VALUES (?,?,?,?,?)',
            [req.params.id, mi.ingredient_id, oi.menu_item_id, totalConsume, totalCost]);
          db.query('UPDATE ingredients SET stock_quantity = stock_quantity - ? WHERE id = ?',
            [totalConsume, mi.ingredient_id]);
        }
      }

      // 每日汇总
      const date = dayjs().format('YYYY-MM-DD');
      const costRow = db.get('SELECT COALESCE(SUM(total_cost), 0) AS cost FROM inventory_out WHERE order_id = ?',
        [req.params.id]);
      const cost = parseFloat(costRow.cost || 0);
      const existing = db.get('SELECT id FROM daily_summaries WHERE summary_date = ?', [date]);
      if (existing) {
        db.query(`UPDATE daily_summaries SET total_revenue = total_revenue + ?,
          total_cost = total_cost + ?, total_profit = total_revenue + ? - total_cost,
          order_count = order_count + 1 WHERE summary_date = ?`, [payAmount, cost, payAmount, date]);
      } else {
        db.query(`INSERT INTO daily_summaries (summary_date, total_revenue, total_cost, total_profit, order_count)
          VALUES (?, ?, ?, ?, 1)`, [date, payAmount, cost, payAmount - cost]);
      }
    });

    res.json({ code: 0, message: '支付成功' });
  } catch (err) {
    console.error('支付失败:', err);
    res.status(500).json({ code: 500, message: err.message || '支付失败' });
  }
});

/** PUT /api/orders/:id/cancel - 取消订单 */
router.put('/:id/cancel', async (req, res) => {
  try {
    db.transaction(() => {
      db.query('UPDATE orders SET status = ? WHERE id = ?', ['cancelled', req.params.id]);
      db.query(`UPDATE tables SET status = 'free' WHERE id = (SELECT table_id FROM orders WHERE id = ?)`,
        [req.params.id]);
    });
    res.json({ code: 0, message: '订单已取消' });
  } catch (err) {
    console.error('取消订单失败:', err);
    res.status(500).json({ code: 500, message: '取消订单失败' });
  }
});

/** 重新计算订单总价 */
function recalcTotal(orderId) {
  const row = db.get(`SELECT COALESCE(SUM(subtotal), 0) AS total FROM order_items WHERE order_id = ? AND is_gift = 0`,
    [orderId]);
  const totalAmount = parseFloat((row.total || 0).toFixed(2));
  const order = db.get('SELECT discount FROM orders WHERE id = ?', [orderId]);
  const discount = order?.discount || 1.0;
  const discountAmount = parseFloat((totalAmount * (1 - discount)).toFixed(2));
  const finalAmount = parseFloat((totalAmount * discount).toFixed(2));
  db.query('UPDATE orders SET total_amount = ?, discount_amount = ?, final_amount = ? WHERE id = ?',
    [totalAmount, discountAmount, finalAmount, orderId]);
}

module.exports = router;
