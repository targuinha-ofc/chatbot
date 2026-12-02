const tokenKey = 'token_saas';
const apiBaseUrl = window.APP_CONFIG?.apiBaseUrl || 'http://localhost:3000';
const erroElemento = document.getElementById('dash-error');
const ao = { totalTokens: 0, totalMensagens: 0, totalUsuarios: 0, porDia: [] };
let grafico = null;

iniciar();

async function iniciar() {
    const token = localStorage.getItem(tokenKey);

    if (!token) {
        window.location.replace('index.html');
        return;
    }

    try {
        const response = await fetch(`${apiBaseUrl}/api/analytics/tokens`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        const dados = await response.json();

        if (response.status === 401) {
            localStorage.removeItem(tokenKey);
            window.location.replace('index.html');
            return;
        }

        if (response.status === 403) {
            throw new Error('Acesso negado: sua conta não é administradora. Se você acabou de virar admin, saia e entre de novo.');
        }

        if (!response.ok) throw new Error(dados.erro || 'Não foi possível carregar as métricas.');

        Object.assign(ao, dados);
        document.getElementById('dash-cards').hidden = false;
        document.getElementById('dash-chart').hidden = false;
        desenhar();
        conectarTempoReal(token);
    } catch (erro) {
        erroElemento.textContent = erro.message;
        erroElemento.hidden = false;
    }
}

function formatar(numero) {
    return Number(numero).toLocaleString('pt-BR');
}

function desenhar() {
    document.getElementById('total-tokens').textContent = formatar(ao.totalTokens);
    document.getElementById('total-mensagens').textContent = formatar(ao.totalMensagens);
    document.getElementById('total-usuarios').textContent = formatar(ao.totalUsuarios);

    const rotulos = ao.porDia.map((item) => item.dia.split('-').reverse().slice(0, 2).join('/'));
    const valores = ao.porDia.map((item) => item.tokens);

    if (grafico) {
        grafico.data.labels = rotulos;
        grafico.data.datasets[0].data = valores;
        grafico.update();
        return;
    }

    grafico = new Chart(document.getElementById('graficoTokens'), {
        type: 'bar',
        data: {
            labels: rotulos,
            datasets: [{
                label: 'Tokens gastos',
                data: valores,
                backgroundColor: 'rgba(230, 110, 60, 0.75)',
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: { y: { beginAtZero: true } }
        }
    });
}

// Desafio Hacker: o gráfico sobe sozinho quando alguém usa o bot da sala pública.
function conectarTempoReal(token) {
    const indicador = document.getElementById('dash-live');
    const socket = io(apiBaseUrl, { auth: { token } });

    socket.on('connect', () => { indicador.textContent = '🟢 tempo real ativo'; });
    socket.on('disconnect', () => { indicador.textContent = '⚪ tempo real desconectado'; });
    socket.on('novoGastoDeToken', ({ tokens }) => {
        const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
        let dia = ao.porDia.find((item) => item.dia === hoje);

        if (!dia) {
            dia = { dia: hoje, tokens: 0, mensagens: 0 };
            ao.porDia.push(dia);
        }

        dia.tokens += tokens;
        dia.mensagens += 1;
        ao.totalTokens += tokens;
        ao.totalMensagens += 1;
        desenhar();
    });
}
