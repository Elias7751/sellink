const express = require('express');
const { verifyWebhook, receiveWebhook, simulateIncomingMessage } = require('./whatsapp.controller');
const { protect, authorize } = require('../../middleware/auth');

const router = express.Router();

router.get('/webhook', verifyWebhook);
router.post('/webhook', receiveWebhook);
router.post('/simulate', protect, authorize('admin'), simulateIncomingMessage);

module.exports = router;
