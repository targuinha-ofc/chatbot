const jwt = require('jsonwebtoken');
const Mensagem = require('../models/Mensagem');
const MensagemSala = require('../models/MensagemSala');
const { responderNaSala } = require('../controllers/chatController');

const gatilhoModeracao = /@(?:gemini|bot)\b|\b(?:porra|merda|caralho|cacete|puta|puto|foda|fodase)\b/i;

function configurarChatSocket(io) {
    io.use(autenticarSocket);
    const analytics = io.of('/analytics');
    analytics.use(autenticarSocket);
    analytics.use((socket, next) => socket.usuario.role === 'admin'
        ? next()
        : next(new Error('Acesso permitido apenas para administradores.')));

    io.on('connection', async (socket) => {
        console.log(`Socket conectado: ${socket.usuario.nome}`);

        try {
            const historico = await MensagemSala.find()
                .sort({ dataHora: -1 })
                .limit(100)
                .lean();
            socket.emit('chat:historico', historico.reverse().map(mensagemSalaPublica));
        } catch (erro) {
            console.error('Erro ao carregar histórico da sala:', erro.message);
            socket.emit('chat:erro', { erro: 'Não foi possível carregar as mensagens da sala.' });
        }

        emitirUsuariosOnline(io);

        socket.on('chat:mensagem', async (dados, confirmar) => {
            const texto = typeof dados?.texto === 'string' ? dados.texto.trim() : '';

            if (!texto || texto.length > 4000) {
                if (typeof confirmar === 'function') confirmar({ erro: 'A mensagem deve ter entre 1 e 4000 caracteres.' });
                return;
            }

            try {
                const mensagem = await MensagemSala.create({
                    usuarioId: socket.usuario.id,
                    nome: socket.usuario.nome,
                    tipo: 'usuario',
                    texto
                });
                io.emit('chat:mensagem', mensagemSalaPublica(mensagem));
                if (typeof confirmar === 'function') confirmar({ sucesso: true });

                if (gatilhoModeracao.test(texto)) {
                    await publicarRespostaModerador(io, socket.usuario, texto);
                }
            } catch (erro) {
                console.error('Erro ao processar mensagem da sala:', erro.message);
                if (typeof confirmar === 'function') confirmar({ erro: 'Não foi possível enviar a mensagem.' });
            }
        });

        socket.on('disconnect', () => {
            console.log(`Socket desconectado: ${socket.usuario.nome}`);
            emitirUsuariosOnline(io);
        });
    });
}

async function publicarRespostaModerador(io, usuario, texto) {
    try {
        const { resposta, tokensGastos } = await responderNaSala(texto, usuario.nome);
        const mensagem = await MensagemSala.create({
            nome: 'Moderador Gemini',
            tipo: 'moderador',
            texto: resposta,
            tokensGastos
        });
        await Mensagem.create({
            usuarioId: usuario.id,
            role: 'model',
            parts: [{ text: resposta }],
            tokensGastos,
            origem: 'sala'
        });
        io.emit('chat:mensagem', mensagemSalaPublica(mensagem));
        io.of('/analytics').emit('novoGastoDeToken', tokensGastos);
    } catch (erro) {
        console.error('Erro na resposta do Moderador Gemini:', erro.message);
        io.emit('chat:erro', { erro: 'O Moderador Gemini não conseguiu responder agora.' });
    }
}

function autenticarSocket(socket, next) {
    const token = socket.handshake.auth?.token;

    if (!token) return next(new Error('Autenticação necessária.'));

    try {
        socket.usuario = jwt.verify(token, process.env.JWT_SECRET);
        return next();
    } catch (erro) {
        return next(new Error('Token inválido ou expirado.'));
    }
}

function mensagemSalaPublica(mensagem) {
    return {
        id: mensagem._id.toString(),
        nome: mensagem.nome,
        tipo: mensagem.tipo,
        texto: mensagem.texto,
        imagemUrl: mensagem.imagemUrl,
        dataHora: mensagem.dataHora
    };
}

function emitirUsuariosOnline(io) {
    io.emit('chat:online', io.engine.clientsCount);
}

module.exports = configurarChatSocket;