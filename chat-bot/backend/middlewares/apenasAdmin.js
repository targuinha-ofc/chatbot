function apenasAdmin(req, res, next) {
    if (req.usuario && req.usuario.role === 'admin') {
        return next();
    } else {
        return res.status(403).json({ erro: 'Acesso restrito a administradores.' });
    }
}

module.exports = apenasAdmin;
