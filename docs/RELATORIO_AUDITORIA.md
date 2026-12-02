# Relatório Técnico de Auditoria Cloud

## 1. Identificação

| Campo | Informação |
| --- | --- |
| Projeto | Campo Aberto |
| Responsável | **Preencher nome** |
| Repositório GitHub | **Preencher link** |
| Frontend em produção (Vercel) | **Preencher link** |
| Backend em produção (Render) | https://chatbot-1-i0i5.onrender.com |
| Data da auditoria | **Preencher data** |

## 2. Escopo

Backend Express, autenticação JWT e RBAC, memória no MongoDB Atlas, Function Calling (clima e XP), upload multimodal, RAG com documentos, sala pública em tempo real, painel de métricas e o endpoint público de saúde.

## 3. Health Check

Rota pública (sem JWT):

```http
GET /api/health
```

Resposta com o banco funcionando (HTTP 200):

```json
{ "status": "ok", "bancoDeDados": "conectado", "servico": "campo-aberto", "timestamp": "..." }
```

Se o MongoDB não responder, a rota devolve HTTP 503 com `"status": "erro"` e `"bancoDeDados": "desconectado"`. O frontend consulta a rota ao carregar e mostra "Sistema operacional" ou "Sistema offline".

**Print do health check:** *colar aqui a captura de `/api/health` em produção.*

**UptimeRobot:** *informar se o monitor foi criado (URL `/api/health`, intervalo de 14 minutos).*

## 4. Matriz de Testes

A coluna **Local** mostra o que foi verificado por testes automatizados sem MongoDB nem Gemini reais. A coluna **Produção** deve ser preenchida pelo responsável após executar o roteiro no link da Vercel (`PASSOU` ou `FALHOU`).

| Teste | Local | Produção | Observação |
| --- | --- | --- | --- |
| Health check público | PASSOU | _preencher_ | Local sem Mongo devolve 503 `desconectado`; com Mongo deve devolver 200. |
| `GET /api/status` | PASSOU | _preencher_ | HTTP 200. |
| Cadastro e login JWT | NÃO TESTADO | _preencher_ | Depende do MongoDB. |
| Senha com bcrypt no Atlas | NÃO TESTADO | _preencher_ | Conferir `$2a$10$...` em Browse Collections. |
| Rota sem token retorna 401 | NÃO TESTADO | _preencher_ | Testar no Insomnia sem `Authorization`. |
| Acesso em aba anônima | NÃO TESTADO | _preencher_ | Deve mostrar a tela de login. |
| Logout e login persistente (F5) | PASSOU | _preencher_ | Testado na interface com mocks. |
| Memória e "Limpar Conversa" | NÃO TESTADO | _preencher_ | Depende do MongoDB e do Gemini. |
| Upload de PDF na rota de imagem | NÃO TESTADO | _preencher_ | Deve retornar 400. |
| Upload de imagem (Cloudinary + Vision) | NÃO TESTADO | _preencher_ | Depende das credenciais e da quota. |
| Function Calling de clima | NÃO TESTADO | _preencher_ | Depende de `WEATHER_API_KEY` e quota. |
| XP e ranking (charada) | NÃO TESTADO | _preencher_ | Confirmar coleção `jogadores` no Atlas. |
| RAG: leitura de PDF | PASSOU | _preencher_ | Extração de texto validada com PDF real. |
| RAG: PDF corrompido | PASSOU | _preencher_ | Erro tratado, rota responde 400. |
| RAG: pergunta fora do documento | NÃO TESTADO | _preencher_ | Deve responder "não encontrei essa informação". |
| Sala: broadcast entre duas abas | PASSOU | _preencher_ | Testado com dois clientes Socket.io. |
| Sala: bot só responde a `@gemini` | PASSOU | _preencher_ | Sem o gatilho o bot fica em silêncio. |
| Sala: conexão sem token recusada | PASSOU | _preencher_ | Token ausente ou inválido é rejeitado. |
| Painel: `apenasAdmin` bloqueia usuário comum | PASSOU | _preencher_ | HTTP 403. |
| Painel: métricas e gráfico | NÃO TESTADO | _preencher_ | Requer MongoDB e usuário com `role: admin`. |

## 5. Bugs Encontrados e Corrigidos

- **Histórico incompatível com Gemini:** documentos Mongoose levavam `_id` dentro de `parts` e, em outro cenário, o primeiro item era `model`. O controller passou a normalizar o histórico, remover IDs, descartar respostas iniciais, combinar papéis repetidos e garantir que termine em `model`.
- **Ordem das mensagens:** pergunta e resposta eram gravadas no mesmo milissegundo, e o desempate podia inverter a ordem. Agora a resposta recebe `dataHora` +1 ms e a ordenação desempata por `_id`.
- **E-mail duplicado e tipos inválidos:** o cadastro devolvia 500 em corrida de cadastro e quebrava com campos que não eram texto. Agora retorna 409 e 400.
- **Imagem órfã no Cloudinary:** o upload acontecia antes da análise do Gemini. Agora acontece depois do sucesso.
- **CORS:** a Vercel gera um domínio por branch e por deploy, que o backend bloqueava. O backend passou a aceitar os domínios do projeto.
- **Leitor de PDF:** a versão 1.1.1 de `pdf-parse` falhou com um PDF válido (`bad XRef entry`). A biblioteca foi atualizada para a versão 2.x.
- **Instância antiga na porta local:** um `server.js` antigo ocupava a porta 3000 sem as rotas novas. Reiniciar o processo após cada atualização.
- **Quota do Gemini:** o plano gratuito retorna 429. O backend diferencia 429 e 503 de erros internos e tenta modelos alternativos.

## 6. Segurança e Integridade

- `.env` e `node_modules` ignorados pelo Git; `.env.example` sem valores reais.
- Rotas privadas e WebSocket exigem JWT válido; métricas exigem `role: admin` (403 caso contrário).
- Senhas com bcrypt; rate limit em login/cadastro e no chat público.
- Uploads só de imagem (JPEG, PNG, WebP, HEIC) ou PDF/TXT, em memória, até 5 MB.
- XP e autor das mensagens da sala vêm do token, nunca do cliente.
- Markdown sanitizado com DOMPurify; textos de usuários escapados.
- Soma de tokens feita no MongoDB com `aggregate()`, sem laços no Node.

## 7. Disponibilidade e Próximos Passos

1. Executar o roteiro da coluna **Produção** e anotar o resultado de cada item, inclusive as falhas.
2. Criar o monitor no UptimeRobot para `/api/health` a cada 14 minutos.
3. Promover o próprio usuário a `admin` no Atlas e entrar de novo para testar o painel.
4. Capturar os prints (health check, Cloudinary, coleção `jogadores`, painel).
5. Preencher nome, links e data no cabeçalho e exportar este relatório em PDF, se a entrega exigir.
