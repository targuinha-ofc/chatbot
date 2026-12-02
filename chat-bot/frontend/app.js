const tokenKey = 'token_saas';
const apiBaseUrl = window.APP_CONFIG?.apiBaseUrl || 'http://localhost:3000';
const authScreen = document.getElementById('auth-screen');
const chatApp = document.getElementById('chat-app');
const authForm = document.getElementById('auth-form');
const authName = document.getElementById('auth-name');
const authEmail = document.getElementById('auth-email');
const authPassword = document.getElementById('auth-password');
const nameLabel = document.getElementById('name-label');
const authSubmit = document.getElementById('auth-submit');
const authStatus = document.getElementById('auth-status');
const loginTab = document.getElementById('login-tab');
const registerTab = document.getElementById('register-tab');
const logoutButton = document.getElementById('logout-button');
const adminLink = document.getElementById('admin-link');
const xpBadge = document.getElementById('xp-badge');
const form = document.getElementById('chat-form');
const questionInput = document.getElementById('question');
const conversation = document.getElementById('conversation');
const sendButton = document.getElementById('send-button');
const clearButton = document.getElementById('clear-button');
const statusLine = document.getElementById('status-line');
const imageInput = document.getElementById('image-upload');
const docInput = document.getElementById('doc-upload');
const attachmentName = document.getElementById('attachment-name');
const healthIndicator = document.getElementById('health-indicator');
const healthLabel = document.getElementById('health-label');
const authHealthIndicator = document.getElementById('auth-health-indicator');
const authHealthLabel = document.getElementById('auth-health-label');
const viewTabs = document.querySelectorAll('.view-tab');
const salaForm = document.getElementById('sala-form');
const salaInput = document.getElementById('sala-input');
const salaConversation = document.getElementById('sala-conversation');
const salaStatus = document.getElementById('sala-status');
const onlineCount = document.getElementById('online-count');
const rankingBody = document.getElementById('ranking-body');
const rankingStatus = document.getElementById('ranking-status');
let modoCadastro = false;
let socket = null;

verificarSaude();

authForm.addEventListener('submit', autenticar);
loginTab.addEventListener('click', () => definirModoCadastro(false));
registerTab.addEventListener('click', () => definirModoCadastro(true));
logoutButton.addEventListener('click', sair);
form.addEventListener('submit', enviarPergunta);
clearButton.addEventListener('click', limparConversa);
salaForm.addEventListener('submit', enviarParaSala);
document.getElementById('ranking-refresh').addEventListener('click', carregarRanking);
viewTabs.forEach((aba) => aba.addEventListener('click', () => mostrarView(aba.dataset.view)));
imageInput.addEventListener('change', () => {
    if (imageInput.files[0]) docInput.value = '';
    atualizarAnexo();
});
docInput.addEventListener('change', () => {
    if (docInput.files[0]) imageInput.value = '';
    atualizarAnexo();
});
questionInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        form.requestSubmit();
    }
});

if (localStorage.getItem(tokenKey)) {
    mostrarChat();
}

// O servidor pode devolver HTML (502/504 do Render acordando); nesse caso mostramos algo útil.
async function lerJson(response) {
    try {
        return await response.json();
    } catch (erro) {
        return { erro: `O servidor respondeu com erro ${response.status}. Se a API estava dormindo, aguarde um minuto e tente de novo.` };
    }
}

function lerToken() {
    try {
        const carga = localStorage.getItem(tokenKey).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        const bytes = Uint8Array.from(atob(carga), (letra) => letra.charCodeAt(0));
        return JSON.parse(new TextDecoder().decode(bytes));
    } catch (erro) {
        return null;
    }
}

function atualizarAnexo() {
    const imagem = imageInput.files[0];
    const documento = docInput.files[0];

    if (imagem) attachmentName.textContent = `Imagem anexada: ${imagem.name}`;
    else if (documento) attachmentName.textContent = `Modo documento: as respostas usarão só o conteúdo de ${documento.name}`;
    else attachmentName.textContent = '';

    attachmentName.hidden = !imagem && !documento;
}

function limparAnexos() {
    imageInput.value = '';
    docInput.value = '';
    atualizarAnexo();
}

