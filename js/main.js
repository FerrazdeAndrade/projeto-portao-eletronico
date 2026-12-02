// URL base do backend no Render (ou "" caso rode na mesma origem)
const API_URL = "https://projeto-portao-eletronico-1.onrender.com";

let audioContext;
let intervaloBipe;
let intervaloLED;
let intervaloGauge;
let timeoutEstado;
let resetando = false;

// Executa automaticamente assim que a página é carregada
document.addEventListener('DOMContentLoaded', () => {
    console.log("Sistema do Portão Automático inicializado no Frontend!");
    atualizarGauge(0);
    atualizarStatusBD();
});

function atualizarGauge(porcentagem) {
    const gauge = document.querySelector('.gauge');
    const valorGauge = document.getElementById('valorGauge');
    const textoGauge = document.getElementById('textoGauge');

    if (!gauge) return;

    // Atualiza a variável CSS usada pelo conic-gradient
    gauge.style.setProperty('--progresso', `${porcentagem}%`);
    if (valorGauge) {
        valorGauge.textContent = `${Math.round(porcentagem)}%`;
    }

    // Atualiza o texto descritivo com base na posição
    if (textoGauge) {
        if (porcentagem === 0) {
            textoGauge.textContent = "Fechado";
        } else if (porcentagem === 100) {
            textoGauge.textContent = "Aberto";
        } else {
            textoGauge.textContent = "Movimentando...";
        }
    }
}

// Procura a contagem de acionamentos no banco de dados via API
function atualizarStatusBD() {
    fetch(`${API_URL}/api/status`)
        .then(res => {
            if (!res.ok) {
                throw new Error(`Erro HTTP ao buscar status: ${res.status}`);
            }
            return res.json();
        })
        .then(data => {
            const contador = document.getElementById('contador');
            if (contador && data.total_acionamentos !== undefined) {
                contador.textContent = data.total_acionamentos;
            }
        })
        .catch(err => console.error('Erro ao conectar à API Flask:', err));
}

// Emissão de som via Web Audio API do navegador
function tocarBipe(frequencia = 1000, duracaoMs = 150) {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioContext.state === 'suspended') {
        audioContext.resume();
    }

    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();

    osc.type = 'sine';
    osc.frequency.value = frequencia;
    gain.gain.setValueAtTime(0.1, audioContext.currentTime);

    osc.connect(gain);
    gain.connect(audioContext.destination);

    osc.start();
    setTimeout(() => osc.stop(), duracaoMs);
}

function iniciarSinalSonoro(tempoTotalMs = 3000) {
    clearInterval(intervaloBipe);
    tocarBipe(1000, 150);

    intervaloBipe = setInterval(() => {
        tocarBipe(1000, 150);
    }, 400);

    setTimeout(() => {
        clearInterval(intervaloBipe);
    }, tempoTotalMs);
}

// Sinalização visual no LED do topo da garagem
function piscarLED(corHex, tempoTotalMs = 3000) {
    const luzStatus = document.getElementById('luzStatus');
    if (!luzStatus) return;

    clearInterval(intervaloLED);
    luzStatus.style.backgroundColor = corHex;
    luzStatus.style.boxShadow = `0 0 12px ${corHex}`;

    let visivel = true;
    intervaloLED = setInterval(() => {
        visivel = !visivel;
        luzStatus.style.opacity = visivel ? '1' : '0.2';
    }, 250);

    setTimeout(() => {
        clearInterval(intervaloLED);
        luzStatus.style.opacity = '1';
        luzStatus.style.backgroundColor = corHex;
    }, tempoTotalMs);
}

