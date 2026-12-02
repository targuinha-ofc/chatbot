const mongoose = require('mongoose');

// Um jogador por usuário autenticado. A identidade vem do JWT, nunca do front-end.
const jogadorSchema = new mongoose.Schema({
    usuarioId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true, unique: true },
    nome: { type: String, required: true, trim: true },
    xp: { type: Number, default: 0, min: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Jogador', jogadorSchema, 'jogadores');
