const mongoose = require('mongoose');

// Mensagens da sala pública (WebSocket). Separadas da memória privada de cada usuário.
const mensagemSalaSchema = new mongoose.Schema({
    autor: { type: String, required: true },
    tipo: { type: String, enum: ['user', 'bot'], required: true },
    texto: { type: String, required: true },
    tokensGastos: { type: Number, default: 0 },
    dataHora: { type: Date, default: Date.now, index: true }
});

module.exports = mongoose.model('MensagemSala', mensagemSalaSchema);
