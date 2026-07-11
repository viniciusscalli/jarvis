/* ── FLUXO — view Hábitos (check-in, heatmap, streaks) ── */
'use strict';

var Views = window.Views || {};

Views.habits = (() => {
  let el = null;
  let selId = null;          // hábito em destaque
  let heatMonth = null;      // 'YYYY-MM' do heatmap
  let offs = [];

  function mount(container) {
    el = container;
    heatMonth = DT.today().slice(0, 7);
    offs = [Store.on('habits', render)];
    render();
  }

  function unmount() { offs.forEach(off => off()); offs = []; selId = null; }

  const habits = () => [...Store.habits].filter(h => !h.archived)
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));

  function freqLabel(h) {
    const f = h.freq || { type: 'daily' };
    if (f.type === 'daily') return 'Todos os dias';
    if (f.type === 'weekdays') {
      const names = (f.days || []).sort((a, b) => a - b).map(d => DT.WD_SHORT[d]);
      return names.length ? names.join(', ') : 'Todos os dias';
    }
    return `${f.times || 1}× por semana`;
  }

  function render() {
    const hs = habits();
    if (selId && !hs.some(h => h.id === selId)) selId = null;
    if (!selId && hs.length) selId = hs[0].id;
    const today = DT.today();

    /* devidos hoje primeiro */
    const ordered = [...hs].sort((a, b) =>
      Number(Store.habitDue(b, today)) - Number(Store.habitDue(a, today)));

    el.innerHTML = `
      <aside class="pane-list" id="h-side">
        <div class="side-sec">Hábitos
          <span class="row-actions"><i class="ti ti-plus" data-add title="Novo hábito"></i></span>
        </div>
        ${ordered.map(h => habitItem(h, today)).join('') || `
          <p class="side-empty">Crie seu primeiro hábito no “+” acima.</p>`}
      </aside>
      <section class="pane-content" id="h-main"></section>
      <button class="fab" data-add-fab aria-label="Novo hábito"><i class="ti ti-plus"></i></button>`;

    el.querySelector('[data-add]').onclick = () => habitModal();
    el.querySelector('[data-add-fab]').onclick = () => habitModal();

    el.querySelectorAll('[data-hid]').forEach(item => item.onclick = e => {
      if (e.target.closest('[data-checkin]')) return;
      selId = item.dataset.hid;
      render();
    });
    el.querySelectorAll('[data-checkin]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      checkin(b.dataset.checkin, today, Number(b.dataset.dir || 1));
    });

    renderMain();
  }

  function habitItem(h, date) {
    const val = Store.habitLog[h.id]?.[date] || 0;
    const done = Store.habitDone(h, date);
    const due = Store.habitDue(h, date);
    const streak = Store.habitStreak(h);

    const check = h.type === 'counter' ? `
      <span class="h-counter">
        <button class="icon-btn" data-checkin="${h.id}" data-dir="-1" ${val <= 0 ? 'disabled' : ''}><i class="ti ti-minus"></i></button>
        <em class="${done ? 'ok' : ''}">${val}/${h.target || 1}</em>
        <button class="icon-btn" data-checkin="${h.id}" data-dir="1"><i class="ti ti-plus"></i></button>
      </span>` : `
      <button class="h-check${done ? ' on' : ''}" data-checkin="${h.id}" style="--hc:${esc(h.color)}">
        <i class="ti ti-check"></i>
      </button>`;

    return `
      <div class="habit-item${h.id === selId ? ' active' : ''}${due ? '' : ' notdue'}" data-hid="${h.id}">
        <span class="h-emoji" style="background:${esc(h.color)}22">${h.emoji || '✦'}</span>
        <div class="h-mid">
          <div class="h-name">${esc(h.name)}</div>
          <div class="h-sub">${due ? `<i class="ti ti-flame"></i> ${streak.current} ${streak.unit}` : 'não previsto p/ hoje'}</div>
        </div>
        ${check}
      </div>`;
  }

  function checkin(habitId, date, dir) {
    const h = Store.habits.find(x => x.id === habitId);
    if (!h) return;
    const cur = Store.habitLog[habitId]?.[date] || 0;
    if (h.type === 'counter') {
      Store.setHabitLog(habitId, date, Math.max(0, cur + dir));
    } else {
      Store.setHabitLog(habitId, date, cur ? 0 : 1);
    }
  }

  /* ── painel principal: streaks + heatmap ── */
  function renderMain() {
    const main = document.getElementById('h-main');
    const h = Store.habits.find(x => x.id === selId);

    if (!h) {
      main.innerHTML = `
        <div class="empty-state">
          <i class="ti ti-flame"></i>
          <h3>Construa bons hábitos</h3>
          <p>Crie hábitos diários ou semanais, faça o check-in e acompanhe suas sequências.</p>
          <button class="btn primary" data-add2><i class="ti ti-plus"></i> Novo hábito</button>
        </div>`;
      main.querySelector('[data-add2]').onclick = () => habitModal();
      return;
    }

    const streak = Store.habitStreak(h);
    const rate30 = successRate(h, 30);

    main.innerHTML = `
      <header class="view-head">
        <button class="icon-btn drawer-btn" data-hdrawer><i class="ti ti-menu-2"></i></button>
        <span class="h-emoji lg" style="background:${esc(h.color)}22">${h.emoji || '✦'}</span>
        <h2>${esc(h.name)}</h2>
        <span class="head-actions">
          <button class="icon-btn" data-edit><i class="ti ti-pencil"></i></button>
          <button class="icon-btn" data-del><i class="ti ti-trash"></i></button>
        </span>
      </header>
      <div class="habit-main">
        <p class="h-freq"><i class="ti ti-repeat"></i> ${freqLabel(h)}${h.type === 'counter' ? ` · meta ${h.target}×/dia` : ''}</p>
        <div class="stat-tiles">
          <div class="stat-tile"><strong>🔥 ${streak.current}</strong><span>sequência atual (${streak.unit})</span></div>
          <div class="stat-tile"><strong>${streak.best}</strong><span>melhor sequência</span></div>
          <div class="stat-tile"><strong>${rate30}%</strong><span>últimos 30 dias</span></div>
        </div>
        <div class="heat-wrap">
          <div class="cal-head">
            <button class="icon-btn" data-hm="-1"><i class="ti ti-chevron-left"></i></button>
            <strong>${DT.MONTHS[Number(heatMonth.slice(5)) - 1]} ${heatMonth.slice(0, 4)}</strong>
            <button class="icon-btn" data-hm="1"><i class="ti ti-chevron-right"></i></button>
          </div>
          <div class="cal-wd">${DT.WD_SHORT.map(w => `<span>${w[0].toUpperCase()}</span>`).join('')}</div>
          <div class="heat-grid" style="--hc:${esc(h.color)}">${heatCells(h)}</div>
          <p class="muted heat-hint">Toque num dia para marcar/desmarcar (check-in retroativo).</p>
        </div>
      </div>`;

    main.querySelector('[data-hdrawer]').onclick = () => {
      document.getElementById('h-side').classList.add('open');
      const bd = document.createElement('div');
      bd.className = 'drawer-backdrop';
      bd.onclick = () => { document.getElementById('h-side').classList.remove('open'); bd.remove(); };
      document.body.appendChild(bd);
    };
    main.querySelector('[data-edit]').onclick = () => habitModal(h);
    main.querySelector('[data-del]').onclick = async () => {
      if (await UI.confirm(`Apagar o hábito "${h.name}" e todo o histórico?`)) {
        selId = null;
        Store.deleteHabit(h.id);
      }
    };
    main.querySelectorAll('[data-hm]').forEach(b => b.onclick = () => {
      let [y, m] = heatMonth.split('-').map(Number);
      m += Number(b.dataset.hm);
      if (m < 1) { m = 12; y--; }
      if (m > 12) { m = 1; y++; }
      heatMonth = `${y}-${DT.pad(m)}`;
      render();
    });
    main.querySelectorAll('.heat-cell[data-d]').forEach(c => c.onclick = () => {
      const d = c.dataset.d;
      if (d > DT.today()) return;
      const hh = Store.habits.find(x => x.id === selId);
      if (hh.type === 'counter') {
        /* ciclo: 0 → meta → 0 */
        const cur = Store.habitLog[hh.id]?.[d] || 0;
        Store.setHabitLog(hh.id, d, cur >= (hh.target || 1) ? 0 : (hh.target || 1));
      } else {
        checkin(hh.id, d, 1);
      }
    });
  }

  function heatCells(h) {
    const [y, m] = heatMonth.split('-').map(Number);
    const first = `${y}-${DT.pad(m)}-01`;
    const startWd = DT.weekday(first);
    const n = DT.daysInMonth(y, m);
    const today = DT.today();
    let cells = '';
    for (let i = 0; i < startWd; i++) cells += '<span class="heat-cell off"></span>';
    for (let d = 1; d <= n; d++) {
      const ds = `${y}-${DT.pad(m)}-${DT.pad(d)}`;
      const val = Store.habitLog[h.id]?.[ds] || 0;
      const target = h.type === 'counter' ? (h.target || 1) : 1;
      const lvl = !val ? 0 : val >= target ? 2 : 1;
      const future = ds > today;
      cells += `
        <button class="heat-cell lvl${lvl}${ds === today ? ' today' : ''}${future ? ' future' : ''}"
                data-d="${ds}" ${future ? 'disabled' : ''}
                title="${ds.split('-').reverse().join('/')}${val ? ` — ${val}${h.type === 'counter' ? '/' + target : ''}` : ''}">
          ${d}
        </button>`;
    }
    return cells;
  }

  function successRate(h, days) {
    const today = DT.today();
    let due = 0, done = 0;
    for (let i = 0; i < days; i++) {
      const d = DT.addDays(today, -i);
      if (!Store.habitDue(h, d)) continue;
      due++;
      if (Store.habitDone(h, d)) done++;
    }
    return due ? Math.round(done / due * 100) : 0;
  }

  /* ── modal de criação/edição ── */
  const H_COLORS = ['#4772fa', '#2f9e44', '#f59f00', '#e03131', '#9c36b5', '#0ca678', '#e8590c', '#e64980'];

  async function habitModal(h) {
    const f = h?.freq || { type: 'daily' };
    let out = null;
    const ok = await UI.modal({
      title: h ? 'Editar hábito' : 'Novo hábito',
      okLabel: h ? 'Salvar' : 'Criar',
      bodyHTML: `
        <label class="fld">Nome<input data-name value="${esc(h?.name || '')}" maxlength="60" placeholder="ex.: Beber água"></label>
        <label class="fld">Emoji (opcional)<input data-emoji value="${esc(h?.emoji || '')}" maxlength="4" placeholder="💧"></label>
        <div class="fld">Cor
          <div class="color-picker">
            ${H_COLORS.map(c => `<button type="button" class="color-dot${c === (h?.color || H_COLORS[0]) ? ' on' : ''}" data-c="${c}" style="background:${c}"></button>`).join('')}
          </div>
        </div>
        <label class="fld">Tipo
          <select data-type>
            <option value="yesno" ${(h?.type || 'yesno') === 'yesno' ? 'selected' : ''}>Feito / não feito</option>
            <option value="counter" ${h?.type === 'counter' ? 'selected' : ''}>Contador (x vezes por dia)</option>
          </select>
        </label>
        <label class="fld" data-target-row style="${h?.type === 'counter' ? '' : 'display:none'}">Meta por dia
          <input type="number" min="1" max="99" value="${h?.target || 3}" data-target>
        </label>
        <label class="fld">Frequência
          <select data-freq>
            <option value="daily" ${f.type === 'daily' ? 'selected' : ''}>Todos os dias</option>
            <option value="weekdays" ${f.type === 'weekdays' ? 'selected' : ''}>Dias específicos da semana</option>
            <option value="times_per_week" ${f.type === 'times_per_week' ? 'selected' : ''}>X vezes por semana</option>
          </select>
        </label>
        <div class="fld" data-days-row style="${f.type === 'weekdays' ? '' : 'display:none'}">
          <span>Dias</span>
          <div class="wd-picker">
            ${DT.WD_SHORT.map((w, i) => `<button type="button" class="wd${(f.days || []).includes(i) ? ' on' : ''}" data-wd="${i}">${w[0].toUpperCase()}</button>`).join('')}
          </div>
        </div>
        <label class="fld" data-times-row style="${f.type === 'times_per_week' ? '' : 'display:none'}">Vezes por semana
          <input type="number" min="1" max="7" value="${f.times || 3}" data-times>
        </label>`,
      onOpen(w) {
        w.querySelector('[data-type]').onchange = e =>
          w.querySelector('[data-target-row]').style.display = e.target.value === 'counter' ? '' : 'none';
        w.querySelector('[data-freq]').onchange = e => {
          w.querySelector('[data-days-row]').style.display = e.target.value === 'weekdays' ? '' : 'none';
          w.querySelector('[data-times-row]').style.display = e.target.value === 'times_per_week' ? '' : 'none';
        };
        w.querySelectorAll('.wd').forEach(b => b.onclick = () => b.classList.toggle('on'));
        w.querySelectorAll('.color-dot').forEach(b => b.onclick = () => {
          w.querySelectorAll('.color-dot').forEach(x => x.classList.remove('on'));
          b.classList.add('on');
        });
      },
      validate(w) {
        const name = w.querySelector('[data-name]').value.trim();
        if (!name) return false;
        const type = w.querySelector('[data-type]').value;
        const freqType = w.querySelector('[data-freq]').value;
        const freq = freqType === 'daily' ? { type: 'daily' }
          : freqType === 'weekdays'
            ? { type: 'weekdays', days: [...w.querySelectorAll('.wd.on')].map(b => Number(b.dataset.wd)) }
            : { type: 'times_per_week', times: Math.min(7, Math.max(1, Number(w.querySelector('[data-times]').value) || 3)) };
        out = {
          name, type, freq,
          emoji: w.querySelector('[data-emoji]').value.trim(),
          color: w.querySelector('.color-dot.on')?.dataset.c || H_COLORS[0],
          target: type === 'counter' ? Math.min(99, Math.max(1, Number(w.querySelector('[data-target]').value) || 1)) : 1
        };
        return true;
      }
    });
    if (!ok || !out) return;
    if (h) Store.updateHabit(h.id, out);
    else { const nh = Store.addHabit(out); selId = nh.id; }
  }

  return { mount, unmount };
})();
