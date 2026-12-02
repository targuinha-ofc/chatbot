const express = require('express');
const multer = require('multer');
const { conversar, limparMemoria, listarHistorico, analisarImagem } = require('../controllers/chatController');
const autenticarToken = require('../middlewares/authMiddleware');

const TIPOS_IMAGEM = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);

const router = express.Router();
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, callback) => {
        if (TIPOS_IMAGEM.has(file.mimetype)) return callback(null, true);
        return callback(new Error('Envie uma imagem JPEG, PNG, WebP ou HEIC de até 5 MB.'));
    }
});

router.use(autenticarToken);
router.get('/historico', listarHistorico);
router.post('/vision', (req, res, next) => {
    upload.single('imagem')(req, res, (erro) => {
        if (erro) return res.status(400).json({ erro: erro.message });
        return next();
    });
}, analisarImagem);
router.post('/conversa', conversar);
router.delete('/limpar', limparMemoria);

module.exports = router;
