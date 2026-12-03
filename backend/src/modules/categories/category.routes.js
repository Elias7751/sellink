const express = require('express');
const { getCategories, createCategory } = require('./category.controller');
const { protect, authorize, requirePermission } = require('../../middleware/auth');
const { cacheMiddleware } = require('../../middleware/cache');

const router = express.Router();

router.route('/')
    .get(cacheMiddleware(300), getCategories)
    .post(protect, authorize('admin'), requirePermission('categories.manage'), createCategory);

module.exports = router;
