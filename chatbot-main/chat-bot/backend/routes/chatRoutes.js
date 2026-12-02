const express = require('express');
const multer = require('multer');
const { conversar, limparMemoria, listarHistorico, analisarImagem } = require('../controllers/chatController');
const { conversarComDocumento } = require('../controllers/documentController');
const autenticarToken = require('../middlewares/authMiddleware');

const TIPOS_IMAGEM = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const TIPOS_DOCUMENTO = new Set(['application/pdf', 'text/plain']);

function criarUpload(tiposAceitos, mensagem) {
    return multer({
        storage: multer.memoryStorage(),
        limits: { fileSize: 5 * 1024 * 1024 },
        fileFilter: (req, file, callback) => {
            if (tiposAceitos.has(file.mimetype)) return callback(null, true);
            return callback(new Error(mensagem));
        }
    });
}

const uploadImagem = criarUpload(TIPOS_IMAGEM, 'Envie uma imagem JPEG, PNG, WebP ou HEIC de até 5 MB.');
const uploadDocumento = criarUpload(TIPOS_DOCUMENTO, 'Envie um documento PDF ou TXT de até 5 MB.');

function receberArquivo(upload, campo) {
    return (req, res, next) => {
        upload.single(campo)(req, res, (erro) => {
            if (erro) {
                const mensagem = erro.code === 'LIMIT_FILE_SIZE' ? 'O arquivo excede o limite de 5 MB.' : erro.message;
                return res.status(400).json({ erro: mensagem });
            }
            return next();
        });
    };
}

const router = express.Router();

router.use(autenticarToken);
router.get('/historico', listarHistorico);
router.post('/vision', receberArquivo(uploadImagem, 'imagem'), analisarImagem);
router.post('/documento', receberArquivo(uploadDocumento, 'documento'), conversarComDocumento);
router.post('/conversa', conversar);
router.delete('/limpar', limparMemoria);

module.exports = router;
