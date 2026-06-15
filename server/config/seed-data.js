/**
 * 示例数据填充 - 首次启动时自动执行
 */
const { get, query } = require('./db');

function seedData() {
  // 检查是否已有数据
  const tableCount = get('SELECT COUNT(*) AS c FROM tables');
  if (tableCount.c > 0) return; // 已有数据则不重复插入

  console.log('[Seed] 填充示例数据...');

  // 1. 桌台 16 张
  const tableNames = ['大厅1号','大厅2号','大厅3号','大厅4号','大厅5号','大厅6号',
    '卡座1号','卡座2号','卡座3号','卡座4号','卡座5号','卡座6号',
    '包厢A','包厢B','包厢C','包厢D'];
  tableNames.forEach((name, i) => {
    query('INSERT INTO tables (name, capacity, sort_order) VALUES (?, ?, ?)',
      [name, i < 12 ? 4 : 8, i + 1]);
  });

  // 2. 分类
  const cats = ['热菜','凉菜','汤品','主食','酒水','饮品'];
  const catIds = cats.map(name => {
    const r = query('INSERT INTO categories (name) VALUES (?)', [name]);
    return r.insertId;
  });

  // 3. 菜品
  const menuItems = [
    [catIds[0], '宫保鸡丁', 38], [catIds[0], '鱼香肉丝', 36], [catIds[0], '水煮鱼', 68],
    [catIds[0], '回锅肉', 42], [catIds[0], '麻婆豆腐', 28], [catIds[0], '红烧排骨', 58],
    [catIds[0], '辣子鸡', 48], [catIds[0], '清蒸鲈鱼', 72], [catIds[0], '红烧肉', 52],
    [catIds[1], '拍黄瓜', 18], [catIds[1], '口水鸡', 32], [catIds[1], '凉拌木耳', 22],
    [catIds[1], '蒜泥白肉', 36], [catIds[1], '皮蛋豆腐', 20],
    [catIds[2], '番茄蛋汤', 18], [catIds[2], '酸辣汤', 22], [catIds[2], '冬瓜排骨汤', 38],
    [catIds[3], '米饭', 3], [catIds[3], '炒饭', 22], [catIds[3], '炒面', 24],
    [catIds[4], '青岛啤酒', 12], [catIds[4], '雪花啤酒', 10], [catIds[4], '茅台(小瓶)', 299],
    [catIds[5], '可乐', 5], [catIds[5], '雪碧', 5], [catIds[5], '橙汁', 18],
    [catIds[5], '王老吉', 8],
  ];
  const menuIds = menuItems.map(([catId, name, price]) => {
    const r = query('INSERT INTO menu_items (category_id, name, price) VALUES (?, ?, ?)', [catId, name, price]);
    return r.insertId;
  });

  // 4. 食材
  const ingData = [
    ['鸡腿肉', '斤', 100, 15], ['花生米', '斤', 50, 8], ['猪肉', '斤', 80, 18],
    ['草鱼', '尾', 30, 25], ['豆腐', '块', 60, 3], ['排骨', '斤', 40, 30],
    ['黄瓜', '斤', 30, 4], ['鲈鱼', '尾', 20, 35], ['鸡蛋', '斤', 50, 6],
    ['番茄', '斤', 30, 5], ['木耳', '斤', 20, 20], ['大米', '斤', 100, 3],
    ['面条', '斤', 50, 5], ['啤酒', '瓶', 100, 3], ['可乐', '瓶', 100, 2.5],
    ['食用油', '升', 20, 15], ['调料包', '包', 50, 5],
  ];
  ingData.forEach(([name, unit, stock, price]) => {
    query('INSERT INTO ingredients (name, unit, stock_quantity, unit_price) VALUES (?, ?, ?, ?)',
      [name, unit, stock, price]);
  });

  // 5. 菜品-食材关联
  const ingMap = {};
  ingData.forEach(([name]) => { ingMap[name] = get('SELECT id FROM ingredients WHERE name = ?', [name]); });

  const links = [
    [menuIds[0], '鸡腿肉', 0.3], [menuIds[0], '花生米', 0.1], [menuIds[0], '食用油', 0.05], [menuIds[0], '调料包', 0.5],
    [menuIds[1], '猪肉', 0.3], [menuIds[1], '调料包', 0.5], [menuIds[1], '食用油', 0.03],
    [menuIds[2], '草鱼', 0.8], [menuIds[2], '食用油', 0.08], [menuIds[2], '调料包', 1],
    [menuIds[4], '豆腐', 2], [menuIds[4], '猪肉', 0.1], [menuIds[4], '调料包', 0.3],
    [menuIds[7], '鲈鱼', 0.7], [menuIds[7], '食用油', 0.05],
    [menuIds[9], '黄瓜', 0.5],
    [menuIds[14], '番茄', 0.3], [menuIds[14], '鸡蛋', 0.2],
    [menuIds[17], '大米', 0.2],
    [menuIds[22], '啤酒', 1],
    [menuIds[24], '可乐', 1],
  ];

  links.forEach(([menuItemId, ingName, qty]) => {
    const ing = ingMap[ingName];
    if (ing) {
      query('INSERT INTO menu_ingredients (menu_item_id, ingredient_id, quantity) VALUES (?, ?, ?)',
        [menuItemId, ing.id, qty]);
    }
  });

  console.log(`[Seed] 完成: ${tableNames.length}桌台, ${cats.length}分类, ${menuItems.length}菜品, ${ingData.length}食材`);
}

module.exports = seedData;
