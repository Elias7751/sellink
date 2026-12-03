const express = require('express');
const { getSettings, updateSettings } = require('./setting.controller');
const { protect, authorize, requireAnyPermission } = require('../../middleware/auth');

const router = express.Router();

router.route('/')
    .get(getSettings)
    .put(protect, authorize('admin'), requireAnyPermission('settings.manage', 'settings.legal'), updateSettings);

module.exports = router;
