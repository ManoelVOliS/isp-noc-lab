// Lógica interativa do ISP NOC Lab

let selectedNodeId = NETWORK_NODES[0].id;
let selectedTicketId = TICKETS[0].id;
const solvedTickets = new Set();
const ticketProgress = {}; // { [ticketId]: { stages: { [stageId]: 'ok'|'error' }, cmds: Set } }

let currentFilter = 'all';
let quizIndex = 0;
let quizScore = 0;
let quizAnswered = false;

// --- Navegação por Abas ---
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
  });
});

// --- ABA 1: Mapa da Rede & TCP/IP ---
function renderNetworkMap() {
  const mapEl = document.getElementById('network-map');
  mapEl.innerHTML = NETWORK_NODES.map(
    (node, idx) => `
      <div class="node-card ${node.id === selectedNodeId ? 'active' : ''}" data-node="${node.id}">
        <span class="node-badge">${idx + 1}. ${node.badge}</span>
        <h3>${node.title}</h3>
        <p>${node.subtitle}</p>
      </div>
    `
  ).join('');

  mapEl.querySelectorAll('.node-card').forEach((card) => {
    card.addEventListener('click', () => {
      selectedNodeId = card.dataset.node;
      renderNetworkMap();
      renderNodeDetail();
    });
  });
}

function renderNodeDetail() {
  const node = NETWORK_NODES.find((n) => n.id === selectedNodeId);
  const detailEl = document.getElementById('node-detail');
  detailEl.innerHTML = `
    <h3>${node.title} — <span style="color: var(--accent)">${node.badge}</span></h3>
    <p style="color: #cbd5e1; margin-top: 0.35rem;">${node.summary}</p>
    <div class="pill-list">
      ${node.tcpLayers.map((l) => `<span class="pill">TCP/IP: ${l}</span>`).join('')}
    </div>
    <ul class="detail-list">
      ${node.details.map((d) => `<li>${d}</li>`).join('')}
    </ul>
    <div class="isp-tip"><strong>Dica de NOC:</strong> ${node.ispTip}</div>
  `;
}

function renderTcpIpLayers() {
  const el = document.getElementById('tcpip-layers');
  el.innerHTML = TCP_IP_LAYERS.map(
    (layer) => `
      <div class="layer-card">
        <div class="layer-num">Camada ${layer.number}</div>
        <h3>${layer.name}</h3>
        <div class="layer-protocols">${layer.protocols}</div>
        <p>${layer.description}</p>
        <p style="color: #e2e8f0; font-size: 0.82rem;"><strong>${layer.diagnostic}</strong></p>
      </div>
    `
  ).join('');
}

// --- ABA 2: Mini-NOC + Terminal Linux ---
function getActiveTicket() {
  return TICKETS.find((t) => t.id === selectedTicketId);
}

