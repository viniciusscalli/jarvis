/* ── FLUXO — view Pomodoro + estatísticas de foco ────── */
'use strict';

var Views = window.Views || {};

Views.pomodoro = (() => {
  let el = null;
  let offs = [];

  const R = 118;                       // raio do círculo SVG
  const CIRC = 2 * Math.PI * R;

  const PHASE_PT = { idle: 'Pronto para focar', focus: 'Foco', short: 'Pausa curta', long: 'Pausa longa' };

  function mount(container) {
    el = container;
    offs = [
      Store.on('pomodoro', update),
      Store.on('focus', renderStats),
      Store.on('settings', render)
    ];
    render();
  }

  function unmount() { offs.forEach(off => off()); offs = []; }

  const fmtMin = min => min >= 60 ? `${Math.floor(min / 60)}h ${min % 60}min` : `${min}min`;

  function render() {
    const st = Pomo.state;
    const task = st.taskId && Store.tasks.find(t => t.id === st.taskId);

    el.innerHTML = `
      <section class="pane-content pomo-wrap">
        <header class="view-head"><h2>Pomodoro</h2></header>
        <div class="pomo-scroll">
          <div class="pomo-card">
            <div class="pomo-phase" id="pomo-phase">${PHASE_PT[st.phase]}</div>
            <div class="pomo-ring">
              <svg viewBox="0 0 260 260">
                <circle cx="130" cy="130" r="${R}" class="ring-bg"/>
                <circle cx="130" cy="130" r="${R}" class="ring-fg" id="pomo-ring"
                        stroke-dasharray="${CIRC}" stroke-dashoffset="0"
                        transform="rotate(-90 130 130)"/>
              </svg>
              <div class="pomo-time" id="pomo-time">--:--</div>
            </div>

            <button class="pomo-task" id="pomo-task">
              ${task ? `<i class="ti ti-target-arrow"></i> ${esc(task.title)}`
                     : '<i class="ti ti-target"></i> Vincular a uma tarefa'}
            </button>

            <div class="pomo-controls" id="pomo-controls"></div>

            <div class="pomo-cfg">
              ${cfgField('Foco', 'pomoFocus')} ${cfgField('Pausa', 'pomoShort')} ${cfgField('P. longa', 'pomoLong')}
              <label class="pomo-auto">
                <input type="checkbox" id="pomo-autobreak" ${Store.settings.pomoAutoBreak !== false ? 'checked' : ''}>
                Emendar fases automaticamente
              </label>
            </div>
          </div>

          <div class="pomo-stats" id="pomo-stats"></div>
        </div>
      </section>`;

    document.getElementById('pomo-task').onclick = e => pickTask(e.currentTarget);
    document.getElementById('pomo-autobreak').onchange = e =>
      Store.saveSettings({ pomoAutoBreak: e.target.checked });

    el.querySelectorAll('[data-cfg]').forEach(inp => inp.onchange = () => {
      const v = Math.min(120, Math.max(1, Number(inp.value) || 25));
      inp.value = v;
      Store.saveSettings({ [inp.dataset.cfg]: v });
    });

    update();
    renderStats();
  }

  const cfgField = (label, key) => `
    <label class="pomo-fld">${label}
      <input type="number" min="1" max="120" value="${Store.settings[key]}" data-cfg="${key}"> min
    </label>`;

  /* atualizado a cada tick sem re-render completo */
  function update() {
    const st = Pomo.state;
    const timeEl = document.getElementById('pomo-time');
    if (!timeEl) return;

    const total = Pomo.totalSec || 1;
    const sec = st.phase === 'idle' ? 0 : st.remainingSec;
    timeEl.textContent = st.phase === 'idle'
      ? Pomo.fmt((Store.settings.pomoFocus || 25) * 60)
      : Pomo.fmt(sec);

    document.getElementById('pomo-phase').textContent =
      PHASE_PT[st.phase] + (st.phase !== 'idle' && st.paused ? ' · pausado' : '');

    const ring = document.getElementById('pomo-ring');
    ring.style.strokeDashoffset = st.phase === 'idle' ? 0 : CIRC * (1 - sec / total);
    ring.classList.toggle('break', st.phase === 'short' || st.phase === 'long');

    const ctr = document.getElementById('pomo-controls');
    const btn = (act, icon, label, primary = false) =>
      `<button class="btn ${primary ? 'primary' : 'ghost'}" data-act="${act}"><i class="ti ti-${icon}"></i> ${label}</button>`;

    if (st.phase === 'idle') {
      ctr.innerHTML = btn('start', 'player-play', 'Iniciar foco', true);
    } else if (st.paused) {
      ctr.innerHTML = btn('resume', 'player-play', 'Continuar', true) + btn('stop', 'player-stop', 'Encerrar');
    } else {
      ctr.innerHTML = btn('pause', 'player-pause', 'Pausar', true) +
                      btn('skip', 'player-skip-forward', 'Pular') +
                      btn('stop', 'player-stop', 'Encerrar');
    }
    ctr.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
      ({ start: () => Pomo.start(), pause: Pomo.pause, resume: Pomo.resume,
         skip: Pomo.skip, stop: Pomo.stop })[b.dataset.act]();
    });
  }

  function pickTask(anchor) {
    const open = Store.tasks.filter(t => !t.completed).slice(0, 30);
    UI.dropdown(anchor, [
      { icon: 'target-off', label: 'Sem tarefa', onClick: () => { Pomo.setTask(null); render(); } },
      '-',
      ...open.map(t => ({
        icon: 'point-filled', label: t.title,
        active: Pomo.state.taskId === t.id,
        onClick: () => { Pomo.setTask(t.id); render(); }
      }))
    ]);
  }

  function renderStats() {
    const box = document.getElementById('pomo-stats');
    if (!box) return;
    const s = Store.focusStats();

    box.innerHTML = `
      <div class="stat-tiles">
        <div class="stat-tile"><strong>${s.todayCount}</strong><span>pomodoros hoje</span></div>
        <div class="stat-tile"><strong>${fmtMin(s.todayMin)}</strong><span>focado hoje</span></div>
        <div class="stat-tile"><strong>${fmtMin(s.weekMin)}</strong><span>nesta semana</span></div>
      </div>
      ${s.ranking.length ? `
        <h3 class="stats-h">Tempo por tarefa</h3>
        ${s.ranking.map(r => `
          <div class="stat-row">
            <span class="stat-name">${esc(r.task?.title || 'Tarefa removida')}</span>
            <span class="stat-val">${fmtMin(r.min)}</span>
          </div>`).join('')}` : ''}
      ${s.recent.length ? `
        <h3 class="stats-h">Últimas sessões</h3>
        ${s.recent.map(x => {
          const t = x.task_id && Store.tasks.find(tt => tt.id === x.task_id);
          const d = new Date(x.started_at);
          return `
            <div class="stat-row">
              <span class="stat-name">${esc(t?.title || 'Foco livre')}</span>
              <span class="stat-val">${DT.label(DT.iso(d))} ${DT.pad(d.getHours())}:${DT.pad(d.getMinutes())} · ${x.minutes}min</span>
            </div>`;
        }).join('')}` : `
        <div class="empty-state small">
          <i class="ti ti-brand-peanut"></i>
          <p>Nenhuma sessão de foco ainda. Inicie um pomodoro!</p>
        </div>`}`;
  }

  return { mount, unmount };
})();
