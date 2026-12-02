require('dotenv').config();

const http = require('http');
const cors = require('cors');
const express = require('express');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const { Server } = require('socket.io');
const authRoutes = require('./routes/authRoutes');
const chatRoutes = require('./routes/chatRoutes');
const rankingRoutes = require('./routes/rankingRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const { conversarPublico } = require('./controllers/chatController');
const { registrarSala } = require('./sockets/salaPublica');

const apiKey = process.env.GEMINI_API_KEY;
const mongoUri = process.env.MONGO_URI;
const porta = process.env.PORT || 3000;
const origensCors = new Set([
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:5500',
    'http://127.0.0.1:5500',
    'https://frontend-rouge-beta-68.vercel.app',
    ...(process.env.CORS_ORIGINS || '')
        .split(',')
        .map((origem) => origem.trim().replace(/\/+$/, ''))
        .filter(Boolean)
]);

if (!apiKey) {
    console.error('ERRO: GEMINI_API_KEY não encontrada.');
    process.exit(1);
}

const app = express();

// O Render fica atrás de um proxy; necessário para o rate limit ver o IP real.
app.set('trust proxy', 1);

// Domínios de produção/preview do projeto "frontend" no time targuinha-ofcs na Vercel.
const origemVercelDoProjeto = /^https:\/\/frontend(-[a-z0-9-]+)?-targuinha-ofcs-projects\.vercel\.app$/;

const origemPermitida = (origem) => !origem || origensCors.has(origem) || origemVercelDoProjeto.test(origem);

app.use(cors({
    origin: (origem, callback) => callback(null, origemPermitida(origem))
}));
app.use(express.json({ limit: '100kb' }));

const limiteAuth = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { erro: 'Muitas tentativas. Aguarde alguns minutos.' }
});
const limiteChatPublico = rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { erro: 'Muitas requisições. Aguarde um minuto.' }
});

app.get('/api/status', (req, res) => {
    res.status(200).json({ status: 'Servidor da IA Operacional' });
});

let conexaoMongo;

function conectarMongo() {
    if (!mongoUri) {
        return Promise.reject(new Error('MONGO_URI não configurada.'));
    }

    if (!conexaoMongo) {
        conexaoMongo = mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 8000 })
            .then(() => console.log('Conectado ao MongoDB Atlas.'))
            .catch((erro) => {
                conexaoMongo = undefined;
                throw erro;
            });
    }

    return conexaoMongo;
}

// Health check público: confirma que a API está viva e que o MongoDB responde.
app.get('/api/health', async (req, res) => {
    const base = {
        servico: 'campo-aberto',
        // Apenas true/false, nunca os valores: ajuda a achar variável faltando no Render.
        integracoes: {
            gemini: Boolean(process.env.GEMINI_API_KEY),
            cloudinary: Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET),
            clima: Boolean(process.env.WEATHER_API_KEY),
            jwt: Boolean(process.env.JWT_SECRET)
        },
        timestamp: new Date().toISOString()
    };

    try {
        await conectarMongo();
        await Promise.race([
            mongoose.connection.db.admin().ping(),
            new Promise((_, rejeitar) => setTimeout(() => rejeitar(new Error('timeout')), 5000))
        ]);

        return res.status(200).json({ status: 'ok', bancoDeDados: 'conectado', ...base });
    } catch (erro) {
        console.error('Health check: banco indisponível:', erro.message);
        return res.status(503).json({ status: 'erro', bancoDeDados: 'desconectado', ...base });
    }
});

async function exigirMongo(req, res, next) {
    try {
        await conectarMongo();
        return next();
    } catch (erro) {
        console.error('ERRO ao conectar ao MongoDB Atlas:', erro.message);
        return res.status(503).json({ erro: 'Banco de dados indisponível.' });
    }
}

app.post('/api/chat', limiteChatPublico, conversarPublico);
app.use('/api/auth', limiteAuth, exigirMongo, authRoutes);
app.use('/api/chat', exigirMongo, chatRoutes);
app.use('/api/ranking', exigirMongo, rankingRoutes);
app.use('/api/analytics', exigirMongo, analyticsRoutes);

const servidor = http.createServer(app);
const io = new Server(servidor, {
    cors: { origin: (origem, callback) => callback(null, origemPermitida(origem)) }
});

registrarSala(io, { conectarMongo });

if (require.main === module) {
    servidor.listen(porta, () => {
        console.log(`Servidor da IA rodando na porta ${porta}`);
    });
}

module.exports = app;