function renderTicketList() {
  const listEl = document.getElementById('ticket-list');
  listEl.innerHTML = TICKETS.map((t) => {
    const isSolved = solvedTickets.has(t.id);
    return `
      <div class="ticket-item ${t.id === selectedTicketId ? 'active' : ''} ${isSolved ? 'solved' : ''}" data-ticket="${t.id}">
        <div class="ticket-meta">
          <span>${t.id} (${t.system})</span>
          <span>${isSolved ? 'Resolvido' : t.priority}</span>
        </div>
        <h4>${t.client}</h4>
        <p>${t.plan}</p>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('.ticket-item').forEach((item) => {
    item.addEventListener('click', () => {
      selectedTicketId = item.dataset.ticket;
      renderTicketList();
      loadTicketWorkspace();
    });
  });
}

function getTicketProgress(ticketId) {
  if (!ticketProgress[ticketId]) {
    ticketProgress[ticketId] = { stages: {}, cmds: new Set() };
  }
  return ticketProgress[ticketId];
}

function renderPipeline(ticket) {
  const prog = getTicketProgress(ticket.id);
  const el = document.getElementById('ticket-pipeline');
  el.innerHTML = ticket.pipelineStages
    .map((stage) => {
      const st = prog.stages[stage.id];
      const cls = st === 'ok' ? 'status-ok' : st === 'error' ? 'status-error' : '';
      const label = st === 'ok' ? 'OK' : st === 'error' ? 'FALHA' : 'Não testado';
      return `
        <div class="stage-box ${cls}">
          <div class="stage-status-icon">${label}</div>
          <div class="stage-label">${stage.label}</div>
          <div class="stage-layer">${stage.layer}</div>
        </div>
      `;
    })
    .join('');
}

function renderGuidedSteps(ticket) {
  const prog = getTicketProgress(ticket.id);
  const el = document.getElementById('guided-steps');
  el.innerHTML = ticket.guidedSteps
    .map((step, idx) => {
      const isDone = prog.cmds.has(step.cmd);
      const cls = isDone ? (step.status === 'ok' ? 'done-ok' : 'done-error') : '';
      return `
        <div class="step-row ${cls}">
          <div class="step-info">
            <div class="step-title">Passo ${idx + 1}: ${step.title}</div>
            <div class="step-why">${step.why}</div>
          </div>
          <button class="btn-run-step" data-step-cmd="${step.cmd}">
            ${isDone ? 'Reexecutar' : 'Testar'}: ${step.cmd}
          </button>
        </div>
      `;
    })
    .join('');

  el.querySelectorAll('.btn-run-step').forEach((btn) => {
    btn.addEventListener('click', () => {
      runTerminalCommand(btn.dataset.stepCmd);
    });
  });
}

function showExplainer(step) {
  const box = document.getElementById('terminal-explainer');
  if (!step) {
    box.className = 'explainer-box hidden';
    box.innerHTML = '';
    return;
  }
  const cls = step.status === 'ok' ? 'exp-ok' : 'exp-error';
  box.className = `explainer-box ${cls}`;
  box.innerHTML = `
    <strong>O que a saída de <code>${step.cmd}</code> significa:</strong><br/>
    ${step.meaning}
  `;
}

function renderQuickCommands(ticket) {
  const bar = document.querySelector('.terminal-quick-cmds');
  const cmds = Object.keys(ticket.terminalContext.commands).filter((c) => c !== 'ip addr');
  bar.innerHTML = `
    <span>Atalhos:</span>
    ${cmds.map((c) => `<button class="cmd-chip" data-cmd="${c}">${c}</button>`).join('')}
    <button class="cmd-chip" data-cmd="help">help</button>
  `;
  bar.querySelectorAll('.cmd-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      runTerminalCommand(chip.dataset.cmd);
    });
  });
}

function loadTicketWorkspace() {
  const ticket = getActiveTicket();
  document.getElementById('ticket-info').innerHTML = `
    <h3>${ticket.id} — ${ticket.client} <span class="node-badge" style="margin-left: 0.4rem;">${ticket.system}</span></h3>
    <p><strong>Relato:</strong> ${ticket.symptom}</p>
    <div class="hint-text"><strong>Dica:</strong> ${ticket.hint}</div>
  `;

  const host = ticket.terminalContext.hostname;
  document.getElementById('term-title').textContent = `root@${host}:~`;
  document.getElementById('term-prompt').textContent = `root@${host}:~$`;

  const out = document.getElementById('terminal-output');
  out.innerHTML = `<div class="term-line-out">Sessão conectada em <strong>${host}</strong>. Clique nos passos do roteiro acima ou digite <code>help</code>.</div>`;

  renderQuickCommands(ticket);
  renderPipeline(ticket);
  renderGuidedSteps(ticket);
  showExplainer(null);
  renderDiagnosisBox(ticket);
}

function renderDiagnosisBox(ticket, chosenId = null) {
  const diagEl = document.getElementById('ticket-diagnosis');
  const chosenOpt = ticket.options.find((o) => o.id === chosenId);

  diagEl.innerHTML = `
    <h4>Qual é o diagnóstico para encerrar o chamado ${ticket.id}?</h4>
    <div class="diag-options">
      ${ticket.options
        .map((opt) => {
          let cls = '';
          if (chosenId === opt.id) {
            cls = opt.correct ? 'correct' : 'wrong';
          }
          return `<button class="diag-btn ${cls}" data-opt="${opt.id}">${opt.text}</button>`;
        })
        .join('')}
    </div>
    ${
      chosenOpt
        ? `<div class="feedback-box ${chosenOpt.correct ? 'ok' : 'err'}">
            <strong>${chosenOpt.correct ? 'Diagnóstico correto! Chamado resolvido.' : 'Ainda não é essa a causa.'}</strong><br/>
            ${chosenOpt.correct ? ticket.explanation : 'Use os comandos no terminal acima (como ip a, ip route, ethtool eth0 e olt-status) para confirmar a evidência.'}
          </div>`
        : ''
    }
  `;

  diagEl.querySelectorAll('.diag-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const optId = btn.dataset.opt;
      const opt = ticket.options.find((o) => o.id === optId);
      if (opt.correct) {
        solvedTickets.add(ticket.id);
        renderTicketList();
      }
      renderDiagnosisBox(ticket, optId);
    });
  });
}

function runTerminalCommand(rawCmd) {
  const cmd = rawCmd.trim();
  if (!cmd) return;

  const ticket = getActiveTicket();
  const out = document.getElementById('terminal-output');
  const host = ticket.terminalContext.hostname;

  if (cmd === 'clear') {
    out.innerHTML = '';
    return;
  }

  let response = '';
  if (cmd === 'help') {
    const available = Object.keys(ticket.terminalContext.commands).join(', ');
    response = `Comandos disponíveis neste chamado:\n  ${available}, clear, help`;
  } else if (ticket.terminalContext.commands[cmd]) {
    response = ticket.terminalContext.commands[cmd];
  } else {
    response = `bash: ${cmd}: comando não reconhecido neste laboratório. Digite "help" para listar os comandos.`;
  }

  const cmdLine = document.createElement('div');
  cmdLine.className = 'term-line-cmd';
  cmdLine.textContent = `root@${host}:~$ ${cmd}`;

  const outLine = document.createElement('div');
  outLine.className = 'term-line-out';
  outLine.textContent = response;

  out.appendChild(cmdLine);
  out.appendChild(outLine);
  out.scrollTop = out.scrollHeight;

  // Atualiza o radar visual e o tradutor se o comando fizer parte do roteiro
  const normalizedCmd = cmd === 'ip addr' ? 'ip a' : cmd;
  const matchedStep = ticket.guidedSteps.find((s) => s.cmd === normalizedCmd);
  if (matchedStep) {
    const prog = getTicketProgress(ticket.id);
    prog.cmds.add(matchedStep.cmd);
    prog.stages[matchedStep.stage] = matchedStep.status;
    renderPipeline(ticket);
    renderGuidedSteps(ticket);
    showExplainer(matchedStep);
  }
}

document.getElementById('terminal-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('terminal-input');
  runTerminalCommand(input.value);
  input.value = '';
});

document.getElementById('btn-clear-term').addEventListener('click', () => {
  document.getElementById('terminal-output').innerHTML = '';
});

document.querySelectorAll('.cmd-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    runTerminalCommand(chip.dataset.cmd);
  });
});

// --- ABA 3: Guia & Comparativos ---
function renderStudyGuide() {
  const grid = document.getElementById('study-grid');
  const filtered =
    currentFilter === 'all'
      ? STUDY_TOPICS
      : STUDY_TOPICS.filter((t) => t.category === currentFilter);

  grid.innerHTML = filtered
    .map((topic) => {
      if (topic.comparison) {
        return `
          <article class="card study-card">
            <span class="node-badge">${topic.tag}</span>
            <h3>${topic.title}</h3>
            <div class="compare-cols">
              <div class="compare-box">
                <h4>${topic.comparison.leftTitle}</h4>
                <ul>${topic.comparison.leftItems.map((i) => `<li>${i}</li>`).join('')}</ul>
              </div>
              <div class="compare-box">
                <h4>${topic.comparison.rightTitle}</h4>
                <ul>${topic.comparison.rightItems.map((i) => `<li>${i}</li>`).join('')}</ul>
              </div>
            </div>
          </article>
        `;
      }
      return `
        <article class="card study-card">
          <span class="node-badge">${topic.tag}</span>
          <h3>${topic.title}</h3>
          <ul class="study-list">
            ${topic.content.map((item) => `<li>${item}</li>`).join('')}
          </ul>
        </article>
      `;
    })
    .join('');
}

document.querySelectorAll('.filter-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    renderStudyGuide();
  });
});

// --- ABA 4: Simulado / Quiz ---
function renderQuiz() {
  const container = document.getElementById('quiz-container');

  if (quizIndex >= QUIZ_QUESTIONS.length) {
    const pct = Math.round((quizScore / QUIZ_QUESTIONS.length) * 100);
    container.innerHTML = `
      <div class="quiz-progress">Simulado Concluído</div>
      <h3 class="quiz-question">Você acertou ${quizScore} de ${QUIZ_QUESTIONS.length} questões (${pct}%)!</h3>
      <p style="color: var(--muted);">
        ${pct >= 75 ? 'Excelente domínio dos fundamentos de NOC, Linux e redes de provedor!' : 'Bom começo! Revise o Guia Rápido e os chamados do Mini-NOC e tente novamente.'}
      </p>
      <button id="btn-restart-quiz" class="btn-primary">Refazer Simulado</button>
    `;
    document.getElementById('btn-restart-quiz').addEventListener('click', () => {
      quizIndex = 0;
      quizScore = 0;
      quizAnswered = false;
      renderQuiz();
    });
    return;
  }

  const q = QUIZ_QUESTIONS[quizIndex];
  container.innerHTML = `
    <div class="quiz-progress">Questão ${quizIndex + 1} de ${QUIZ_QUESTIONS.length} • Pontos: ${quizScore}</div>
    <h3 class="quiz-question">${q.question}</h3>
    <div class="diag-options" id="quiz-options">
      ${q.options
        .map((opt, idx) => `<button class="diag-btn" data-idx="${idx}">${opt}</button>`)
        .join('')}
    </div>
    <div id="quiz-feedback"></div>
  `;

  container.querySelectorAll('#quiz-options .diag-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (quizAnswered) return;
      quizAnswered = true;
      const chosen = Number(btn.dataset.idx);
      const isCorrect = chosen === q.answer;
      if (isCorrect) quizScore++;

      container.querySelectorAll('#quiz-options .diag-btn').forEach((b, i) => {
        if (i === q.answer) b.classList.add('correct');
        else if (i === chosen) b.classList.add('wrong');
      });

      document.getElementById('quiz-feedback').innerHTML = `
        <div class="feedback-box ${isCorrect ? 'ok' : 'err'}">
          <strong>${isCorrect ? 'Correto!' : 'Incorreto.'}</strong> ${q.explanation}
        </div>
        <button id="btn-next-quiz" class="btn-primary">
          ${quizIndex + 1 < QUIZ_QUESTIONS.length ? 'Próxima Questão' : 'Ver Resultado'}
        </button>
      `;

      document.getElementById('btn-next-quiz').addEventListener('click', () => {
        quizIndex++;
        quizAnswered = false;
        renderQuiz();
      });
    });
  });
}

// --- Inicialização ---
renderNetworkMap();
renderNodeDetail();
renderTcpIpLayers();
renderTicketList();
loadTicketWorkspace();
renderStudyGuide();
renderQuiz();
