/**
 * 文件上传路由 - /api/upload
 * 上传菜品图片等资源文件
 */
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

// 配置文件存储
const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// 菜品图片子目录
const menuDir = path.join(uploadDir, 'menu');
if (!fs.existsSync(menuDir)) {
  fs.mkdirSync(menuDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, menuDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    const filename = `${uuidv4()}${ext}`;
    cb(null, filename);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/jpg'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('仅支持 JPG/PNG/GIF/WebP 格式图片'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB
});

/**
 * POST /api/upload/menu - 上传菜品图片
 * form-data: file (图片文件)
 */
router.post('/menu', upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.json({ code: 400, message: '请选择图片文件' });
    }
    const fileUrl = `/uploads/menu/${req.file.filename}`;
    res.json({ code: 0, data: { url: fileUrl, filename: req.file.filename }, message: '上传成功' });
  } catch (err) {
    console.error('文件上传失败:', err);
    res.status(500).json({ code: 500, message: err.message || '文件上传失败' });
  }
});

/**
 * DELETE /api/upload/menu/:filename - 删除已上传的图片
 */
router.delete('/menu/:filename', (req, res) => {
  try {
    const filePath = path.join(menuDir, req.params.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    res.json({ code: 0, message: '删除成功' });
  } catch (err) {
    console.error('删除文件失败:', err);
    res.status(500).json({ code: 500, message: '删除文件失败' });
  }
});

module.exports = router;
