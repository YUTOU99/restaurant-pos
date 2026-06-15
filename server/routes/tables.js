/**
 * 桌台管理路由 - /api/tables
 * 对标美团收银：桌台网格展示、状态管理、CRUD
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');

/**
 * GET /api/tables - 获取所有桌台列表
 * 返回桌台及其当前订单信息
 */
router.get('/', async (req, res) => {
  try {
    // 查询所有桌台，并关联当前有效订单
    const tables = await db.query(`
      SELECT t.*, 
        o.id AS current_order_id, 
        o.people_count AS current_people,
        o.status AS order_status,
        o.final_amount AS current_amount
      FROM tables t
      LEFT JOIN orders o ON o.table_id = t.id AND o.status = 'pending'
      ORDER BY t.sort_order ASC
    `);
    res.json({ code: 0, data: tables });
  } catch (err) {
    console.error('获取桌台列表失败:', err);
    res.status(500).json({ code: 500, message: '获取桌台列表失败' });
  }
});

/**
 * POST /api/tables - 新增桌台
 * Body: { name, capacity }
 */
router.post('/', async (req, res) => {
  try {
    const { name, capacity } = req.body;
    if (!name) return res.json({ code: 400, message: '桌台名称不能为空' });

    // 获取当前最大排序序号
    const maxSort = await db.queryOne('SELECT MAX(sort_order) AS maxSort FROM tables');
    const sortOrder = (maxSort?.maxSort || 0) + 1;

    const id = await db.insert(
      'INSERT INTO tables (name, capacity, sort_order) VALUES (?, ?, ?)',
      [name, capacity || 4, sortOrder]
    );
    res.json({ code: 0, data: { id }, message: '桌台新增成功' });
  } catch (err) {
    console.error('新增桌台失败:', err);
    res.status(500).json({ code: 500, message: '新增桌台失败' });
  }
});

/**
 * PUT /api/tables/:id - 修改桌台
 * Body: { name, capacity }
 */
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, capacity, sort_order } = req.body;
    const updates = [];
    const params = [];

    if (name !== undefined) { updates.push('name = ?'); params.push(name); }
    if (capacity !== undefined) { updates.push('capacity = ?'); params.push(capacity); }
    if (sort_order !== undefined) { updates.push('sort_order = ?'); params.push(sort_order); }

    if (updates.length === 0) {
      return res.json({ code: 400, message: '没有需要修改的字段' });
    }

    params.push(id);
    await db.update(`UPDATE tables SET ${updates.join(', ')} WHERE id = ?`, params);
    res.json({ code: 0, message: '桌台修改成功' });
  } catch (err) {
    console.error('修改桌台失败:', err);
    res.status(500).json({ code: 500, message: '修改桌台失败' });
  }
});

/**
 * DELETE /api/tables/:id - 删除桌台
 */
router.delete('/:id', async (req, res) => {
  try {
    await db.update('DELETE FROM tables WHERE id = ?', [req.params.id]);
    res.json({ code: 0, message: '桌台删除成功' });
  } catch (err) {
    console.error('删除桌台失败:', err);
    res.status(500).json({ code: 500, message: '删除桌台失败' });
  }
});

/**
 * PUT /api/tables/:id/status - 更新桌台状态
 * Body: { status }
 */
router.put('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    await db.update('UPDATE tables SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ code: 0, message: '状态更新成功' });
  } catch (err) {
    console.error('更新桌台状态失败:', err);
    res.status(500).json({ code: 500, message: '更新桌台状态失败' });
  }
});

module.exports = router;
