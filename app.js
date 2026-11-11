const tokenKey = 'token_saas';
const apiBaseUrl = 'https://chatbot-1-i0i5.onrender.com';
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
const form = document.getElementById('chat-form');
const questionInput = document.getElementById('question');
const conversation = document.getElementById('conversation');
const sendButton = document.getElementById('send-button');
const clearButton = document.getElementById('clear-button');
const statusLine = document.getElementById('status-line');
const imageInput = document.getElementById('image-upload');
const attachmentName = document.getElementById('attachment-name');
const healthIndicator = document.getElementById('health-indicator');
const healthLabel = document.getElementById('health-label');
const authHealthIndicator = document.getElementById('auth-health-indicator');
const authHealthLabel = document.getElementById('auth-health-label');
const onlineCount = document.getElementById('online-count');
const dashboardLink = document.getElementById('dashboard-link');
let modoCadastro = false;
let socket;
let salaCarregada = false;
let mensagensPendentes = [];
let idsMensagensSala = new Set();

verificarSaude();

authForm.addEventListener('submit', autenticar);
loginTab.addEventListener('click', () => definirModoCadastro(false));
registerTab.addEventListener('click', () => definirModoCadastro(true));
logoutButton.addEventListener('click', sair);
form.addEventListener('submit', enviarPergunta);
clearButton.addEventListener('click', limparConversa);
imageInput.addEventListener('change', () => {
    const arquivo = imageInput.files[0];
    attachmentName.textContent = arquivo ? `Imagem anexada: ${arquivo.name}` : '';
    attachmentName.hidden = !arquivo;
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
        const dados = await response.json();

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
    dashboardLink.hidden = !tokenTemRoleAdmin();
    conectarSala();
}

function sair() {
    socket?.disconnect();
    socket = undefined;
    localStorage.removeItem(tokenKey);
    chatApp.hidden = true;
    authScreen.hidden = false;
    definirModoCadastro(false);
}

async function enviarPergunta(event) {
    event.preventDefault();
    const pergunta = questionInput.value.trim();
    const arquivo = imageInput.files[0];

    if (!pergunta && !arquivo) return;

    const texto = pergunta || 'Analise esta imagem.';

    if (!arquivo) {
        if (!socket?.connected) {
            setStatus('Conectando à sala. Tente novamente em instantes.', true);
            return;
        }

        setLoading(true);
        socket.timeout(10000).emit('chat:mensagem', { texto }, (erro, resultado) => {
            setLoading(false);
            if (erro) return setStatus('A mensagem não foi confirmada. Verifique a conexão e tente novamente.', true);
            if (resultado?.erro) return setStatus(resultado.erro, true);
            questionInput.value = '';
            setStatus('Mensagem enviada para a sala.');
        });
        return;
    }

    setLoading(true);

    try {
        const body = arquivo ? new FormData() : JSON.stringify({ pergunta: texto });
        if (arquivo) {
            body.append('prompt', texto);
            body.append('imagem', arquivo);
        }
        const response = await fetch(`${apiBaseUrl}${arquivo ? '/api/chat/vision' : '/api/chat'}`, {
            method: 'POST',
            headers: headersAutenticados(!arquivo),
            body
        });
        const dados = await response.json();

        if (response.status === 401) return sair();
        if (!response.ok) throw new Error(dados.erro || 'Não foi possível enviar a pergunta.');

        questionInput.value = '';
        imageInput.value = '';
        attachmentName.textContent = '';
        attachmentName.hidden = true;
        setStatus('Memória privada sincronizada');
    } catch (erro) {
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
        const dados = await response.json();

        if (response.status === 401) return sair();
        if (!response.ok) throw new Error(dados.erro || 'Não foi possível limpar a conversa.');

        imageInput.value = '';
        attachmentName.textContent = '';
        attachmentName.hidden = true;
        setStatus('Sua memória privada foi apagada. As mensagens públicas continuam na sala.');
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

function conectarSala() {
    if (socket) return;

    socket = io(apiBaseUrl, { auth: { token: localStorage.getItem(tokenKey) } });
    socket.on('connect', () => setStatus('Conectado à sala pública em tempo real.'));
    socket.on('connect_error', (erro) => {
        if (erro.message.includes('Token')) return sair();
        setStatus('Não foi possível conectar à sala.', true);
    });
    socket.on('chat:historico', (mensagens) => {
        salaCarregada = false;
        mensagensPendentes = [];
        idsMensagensSala = new Set();
        conversation.innerHTML = '';
        if (!mensagens.length) mostrarBoasVindas();
        mensagens.forEach(renderizarMensagemSala);
        salaCarregada = true;
        mensagensPendentes.forEach(renderizarMensagemSala);
        mensagensPendentes = [];
    });
    socket.on('chat:mensagem', renderizarMensagemSala);
    socket.on('chat:online', (total) => {
        onlineCount.textContent = `${total} ${total === 1 ? 'usuário online' : 'usuários online'}`;
    });
    socket.on('chat:erro', (dados) => setStatus(dados.erro, true));
}

function renderizarMensagemSala(mensagem) {
    if (!salaCarregada) {
        mensagensPendentes.push(mensagem);
        return;
    }
    if (mensagem.id && idsMensagensSala.has(mensagem.id)) return;
    if (mensagem.id) idsMensagensSala.add(mensagem.id);
    const tipo = mensagem.tipo === 'moderador' ? 'bot' : 'user';
    adicionarMensagem(tipo, mensagem.texto, mensagem.imagemUrl || '', mensagem.nome);
}

function mostrarBoasVindas() {
    conversation.innerHTML = '<div class="welcome-message"><span class="welcome-mark" aria-hidden="true">+</span><h2>A sala está aberta.</h2><p>Converse com todos em tempo real ou chame @gemini para participar.</p></div>';
}

function adicionarMensagem(tipo, texto, imagemUrl = '', nome = '') {
    conversation.querySelector('.welcome-message')?.remove();
    const mensagem = document.createElement('div');
    mensagem.className = `message message-${tipo}`;
    if (nome) {
        const autor = document.createElement('strong');
        autor.className = 'message-author';
        autor.textContent = nome;
        mensagem.appendChild(autor);
    }
    const html = tipo === 'bot' ? marked.parse(texto) : escapeHtml(texto);
    if (imagemUrl) {
        const imagem = document.createElement('img');
        imagem.className = 'message-image';
        imagem.src = imagemUrl;
        imagem.alt = 'Imagem enviada para análise';
        imagem.loading = 'lazy';
        mensagem.appendChild(imagem);
    }
    const textoMensagem = document.createElement('div');
    textoMensagem.innerHTML = tipo === 'bot' ? DOMPurify.sanitize(html) : html;
    mensagem.appendChild(textoMensagem);
    conversation.appendChild(mensagem);
    conversation.scrollTop = conversation.scrollHeight;
}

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

function tokenTemRoleAdmin() {
    try {
        const payload = localStorage.getItem(tokenKey).split('.')[1]
            .replace(/-/g, '+')
            .replace(/_/g, '/');
        const base64 = payload + '='.repeat((4 - payload.length % 4) % 4);
        const bytes = Uint8Array.from(atob(base64), (caractere) => caractere.charCodeAt(0));
        return JSON.parse(new TextDecoder().decode(bytes)).role === 'admin';
    } catch (erro) {
        return false;
    }
}