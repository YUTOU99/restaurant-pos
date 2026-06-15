-- ============================================================
-- 餐饮收银系统 - MySQL 数据库表结构 (schema.sql)
-- 对标美团点餐收银系统完整数据模型
-- ============================================================

-- 创建数据库
CREATE DATABASE IF NOT EXISTS restaurant_pos DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE restaurant_pos;

-- -----------------------------------------------------------
-- 1. 桌台表 (tables)
-- -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `tables` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '桌台ID',
  `name` VARCHAR(50) NOT NULL COMMENT '桌台名称(如: A01、大厅1号)',
  `capacity` TINYINT UNSIGNED NOT NULL DEFAULT 4 COMMENT '最大容纳人数',
  `status` ENUM('free','occupied','reserved') NOT NULL DEFAULT 'free' COMMENT '状态: free=空闲, occupied=占用, reserved=预定',
  `sort_order` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '排序序号',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  INDEX `idx_status` (`status`),
  INDEX `idx_sort` (`sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='桌台表';

-- -----------------------------------------------------------
-- 2. 菜品分类表 (categories)
-- -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `categories` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '分类ID',
  `name` VARCHAR(100) NOT NULL COMMENT '分类名称(如: 热菜、凉菜、主食、饮品)',
  `sort_order` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '排序序号(越小越前)',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_sort` (`sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='菜品分类表';

-- -----------------------------------------------------------
-- 3. 菜品表 (menu_items)
-- -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `menu_items` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '菜品ID',
  `category_id` INT UNSIGNED NOT NULL COMMENT '所属分类ID',
  `name` VARCHAR(200) NOT NULL COMMENT '菜品名称',
  `price` DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '售价',
  `image` VARCHAR(500) DEFAULT NULL COMMENT '菜品图片URL',
  `status` ENUM('on','off') NOT NULL DEFAULT 'on' COMMENT '状态: on=上架, off=下架',
  `sort_order` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '排序序号',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_category` (`category_id`),
  INDEX `idx_status` (`status`),
  INDEX `idx_sort` (`sort_order`),
  CONSTRAINT `fk_menu_category` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='菜品表';

-- -----------------------------------------------------------
-- 4. 订单表 (orders)
-- -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `orders` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '订单ID',
  `table_id` INT UNSIGNED NOT NULL COMMENT '所属桌台ID',
  `order_no` VARCHAR(50) NOT NULL COMMENT '订单编号(时间戳+随机数)',
  `people_count` TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT '就餐人数',
  `status` ENUM('pending','paid','cancelled') NOT NULL DEFAULT 'pending' COMMENT '状态: pending=待支付, paid=已支付, cancelled=已取消',
  `total_amount` DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '菜品原价总额',
  `discount` DECIMAL(5,2) NOT NULL DEFAULT 1.00 COMMENT '整单折扣率(如0.85=85折)',
  `discount_amount` DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '折扣优惠金额',
  `final_amount` DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '最终支付金额',
  `remark` VARCHAR(500) DEFAULT NULL COMMENT '备注',
  `paid_at` DATETIME DEFAULT NULL COMMENT '支付时间',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_order_no` (`order_no`),
  INDEX `idx_table` (`table_id`),
  INDEX `idx_status` (`status`),
  INDEX `idx_created` (`created_at`),
  CONSTRAINT `fk_order_table` FOREIGN KEY (`table_id`) REFERENCES `tables`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='订单表';

-- -----------------------------------------------------------
-- 5. 订单菜品明细表 (order_items)
-- -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `order_items` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '明细ID',
  `order_id` INT UNSIGNED NOT NULL COMMENT '订单ID',
  `menu_item_id` INT UNSIGNED NOT NULL COMMENT '菜品ID',
  `item_name` VARCHAR(200) NOT NULL COMMENT '下单时菜品名称(冗余, 防止菜品改名后历史订单丢失)',
  `unit_price` DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '下单时单品售价',
  `quantity` INT UNSIGNED NOT NULL DEFAULT 1 COMMENT '数量',
  `item_discount` DECIMAL(5,2) NOT NULL DEFAULT 1.00 COMMENT '单品折扣(1.00=无折扣)',
  `is_gift` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否赠送(1=赠送, 0=正常)',
  `subtotal` DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '小计金额(price*quantity*discount)',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_order` (`order_id`),
  INDEX `idx_menu_item` (`menu_item_id`),
  CONSTRAINT `fk_order_item_order` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_order_item_menu` FOREIGN KEY (`menu_item_id`) REFERENCES `menu_items`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='订单菜品明细表';

-- -----------------------------------------------------------
-- 6. 支付记录表 (payments)
-- -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `payments` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '支付ID',
  `order_id` INT UNSIGNED NOT NULL COMMENT '订单ID',
  `amount` DECIMAL(10,2) NOT NULL COMMENT '支付金额',
  `method` ENUM('cash','wechat','alipay') NOT NULL COMMENT '支付方式: cash=现金, wechat=微信, alipay=支付宝',
  `paid_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '支付时间',
  INDEX `idx_order` (`order_id`),
  INDEX `idx_method` (`method`),
  INDEX `idx_paid_at` (`paid_at`),
  CONSTRAINT `fk_payment_order` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='支付记录表';

-- -----------------------------------------------------------
-- 7. 食材表 (ingredients)
-- -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `ingredients` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '食材ID',
  `name` VARCHAR(200) NOT NULL COMMENT '食材名称(如: 鸡腿肉、青椒、食用油)',
  `unit` VARCHAR(20) NOT NULL DEFAULT '斤' COMMENT '单位(斤/克/个/袋)',
  `stock_quantity` DECIMAL(12,2) NOT NULL DEFAULT 0.00 COMMENT '当前库存数量',
  `unit_price` DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '最近采购单价',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='食材表';

-- -----------------------------------------------------------
-- 8. 菜品食材关联表 (menu_ingredients) - 记录每份菜品消耗多少食材
-- -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `menu_ingredients` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `menu_item_id` INT UNSIGNED NOT NULL COMMENT '菜品ID',
  `ingredient_id` INT UNSIGNED NOT NULL COMMENT '食材ID',
  `quantity_per_serving` DECIMAL(12,4) NOT NULL DEFAULT 0.0000 COMMENT '每份消耗量',
  UNIQUE KEY `uk_menu_ingredient` (`menu_item_id`,`ingredient_id`),
  CONSTRAINT `fk_mi_menu` FOREIGN KEY (`menu_item_id`) REFERENCES `menu_items`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_mi_ingredient` FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='菜品食材关联表';

-- -----------------------------------------------------------
-- 9. 入库记录表 (inventory_in)
-- -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `inventory_in` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '入库ID',
  `ingredient_id` INT UNSIGNED NOT NULL COMMENT '食材ID',
  `quantity` DECIMAL(12,2) NOT NULL COMMENT '入库数量',
  `unit_price` DECIMAL(10,2) NOT NULL COMMENT '采购单价',
  `total_amount` DECIMAL(12,2) NOT NULL COMMENT '总入库金额(quantity * unit_price)',
  `supplier` VARCHAR(200) DEFAULT NULL COMMENT '供应商',
  `operator` VARCHAR(100) DEFAULT NULL COMMENT '经手人',
  `remark` VARCHAR(500) DEFAULT NULL COMMENT '备注',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '入库时间',
  INDEX `idx_ingredient` (`ingredient_id`),
  INDEX `idx_created` (`created_at`),
  CONSTRAINT `fk_in_in_ingredient` FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='入库记录表';

-- -----------------------------------------------------------
-- 10. 出库记录表 (inventory_out) - 自动关联订单生成
-- -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `inventory_out` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '出库ID',
  `order_id` INT UNSIGNED NOT NULL COMMENT '关联订单ID',
  `order_item_id` INT UNSIGNED DEFAULT NULL COMMENT '关联订单明细ID',
  `menu_item_id` INT UNSIGNED NOT NULL COMMENT '菜品ID',
  `ingredient_id` INT UNSIGNED NOT NULL COMMENT '食材ID',
  `quantity` DECIMAL(12,4) NOT NULL COMMENT '出库消耗数量',
  `unit_cost` DECIMAL(12,4) NOT NULL COMMENT '加权平均出库单价',
  `total_cost` DECIMAL(12,2) NOT NULL COMMENT '出库总成本',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_order` (`order_id`),
  INDEX `idx_ingredient` (`ingredient_id`),
  INDEX `idx_created` (`created_at`),
  CONSTRAINT `fk_out_order` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_out_ingredient` FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='出库记录表';

-- -----------------------------------------------------------
-- 11. 每日汇总表 (daily_summaries)
-- -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `daily_summaries` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `summary_date` DATE NOT NULL COMMENT '汇总日期',
  `total_revenue` DECIMAL(14,2) NOT NULL DEFAULT 0.00 COMMENT '总营收',
  `total_cost` DECIMAL(14,2) NOT NULL DEFAULT 0.00 COMMENT '总食材成本',
  `total_profit` DECIMAL(14,2) NOT NULL DEFAULT 0.00 COMMENT '纯利润(revenue - cost)',
  `order_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '订单数',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_date` (`summary_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='每日汇总表';

-- -----------------------------------------------------------
-- 12. 菜品操作日志表 (menu_logs) - 记录赠送/打折等操作
-- -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `menu_logs` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `order_id` INT UNSIGNED NOT NULL,
  `order_item_id` INT UNSIGNED DEFAULT NULL,
  `action` ENUM('add','remove','gift','discount','modify') NOT NULL COMMENT '操作类型',
  `detail` VARCHAR(500) DEFAULT NULL COMMENT '操作详情',
  `operator` VARCHAR(100) DEFAULT '店员' COMMENT '操作人',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_order` (`order_id`),
  CONSTRAINT `fk_log_order` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='菜品操作日志表';

-- -----------------------------------------------------------
-- 初始数据预设
-- -----------------------------------------------------------

-- 预设示例桌台 (16台)
INSERT INTO `tables` (`name`, `capacity`, `sort_order`) VALUES
('大厅1号', 4, 1),
('大厅2号', 4, 2),
('大厅3号', 6, 3),
('大厅4号', 6, 4),
('大厅5号', 8, 5),
('大厅6号', 8, 6),
('包厢1号', 10, 7),
('包厢2号', 12, 8),
('包厢3号', 10, 9),
('卡座1号', 2, 10),
('卡座2号', 2, 11),
('卡座3号', 4, 12),
('卡座4号', 4, 13),
('卡座5号', 4, 14),
('户外1号', 4, 15),
('户外2号', 6, 16);

-- 预设示例菜品分类
INSERT INTO `categories` (`name`, `sort_order`) VALUES
('热菜', 1),
('凉菜', 2),
('主食', 3),
('汤品', 4),
('饮品', 5),
('甜品', 6);

-- 预设示例菜品
INSERT INTO `menu_items` (`category_id`, `name`, `price`, `status`) VALUES
(1, '宫保鸡丁', 38.00, 'on'),
(1, '鱼香肉丝', 36.00, 'on'),
(1, '麻婆豆腐', 28.00, 'on'),
(1, '回锅肉', 42.00, 'on'),
(1, '水煮鱼', 68.00, 'on'),
(1, '干锅花菜', 32.00, 'on'),
(2, '凉拌黄瓜', 16.00, 'on'),
(2, '口水鸡', 28.00, 'on'),
(2, '夫妻肺片', 32.00, 'on'),
(2, '皮蛋豆腐', 18.00, 'on'),
(3, '米饭', 3.00, 'on'),
(3, '炒面', 18.00, 'on'),
(3, '炒饭', 16.00, 'on'),
(4, '紫菜蛋花汤', 12.00, 'on'),
(4, '酸辣汤', 15.00, 'on'),
(5, '可乐', 5.00, 'on'),
(5, '雪碧', 5.00, 'on'),
(5, '青岛啤酒', 8.00, 'on'),
(6, '红糖糍粑', 22.00, 'on'),
(6, '芒果布丁', 18.00, 'on');
