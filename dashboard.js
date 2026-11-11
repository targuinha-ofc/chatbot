const apiBaseUrl = 'https://chatbot-1-i0i5.onrender.com';
const token = localStorage.getItem('token_saas');
const dashboardStatus = document.getElementById('dashboard-status');
const logoutButton = document.getElementById('dashboard-logout');
let analyticsSocket;
let snapshot;
let graficoTokens;
let graficoPicos;
let diasTokens = [];

logoutButton.addEventListener('click', () => {
    analyticsSocket?.disconnect();
    localStorage.removeItem('token_saas');
    window.location.href = 'index.html';
});

if (!token) {
    atualizarStatus('Entre com uma conta administradora para acessar o painel.', true);
} else {
    carregarMetricas();
}

async function carregarMetricas() {
    try {
        const response = await fetch(`${apiBaseUrl}/api/analytics/tokens`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        const dados = await response.json();

        if (response.status === 401 || response.status === 403) {
            throw new Error(dados.erro || 'Acesso permitido apenas para administradores.');
        }
        if (!response.ok) throw new Error(dados.erro || 'Não foi possível carregar as métricas.');

        snapshot = dados;
        mostrarMetricas(dados);
        criarGraficos(dados);
        conectarAnalytics();
        atualizarStatus('Métricas atualizadas. O consumo de tokens acompanha novas respostas em tempo real.');
    } catch (erro) {
        atualizarStatus(erro.message, true);
    }
}

function mostrarMetricas(dados) {
    definirTexto('metric-total-tokens', formatarNumero(dados.totalTokens));
    definirTexto('metric-tokens-today', formatarNumero(dados.tokensHoje));
    definirTexto('metric-ai-replies', formatarNumero(dados.respostasIA));
    definirTexto('metric-replies-today', formatarNumero(dados.respostasHoje));
    definirTexto('metric-users', formatarNumero(dados.totalUsuarios));
    definirTexto('metric-messages', formatarNumero(dados.totalMensagens));
}

function criarGraficos(dados) {
    diasTokens = dados.porDia.map((item) => item._id);
    graficoTokens = new Chart(document.getElementById('graficoTokens'), {
        type: 'bar',
        data: {
            labels: dados.porDia.map((item) => formatarData(item._id)),
            datasets: [{
                label: 'Tokens',
                data: dados.porDia.map((item) => item.tokens),
                backgroundColor: '#e66e3c',
                borderRadius: 3,
                maxBarThickness: 34
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { display: false } },
                y: { beginAtZero: true, ticks: { precision: 0 } }
            }
        }
    });

    graficoPicos = new Chart(document.getElementById('graficoPicos'), {
        type: 'line',
        data: {
            labels: dados.porHora.map((item) => item._id),
            datasets: [{
                label: 'Respostas da IA',
                data: dados.porHora.map((item) => item.respostas),
                borderColor: '#28734f',
                backgroundColor: 'rgba(40, 115, 79, 0.12)',
                fill: true,
                tension: 0.25
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
        }
    });
}

function conectarAnalytics() {
    analyticsSocket = io(`${apiBaseUrl}/analytics`, { auth: { token } });
    analyticsSocket.on('connect', () => atualizarStatus('Conexão em tempo real ativa.'));
    analyticsSocket.on('connect_error', (erro) => atualizarStatus(erro.message, true));
    analyticsSocket.on('novoGastoDeToken', atualizarConsumoEmTempoReal);
}

function atualizarConsumoEmTempoReal(quantidade) {
    const tokens = Number(quantidade) || 0;
    snapshot.totalTokens += tokens;
    snapshot.tokensHoje += tokens;
    snapshot.totalMensagens += 1;
    snapshot.respostasIA += 1;
    snapshot.respostasHoje += 1;
    mostrarMetricas(snapshot);

    const hoje = new Date().toISOString().slice(0, 10);
    let indiceHoje = diasTokens.indexOf(hoje);
    if (indiceHoje < 0) {
        diasTokens.push(hoje);
        graficoTokens.data.labels.push(formatarData(hoje));
        graficoTokens.data.datasets[0].data.push(0);
        indiceHoje = graficoTokens.data.labels.length - 1;
    }
    graficoTokens.data.datasets[0].data[indiceHoje] += tokens;
    graficoTokens.update('none');

    const hora = `${String(new Date().getUTCHours()).padStart(2, '0')}:00`;
    let indiceHora = graficoPicos.data.labels.indexOf(hora);
    if (indiceHora < 0) {
        graficoPicos.data.labels.push(hora);
        graficoPicos.data.datasets[0].data.push(0);
        indiceHora = graficoPicos.data.labels.length - 1;
    }
    graficoPicos.data.datasets[0].data[indiceHora] += 1;
    graficoPicos.update('none');
}

function formatarData(data) {
    return new Date(`${data}T00:00:00Z`).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        timeZone: 'UTC'
    });
}

function formatarNumero(valor) {
    return new Intl.NumberFormat('pt-BR').format(Number(valor) || 0);
}

function definirTexto(id, valor) {
    document.getElementById(id).textContent = valor;
}

function atualizarStatus(mensagem, erro = false) {
    dashboardStatus.textContent = mensagem;
    dashboardStatus.classList.toggle('status-error', erro);
}