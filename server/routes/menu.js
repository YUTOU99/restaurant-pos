/**
 * 菜品管理路由 - /api/menu
 * 菜品：新增、下架、删除、修改、图片上传
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');

/**
 * GET /api/menu - 获取菜品列表
 * 支持按分类筛选、上下架筛选
 */
router.get('/', async (req, res) => {
  try {
    const { category_id, status } = req.query;
    let sql = `
      SELECT m.*, c.name AS category_name
      FROM menu_items m
      LEFT JOIN categories c ON c.id = m.category_id
      WHERE 1=1
    `;
    const params = [];
    if (category_id) { sql += ' AND m.category_id = ?'; params.push(category_id); }
    if (status) { sql += ' AND m.status = ?'; params.push(status); }
    sql += ' ORDER BY m.sort_order ASC, m.id ASC';

    const items = await db.query(sql, params);
    res.json({ code: 0, data: items });
  } catch (err) {
    console.error('获取菜品列表失败:', err);
    res.status(500).json({ code: 500, message: '获取菜品列表失败' });
  }
});

/**
 * GET /api/menu/:id - 获取单个菜品详情
 */
router.get('/:id', async (req, res) => {
  try {
    const item = await db.queryOne(`
      SELECT m.*, c.name AS category_name
      FROM menu_items m
      LEFT JOIN categories c ON c.id = m.category_id
      WHERE m.id = ?
    `, [req.params.id]);

    if (!item) return res.json({ code: 404, message: '菜品不存在' });

    // 查询关联食材
    const ingredients = await db.query(`
      SELECT mi.*, i.name AS ingredient_name, i.unit
      FROM menu_ingredients mi
      LEFT JOIN ingredients i ON i.id = mi.ingredient_id
      WHERE mi.menu_item_id = ?
    `, [req.params.id]);

    res.json({ code: 0, data: { ...item, ingredients } });
  } catch (err) {
    console.error('获取菜品详情失败:', err);
    res.status(500).json({ code: 500, message: '获取菜品详情失败' });
  }
});

/**
 * POST /api/menu - 新增菜品
 */
router.post('/', async (req, res) => {
  try {
    const { category_id, name, price, image, status } = req.body;
    if (!category_id || !name || price === undefined) {
      return res.json({ code: 400, message: '分类、名称、售价不能为空' });
    }

    const id = await db.insert(
      'INSERT INTO menu_items (category_id, name, price, image, status) VALUES (?, ?, ?, ?, ?)',
      [category_id, name, price, image || null, status || 'on']
    );
    res.json({ code: 0, data: { id }, message: '菜品新增成功' });
  } catch (err) {
    console.error('新增菜品失败:', err);
    res.status(500).json({ code: 500, message: '新增菜品失败' });
  }
});

/**
 * PUT /api/menu/:id - 修改菜品信息
 */
router.put('/:id', async (req, res) => {
  try {
    const { category_id, name, price, image, status, sort_order } = req.body;
    const updates = [];
    const params = [];

    if (category_id !== undefined) { updates.push('category_id = ?'); params.push(category_id); }
    if (name !== undefined) { updates.push('name = ?'); params.push(name); }
    if (price !== undefined) { updates.push('price = ?'); params.push(price); }
    if (image !== undefined) { updates.push('image = ?'); params.push(image); }
    if (status !== undefined) { updates.push('status = ?'); params.push(status); }
    if (sort_order !== undefined) { updates.push('sort_order = ?'); params.push(sort_order); }

    if (updates.length === 0) return res.json({ code: 400, message: '无修改字段' });

    params.push(req.params.id);
    await db.update(`UPDATE menu_items SET ${updates.join(', ')} WHERE id = ?`, params);
    res.json({ code: 0, message: '菜品修改成功' });
  } catch (err) {
    console.error('修改菜品失败:', err);
    res.status(500).json({ code: 500, message: '修改菜品失败' });
  }
});

/**
 * DELETE /api/menu/:id - 删除菜品
 */
router.delete('/:id', async (req, res) => {
  try {
    await db.update('DELETE FROM menu_items WHERE id = ?', [req.params.id]);
    res.json({ code: 0, message: '菜品删除成功' });
  } catch (err) {
    console.error('删除菜品失败:', err);
    res.status(500).json({ code: 500, message: '该菜品存在关联订单记录，无法删除' });
  }
});

module.exports = router;
