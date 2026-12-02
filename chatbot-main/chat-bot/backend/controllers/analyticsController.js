const Mensagem = require('../models/Mensagem');
const MensagemSala = require('../models/MensagemSala');
const Usuario = require('../models/Usuario');

const DIAS_NO_GRAFICO = 14;

// Toda a soma é feita dentro do MongoDB (Aggregation Pipeline), nunca em laços no Node.
const agruparTotais = { $group: { _id: null, totalTokens: { $sum: '$tokensGastos' }, totalMensagens: { $sum: 1 } } };

function agruparPorDia(inicio) {
    return [
        { $match: { dataHora: { $gte: inicio } } },
        {
            $group: {
                _id: { $dateToString: { format: '%Y-%m-%d', date: '$dataHora', timezone: 'America/Sao_Paulo' } },
                tokens: { $sum: '$tokensGastos' },
                mensagens: { $sum: 1 }
            }
        },
        { $sort: { _id: 1 } }
    ];
}

async function obterTokens(req, res) {
    try {
        const inicio = new Date(Date.now() - DIAS_NO_GRAFICO * 24 * 60 * 60 * 1000);
        const [totaisChat, totaisSala, diasChat, diasSala, totalUsuarios] = await Promise.all([
            Mensagem.aggregate([agruparTotais]),
            MensagemSala.aggregate([agruparTotais]),
            Mensagem.aggregate(agruparPorDia(inicio)),
            MensagemSala.aggregate(agruparPorDia(inicio)),
            Usuario.countDocuments()
        ]);

        const chat = totaisChat[0] || { totalTokens: 0, totalMensagens: 0 };
        const sala = totaisSala[0] || { totalTokens: 0, totalMensagens: 0 };
        const dias = new Map();

        for (const item of [...diasChat, ...diasSala]) {
            const atual = dias.get(item._id) || { dia: item._id, tokens: 0, mensagens: 0 };
            atual.tokens += item.tokens;
            atual.mensagens += item.mensagens;
            dias.set(item._id, atual);
        }

        return res.status(200).json({
            totalTokens: chat.totalTokens + sala.totalTokens,
            totalMensagens: chat.totalMensagens + sala.totalMensagens,
            totalUsuarios,
            porDia: [...dias.values()].sort((a, b) => a.dia.localeCompare(b.dia))
        });
    } catch (erro) {
        console.error('Erro nas métricas:', erro.message);
        return res.status(500).json({ erro: 'Não foi possível carregar as métricas.' });
    }
}

module.exports = { obterTokens };
