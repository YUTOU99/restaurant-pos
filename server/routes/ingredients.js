/**
 * 食材管理路由 - /api/ingredients
 * 食材 CRUD：新增、修改、查看库存
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');

/**
 * GET /api/ingredients - 获取所有食材列表
 */
router.get('/', async (req, res) => {
  try {
    const items = await db.query(`
      SELECT i.*, 
        COALESCE((SELECT SUM(quantity) FROM inventory_in WHERE ingredient_id = i.id), 0) AS total_in,
        COALESCE((SELECT SUM(quantity) FROM inventory_out WHERE ingredient_id = i.id), 0) AS total_out
      FROM ingredients i
      ORDER BY i.name ASC
    `);
    res.json({ code: 0, data: items });
  } catch (err) {
    console.error('获取食材列表失败:', err);
    res.status(500).json({ code: 500, message: '获取食材列表失败' });
  }
});

/**
 * GET /api/ingredients/:id - 获取单个食材详情
 */
router.get('/:id', async (req, res) => {
  try {
    const item = await db.queryOne('SELECT * FROM ingredients WHERE id = ?', [req.params.id]);
    if (!item) return res.json({ code: 404, message: '食材不存在' });

    // 关联的菜品
    const menus = await db.query(`
      SELECT mi.*, m.name AS menu_name
      FROM menu_ingredients mi
      LEFT JOIN menu_items m ON m.id = mi.menu_item_id
      WHERE mi.ingredient_id = ?
    `, [req.params.id]);

    res.json({ code: 0, data: { ...item, related_menus: menus } });
  } catch (err) {
    console.error('获取食材详情失败:', err);
    res.status(500).json({ code: 500, message: '获取食材详情失败' });
  }
});

/**
 * POST /api/ingredients - 新增食材
 */
router.post('/', async (req, res) => {
  try {
    const { name, unit, stock_quantity, unit_price } = req.body;
    if (!name) return res.json({ code: 400, message: '食材名称不能为空' });

    const id = await db.insert(
      'INSERT INTO ingredients (name, unit, stock_quantity, unit_price) VALUES (?, ?, ?, ?)',
      [name, unit || '斤', stock_quantity || 0, unit_price || 0]
    );
    res.json({ code: 0, data: { id }, message: '食材新增成功' });
  } catch (err) {
    console.error('新增食材失败:', err);
    res.status(500).json({ code: 500, message: '新增食材失败' });
  }
});

/**
 * PUT /api/ingredients/:id - 修改食材
 */
router.put('/:id', async (req, res) => {
  try {
    const { name, unit, stock_quantity, unit_price } = req.body;
    const updates = []; const params = [];
    if (name !== undefined) { updates.push('name = ?'); params.push(name); }
    if (unit !== undefined) { updates.push('unit = ?'); params.push(unit); }
    if (stock_quantity !== undefined) { updates.push('stock_quantity = ?'); params.push(stock_quantity); }
    if (unit_price !== undefined) { updates.push('unit_price = ?'); params.push(unit_price); }
    if (!updates.length) return res.json({ code: 400, message: '无修改字段' });

    params.push(req.params.id);
    await db.update(`UPDATE ingredients SET ${updates.join(', ')} WHERE id = ?`, params);
    res.json({ code: 0, message: '食材修改成功' });
  } catch (err) {
    console.error('修改食材失败:', err);
    res.status(500).json({ code: 500, message: '修改食材失败' });
  }
});

/**
 * DELETE /api/ingredients/:id - 删除食材
 */
router.delete('/:id', async (req, res) => {
  try {
    await db.update('DELETE FROM ingredients WHERE id = ?', [req.params.id]);
    res.json({ code: 0, message: '食材删除成功' });
  } catch (err) {
    console.error('删除食材失败:', err);
    res.status(500).json({ code: 500, message: '该食材有关联数据，无法删除' });
  }
});

/**
 * POST /api/ingredients/:id/link-menu - 关联菜品与食材消耗
 * Body: { menu_item_id, quantity_per_serving }
 */
router.post('/:id/link-menu', async (req, res) => {
  try {
    const { menu_item_id, quantity_per_serving } = req.body;
    await db.insert(
      'INSERT INTO menu_ingredients (menu_item_id, ingredient_id, quantity_per_serving) VALUES (?, ?, ?) ' +
      'ON DUPLICATE KEY UPDATE quantity_per_serving = VALUES(quantity_per_serving)',
      [menu_item_id, req.params.id, quantity_per_serving]
    );
    res.json({ code: 0, message: '关联成功' });
  } catch (err) {
    console.error('关联失败:', err);
    res.status(500).json({ code: 500, message: '关联失败' });
  }
});

/**
 * DELETE /api/ingredients/link-menu/:linkId - 删除关联
 */
router.delete('/link-menu/:linkId', async (req, res) => {
  try {
    await db.update('DELETE FROM menu_ingredients WHERE id = ?', [req.params.linkId]);
    res.json({ code: 0, message: '关联删除成功' });
  } catch (err) {
    console.error('删除关联失败:', err);
    res.status(500).json({ code: 500, message: '删除关联失败' });
  }
});

module.exports = router;
