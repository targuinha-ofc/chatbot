const mongoose = require('mongoose');

const mensagemSalaSchema = new mongoose.Schema({
    usuarioId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', default: null, index: true },
    nome: { type: String, required: true, trim: true },
    tipo: { type: String, enum: ['usuario', 'moderador'], required: true },
    texto: { type: String, required: true, maxlength: 4000 },
    tokensGastos: { type: Number, default: 0 },
    imagemUrl: { type: String, default: null },
    dataHora: { type: Date, default: Date.now }
});

module.exports = mongoose.model('MensagemSala', mensagemSalaSchema);