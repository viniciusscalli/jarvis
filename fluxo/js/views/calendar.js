/* ── FLUXO — view Calendário (mês / semana / dia) ────── */
'use strict';

var Views = window.Views || {};

Views.calendar = (() => {
  let el = null;
  let mode = 'month';        // 'month' | 'week' | 'day'
  let anchor = DT.today();   // data de referência da navegação
  let showDone = true;
  let offs = [];

  const HOUR_PX = 44;

  function mount(container, routeArgs) {
    el = container;
    if (['month', 'week', 'day'].includes(routeArgs[0])) mode = routeArgs[0];
    else if (innerWidth < 900) mode = 'day';
    offs = [Store.on('tasks', render)];
    render();
  }

  function unmount() { offs.forEach(off => off()); offs = []; }

  function nav(dir) {
    if (dir === 0) { anchor = DT.today(); render(); return; }
    if (mode === 'month') {
      const [y, m] = anchor.split('-').map(Number);
      const nm = m + dir;
      const ny = y + Math.floor((nm - 1) / 12);
      const mm = ((nm - 1 + 12) % 12) + 1;
      anchor = `${ny}-${DT.pad(mm)}-01`;
    } else {
      anchor = DT.addDays(anchor, dir * (mode === 'week' ? 7 : 1));
    }
    render();
  }

  function headerTitle() {
    const [y, m] = anchor.split('-').map(Number);
    if (mode === 'month') return `${DT.MONTHS[m - 1]} ${y}`;
    if (mode === 'week') {
      const s = DT.weekStart(anchor), e = DT.addDays(s, 6);
      const [sy, sm, sd] = s.split('-').map(Number);
      const [ey, em, ed] = e.split('-').map(Number);
      return sm === em ? `${sd}–${ed} de ${DT.MONTHS[sm - 1]} ${sy}`
                       : `${sd} ${DT.MONTHS[sm - 1].slice(0, 3)} – ${ed} ${DT.MONTHS[em - 1].slice(0, 3)} ${ey}`;
    }
    return DT.label(anchor) === 'Hoje' ? `Hoje · ${anchor.split('-').reverse().join('/')}` : DT.label(anchor);
  }

  function visibleTasks(date) {
    let ts = Store.tasksOfDate(date);
    if (!showDone) ts = ts.filter(t => !t.completed);
    return ts.sort((a, b) => (a.due_time || '99') < (b.due_time || '99') ? -1 : 1);
  }

  function render() {
    el.innerHTML = `
      <section class="pane-content">
        <header class="view-head cal-toolbar">
          <h2>${esc(headerTitle())}</h2>
          <span class="head-actions">
            <button class="icon-btn" data-nav="-1"><i class="ti ti-chevron-left"></i></button>
            <button class="btn ghost btn-today" data-nav="0">Hoje</button>
            <button class="icon-btn" data-nav="1"><i class="ti ti-chevron-right"></i></button>
            <span class="seg">
              ${['month', 'week', 'day'].map(m => `
                <button class="${m === mode ? 'on' : ''}" data-mode="${m}">
                  ${{ month: 'Mês', week: 'Semana', day: 'Dia' }[m]}</button>`).join('')}
            </span>
            <button class="icon-btn${showDone ? ' active' : ''}" data-toggle-done
                    title="${showDone ? 'Ocultar concluídas' : 'Mostrar concluídas'}">
              <i class="ti ti-eye${showDone ? '' : '-off'}"></i>
            </button>
          </span>
        </header>
        <div class="cal-body" id="cal-body"></div>
      </section>`;

    el.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => nav(Number(b.dataset.nav)));
    el.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
      mode = b.dataset.mode;
      Router.go('calendar/' + mode);
    });
    el.querySelector('[data-toggle-done]').onclick = () => { showDone = !showDone; render(); };

    const body = document.getElementById('cal-body');
    if (mode === 'month') renderMonth(body);
    else renderTimeGrid(body, mode === 'week' ? 7 : 1);
    bindDnd(body);
  }

  const pillHTML = t => `
    <div class="cal-pill p${t.priority}${t.completed ? ' done' : ''}" data-id="${t.id}" title="${esc(t.title)}">
      ${t.due_time ? `<em>${t.due_time}</em>` : ''}${esc(t.title)}
    </div>`;

  /* ── mês ── */
  function renderMonth(body) {
    const [y, m] = anchor.split('-').map(Number);
    const first = `${y}-${DT.pad(m)}-01`;
    const start = DT.addDays(first, -DT.weekday(first));
    const today = DT.today();
    const MAX = 4;

    let cells = '';
    for (let i = 0; i < 42; i++) {
      const d = DT.addDays(start, i);
      const inMonth = d.slice(0, 7) === `${y}-${DT.pad(m)}`;
      const ts = visibleTasks(d);
      const day = Number(d.slice(8));
      cells += `
        <div class="mcell${inMonth ? '' : ' off'}${d === today ? ' today' : ''}" data-drop-date="${d}">
          <span class="mday">${day === 1 ? `${day} ${DT.MONTHS[Number(d.slice(5, 7)) - 1].slice(0, 3).toLowerCase()}` : day}</span>
          ${ts.slice(0, MAX).map(pillHTML).join('')}
          ${ts.length > MAX ? `<button class="cal-more" data-more="${d}">+${ts.length - MAX}</button>` : ''}
        </div>`;
    }

    body.innerHTML = `
      <div class="mgrid-wd">${DT.WD_SHORT.map(w => `<span>${w}</span>`).join('')}</div>
      <div class="mgrid">${cells}</div>`;

    body.querySelectorAll('.mcell').forEach(cell => {
      cell.addEventListener('click', e => {
        if (e.target.closest('.cal-pill, .cal-more')) return;
        quickCreate(cell, cell.dataset.dropDate, null);
      });
    });
    body.querySelectorAll('[data-more]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      dayPopover(b, b.dataset.more);
    });
    bindPills(body);
  }

  /* popover com todas as tarefas do dia (célula "+N") */
  function dayPopover(anchorEl, date) {
    const box = document.createElement('div');
    box.className = 'day-pop';
    box.innerHTML = `
      <strong>${esc(DT.label(date))}</strong>
      ${visibleTasks(date).map(pillHTML).join('')}`;
    UI.popover(anchorEl, box);
    bindPills(box);
  }

  /* ── semana / dia ── */
  function renderTimeGrid(body, nDays) {
    const start = nDays === 7 ? DT.weekStart(anchor) : anchor;
    const days = Array.from({ length: nDays }, (_, i) => DT.addDays(start, i));
    const today = DT.today();

    const headHTML = nDays === 1 ? '' : `
      <div class="tg-head">
        <span class="tg-gutter"></span>
        ${days.map(d => `
          <span class="tg-day${d === today ? ' today' : ''}">
            ${DT.WD_SHORT[DT.weekday(d)]} <strong>${Number(d.slice(8))}</strong></span>`).join('')}
      </div>`;

    const alldayHTML = `
      <div class="tg-allday">
        <span class="tg-gutter">dia todo</span>
        ${days.map(d => `
          <div class="tg-allday-col" data-drop-date="${d}">
            ${visibleTasks(d).filter(t => !t.due_time).map(pillHTML).join('')}
          </div>`).join('')}
      </div>`;

    const hours = Array.from({ length: 24 }, (_, h) => h);
    const colsHTML = days.map(d => {
      const timed = visibleTasks(d).filter(t => t.due_time);
      return `
        <div class="tg-col${d === today ? ' today' : ''}" data-drop-date="${d}" data-timed>
          ${timed.map(t => {
            const [h, mi] = t.due_time.split(':').map(Number);
            return `<div class="cal-pill timed p${t.priority}${t.completed ? ' done' : ''}"
                         data-id="${t.id}" style="top:${(h * 60 + mi) / 60 * HOUR_PX}px"
                         title="${esc(t.title)}"><em>${t.due_time}</em>${esc(t.title)}</div>`;
          }).join('')}
        </div>`;
    }).join('');

    body.innerHTML = `
      ${headHTML}
      ${alldayHTML}
      <div class="tg-scroll">
        <div class="tg-grid" style="--hour:${HOUR_PX}px">
          <div class="tg-gutter tg-hours">
            ${hours.map(h => `<span>${DT.pad(h)}:00</span>`).join('')}
          </div>
          ${colsHTML}
        </div>
      </div>`;

    /* clique em slot vazio → quick-create com hora */
    body.querySelectorAll('[data-timed]').forEach(col => {
      col.addEventListener('click', e => {
        if (e.target.closest('.cal-pill')) return;
        const r = col.getBoundingClientRect();
        const mins = Math.floor((e.clientY - r.top) / HOUR_PX * 60 / 30) * 30;
        const time = `${DT.pad(Math.floor(mins / 60))}:${DT.pad(mins % 60)}`;
        quickCreate(col, col.dataset.dropDate, time);
      });
    });
    body.querySelectorAll('.tg-allday-col').forEach(col => {
      col.addEventListener('click', e => {
        if (e.target.closest('.cal-pill')) return;
        quickCreate(col, col.dataset.dropDate, null);
      });
    });
    bindPills(body);

    /* rola até 7h */
    const sc = body.querySelector('.tg-scroll');
    if (sc) sc.scrollTop = 7 * HOUR_PX;
  }

  /* pill clicável → popover de edição rápida */
  function bindPills(scope) {
    scope.querySelectorAll('.cal-pill').forEach(p => p.onclick = e => {
      e.stopPropagation();
      const t = Store.tasks.find(x => x.id === p.dataset.id);
      if (!t) return;
      UI.dropdown(p, [
        { icon: t.completed ? 'rotate' : 'check', label: t.completed ? 'Reabrir' : 'Concluir',
          onClick: () => Store.toggleComplete(t.id) },
        { icon: 'calendar', label: 'Mudar data…', onClick: () => {
            UI.datePicker(p, {
              date: t.due_date, time: t.due_time, recur: t.recur,
              onApply: ({ date, time, recur }) => Store.updateTask(t.id, { due_date: date, due_time: time, recur }),
              onClear: () => Store.updateTask(t.id, { due_date: null, due_time: null, recur: null })
            });
          } },
        { icon: 'external-link', label: 'Abrir na lista', onClick: () => Router.go('tasks/all') },
        '-',
        { icon: 'trash', label: 'Apagar', danger: true, onClick: async () => {
            if (await UI.confirm(`Apagar "${t.title}"?`)) Store.deleteTask(t.id);
          } }
      ]);
    });
  }

  /* drag & drop de pills entre dias/slots */
  function bindDnd(body) {
    const refresh = UI.dnd(body, {
      itemSelector: '.cal-pill',
      zoneSelector: '[data-drop-date]',
      onDrop(id, { zoneEl }) {
        if (!zoneEl) return;
        const patch = { due_date: zoneEl.dataset.dropDate };
        if (zoneEl.hasAttribute('data-timed')) {
          const t = Store.tasks.find(x => x.id === id);
          if (!t?.due_time) patch.due_time = '09:00';
        } else if (zoneEl.classList.contains('tg-allday-col')) {
          patch.due_time = null;
        }
        Store.updateTask(id, patch);
      }
    });
    refresh();
  }

  /* criação rápida inline */
  function quickCreate(anchorEl, date, time) {
    const box = document.createElement('div');
    box.className = 'qc-pop';
    box.innerHTML = `
      <strong>${esc(DT.label(date))}${time ? ' · ' + time : ''}</strong>
      <input placeholder="Nova tarefa — Enter salva" maxlength="300">`;
    const pop = UI.popover(anchorEl, box);
    const inp = box.querySelector('input');
    inp.focus();
    inp.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      const title = inp.value.trim();
      if (!title) return;
      Store.addTask({ title, due_date: date, due_time: time });
      pop.close();
    });
  }

  return { mount, unmount };
})();
