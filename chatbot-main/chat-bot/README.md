# Campo Aberto

Agente de IA em nuvem com memória persistente, autenticação JWT, visão computacional, leitura de documentos (RAG), jogo com XP, sala pública em tempo real e painel administrativo.

**Stack:** Node.js, Express, MongoDB Atlas (Mongoose), Google Gemini, Socket.io, Cloudinary, OpenWeatherMap, Chart.js. Frontend em HTML/CSS/JS puro (sem framework).

## Estrutura

```
frontend/   index.html, app.js, dashboard.html, dashboard.js, styles.css, build.js
backend/
  server.js            maestro: Express, CORS, rate limit, Mongo, Socket.io
  models/              Usuario, Mensagem, Jogador, MensagemSala
  routes/              authRoutes, chatRoutes, rankingRoutes, analyticsRoutes
  controllers/         auth, chat (Gemini + ferramentas), document (RAG), ranking, analytics
  middlewares/         authMiddleware (JWT), apenasAdmin (RBAC)
  sockets/             salaPublica (WebSocket + bot moderador)
docs/       relatórios de release e de auditoria
```

## Funcionalidades

| Recurso | Descrição |
| --- | --- |
| Memória | Histórico por usuário no MongoDB (20 mensagens de contexto); botão "Limpar Conversa". |
| Autenticação | Cadastro e login com bcrypt + JWT (7 dias); logout; login persiste após F5. |
| Markdown | Respostas renderizadas com `marked` e sanitizadas com DOMPurify. |
| Function Calling | `buscarClimaTempoReal` (OpenWeatherMap) e `adicionarXP` (jogo). |
| Visão | Upload de imagem (Multer em memória), Cloudinary e Gemini Vision. |
| RAG | `POST /api/chat/documento`: PDF/TXT de até 5 MB; resposta só com base no documento. |
| Jogo e ranking | Peça uma charada ao agente; acertos dão +50 XP. `GET /api/ranking` mostra o Top 10 com títulos. |
| Sala pública | Socket.io com JWT; o bot responde só quando chamado com `@gemini` ou `@bot`; contador de usuários online. |
| Painel admin | `dashboard.html`: tokens gastos, mensagens e usuários (Aggregation Pipeline) com atualização em tempo real. |
| Health check | `GET /api/health` testa o MongoDB e devolve `bancoDeDados: "conectado"`. |

## Endpoints

Públicos: `GET /api/status`, `GET /api/health`, `POST /api/chat` (sem memória, 10 req/min), `POST /api/auth/register`, `POST /api/auth/login`.

Exigem `Authorization: Bearer <TOKEN>`:

- `POST /api/chat/conversa`, `GET /api/chat/historico`, `DELETE /api/chat/limpar`
- `POST /api/chat/vision` (campos `imagem` e `prompt`)
- `POST /api/chat/documento` (campos `documento` e `pergunta`)
- `GET /api/ranking`
- `GET /api/analytics/tokens`: só `role: "admin"` (senão 403)

WebSocket: conecta em `io(API_URL, { auth: { token } })`. Eventos: `novaMensagem` (cliente), `mensagemRecebida`, `historicoSala`, `usuariosOnline`, `erroSala` (servidor).

## Como virar administrador

1. Crie sua conta normalmente.
2. No MongoDB Atlas (Browse Collections, `usuarios`), altere o campo `role` do seu usuário de `user` para `admin` (se o campo não existir, adicione como String).
3. **Saia e entre de novo** no site: o `role` vai dentro do token JWT, que só é emitido no login.
4. O botão "📊 Painel" aparece no topo.

## Configuração local

```bash
cd backend
npm install
cp .env.example .env   # preencha as chaves
npm start              # http://localhost:3000
```

Sirva a pasta `frontend/` com um servidor estático (porta 5500 ou 5173). O `frontend/api-config.js` de desenvolvimento deve apontar para `http://localhost:3000`. Requer Node 22.3 ou superior.

Variáveis (`backend/.env.example`): `GEMINI_API_KEY` (obrigatória), `MONGO_URI`, `JWT_SECRET`, `CORS_ORIGINS`, `WEATHER_API_KEY`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `GEMINI_MODEL`, `GEMINI_VISION_MODEL`.

## Deploy

**Backend (Render):** `render.yaml` cria o Web Service com raiz `backend/`, `npm install` e `npm start`. Preencha as variáveis secretas. No MongoDB Atlas, libere `0.0.0.0/0` em Network Access. O Socket.io funciona no plano gratuito, mas o serviço dorme após 15 minutos sem requisições; use o UptimeRobot em `/api/health` a cada 14 minutos.

**Frontend (Vercel):** se o projeto Vercel usa Root Directory `frontend`, vale o `frontend/vercel.json`. Se usa a raiz (`./`), vale o `vercel.json` da raiz. O build gera `api-config.js` com `API_BASE_URL` (padrão `https://chatbot-1-i0i5.onrender.com`).

**CORS:** o backend aceita as origens em `CORS_ORIGINS` (separadas por vírgula, sem barra final), localhost e os domínios `frontend-*-targuinha-ofcs-projects.vercel.app`. Para outro projeto ou domínio na Vercel, adicione-o em `CORS_ORIGINS`.

## Segurança

Senhas com bcrypt; JWT em todas as rotas privadas e no WebSocket; rate limit em `/api/auth` e `/api/chat` público; uploads só de imagens (JPEG, PNG, WebP, HEIC) ou PDF/TXT em memória, até 5 MB; identidade (XP, autor da sala) sempre lida do token, nunca do cliente; `.env` fora do Git.
