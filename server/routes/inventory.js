/**
 * 食材出入库路由 - /api/inventory (SQLite 版)
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');

/**
 * POST /api/inventory/in - 食材入库登记
 */
router.post('/in', async (req, res) => {
  try {
    const { ingredient_id, quantity, unit_price, supplier, operator } = req.body;
    if (!ingredient_id || !quantity) {
      return res.json({ code: 400, message: '食材和数量必须填写' });
    }

    const totalAmount = parseFloat((quantity * (unit_price || 0)).toFixed(2));

    db.transaction(() => {
      db.query(
        `INSERT INTO inventory_in (ingredient_id, quantity, unit_price, total_amount, supplier, operator)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [ingredient_id, quantity, unit_price || 0, totalAmount, supplier || '', operator || '']
      );

      const ing = db.get('SELECT stock_quantity, unit_price FROM ingredients WHERE id = ?', [ingredient_id]);
      if (ing) {
        const newQty = parseFloat(ing.stock_quantity) + parseFloat(quantity);
        db.query('UPDATE ingredients SET stock_quantity = ?, unit_price = ? WHERE id = ?',
          [parseFloat(newQty.toFixed(2)), unit_price || ing.unit_price, ingredient_id]);
      }
    });

    res.json({ code: 0, message: '入库登记成功' });
  } catch (err) {
    console.error('入库登记失败:', err);
    res.status(500).json({ code: 500, message: '入库登记失败' });
  }
});

/**
 * GET /api/inventory/in - 查询入库记录
 */
router.get('/in', async (req, res) => {
  try {
    const { ingredient_id, start_date, end_date, page = 1, page_size = 20 } = req.query;
    let where = 'WHERE 1=1';
    const params = [];
    if (ingredient_id) { where += ' AND inv.ingredient_id = ?'; params.push(ingredient_id); }
    if (start_date) { where += ' AND DATE(inv.created_at) >= ?'; params.push(start_date); }
    if (end_date) { where += ' AND DATE(inv.created_at) <= ?'; params.push(end_date); }

    const total = db.queryOne(
      `SELECT COUNT(*) AS total FROM inventory_in inv ${where}`, params);

    const offset = (page - 1) * +page_size;
    const rows = db.query(
      `SELECT inv.*, i.name AS ingredient_name, i.unit
       FROM inventory_in inv LEFT JOIN ingredients i ON i.id = inv.ingredient_id
       ${where} ORDER BY inv.created_at DESC LIMIT ? OFFSET ?`,
      [...params, +page_size, offset]);

    res.json({ code: 0, data: { list: rows, total: total?.total || 0, page: +page, page_size: +page_size } });
  } catch (err) {
    console.error('查询入库记录失败:', err);
    res.status(500).json({ code: 500, message: '查询入库记录失败' });
  }
});

/**
 * GET /api/inventory/out - 查询出库记录
 */
router.get('/out', async (req, res) => {
  try {
    const { order_id, ingredient_id, start_date, end_date, page = 1, page_size = 20 } = req.query;
    let where = 'WHERE 1=1';
    const params = [];
    if (order_id) { where += ' AND io.order_id = ?'; params.push(order_id); }
    if (ingredient_id) { where += ' AND io.ingredient_id = ?'; params.push(ingredient_id); }
    if (start_date) { where += ' AND DATE(io.created_at) >= ?'; params.push(start_date); }
    if (end_date) { where += ' AND DATE(io.created_at) <= ?'; params.push(end_date); }

    const total = db.queryOne(
      `SELECT COUNT(*) AS total FROM inventory_out io ${where}`, params);

    const offset = (page - 1) * +page_size;
    const rows = db.query(
      `SELECT io.*, i.name AS ingredient_name, i.unit, m.name AS menu_name, o.order_no
       FROM inventory_out io
       LEFT JOIN ingredients i ON i.id = io.ingredient_id
       LEFT JOIN menu_items m ON m.id = io.menu_item_id
       LEFT JOIN orders o ON o.id = io.order_id
       ${where} ORDER BY io.created_at DESC LIMIT ? OFFSET ?`,
      [...params, +page_size, offset]);

    res.json({ code: 0, data: { list: rows, total: total?.total || 0, page: +page, page_size: +page_size } });
  } catch (err) {
    console.error('查询出库记录失败:', err);
    res.status(500).json({ code: 500, message: '查询出库记录失败' });
  }
});

module.exports = router;
