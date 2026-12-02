const Jogador = require('../models/Jogador');

function tituloPorXp(xp) {
    if (xp > 500) return 'Lenda';
    if (xp >= 100) return 'Veterano';
    return 'Novato';
}

async function obterRanking(req, res) {
    try {
        const jogadores = await Jogador.find()
            .sort({ xp: -1, _id: 1 })
            .limit(10)
            .select('nome xp -_id')
            .lean();

        const ranking = jogadores.map((jogador, indice) => {
            const titulo = tituloPorXp(jogador.xp);
            return {
                posicao: indice + 1,
                nome: jogador.nome,
                xp: jogador.xp,
                titulo,
                exibicao: `${titulo}: ${jogador.nome}`
            };
        });

        return res.status(200).json({ ranking });
    } catch (erro) {
        console.error('Erro ao carregar ranking:', erro.message);
        return res.status(500).json({ erro: 'Não foi possível carregar o ranking.' });
    }
}

async function obterMeuXP(req, res) {
    try {
        const jogador = await Jogador.findOne({ usuarioId: req.usuario.id }).select('xp -_id').lean();
        const xp = jogador ? jogador.xp : 0;
        const posicao = jogador ? (await Jogador.countDocuments({ xp: { $gt: xp } })) + 1 : null;

        return res.status(200).json({ xp, titulo: tituloPorXp(xp), posicao });
    } catch (erro) {
        console.error('Erro ao carregar XP:', erro.message);
        return res.status(500).json({ erro: 'Não foi possível carregar o seu XP.' });
    }
}

module.exports = { obterRanking, obterMeuXP };
