/* ── FLUXO — view Matriz de Eisenhower ───────────────── */
'use strict';

var Views = window.Views || {};

Views.matrix = (() => {
  let el = null;
  let offs = [];

  const QUADS = [
    { pri: 3, name: 'Urgente e importante',       hint: 'Faça agora',    cls: 'q3' },
    { pri: 2, name: 'Importante, não urgente',    hint: 'Agende',        cls: 'q2' },
    { pri: 1, name: 'Urgente, não importante',    hint: 'Delegue/reduza', cls: 'q1' },
    { pri: 0, name: 'Nem urgente, nem importante', hint: 'Se sobrar tempo', cls: 'q0' }
  ];

  function mount(container) {
    el = container;
    offs = [Store.on('tasks', render)];
    render();
  }

  function unmount() { offs.forEach(off => off()); offs = []; }

  const cardHTML = t => {
    const list = t.list_id && Store.lists.find(l => l.id === t.list_id);
    const overdue = t.due_date && t.due_date < DT.today();
    return `
      <div class="mx-card" data-id="${t.id}">
        <button class="tcheck p${t.priority}" data-check="${t.id}"><i class="ti ti-check"></i></button>
        <div class="task-mid">
          <div class="task-title">${esc(t.title)}</div>
          ${t.due_date || list ? `
            <div class="task-chips">
              ${t.due_date ? `<span class="chip ${overdue ? 'overdue' : 'due'}">${DT.label(t.due_date)}</span>` : ''}
              ${list ? `<span class="chip"><span class="dot" style="background:${esc(list.color)}"></span>${esc(list.name)}</span>` : ''}
            </div>` : ''}
        </div>
      </div>`;
  };

  function render() {
    const active = Store.tasks.filter(t => !t.completed);
    const byPri = p => active.filter(t => t.priority === p)
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));

    el.innerHTML = `
      <section class="pane-content">
        <header class="view-head">
          <h2>Matriz de Eisenhower</h2>
          <span class="head-count">${active.length || ''}</span>
        </header>
        <div class="matrix">
          ${QUADS.map(q => `
            <div class="mx-quad ${q.cls}" data-quad="${q.pri}">
              <header class="mx-head">
                <strong>${q.name}</strong>
                <span class="mx-hint">${q.hint}</span>
                <span class="head-count">${byPri(q.pri).length || ''}</span>
              </header>
              <div class="mx-cards" data-quad-drop="${q.pri}">
                ${byPri(q.pri).map(cardHTML).join('')}
              </div>
              <div class="quick-add mx-add">
                <i class="ti ti-plus"></i>
                <input data-quad-add="${q.pri}" placeholder="Adicionar" maxlength="300">
              </div>
            </div>`).join('')}
        </div>
      </section>`;

    el.querySelectorAll('[data-check]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      Store.toggleComplete(b.dataset.check);
    });

    el.querySelectorAll('.mx-card').forEach(card => card.onclick = () => {
      const t = Store.tasks.find(x => x.id === card.dataset.id);
      if (!t) return;
      UI.dropdown(card, [
        ...[3, 2, 1, 0].map(p => ({
          icon: p ? 'flag-3-filled' : 'flag-3',
          label: QUADS.find(q => q.pri === p).name,
          active: t.priority === p,
          onClick: () => Store.updateTask(t.id, { priority: p })
        })),
        '-',
        { icon: 'calendar', label: 'Definir data…', onClick: () => {
            UI.datePicker(card, {
              date: t.due_date, time: t.due_time, recur: t.recur,
              onApply: ({ date, time, recur }) => Store.updateTask(t.id, { due_date: date, due_time: time, recur }),
              onClear: () => Store.updateTask(t.id, { due_date: null, due_time: null, recur: null })
            });
          } }
      ]);
    });

    el.querySelectorAll('[data-quad-add]').forEach(inp =>
      inp.addEventListener('keydown', e => {
        if (e.key !== 'Enter') return;
        const title = inp.value.trim();
        if (!title) return;
        Store.addTask({ title, priority: Number(inp.dataset.quadAdd) });
      }));

    const refresh = UI.dnd(el.querySelector('.matrix'), {
      itemSelector: '.mx-card',
      zoneSelector: '[data-quad-drop]',
      onDrop(id, { zoneEl }) {
        if (zoneEl) Store.updateTask(id, { priority: Number(zoneEl.dataset.quadDrop) });
      }
    });
    refresh();
  }

  return { mount, unmount };
})();
