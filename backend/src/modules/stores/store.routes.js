const express = require('express');
const {
    createStore,
    getStores,
    getStoreBySlug,
    updateStore,
    getMyStore,
    updateMyStore,
    toggleAvailability,
    getMyStoreLedger,
    getStoreDrivers,
    createStoreDriver,
    updateStoreDriver,
    deleteStoreDriver
} = require('./store.controller');
const { protect } = require('../../middleware/auth');
const { cacheMiddleware } = require('../../middleware/cache');
const validate = require('../../middleware/validate');
const { createStore: createStoreSchema } = require('./store.validation');
const productRoutes = require('../products/product.routes');

const router = express.Router();

// ربط مسار المنتجات المتداخل
router.use('/:storeId/products', productRoutes);

router.route('/')
    .get(cacheMiddleware(300), getStores)
    .post(protect, validate(createStoreSchema), createStore);

// يجب وضع هذا المسار قبل :slug لتجنب تعارضه مع المعرفات
router.route('/my-store')
    .get(protect, getMyStore)
    .put(protect, updateMyStore);
router.put('/my-store/availability', protect, toggleAvailability);
router.get('/my-store/ledger', protect, getMyStoreLedger);
router.route('/my-store/drivers')
    .get(protect, getStoreDrivers)
    .post(protect, createStoreDriver);
router.route('/my-store/drivers/:driverId')
    .put(protect, updateStoreDriver)
    .delete(protect, deleteStoreDriver);

router.route('/:slug')
    .get(cacheMiddleware(300), getStoreBySlug);

router.route('/:id')
    .put(protect, updateStore);

module.exports = router;
