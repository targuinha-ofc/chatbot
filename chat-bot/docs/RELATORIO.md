# Relatório de Release

## 1. Identificação

| Campo | Informação |
| --- | --- |
| Projeto Integrador | Campo Aberto |
| Disciplina | Serviços em Nuvem |
| Equipe | **Preencher nome da equipe** |
| Integrantes | **Preencher nomes e responsabilidades** |
| Data da sprint | 24/09/2026 |

## 2. Objetivo da Sprint

Evoluir o agente de IA para uma aplicação web com memória persistente e uma arquitetura de backend organizada. A solução passou a salvar as conversas no MongoDB Atlas, recuperar o contexto antes de cada resposta e renderizar Markdown no frontend.

Também foram adicionados o envio de mensagens com `Enter`, o botão de limpeza do histórico e respostas HTTP específicas para erros de quota ou indisponibilidade do Gemini.

Nesta evolução, o agente também ganhou Function Calling: ele pode consultar o clima atual de uma cidade por meio da OpenWeatherMap quando a intenção da pergunta exigir dados em tempo real.

Também foi adicionada autenticação JWT: cadastro, login, senha com bcrypt, middleware Bearer e memória isolada por usuário.

A sprint multimodal adicionou upload de imagens para o Cloudinary, análise visual pelo Gemini e histórico persistente das URLs de mídia.

As sprints seguintes adicionaram: health check com verificação do MongoDB; leitura de documentos PDF/TXT com RAG; sala pública em tempo real com Socket.io e bot moderador (`@gemini`); sistema de XP e ranking via Function Calling; e um painel administrativo (RBAC) com métricas de tokens calculadas por Aggregation Pipeline.

## 3. Arquitetura em Nuvem

```mermaid
flowchart LR
    U[Usuário no navegador] --> V[Frontend na Vercel]
    V -->|REST + JWT| E[API Express no Render]
    V <-->|WebSocket + JWT| E
    X[Cliente externo] -->|POST /api/chat público| E
    E --> C[Controllers]
    C -->|Histórico, XP, métricas| M[(MongoDB Atlas)]
    C -->|Prompt, ferramentas, imagens, RAG| G[Google Gemini API]
    C -->|Upload de imagens| CL[Cloudinary]
    C -->|Clima| W[OpenWeatherMap]
    UP[UptimeRobot] -->|GET /api/health| E
```

### Serviços e tecnologias

- **Node.js + Express:** servidor HTTP e roteamento da API.
- **MongoDB Atlas + Mongoose:** usuários, mensagens, jogadores e sala pública.
- **Google Gemini API:** respostas, Function Calling, visão e RAG.
- **Socket.io:** sala pública em tempo real, autenticada por JWT.
- **bcryptjs + JWT:** senhas com hash e autenticação stateless; `role` no token (RBAC).
- **Multer + Cloudinary:** upload em memória e armazenamento persistente de imagens.
- **pdf-parse:** extração de texto de PDFs para o RAG.
- **Chart.js:** gráficos do painel administrativo.
- **Marked.js + DOMPurify:** Markdown sanitizado no frontend.
- **Vercel (frontend) e Render (backend):** deploy separado, com CORS configurado.

### Organização do código

- `backend/server.js`: Express, CORS, rate limit, conexão Mongo e Socket.io.
- `backend/models/`: `Usuario`, `Mensagem`, `Jogador`, `MensagemSala`.
- `backend/routes/` e `backend/controllers/`: auth, chat, documento, ranking e analytics.
- `backend/middlewares/`: `authMiddleware` e `apenasAdmin`.
- `backend/sockets/salaPublica.js`: sala em tempo real.
- `frontend/`: interface do chat e `dashboard.html`.

## 4. Trecho de Código-Chave

O histórico é convertido para o formato aceito pelo Gemini, removendo IDs internos do MongoDB. Em seguida, o chat usa esse contexto antes de enviar a nova pergunta:

```js
const historicoSalvo = await Mensagem.find({ usuarioId })
    .select('role parts -_id')
    .sort({ dataHora: -1 })
    .limit(20)
    .lean();

const historico = historicoSalvo.reverse().map((mensagem) => ({
    role: mensagem.role,
    parts: mensagem.parts.map((parte) => ({ text: parte.text }))
}));

const chat = model.startChat({ history: historico });
const resultado = await chat.sendMessage(prompt);
```

Após a resposta, a pergunta e a resposta são gravadas como duas mensagens relacionadas, permitindo que uma nova requisição recupere o contexto anterior.

## 5. Desafios e Soluções

### Saturação e quota do Gemini

O modelo retornou `503` por alta demanda e depois `429` por limite do plano gratuito. A aplicação passou a tentar modelos alternativos e a devolver respostas HTTP específicas, evitando apresentar todos os casos como erro interno.

### IDs do Mongoose no histórico

Os subdocumentos de `parts` recebiam `_id` automaticamente. O Gemini rejeitava esse campo com erro de payload. A solução foi mapear explicitamente o histórico para enviar somente `role` e `text`.

### Segurança das credenciais

As chaves ficam em `.env`, protegido pelo `.gitignore`. O arquivo `.env.example` documenta as variáveis necessárias sem conter valores reais.

### Markdown e segurança no frontend

As respostas passam por `marked.parse()` para exibir títulos, listas e blocos de código. Antes de inserir o resultado na página, o HTML é sanitizado com DOMPurify.

## 6. Testes Realizados

Veja a matriz completa em `RELATORIO_AUDITORIA.md`. Resumo dos testes automatizados executados localmente: health check, bloqueio por JWT e por `role`, extração de PDF, prompt anti-alucinação, sala em tempo real (broadcast, gatilho `@gemini`, recusa sem token) e interface (login persistente, ranking, modo documento).

## 7. Link de Produção

- Repositório GitHub: **Preencher link do repositório oficial da equipe**.
- Deploy Render/Vercel: **Preencher URL de produção após o deploy**.

## 8. Próximos Passos

1. Publicar o repositório oficial da equipe no GitHub.
2. Configurar as variáveis de ambiente do Render (todas as de `backend/.env.example`).
3. Atualizar os links desta seção com as URLs de produção.
4. Adicionar prints do frontend e do MongoDB Atlas à entrega final.