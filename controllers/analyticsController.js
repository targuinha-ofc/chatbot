const Mensagem = require('../models/Mensagem');
const Usuario = require('../models/Usuario');

async function obterAnalytics(req, res) {
    try {
        const inicioHoje = new Date();
        inicioHoje.setUTCHours(0, 0, 0, 0);

        const [agregados, totalUsuarios] = await Promise.all([
            Mensagem.aggregate([
                {
                    $facet: {
                        resumo: [
                            {
                                $group: {
                                    _id: null,
                                    totalTokens: { $sum: '$tokensGastos' },
                                    totalMensagens: { $sum: 1 },
                                    respostasIA: { $sum: { $cond: [{ $eq: ['$role', 'model'] }, 1, 0] } }
                                }
                            }
                        ],
                        porDia: [
                            { $match: { role: 'model' } },
                            {
                                $group: {
                                    _id: { $dateToString: { format: '%Y-%m-%d', date: '$dataHora', timezone: 'UTC' } },
                                    tokens: { $sum: '$tokensGastos' },
                                    respostas: { $sum: 1 }
                                }
                            },
                            { $sort: { _id: -1 } },
                            { $limit: 30 },
                            { $sort: { _id: 1 } }
                        ],
                        hoje: [
                            { $match: { role: 'model', dataHora: { $gte: inicioHoje } } },
                            {
                                $group: {
                                    _id: null,
                                    tokens: { $sum: '$tokensGastos' },
                                    respostas: { $sum: 1 }
                                }
                            }
                        ],
                        porHora: [
                            { $match: { role: 'model', dataHora: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } },
                            {
                                $group: {
                                    _id: { $dateToString: { format: '%H:00', date: '$dataHora', timezone: 'UTC' } },
                                    respostas: { $sum: 1 },
                                    tokens: { $sum: '$tokensGastos' }
                                }
                            },
                            { $sort: { _id: 1 } }
                        ]
                    }
                }
            ]),
            Usuario.countDocuments()
        ]);

        const dados = agregados[0] || {};
        const resumo = dados.resumo?.[0] || { totalTokens: 0, totalMensagens: 0, respostasIA: 0 };
        const hoje = dados.hoje?.[0] || { tokens: 0, respostas: 0 };

        return res.status(200).json({
            totalTokens: resumo.totalTokens,
            totalMensagens: resumo.totalMensagens,
            respostasIA: resumo.respostasIA,
            totalUsuarios,
            tokensHoje: hoje.tokens,
            respostasHoje: hoje.respostas,
            porDia: dados.porDia || [],
            porHora: dados.porHora || []
        });
    } catch (erro) {
        console.error('Erro ao calcular analytics:', erro.message);
        return res.status(500).json({ erro: 'Não foi possível carregar as métricas.' });
    }
}

module.exports = { obterAnalytics };