# 餐饮收银系统 🍽️

对标美团收银的完整餐饮收银系统，零配置一键启动。**Web 版**（SQLite + Express），浏览器直接使用，无需安装 MySQL 或微信开发者工具。

## 技术栈

| 模块 | 技术 |
|------|------|
| 后端 | Node.js + Express + better-sqlite3 |
| 数据库 | SQLite（零配置，自动建库） |
| 前端 | SPA（原生 JS + CSS，响应式设计） |
| 运行 | 任意浏览器直接访问 |

## 快速启动

```bash
# 1. 进入项目目录
cd restaurant-pos/server

# 2. 安装依赖（首次）
npm install

# 3. 启动服务
npm start

# 4. 打开浏览器访问
# http://localhost:3000
```

启动后自动完成：
- ✅ SQLite 数据库自动创建
- ✅ 17 张业务表自动建立
- ✅ 示例数据自动填充（16桌台 / 6分类 / 26菜品 / 17种食材）

## 功能一览

### 前台收银

| 功能 | 说明 |
|------|------|
| **桌台总览** | 网格视图，绿色=空闲/红色=占用，实时统计 |
| **一键开台** | 点击空闲桌台 → 输入人数 → 自动进入点菜 |
| **点菜系统** | 左分类 + 右菜品网格 + 底部已选栏，数量即时加减 |
| **买单结算** | 单品删除/赠送/打折 + 整单折扣（0.01~1.00） |
| **三种支付** | 现金 / 微信 / 支付宝 |
| **自动出库** | 支付后自动根据 BOM 扣减食材库存 |
| **每日汇总** | 自动计算当日营收/成本/利润 |

### 后台管理

| 功能 | 说明 |
|------|------|
| **经营概览** | 今日营收、订单数、待支付、占用桌台、热销 Top 5 |
| **桌台管理** | 桌台增删改 |
| **分类管理** | 菜品分类增删改 |
| **菜品管理** | 菜品 CRUD + 上架/下架状态切换 |
| **库存管理** | 食材 CRUD + 入库登记 + 入库/出库记录查询 |
| **数据报表** | 日报表、月报表、菜品销量排行 Top 10 |

## 项目结构

```
restaurant-pos/
├── server/
│   ├── app.js                # 后端入口（Express + 静态文件）
│   ├── package.json
│   ├── config/
│   │   ├── db.js             # SQLite 数据库连接
│   │   ├── init-db.js        # 自动建表（17张表 + 索引）
│   │   └── seed-data.js      # 示例数据填充
│   ├── routes/               # 8 个路由模块
│   │   ├── tables.js         # 桌台 API
│   │   ├── categories.js     # 分类 API
│   │   ├── menu.js           # 菜品 API
│   │   ├── orders.js         # 订单 API（开台/点菜/支付核心逻辑）
│   │   ├── ingredients.js    # 食材 API
│   │   ├── inventory.js      # 出入库 API
│   │   ├── reports.js        # 报表 API（日报/月报/销量）
│   │   └── upload.js         # 图片上传
│   ├── public/               # Web 前端
│   │   ├── index.html        # SPA 主页
│   │   ├── css/style.css     # 样式（响应式）
│   │   └── js/
│   │       ├── api.js        # API 客户端
│   │       └── app.js        # 应用逻辑
│   └── uploads/              # 上传图片
├── database/schema.sql       # MySQL 建表脚本（备查）
└── README.md
```

## API 接口

所有 API 以 `/api/` 开头，`code: 0` 表示成功。

### 桌台
- `GET /api/tables` — 获取所有桌台
- `POST /api/tables` — 新增桌台
- `PUT /api/tables/:id` — 更新桌台
- `DELETE /api/tables/:id` — 删除桌台

### 分类
- `GET /api/categories` — 获取分类
- `POST /api/categories` — 新增分类
- `PUT /api/categories/:id` — 更新分类
- `DELETE /api/categories/:id` — 删除分类

### 菜品
- `GET /api/menu` — 获取菜品（支持 `?category_id=1&status=on`）
- `POST /api/menu` — 新增菜品
- `PUT /api/menu/:id` — 更新菜品
- `DELETE /api/menu/:id` — 删除菜品

### 订单（核心）
- `GET /api/orders` — 订单列表（支持 `?table_id=1&status=pending&date=2026-01-01`）
- `GET /api/orders/:id` — 订单详情（含菜品明细 + 支付记录）
- `POST /api/orders` — 开台（自动生成订单号 + 更新桌台状态）
- `POST /api/orders/:id/items` — 添加菜品（支持批量 + 同菜累加）
- `PUT /api/orders/:id/items/:itemId` — 修改菜品（数量/赠送/打折）
- `DELETE /api/orders/:id/items/:itemId` — 删除菜品
- `PUT /api/orders/:id/discount` — 整单折扣
- `POST /api/orders/:id/pay` — 支付买单（自动出库 + 汇总）
- `PUT /api/orders/:id/cancel` — 取消订单

### 食材与库存
- `GET /api/ingredients` — 获取食材
- `POST /api/ingredients` — 新增食材
- `PUT /api/ingredients/:id` — 更新食材
- `DELETE /api/ingredients/:id` — 删除食材
- `POST /api/inventory/in` — 食材入库
- `GET /api/inventory/in` — 入库记录（分页）
- `GET /api/inventory/out` — 出库记录（分页）

### 报表
- `GET /api/reports/dashboard` — 经营概览
- `GET /api/reports/daily` — 日报表（支持日期范围）
- `GET /api/reports/monthly` — 月报表
- `GET /api/reports/sales` — 菜品销量排行
- `GET /api/reports/ingredient-usage` — 食材消耗报表

## 数据模型

核心表关系：

```
tables ─── orders ─── order_items ─── menu_items
                 │                        │
                 ├── payments             ├── categories
                 │                        │
                 └── inventory_out ───────┤
                          │               │
                     ingredients ─────────┤
                          │               │
                     inventory_in    menu_ingredients
                     
daily_summaries (每日自动汇总)
menu_logs (操作日志)
```
