const express = require('express');
const router = express.Router();
const { search, getSuggestions, getPopularSearches } = require('../controllers/searchController');

// Public routes
router.get('/', search);
router.get('/suggestions', getSuggestions);
router.get('/popular', getPopularSearches);

module.exports = router;
