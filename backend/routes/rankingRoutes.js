const express = require('express');
const autenticarToken = require('../middlewares/authMiddleware');
const { obterRanking } = require('../controllers/rankingController');

const router = express.Router();

router.get('/', autenticarToken, obterRanking);

module.exports = router;
