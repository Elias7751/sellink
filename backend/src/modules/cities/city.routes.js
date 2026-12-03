const express = require('express');
const { getCities, createCity, createArea } = require('./city.controller');
const { protect, authorize, requirePermission } = require('../../middleware/auth');

const router = express.Router();

router.route('/')
    .get(getCities)
    .post(protect, authorize('admin'), requirePermission('cities.manage'), createCity);

router.route('/:cityId/areas')
    .post(protect, authorize('admin'), requirePermission('cities.manage'), createArea);

module.exports = router;
