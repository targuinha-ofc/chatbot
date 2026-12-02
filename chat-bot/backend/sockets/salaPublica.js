const jwt = require('jsonwebtoken');
const MensagemSala = require('../models/MensagemSala');
const { responderSala } = require('../controllers/chatController');

const NOME_BOT = '🤖 Moderador Gemini';
const GATILHO_BOT = /@(gemini|bot)\b/i;
const MAX_TEXTO = 1000;
const INTERVALO_MENSAGEM_MS = 400;
const INTERVALO_BOT_MS = 5000;
const TAMANHO_CONTEXTO = 12;

function registrarSala(io, { conectarMongo }) {
    const recentes = [];

    function lembrar(mensagem) {
        recentes.push({ autor: mensagem.autor, texto: mensagem.texto });
        if (recentes.length > TAMANHO_CONTEXTO) recentes.shift();
    }

    async function salvar(mensagem, tokens = 0) {
        try {
            await conectarMongo();
            await MensagemSala.create({
                autor: mensagem.autor,
                tipo: mensagem.tipo,
                texto: mensagem.texto,
                tokensGastos: tokens,
                dataHora: new Date(mensagem.hora)
            });
        } catch (erro) {
            console.error('Erro ao salvar mensagem da sala:', erro.message);
        }
    }

    async function carregarHistorico() {
        try {
            await conectarMongo();
            const docs = await MensagemSala.find().sort({ dataHora: -1, _id: -1 }).limit(30).lean();
            const mensagens = docs.reverse().map((doc) => ({
                autor: doc.autor,
                texto: doc.texto,
                tipo: doc.tipo,
                hora: doc.dataHora.toISOString()
            }));

            if (!recentes.length) mensagens.slice(-TAMANHO_CONTEXTO).forEach(lembrar);
            return mensagens;
        } catch (erro) {
            return [];
        }
    }

    // Só entra na sala quem apresentar um JWT válido.
    io.use((socket, next) => {
        try {
            socket.usuario = jwt.verify(socket.handshake.auth?.token, process.env.JWT_SECRET);
            return next();
        } catch (erro) {
            return next(new Error('Token inválido ou ausente.'));
        }
    });

    const anunciarOnline = () => io.emit('usuariosOnline', io.of('/').sockets.size);

    io.on('connection', async (socket) => {
        socket.ultimaMensagem = 0;
        socket.ultimaChamadaBot = 0;

        if (socket.usuario.role === 'admin') socket.join('admins');

        anunciarOnline();
        socket.emit('historicoSala', await carregarHistorico());

        socket.on('novaMensagem', async (dados) => {
            const texto = typeof dados?.texto === 'string' ? dados.texto.trim() : '';
            const agora = Date.now();

            if (!texto || texto.length > MAX_TEXTO) {
                return socket.emit('erroSala', `Envie uma mensagem de até ${MAX_TEXTO} caracteres.`);
            }

            if (agora - socket.ultimaMensagem < INTERVALO_MENSAGEM_MS) {
                return socket.emit('erroSala', 'Você está enviando mensagens rápido demais.');
            }

            socket.ultimaMensagem = agora;

            // O nome vem do token validado, nunca do que o cliente envia.
            const mensagem = { autor: socket.usuario.nome, texto, tipo: 'user', hora: new Date().toISOString() };
            io.emit('mensagemRecebida', mensagem);
            lembrar(mensagem);
            salvar(mensagem);

            if (!GATILHO_BOT.test(texto)) return;

            if (agora - socket.ultimaChamadaBot < INTERVALO_BOT_MS) {
                return socket.emit('erroSala', 'Aguarde alguns segundos antes de chamar o bot de novo.');
            }

            socket.ultimaChamadaBot = agora;

            let resposta;
            let tokens = 0;

            try {
                const resultado = await responderSala(recentes.slice(0, -1), mensagem.autor, texto);
                resposta = resultado.texto;
                tokens = resultado.tokens;
            } catch (erro) {
                console.error('Erro do bot na sala:', erro.message);
                resposta = 'Estou sem conexão com o Gemini agora. Tente de novo em instantes.';
            }

            const mensagemBot = { autor: NOME_BOT, texto: resposta, tipo: 'bot', hora: new Date().toISOString() };
            io.emit('mensagemRecebida', mensagemBot);
            lembrar(mensagemBot);
            salvar(mensagemBot, tokens);

            if (tokens) io.to('admins').emit('novoGastoDeToken', { tokens });
        });

        socket.on('disconnect', anunciarOnline);
    });
}

module.exports = { registrarSala };
