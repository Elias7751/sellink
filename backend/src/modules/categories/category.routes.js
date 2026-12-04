const express = require('express');
const {
    getCategories,
    getAdminCategories,
    createCategory,
    updateCategory,
    deleteCategory
} = require('./category.controller');
const { protect, authorize, requirePermission } = require('../../middleware/auth');
const { cacheMiddleware } = require('../../middleware/cache');

const router = express.Router();

router.route('/')
    .get(cacheMiddleware(300), getCategories)
    .post(protect, authorize('admin'), requirePermission('categories.manage'), createCategory);

router.get('/admin', protect, authorize('admin'), requirePermission('categories.manage'), getAdminCategories);

router.route('/:id')
    .put(protect, authorize('admin'), requirePermission('categories.manage'), updateCategory)
    .delete(protect, authorize('admin'), requirePermission('categories.manage'), deleteCategory);

module.exports = router;
