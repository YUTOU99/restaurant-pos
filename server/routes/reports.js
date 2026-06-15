/**
 * 报表统计路由 - /api/reports (SQLite 版)
 * 营收、利润、出入库汇总报表
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');

/** GET /api/reports/daily - 每日营收报表 */
router.get('/daily', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    let sql = 'SELECT * FROM daily_summaries WHERE 1=1';
    const params = [];
    if (start_date) { sql += ' AND summary_date >= ?'; params.push(start_date); }
    if (end_date) { sql += ' AND summary_date <= ?'; params.push(end_date); }
    sql += ' ORDER BY summary_date DESC';
    const reports = db.query(sql, params);
    const totals = { total_revenue: 0, total_cost: 0, total_profit: 0, order_count: 0 };
    reports.forEach(r => {
      totals.total_revenue += parseFloat(r.total_revenue);
      totals.total_cost += parseFloat(r.total_cost);
      totals.total_profit += parseFloat(r.total_profit);
      totals.order_count += r.order_count;
    });
    res.json({ code: 0, data: { list: reports, totals } });
  } catch (err) {
    console.error('获取日报表失败:', err);
    res.status(500).json({ code: 500, message: '获取日报表失败' });
  }
});

/** GET /api/reports/monthly - 每月营收报表 */
router.get('/monthly', async (req, res) => {
  try {
    const year = req.query.year || new Date().getFullYear();
    res.json({ code: 0, data: db.query(`
      SELECT strftime('%Y-%m', summary_date) AS month,
        SUM(total_revenue) AS total_revenue, SUM(total_cost) AS total_cost,
        SUM(total_profit) AS total_profit, SUM(order_count) AS order_count
      FROM daily_summaries WHERE strftime('%Y', summary_date) = ?
      GROUP BY strftime('%Y-%m', summary_date) ORDER BY month ASC
    `, [String(year)]) });
  } catch (err) {
    console.error('获取月报表失败:', err);
    res.status(500).json({ code: 500, message: '获取月报表失败' });
  }
});

/** GET /api/reports/sales - 菜品销量排行榜 */
router.get('/sales', async (req, res) => {
  try {
    const { start_date, end_date, limit = 20 } = req.query;
    let sql = `SELECT oi.menu_item_id, oi.item_name,
      SUM(oi.quantity) AS total_quantity, SUM(oi.subtotal) AS total_amount,
      COUNT(DISTINCT oi.order_id) AS order_count
      FROM order_items oi LEFT JOIN orders o ON o.id = oi.order_id
      WHERE o.status = 'paid'`;
    const params = [];
    if (start_date) { sql += ' AND o.paid_at >= ?'; params.push(start_date); }
    if (end_date) { sql += ' AND o.paid_at <= ?'; params.push(end_date); }
    sql += ' GROUP BY oi.menu_item_id, oi.item_name ORDER BY total_quantity DESC LIMIT ?';
    params.push(parseInt(limit));
    res.json({ code: 0, data: db.query(sql, params) });
  } catch (err) {
    console.error('获取销量排行榜失败:', err);
    res.status(500).json({ code: 500, message: '获取销量排行榜失败' });
  }
});

/** GET /api/reports/ingredient-usage - 食材消耗报表 */
router.get('/ingredient-usage', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    let sql = `SELECT io.ingredient_id, i.name AS ingredient_name, i.unit,
      SUM(io.quantity) AS total_used, SUM(io.total_cost) AS total_cost
      FROM inventory_out io LEFT JOIN ingredients i ON i.id = io.ingredient_id WHERE 1=1`;
    const params = [];
    if (start_date) { sql += ' AND io.created_at >= ?'; params.push(start_date); }
    if (end_date) { sql += ' AND io.created_at <= ?'; params.push(end_date); }
    sql += ' GROUP BY io.ingredient_id, i.name, i.unit ORDER BY total_used DESC';
    res.json({ code: 0, data: db.query(sql, params) });
  } catch (err) {
    console.error('获取食材消耗报表失败:', err);
    res.status(500).json({ code: 500, message: '获取食材消耗报表失败' });
  }
});

/** GET /api/reports/dashboard - 收银台概览 */
router.get('/dashboard', async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const todayRevenue = db.get("SELECT COALESCE(SUM(final_amount), 0) AS revenue FROM orders WHERE date(paid_at) = ? AND status = ?", [today, 'paid']);
    res.json({ code: 0, data: {
      today_revenue: parseFloat(todayRevenue?.revenue || 0).toFixed(2),
      today_orders: db.get("SELECT COUNT(*) AS count FROM orders WHERE date(paid_at) = ? AND status = ?", [today, 'paid'])?.count || 0,
      pending_orders: db.get("SELECT COUNT(*) AS count FROM orders WHERE status = 'pending'")?.count || 0,
      occupied_tables: db.get("SELECT COUNT(*) AS count FROM tables WHERE status = 'occupied'")?.count || 0,
      top_sales: db.query(`SELECT oi.item_name, SUM(oi.quantity) AS qty FROM order_items oi
        LEFT JOIN orders o ON o.id = oi.order_id WHERE date(o.paid_at) = ? AND o.status = ?
        GROUP BY oi.item_name ORDER BY qty DESC LIMIT 5`, [today, 'paid'])
    }});
  } catch (err) {
    console.error('获取仪表盘数据失败:', err);
    res.status(500).json({ code: 500, message: '获取仪表盘数据失败' });
  }
});

module.exports = router;
