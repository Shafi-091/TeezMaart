const fs = require('fs');
const path = require('path');
const multer = require('multer');
const ApiError = require('./ApiError');

const uploadsRoot = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadsRoot)) {
  fs.mkdirSync(uploadsRoot, { recursive: true });
}

const storage = multer.diskStorage({
  destination(req, _file, cb) {
    const shopFolder = req.user?.shop_id ? String(req.user.shop_id) : 'general';
    const targetDir = path.join(uploadsRoot, shopFolder);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    cb(null, targetDir);
  },
  filename(_req, file, cb) {
    const safeName = String(file.originalname || 'image.png')
      .toLowerCase()
      .replace(/[^a-z0-9.\-_]/g, '-');
    cb(null, `${Date.now()}-${safeName}`);
  }
});

function fileFilter(_req, file, cb) {
  if (file.mimetype && file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new ApiError(400, 'Only image files are allowed.'), false);
  }
}

const uploadImageMiddleware = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }
});

module.exports = { uploadImageMiddleware, uploadsRoot };
