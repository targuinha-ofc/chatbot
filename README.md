# Campo Aberto

Agente de IA com memória persistente usando Node.js, Express, Gemini e MongoDB Atlas.

## Estrutura

- `frontend/`: interface estática (`index.html`, `app.js` e `styles.css`).
- `backend/`: API Express, autenticação, chat, modelos e integração com MongoDB.

## Deploy separado

### Backend

O arquivo `render.yaml` configura um Web Service gratuito no Render com raiz `backend/`, `npm install` e `npm start`. Crie o serviço pelo Blueprint do Render usando esse arquivo, conecte o repositório e preencha as variáveis secretas solicitadas antes do deploy. `GEMINI_API_KEY` é necessária para iniciar o servidor. `MONGO_URI` e `JWT_SECRET` são necessárias para cadastro, login e recursos de memória do frontend; sem elas, esses endpoints retornam erro de serviço indisponível. As chaves de clima e Cloudinary só são necessárias para esses recursos opcionais. O backend usa `process.env.PORT` automaticamente e não serve os arquivos estáticos.

### Frontend

Hospede a pasta `frontend/` como site estático (por exemplo, no Vercel ou GitHub Pages). Depois de criar o serviço no Render, copie sua URL pública e atualize a constante `apiBaseUrl` no início de `frontend/app.js` para essa URL, sem acrescentar `/api/chat` — o frontend usa diferentes endpoints da API. O valor atual aponta para `https://chatbot-1-i0i5.onrender.com`; substitua-o se o Render gerar outra URL. O backend já habilita CORS para permitir a integração entre domínios.

Para testar localmente, use `http://localhost:3000` como `apiBaseUrl` e sirva os arquivos da pasta `frontend/` por um servidor estático.

## Configuração

1. Entre na pasta do backend:

   ```bash
   cd backend
   ```

2. Instale as dependências:

   ```bash
   npm install
   ```

3. Copie `.env.example` para `.env` e preencha `GEMINI_API_KEY`, `MONGO_URI`, `WEATHER_API_KEY`, `JWT_SECRET` e as três variáveis do Cloudinary.

4. Inicie o servidor:

   ```bash
   npm start
   ```

Abra o frontend separadamente no navegador. A API ficará disponível em `http://localhost:3000`.

### Agente CLI

Para executar o agente no terminal, configure `GEMINI_API_KEY` no `.env` e rode:

```bash
npm run cli
```

O CLI em `backend/index.js` pede ao Gemini uma explicação curta sobre JavaScript, com a persona de um cientista maluco e bem-humorado. O `.gitignore` exclui arquivos `.env` e `node_modules/`; nunca coloque chaves reais no repositório.

## Endpoints

- `GET /api/status`: verifica se o servidor está operacional.
- `GET /api/health`: health check público para Render, balanceadores e UptimeRobot.
- `POST /api/chat`: endpoint público do agente; recebe `{ "pergunta": "..." }` e retorna uma resposta sem persistir histórico.
- `POST /api/chat/conversa`: recebe `{ "pergunta": "..." }` e retorna uma resposta com contexto e histórico do usuário autenticado.
- `GET /api/chat/historico`: retorna o histórico autenticado, incluindo URLs das imagens.
- `POST /api/chat/vision`: recebe `multipart/form-data` com `imagem` e `prompt`.
- `DELETE /api/chat/limpar`: apaga todo o histórico salvo no MongoDB.

### Autenticação

- `POST /api/auth/register`: cria um usuário e armazena a senha com bcrypt.
- `POST /api/auth/login`: valida as credenciais e retorna um JWT válido por 7 dias.
- `POST /api/chat/conversa`, `GET /api/chat/historico`, `POST /api/chat/vision` e `DELETE /api/chat/limpar`: exigem `Authorization: Bearer <TOKEN>`.

O frontend renderiza as respostas Markdown com `marked.js` e sanitiza o HTML antes de exibi-lo.

### Memória persistente no MongoDB Atlas

O frontend autenticado envia mensagens para `POST /api/chat/conversa`. O backend carrega as 20 mensagens mais recentes daquele usuário, normaliza o histórico para o formato do Gemini, gera a resposta e grava a pergunta e a resposta em `Mensagem` no MongoDB. O histórico é isolado por usuário e continua disponível após recarregar ou reabrir a página. `DELETE /api/chat/limpar` apaga somente a memória do usuário autenticado. `MONGO_URI` deve estar configurada localmente e nas variáveis do Render. O endpoint público simples `POST /api/chat` não usa memória.

Para testar o endpoint público no Insomnia ou Postman, envie um `POST` para `http://localhost:3000/api/chat` com `Content-Type: application/json` e o corpo `{ "pergunta": "Me explique o que é uma API REST." }`. Um corpo vazio ou sem uma pergunta válida retorna HTTP 400. A API e `GET /api/status` iniciam sem conexão com o MongoDB; os endpoints de autenticação e histórico precisam de `MONGO_URI`.

## Function Calling

Quando a pergunta envolve tempo, temperatura ou chuva, o Gemini pode chamar automaticamente a ferramenta `buscarClimaTempoReal`. O backend consulta a OpenWeatherMap e devolve a temperatura, sensação térmica, descrição, umidade e vento para que o Gemini produza a resposta final.

Para ativar essa ferramenta, crie uma chave gratuita em [OpenWeatherMap](https://openweathermap.org/) e configure `WEATHER_API_KEY` no `.env` local e nas variáveis do Render.

## Imagens e Cloudinary

Imagens de até 5 MB são recebidas pelo Multer em memória, enviadas para o Cloudinary e analisadas pelo Gemini Vision. PDFs, arquivos não-imagem e arquivos acima do limite são rejeitados com HTTP 400. A URL segura retornada pelo Cloudinary é salva no histórico do usuário.