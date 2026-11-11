function apenasAdmin(req, res, next) {
    if (req.usuario?.role === 'admin') {
        return next();
    } else {
        return res.status(403).json({ erro: 'Acesso permitido apenas para administradores.' });
    }
}

module.exports = apenasAdmin;