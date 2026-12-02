const express = require('express');
const autenticarToken = require('../middlewares/authMiddleware');
const { obterRanking, obterMeuXP } = require('../controllers/rankingController');

const router = express.Router();

router.get('/meu', autenticarToken, obterMeuXP);
router.get('/', autenticarToken, obterRanking);

module.exports = router;