// FUNÇÃO ACIONADA PELOS BOTÕES DO HTML
function enviarComando(acao) {
    if (resetando) return;
    console.log("Comando enviado:", acao);

    const portao = document.getElementById('portao');
    const estadoTexto = document.getElementById('estado');
    const btnAbrir = document.getElementById('btnAbrir');
    const btnFechar = document.getElementById('btnFechar');
    const contadorBD = document.getElementById('contador');
    const ledControle = document.getElementById('ledControle');

    // Limpa qualquer animação anterior antes de iniciar uma nova
    clearInterval(intervaloGauge);
    clearTimeout(timeoutEstado);

    // Desativa os botões para evitar cliques duplos durante a animação
    if (btnAbrir) btnAbrir.disabled = true;
    if (btnFechar) btnFechar.disabled = true;

    // Pisca indicador visual do controle remoto
    if (ledControle) {
        ledControle.style.backgroundColor = '#2ecc71';
        setTimeout(() => { ledControle.style.backgroundColor = '#7f8c8d'; }, 300);
    }

    // Comunicação POST com a API Flask do Backend
    fetch(`${API_URL}/api/portao/${acao}`, { method: 'POST' })
        .then(res => {
            if (!res.ok) {
                throw new Error(`Erro HTTP ao enviar comando: ${res.status}`);
            }
            return res.json();
        })
        .then(data => {
            console.log("Resposta do servidor:", data);
            if (data.status === 'sucesso' && contadorBD) {
                // Atualiza o contador na tela com o valor real do BD
                contadorBD.textContent = data.total_acionamentos;
            }
        })
        .catch(err => console.error('Erro de comunicação com o backend:', err));

    if (acao === 'abrir') {
        iniciarSinalSonoro(3000);
        piscarLED('#2ecc71', 3000);

        if (portao) {
            portao.classList.remove('fechado');
            portao.classList.add('aberto');
        }
        if (estadoTexto) {
            estadoTexto.textContent = 'ABRINDO...';
            estadoTexto.style.color = '#2ecc71';
        }

        // --- ANIMAÇÃO SUAVE DO GAUGE (0% a 100% em 3 segundos) ---
        let progresso = 0;
        intervaloGauge = setInterval(() => {
            progresso += 2; // Incrementa a cada 60ms
            if (progresso > 100) progresso = 100;
            atualizarGauge(progresso);
            if (progresso >= 100) clearInterval(intervaloGauge);
        }, 60);

        timeoutEstado = setTimeout(() => {
            if (estadoTexto) estadoTexto.textContent = 'ABERTO';
            if (btnFechar) btnFechar.disabled = false;
        }, 3000);

    } else if (acao === 'fechar') {
        iniciarSinalSonoro(3000);
        piscarLED('#e74c3c', 3000);

        if (portao) {
            portao.classList.remove('aberto');
            portao.classList.add('fechado');
        }
        if (estadoTexto) {
            estadoTexto.textContent = 'FECHANDO...';
            estadoTexto.style.color = '#e74c3c';
        }

        // --- ANIMAÇÃO SUAVE DO GAUGE (100% a 0% em 3 segundos) ---
        let progresso = 100;
        intervaloGauge = setInterval(() => {
            progresso -= 2; // Decrementa a cada 60ms
            if (progresso < 0) progresso = 0;
            atualizarGauge(progresso);
            if (progresso <= 0) clearInterval(intervaloGauge);
        }, 60);

        timeoutEstado = setTimeout(() => {
            if (estadoTexto) estadoTexto.textContent = 'FECHADO';
            if (btnAbrir) btnAbrir.disabled = false;
        }, 3000);
    }
}

// FUNÇÃO PARA RESETAR OS ACIONAMENTOS NO BANCO E RECOMEÇAR
function resetarAcionamentos() {
    if (resetando) return;
    if (!confirm("Tem certeza que deseja zerar os acionamentos e recomeçar?")) {
        return;
    }

    resetando = true;

    const contadorBD = document.getElementById('contador');
    const estadoTexto = document.getElementById('estado');
    const portao = document.getElementById('portao');
    const btnAbrir = document.getElementById('btnAbrir');
    const btnFechar = document.getElementById('btnFechar');

    clearInterval(intervaloGauge);
    clearInterval(intervaloBipe);
    clearInterval(intervaloLED);
    clearTimeout(timeoutEstado);

    if (btnAbrir) btnAbrir.disabled = true;
    if (btnFechar) btnFechar.disabled = true;

    fetch(`${API_URL}/api/reset`, { method: 'POST' })
        .then(res => {
            if (!res.ok) {
                throw new Error(`Erro HTTP ao resetar: ${res.status}`);
            }
            return res.json();
        })
        .then(data => {
            console.log("Resposta do reset:", data);
            if (data.status === 'sucesso') {
                if (contadorBD) {
                    contadorBD.textContent = data.total_acionamentos ?? 0;
                }
                if (portao) {
                    portao.classList.remove('aberto');
                    portao.classList.add('fechado');
                }
                if (estadoTexto) {
                    estadoTexto.textContent = 'FECHADO';
                    estadoTexto.style.color = '#e74c3c';
                }
                if (btnAbrir) btnAbrir.disabled = false;
                if (btnFechar) btnFechar.disabled = true;
                atualizarGauge(0);
            }
        })
        .catch(err => {
            console.error('Erro ao resetar no servidor:', err);
            alert('Não foi possível resetar os dados no servidor.');
            if (btnAbrir) btnAbrir.disabled = false;
        })
        .finally(() => {
            resetando = false;
        });
}
