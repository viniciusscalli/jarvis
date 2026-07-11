/* ── FLUXO — view Ajustes ────────────────────────────── */
'use strict';

var Views = window.Views || {};

Views.settings = (() => {
  let el = null;
  let offs = [];

  function mount(container) {
    el = container;
    offs = [Store.on('settings', render)];
    render();
  }

  function unmount() { offs.forEach(off => off()); offs = []; }

  function render() {
    const s = Store.settings;
    el.innerHTML = `
      <section class="pane-content">
        <header class="view-head"><h2>Ajustes</h2></header>
        <div class="settings-scroll">

          <h3 class="stats-h">Aparência</h3>
          <div class="set-row">
            <span>Tema</span>
            <span class="seg">
              ${[['system', 'Sistema'], ['light', 'Claro'], ['dark', 'Escuro']].map(([v, l]) =>
                `<button class="${s.theme === v ? 'on' : ''}" data-theme-v="${v}">${l}</button>`).join('')}
            </span>
          </div>

          <h3 class="stats-h">Pomodoro</h3>
          <div class="set-row"><span>Duração do foco</span><span><input type="number" min="1" max="120" value="${s.pomoFocus}" data-set="pomoFocus" class="set-num"> min</span></div>
          <div class="set-row"><span>Pausa curta</span><span><input type="number" min="1" max="60" value="${s.pomoShort}" data-set="pomoShort" class="set-num"> min</span></div>
          <div class="set-row"><span>Pausa longa</span><span><input type="number" min="1" max="90" value="${s.pomoLong}" data-set="pomoLong" class="set-num"> min</span></div>
          <div class="set-row"><span>Pausa longa a cada</span><span><input type="number" min="2" max="10" value="${s.pomoCycles}" data-set="pomoCycles" class="set-num"> focos</span></div>
          <div class="set-row"><span>Emendar fases automaticamente</span>
            <input type="checkbox" ${s.pomoAutoBreak !== false ? 'checked' : ''} data-autobreak></div>

          <h3 class="stats-h">Dados</h3>
          <div class="set-row">
            <span>Backup local dos seus dados</span>
            <button class="btn ghost" data-export><i class="ti ti-download"></i> Exportar JSON</button>
          </div>

          <h3 class="stats-h">Conta</h3>
          <div class="set-row">
            <span id="set-email"></span>
            <button class="btn ghost" data-logout><i class="ti ti-logout"></i> Sair</button>
          </div>

          <p class="muted about">Fluxo — tarefas, calendário, foco e hábitos. Seus dados ficam no seu projeto Supabase, protegidos por RLS.</p>
        </div>
      </section>`;

    document.getElementById('set-email').textContent =
      document.getElementById('user-email').textContent;

    el.querySelectorAll('[data-theme-v]').forEach(b => b.onclick = () =>
      Store.saveSettings({ theme: b.dataset.themeV }));

    el.querySelectorAll('[data-set]').forEach(inp => inp.onchange = () => {
      const v = Math.max(Number(inp.min), Math.min(Number(inp.max), Number(inp.value) || Number(inp.min)));
      inp.value = v;
      Store.saveSettings({ [inp.dataset.set]: v });
    });
    el.querySelector('[data-autobreak]').onchange = e =>
      Store.saveSettings({ pomoAutoBreak: e.target.checked });

    el.querySelector('[data-export]').onclick = exportJSON;
    el.querySelector('[data-logout]').onclick = async () => {
      if (await UI.confirm('Sair da sua conta neste dispositivo?', 'Sair')) Auth.signOut();
    };
  }

  function exportJSON() {
    const data = {
      exported_at: new Date().toISOString(),
      folders: Store.folders, lists: Store.lists, tasks: Store.tasks,
      habits: Store.habits, habitLog: Store.habitLog, focusSessions: Store.focusSessions
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `fluxo-backup-${DT.today()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast('Backup baixado ✓');
  }

  return { mount, unmount };
})();
