/**
 * 菜品分类路由 - /api/categories
 * 分类管理：新增、删除、修改、排序
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');

/**
 * GET /api/categories - 获取全部分类（含菜品数量）
 */
router.get('/', async (req, res) => {
  try {
    const categories = await db.query(`
      SELECT c.*, COUNT(m.id) AS menu_count
      FROM categories c
      LEFT JOIN menu_items m ON m.category_id = c.id
      GROUP BY c.id
      ORDER BY c.sort_order ASC
    `);
    res.json({ code: 0, data: categories });
  } catch (err) {
    console.error('获取分类列表失败:', err);
    res.status(500).json({ code: 500, message: '获取分类列表失败' });
  }
});

/**
 * POST /api/categories - 新增分类
 */
router.post('/', async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) return res.json({ code: 400, message: '分类名称不能为空' });

    const maxSort = await db.queryOne('SELECT MAX(sort_order) AS maxSort FROM categories');
    const sortOrder = (maxSort?.maxSort || 0) + 1;

    const id = await db.insert(
      'INSERT INTO categories (name, sort_order) VALUES (?, ?)',
      [name, sortOrder]
    );
    res.json({ code: 0, data: { id }, message: '分类新增成功' });
  } catch (err) {
    console.error('新增分类失败:', err);
    res.status(500).json({ code: 500, message: '新增分类失败' });
  }
});

/**
 * PUT /api/categories/:id - 修改分类
 */
router.put('/:id', async (req, res) => {
  try {
    const { name, sort_order } = req.body;
    const updates = [];
    const params = [];
    if (name !== undefined) { updates.push('name = ?'); params.push(name); }
    if (sort_order !== undefined) { updates.push('sort_order = ?'); params.push(sort_order); }
    if (updates.length === 0) return res.json({ code: 400, message: '无修改字段' });

    params.push(req.params.id);
    await db.update(`UPDATE categories SET ${updates.join(', ')} WHERE id = ?`, params);
    res.json({ code: 0, message: '分类修改成功' });
  } catch (err) {
    console.error('修改分类失败:', err);
    res.status(500).json({ code: 500, message: '修改分类失败' });
  }
});

/**
 * DELETE /api/categories/:id - 删除分类（级联删除下架菜品）
 */
router.delete('/:id', async (req, res) => {
  try {
    await db.update('DELETE FROM categories WHERE id = ?', [req.params.id]);
    res.json({ code: 0, message: '分类删除成功' });
  } catch (err) {
    console.error('删除分类失败:', err);
    res.status(500).json({ code: 500, message: '该分类下有关联菜品，无法删除' });
  }
});

module.exports = router;
