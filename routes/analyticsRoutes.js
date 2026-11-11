const express = require('express');
const autenticarToken = require('../middlewares/authMiddleware');
const apenasAdmin = require('../middlewares/apenasAdmin');
const { obterAnalytics } = require('../controllers/analyticsController');

const router = express.Router();

router.get('/tokens', autenticarToken, apenasAdmin, obterAnalytics);

module.exports = router;