const express = require('express');
const { createProduct, getProducts, getProductById, updateProduct, deleteProduct, getMyStoreProducts } = require('./product.controller');
const { protect } = require('../../middleware/auth');
const { cacheMiddleware } = require('../../middleware/cache');
const validate = require('../../middleware/validate');
const { createProduct: createProductSchema, updateProduct: updateProductSchema } = require('./product.validation');

const router = express.Router({ mergeParams: true }); // mergeParams يتيح الوصول لـ :storeId من مسارات المتاجر

// مسارات عامة
router.get('/', cacheMiddleware(300), getProducts); // Cache for 5 minutes
router.get('/:id', cacheMiddleware(300), getProductById);

// مسارات محمية
router.get('/store/my', protect, getMyStoreProducts);
router.post('/', protect, validate(createProductSchema), createProduct);
router.put('/:id', protect, validate(updateProductSchema), updateProduct);
router.delete('/:id', protect, deleteProduct);

module.exports = router;