function definirModoCadastro(cadastro) {
    modoCadastro = cadastro;
    authName.hidden = !cadastro;
    nameLabel.hidden = !cadastro;
    authName.required = cadastro;
    authPassword.autocomplete = cadastro ? 'new-password' : 'current-password';
    authSubmit.textContent = cadastro ? 'Criar conta' : 'Entrar';
    loginTab.classList.toggle('active', !cadastro);
    registerTab.classList.toggle('active', cadastro);
    mostrarStatus('');
}

async function autenticar(event) {
    event.preventDefault();
    mostrarStatus('');
    authSubmit.disabled = true;

    try {
        const endpoint = modoCadastro ? '/api/auth/register' : '/api/auth/login';
        const body = { email: authEmail.value.trim(), senha: authPassword.value };

        if (modoCadastro) body.nome = authName.value.trim();

        const response = await fetch(`${apiBaseUrl}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const dados = await lerJson(response);

        if (!response.ok) throw new Error(dados.erro || 'Não foi possível autenticar.');

        localStorage.setItem(tokenKey, dados.token);
        authForm.reset();
        mostrarChat();
    } catch (erro) {
        mostrarStatus(erro.message);
    } finally {
        authSubmit.disabled = false;
    }
}

function mostrarChat() {
    authScreen.hidden = true;
    chatApp.hidden = false;
    adminLink.hidden = lerToken()?.role !== 'admin';
    mostrarView('chat');
    carregarHistorico();
    carregarMeuXp();
}

function sair() {
    localStorage.removeItem(tokenKey);
    desconectarSala();
    chatApp.hidden = true;
    authScreen.hidden = false;
    definirModoCadastro(false);
}

function mostrarView(nome) {
    for (const aba of viewTabs) {
        const ativa = aba.dataset.view === nome;
        aba.classList.toggle('active', ativa);
        document.getElementById(`view-${aba.dataset.view}`).hidden = !ativa;
    }

    if (nome === 'sala') conectarSala();
    if (nome === 'ranking') carregarRanking();
}

/* ---------- Chat privado (REST) ---------- */

async function enviarPergunta(event) {
    event.preventDefault();
    const pergunta = questionInput.value.trim();
    const imagem = imageInput.files[0];
    const documento = docInput.files[0];

    if (!pergunta && !imagem && !documento) return;

    const texto = pergunta || (documento ? 'Resuma este documento.' : 'Analise esta imagem.');
    const anexo = imagem || documento;

    // A mensagem aparece na hora; a imagem usa uma prévia local, sem esperar o Cloudinary.
    if (imagem) adicionarMensagem('user', texto, URL.createObjectURL(imagem));
    else if (documento) adicionarMensagem('user', `📄 ${documento.name}: ${texto}`);
    else adicionarMensagem('user', texto);
    questionInput.value = '';
    setLoading(true);

    try {
        let endpoint = '/api/chat/conversa';
        let body = JSON.stringify({ pergunta: texto });

        if (imagem) {
            endpoint = '/api/chat/vision';
            body = new FormData();
            body.append('prompt', texto);
            body.append('imagem', imagem);
        } else if (documento) {
            endpoint = '/api/chat/documento';
            body = new FormData();
            body.append('pergunta', texto);
            body.append('documento', documento);
        }

        const response = await fetch(`${apiBaseUrl}${endpoint}`, {
            method: 'POST',
            headers: headersAutenticados(!anexo),
            body
        });
        const dados = await lerJson(response);

        if (response.status === 401) return sair();
        if (!response.ok) throw new Error(dados.erro || 'Não foi possível enviar a pergunta.');

        const festejar = dados.xpAlterado > 0 || /parab[eé]ns|acertou/i.test(dados.resposta);
        const mensagemBot = adicionarMensagem('bot', dados.resposta, '', festejar);

        if (dados.xpAlterado) {
            anexarChipXp(mensagemBot, dados.xpAlterado);
            atualizarXp(dados.xp, true);
        }

        limparAnexos();
        setStatus(dados.aviso
            || (dados.xpAlterado ? `${dados.xpAlterado > 0 ? '+' : ''}${dados.xpAlterado} XP` : null)
            || (dados.documentoTruncado ? 'Documento muito longo: só o início foi analisado.' : 'Memória privada sincronizada'),
            Boolean(dados.aviso));
    } catch (erro) {
        questionInput.value = pergunta;
        adicionarMensagem('bot', `**Erro:** ${erro.message}`);
        setStatus('Não foi possível sincronizar a conversa.', true);
    } finally {
        setLoading(false);
    }
}

async function limparConversa() {
    clearButton.disabled = true;

    try {
        const response = await fetch(`${apiBaseUrl}/api/chat/limpar`, {
            method: 'DELETE',
            headers: headersAutenticados()
        });
        const dados = await lerJson(response);

        if (response.status === 401) return sair();
        if (!response.ok) throw new Error(dados.erro || 'Não foi possível limpar a conversa.');

        conversation.innerHTML = '<div class="welcome-message"><span class="welcome-mark" aria-hidden="true">+</span><h2>Campo limpo.</h2><p>Uma nova conversa pode começar agora.</p></div>';
        limparAnexos();
        setStatus('Memória apagada com sucesso.');
    } catch (erro) {
        setStatus(erro.message, true);
    } finally {
        clearButton.disabled = false;
    }
}

function headersAutenticados(comJson = true) {
    const headers = { Authorization: `Bearer ${localStorage.getItem(tokenKey)}` };
    if (comJson) headers['Content-Type'] = 'application/json';
    return headers;
}

async function carregarHistorico() {
    try {
        const response = await fetch(`${apiBaseUrl}/api/chat/historico`, { headers: headersAutenticados(false) });
        const dados = await lerJson(response);

        if (response.status === 401) return sair();
        if (!response.ok) throw new Error(dados.erro || 'Não foi possível carregar o histórico.');
        if (!dados.mensagens.length) return;

        conversation.innerHTML = '';
        dados.mensagens.forEach((mensagem) => {
            const texto = (mensagem.parts || []).map((parte) => parte.text).join('\n');
            adicionarMensagem(mensagem.role === 'model' ? 'bot' : 'user', texto, mensagem.imagemUrl);
        });
    } catch (erro) {
        setStatus(erro.message, true);
    }
}

function renderizarTexto(tipo, texto) {
    return tipo === 'user' ? escapeHtml(texto) : DOMPurify.sanitize(marked.parse(texto));
}

function adicionarMensagem(tipo, texto, imagemUrl = '', festejar = false) {
    const mensagem = document.createElement('div');
    mensagem.className = `message message-${tipo}`;

    if (imagemUrl) {
        const imagem = document.createElement('img');
        imagem.className = 'message-image';
        imagem.src = imagemUrl;
        imagem.alt = 'Imagem enviada para análise';
        imagem.loading = 'lazy';
        mensagem.appendChild(imagem);
    }

    const textoMensagem = document.createElement('div');
    textoMensagem.innerHTML = renderizarTexto(tipo, texto);
    mensagem.appendChild(textoMensagem);
    conversation.appendChild(mensagem);
    conversation.scrollTop = conversation.scrollHeight;

    if (festejar && tipo === 'bot' && window.confetti) {
        window.confetti({ particleCount: 140, spread: 80, origin: { y: 0.7 } });
    }

    return mensagem;
}

function anexarChipXp(mensagem, alteracao) {
    const chip = document.createElement('div');
    chip.className = `xp-chip ${alteracao > 0 ? 'xp-ganho' : 'xp-perda'}`;
    chip.textContent = `⭐ ${alteracao > 0 ? '+' : ''}${alteracao} XP`;
    mensagem.appendChild(chip);
}

function atualizarXp(xp, animar = false) {
    if (typeof xp !== 'number') return;

    xpBadge.textContent = `⭐ ${xp} XP`;

    if (animar) {
        xpBadge.classList.remove('xp-pulse');
        void xpBadge.offsetWidth;
        xpBadge.classList.add('xp-pulse');
    }
}

async function carregarMeuXp() {
    try {
        const response = await fetch(`${apiBaseUrl}/api/ranking/meu`, { headers: headersAutenticados(false) });
        const dados = await lerJson(response);

        if (response.ok) atualizarXp(dados.xp);
    } catch (erro) {
        // O contador é secundário: falhar aqui não deve atrapalhar o chat.
    }
}

/* ---------- Sala pública (WebSocket) ---------- */

function conectarSala() {
    if (socket) return;

    socket = io(apiBaseUrl, { auth: { token: localStorage.getItem(tokenKey) } });

    socket.on('connect', () => {
        salaStatus.textContent = 'Conectado. Use @gemini para chamar o bot.';
        salaStatus.classList.remove('status-error');
    });
    socket.on('connect_error', (erro) => {
        salaStatus.textContent = `Sem conexão com a sala: ${erro.message}`;
        salaStatus.classList.add('status-error');

        if (/Token/i.test(erro.message)) sair();
    });
    socket.on('disconnect', () => {
        onlineCount.textContent = '🔴 desconectado';
    });
    socket.on('usuariosOnline', (quantidade) => {
        onlineCount.textContent = `🟢 ${quantidade} ${quantidade === 1 ? 'usuário online' : 'usuários online'} na sala`;
    });
    socket.on('historicoSala', (mensagens) => {
        if (!mensagens.length) return;
        salaConversation.innerHTML = '';
        mensagens.forEach(adicionarMensagemSala);
    });
    socket.on('mensagemRecebida', (mensagem) => {
        if (salaConversation.querySelector('.welcome-message')) salaConversation.innerHTML = '';
        adicionarMensagemSala(mensagem);
    });
    socket.on('erroSala', (mensagem) => {
        salaStatus.textContent = mensagem;
        salaStatus.classList.add('status-error');
    });
}

function desconectarSala() {
    if (!socket) return;
    socket.disconnect();
    socket = null;
}

function enviarParaSala(event) {
    event.preventDefault();
    const texto = salaInput.value.trim();

    if (!texto || !socket) return;

    socket.emit('novaMensagem', { texto });
    salaInput.value = '';
    salaStatus.classList.remove('status-error');
}

function adicionarMensagemSala(mensagem) {
    const meuNome = lerToken()?.nome;
    const ehBot = mensagem.tipo === 'bot';
    const elemento = document.createElement('div');
    elemento.className = `sala-message ${ehBot ? 'sala-bot' : mensagem.autor === meuNome ? 'sala-minha' : ''}`.trim();

    const autor = document.createElement('span');
    autor.className = 'sala-autor';
    autor.textContent = mensagem.autor;

    const corpo = document.createElement('div');
    corpo.innerHTML = renderizarTexto(ehBot ? 'bot' : 'user', mensagem.texto);

    elemento.append(autor, corpo);
    salaConversation.appendChild(elemento);
    salaConversation.scrollTop = salaConversation.scrollHeight;
}

/* ---------- Ranking ---------- */

async function carregarRanking() {
    rankingStatus.textContent = 'Carregando...';

    try {
        const response = await fetch(`${apiBaseUrl}/api/ranking`, { headers: headersAutenticados(false) });
        const dados = await lerJson(response);

        if (response.status === 401) return sair();
        if (!response.ok) throw new Error(dados.erro || 'Não foi possível carregar o ranking.');

        const medalhas = ['🥇', '🥈', '🥉'];
        rankingBody.innerHTML = '';

        if (!dados.ranking.length) {
            rankingStatus.textContent = 'Ninguém pontuou ainda. Peça uma charada ao agente!';
            return;
        }

        for (const jogador of dados.ranking) {
            const linha = document.createElement('tr');
            const celulas = [medalhas[jogador.posicao - 1] || String(jogador.posicao), jogador.exibicao, `${jogador.xp} XP`];
            celulas.forEach((valor) => {
                const celula = document.createElement('td');
                celula.textContent = valor;
                linha.appendChild(celula);
            });
            rankingBody.appendChild(linha);
        }

        rankingStatus.textContent = '';
        carregarMeuXp();
    } catch (erro) {
        rankingStatus.textContent = erro.message;
    }
}

/* ---------- Utilidades ---------- */

function setLoading(loading) {
    sendButton.disabled = loading;
    sendButton.textContent = loading ? 'A pensar...' : 'Enviar ↗';
}

function setStatus(message, isError = false) {
    statusLine.textContent = message;
    statusLine.classList.toggle('status-error', isError);
}

function mostrarStatus(message) {
    authStatus.textContent = message;
    authStatus.hidden = !message;
}

function escapeHtml(text) {
    const element = document.createElement('div');
    element.textContent = text;
    return element.innerHTML;
}

async function verificarSaude() {
    try {
        const response = await fetch(`${apiBaseUrl}/api/health`);
        if (!response.ok) throw new Error('API offline');
        atualizarSaude('is-online', 'API operacional', 'Sistema operacional');
    } catch (erro) {
        atualizarSaude('is-offline', 'API offline', 'Sistema offline');
    }
}

function atualizarSaude(classe, titulo, mensagem) {
    for (const indicador of [healthIndicator, authHealthIndicator]) {
        indicador.className = `health-indicator ${classe}`;
        indicador.title = titulo;
    }

    healthLabel.textContent = mensagem;
    authHealthLabel.textContent = mensagem;
}
