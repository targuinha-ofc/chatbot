const express = require("express");
const autenticarToken = require("../middlewares/authMiddleware");
const apenasAdmin = require("../middlewares/apenasAdmin");
const { obterTokens } = require("../controllers/analyticsController");

const router = express.Router();

router.get("/tokens", autenticarToken, apenasAdmin, obterTokens);

module.exports = router;
