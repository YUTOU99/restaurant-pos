/**
 * 餐饮收银系统 - 后端服务入口
 * Express + SQLite 零配置版本
 */
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// 静态文件服务（Web前端）
app.use(express.static(path.join(__dirname, 'public')));

// 上传文件目录
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 初始化数据库（自动建表 + 示例数据）
const initDatabase = require('./config/init-db');
const seedData = require('./config/seed-data');
initDatabase();
seedData();

// 健康检查
app.get('/api/health', (req, res) => {
  const db = require('./config/db');
  try {
    db.get('SELECT 1 AS ok');
    res.json({ status: 'ok', time: new Date().toISOString() });
  } catch (e) {
    res.status(500).json({ status: 'error', message: e.message });
  }
});

// 注册路由
app.use('/api/tables', require('./routes/tables'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/menu', require('./routes/menu'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/ingredients', require('./routes/ingredients'));
app.use('/api/inventory', require('./routes/inventory'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/upload', require('./routes/upload'));

// 所有前端路由指向 index.html（SPA）
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 错误处理
app.use((err, req, res, next) => {
  console.error('服务器错误:', err);
  res.status(500).json({ code: 500, message: '服务器内部错误' });
});

app.listen(PORT, () => {
  console.log(`🍽️ 餐饮收银系统启动成功`);
  console.log(`   Web访问: http://127.0.0.1:${PORT}`);
  console.log(`   API:     http://127.0.0.1:${PORT}/api/health`);
});
