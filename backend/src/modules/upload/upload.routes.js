const express = require('express');
const { uploadSingle, uploadMultiple } = require('./upload.controller');
const { singleImage, multipleImages } = require('../../middleware/upload');
const { protect } = require('../../middleware/auth');

const router = express.Router();

// رفع صورة فردية
router.post('/single', protect, singleImage('image'), uploadSingle);

// رفع عدة صور (للمنتجات والمعارض)
router.post('/multiple', protect, multipleImages('images', 5), uploadMultiple);

module.exports = router;
