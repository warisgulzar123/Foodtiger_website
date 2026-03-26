const express = require('express');
const router = express.Router();
const { 
    getChatHistory, 
    sendMessage, 
    markAsRead, 
    getUnreadCount,
    getChatParticipants 
} = require('../controllers/chatController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/unread-count', getUnreadCount);
router.get('/:orderId/participants', getChatParticipants);
router.get('/:orderId', getChatHistory);
router.post('/:orderId/message', sendMessage);
router.put('/:orderId/read', markAsRead);

module.exports = router;
