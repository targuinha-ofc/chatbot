require('dotenv').config();

const cors = require('cors');
const express = require('express');
const mongoose = require('mongoose');
const authRoutes = require('./routes/authRoutes');
const chatRoutes = require('./routes/chatRoutes');
const { conversarPublico } = require('./controllers/chatController');

const apiKey = process.env.GEMINI_API_KEY;
const mongoUri = process.env.MONGO_URI;
const porta = process.env.PORT || 3000;
const origensCors = new Set([
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:5500',
    'http://127.0.0.1:5500',
    'https://chatbot-flame-nu.vercel.app',
    ...(process.env.CORS_ORIGINS || '')
        .split(',')
        .map((origem) => origem.trim())
        .filter(Boolean)
]);

if (!apiKey) {
    console.error('ERRO: GEMINI_API_KEY não encontrada.');
    process.exit(1);
}

const app = express();

app.use(cors({
    origin: (origem, callback) => {
        if (!origem || origensCors.has(origem)) {
            return callback(null, true);
        }

        return callback(null, false);
    }
}));
app.use(express.json());

app.get('/api/status', (req, res) => {
    res.status(200).json({ status: 'Servidor da IA Operacional' });
});

app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: 'ok',
        servico: 'campo-aberto',
        timestamp: new Date().toISOString()
    });
});

let conexaoMongo;

function conectarMongo() {
    if (!mongoUri) {
        return Promise.reject(new Error('MONGO_URI não configurada.'));
    }

    if (!conexaoMongo) {
        conexaoMongo = mongoose.connect(mongoUri)
            .then(() => console.log('Conectado ao MongoDB Atlas.'))
            .catch((erro) => {
                conexaoMongo = undefined;
                throw erro;
            });
    }

    return conexaoMongo;
}

async function exigirMongo(req, res, next) {
    try {
        await conectarMongo();
        return next();
    } catch (erro) {
        console.error('ERRO ao conectar ao MongoDB Atlas:', erro.message);
        return res.status(503).json({ erro: 'Banco de dados indisponível.' });
    }
}

app.post('/api/chat', conversarPublico);
app.use('/api/auth', exigirMongo, authRoutes);
app.use('/api/chat', exigirMongo, chatRoutes);

if (require.main === module) {
    app.listen(porta, () => {
        console.log(`Servidor da IA rodando em http://localhost:${porta}`);
        console.log(`Rota disponível: POST http://localhost:${porta}/api/chat`);
    });
}

module.exports = app;