/**
 * 数据库初始化脚本
 * 运行: node init-db.js
 * 功能: 执行 schema.sql，初始化表结构和示例数据
 */
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function initDatabase() {
  console.log('========================================');
  console.log('  餐饮收银系统 - 数据库初始化');
  console.log('========================================\n');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
    charset: 'utf8mb4'
  });

  try {
    console.log('[1/3] 连接数据库服务器...');
    console.log(`  主机: ${process.env.DB_HOST || '127.0.0.1'}`);
    console.log(`  端口: ${process.env.DB_PORT || '3306'}`);
    console.log(`  用户: ${process.env.DB_USER || 'root'}`);

    // 读取 SQL 文件
    const schemaPath = path.join(__dirname, '..', 'database', 'schema.sql');
    if (!fs.existsSync(schemaPath)) {
      console.error(`  ❌ schema.sql 文件不存在: ${schemaPath}`);
      process.exit(1);
    }

    console.log('\n[2/3] 读取 schema.sql...');
    const sql = fs.readFileSync(schemaPath, 'utf8');
    const statements = sql.split(';').filter(s => s.trim().length > 0);

    console.log(`  SQL 语句数: ${statements.length}`);

    console.log('\n[3/3] 执行建表和数据初始化...');
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    
    for (const stmt of statements) {
      const trimmed = stmt.trim();
      if (trimmed.length > 0) {
        try {
          await connection.query(trimmed);
        } catch (err) {
          // 跳过 "already exists" 类错误
          if (err.errno !== 1050 && err.errno !== 1061) {
            console.warn(`  ⚠️  语句执行警告: ${err.message.substring(0, 100)}`);
          }
        }
      }
    }

    await connection.query('SET FOREIGN_KEY_CHECKS = 1');

    console.log('\n✅ 数据库初始化完成！');
    console.log(`  数据库: ${process.env.DB_NAME || 'restaurant_pos'}`);
    console.log(`  包含: 12 张表 + 示例数据\n`);

    // 验证
    const [tables] = await connection.query(
      `SELECT TABLE_NAME, TABLE_ROWS FROM information_schema.tables 
       WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME`,
      [process.env.DB_NAME || 'restaurant_pos']
    );
    console.log('  已创建的表:');
    tables.forEach(t => {
      console.log(`    - ${t.TABLE_NAME} (${t.TABLE_ROWS || 0} 行)`);
    });

  } catch (err) {
    console.error('\n❌ 数据库初始化失败:', err.message);
    process.exit(1);
  } finally {
    await connection.end();
  }
}

initDatabase();
