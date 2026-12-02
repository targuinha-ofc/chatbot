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

module.exports = { obterRanking };
