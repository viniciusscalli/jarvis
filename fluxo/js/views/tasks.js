/* ── FLUXO — view Tarefas (listas, kanban, detalhe) ──── */
'use strict';

var Views = window.Views || {};

Views.tasks = (() => {
  let el = null;            // container (#panel-main)
  let args = [];            // rota: ['today'] | ['list', id] | ['tag', nome] | ...
  let selId = null;         // tarefa selecionada (detalhe)
  let offs = [];            // unsubscribes do store
  let dndRefresh = null;

  const SMART = [
    { key: 'inbox',     icon: 'inbox',          name: 'Entrada' },
    { key: 'today',     icon: 'sun',            name: 'Hoje' },
    { key: 'tomorrow',  icon: 'sunrise',        name: 'Amanhã' },
    { key: 'next7',     icon: 'calendar-week',  name: 'Próximos 7 dias' },
    { key: 'all',       icon: 'stack-2',        name: 'Todas' },
    { key: 'completed', icon: 'circle-check',   name: 'Concluídas' }
  ];

  const collKey = 'fluxo_collapsed';
  const collapsed = () => new Set(JSON.parse(localStorage.getItem(collKey) || '[]'));
  const setCollapsed = s => localStorage.setItem(collKey, JSON.stringify([...s]));

  /* ── contexto da rota ── */
  function ctx() {
    const [kind, arg] = args;
    if (kind === 'list') {
      const list = Store.lists.find(l => l.id === arg);
      return list
        ? { type: 'list', list, title: list.name, tasks: sortTasks(Store.tasksOfList(list.id)) }
        : { type: 'smart', key: 'today', title: 'Hoje', tasks: sortTasks(Store.smartList('today')) };
    }
    if (kind === 'tag') {
      return { type: 'tag', tag: arg, title: '#' + decodeURIComponent(arg),
               tasks: sortTasks(Store.smartList('tag:' + arg)) };
    }
    const sm = SMART.find(s => s.key === kind) || SMART[1];
    const tasks = Store.smartList(sm.key);
    return { type: 'smart', key: sm.key, title: sm.name,
             tasks: sm.key === 'completed' ? tasks : sortTasks(tasks) };
  }

  const sortTasks = ts => [...ts].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));

  /* ── mount / unmount ── */
  function mount(container, routeArgs) {
    el = container;
    args = routeArgs.length ? routeArgs : ['today'];
    el.innerHTML = `
      <aside class="pane-list" id="t-side"></aside>
      <section class="pane-content" id="t-main"></section>
      <button class="fab" id="t-fab" aria-label="Nova tarefa"><i class="ti ti-plus"></i></button>`;
    offs = [
      Store.on('tasks', renderAll),
      Store.on('lists', renderAll)
    ];
    document.getElementById('t-fab').onclick = () => quickAddModal();
    renderAll();
  }

  function unmount() {
    offs.forEach(off => off());
    offs = [];
    selId = null;
    document.querySelector('.drawer-backdrop')?.remove();
  }

  function renderAll() {
    renderSidebar();
    renderMain();
    renderDetail();
  }

  /* ══ SIDEBAR ══════════════════════════════════════════ */
  function renderSidebar() {
    const side = document.getElementById('t-side');
    if (!side) return;
    const c = ctx();
    const cnt = k => Store.smartList(k).length;
    const coll = collapsed();

    const smartHTML = SMART.map(s => {
      const n = s.key === 'completed' ? '' : cnt(s.key) || '';
      const overdue = s.key === 'today' &&
        Store.smartList('today').some(t => t.due_date < DT.today());
      return `
        <button class="side-item${c.type === 'smart' && c.key === s.key ? ' active' : ''}"
                data-go="tasks/${s.key}">
          <i class="ti ti-${s.icon}"></i><span>${s.name}</span>
          <em class="count${overdue ? ' overdue' : ''}">${n}</em>
        </button>`;
    }).join('');

    const listItem = l => `
      <button class="side-item list-drop${c.type === 'list' && c.list.id === l.id ? ' active' : ''}"
              data-go="tasks/list/${l.id}" data-list-drop="${l.id}">
        <span class="dot" style="background:${esc(l.color)}"></span>
        <span>${esc(l.name)}</span>
        <em class="count">${Store.tasksOfList(l.id).length || ''}</em>
      </button>`;

    const folders = [...Store.folders].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    const rootLists = Store.lists.filter(l => !l.folder_id || !folders.some(f => f.id === l.folder_id));
    const sortedLists = ls => [...ls].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));

    const foldersHTML = folders.map(f => {
      const inside = sortedLists(Store.lists.filter(l => l.folder_id === f.id));
      const isColl = coll.has(f.id);
      return `
        <div class="side-folder">
          <button class="side-item folder-head" data-fold="${f.id}">
            <i class="ti ti-chevron-${isColl ? 'right' : 'down'}"></i>
            <span>${esc(f.name)}</span>
            <span class="row-actions">
              <i class="ti ti-dots" data-folder-menu="${f.id}"></i>
            </span>
          </button>
          ${isColl ? '' : inside.map(listItem).join('')}
        </div>`;
    }).join('');

    const tags = Store.allTags();
    const tagsHTML = tags.length ? `
      <div class="side-sec">Tags</div>
      ${tags.map(t => `
        <button class="side-item${c.type === 'tag' && decodeURIComponent(c.tag) === t ? ' active' : ''}"
                data-go="tasks/tag/${encodeURIComponent(t)}">
          <i class="ti ti-hash"></i><span>${esc(t)}</span>
        </button>`).join('')}` : '';

    side.innerHTML = `
      ${smartHTML}
      <div class="side-sec">Listas
        <span class="row-actions">
          <i class="ti ti-folder-plus" data-add-folder title="Nova pasta"></i>
          <i class="ti ti-plus" data-add-list title="Nova lista"></i>
        </span>
      </div>
      ${foldersHTML}
      ${sortedLists(rootLists).map(listItem).join('')}
      ${tagsHTML}`;

    side.querySelectorAll('[data-go]').forEach(b => b.onclick = e => {
      if (e.target.closest('[data-folder-menu]')) return;
      Router.go(b.dataset.go);
      closeDrawer();
    });
    side.querySelectorAll('[data-fold]').forEach(b => b.onclick = e => {
      if (e.target.closest('[data-folder-menu]')) return;
      const s = collapsed();
      s.has(b.dataset.fold) ? s.delete(b.dataset.fold) : s.add(b.dataset.fold);
      setCollapsed(s);
      renderSidebar();
    });
    side.querySelectorAll('[data-folder-menu]').forEach(i => i.onclick = e => {
      e.stopPropagation();
      folderMenu(i, i.dataset.folderMenu);
    });
    side.querySelector('[data-add-list]').onclick = () => listModal();
    side.querySelector('[data-add-folder]').onclick = () => folderModal();

    /* drop de tarefa numa lista da sidebar = mover */
    UI.dnd(side, {
      itemSelector: '.__none__',
      zoneSelector: '[data-list-drop]',
      onDrop: (taskId, { zoneEl }) =>
        Store.updateTask(taskId, { list_id: zoneEl.dataset.listDrop, kanban_col: null })
    });
  }

  async function folderModal(folder) {
    let name = folder?.name || '';
    const ok = await UI.modal({
      title: folder ? 'Renomear pasta' : 'Nova pasta',
      bodyHTML: `<label class="fld">Nome<input data-name value="${esc(name)}" maxlength="60"></label>`,
      validate: w => { name = w.querySelector('[data-name]').value.trim(); return !!name; }
    });
    if (!ok) return;
    folder ? Store.updateFolder(folder.id, { name }) : Store.addFolder(name);
  }

  function folderMenu(anchor, folderId) {
    const f = Store.folders.find(x => x.id === folderId);
    UI.dropdown(anchor, [
      { icon: 'pencil', label: 'Renomear', onClick: () => folderModal(f) },
      { icon: 'trash', label: 'Apagar pasta', danger: true,
        onClick: async () => {
          if (await UI.confirm(`Apagar a pasta "${f.name}"? As listas dentro dela serão mantidas.`))
            Store.deleteFolder(folderId);
        } }
    ]);
  }

  const LIST_COLORS = ['#4772fa', '#2f9e44', '#f59f00', '#e03131', '#9c36b5', '#0ca678', '#e8590c', '#495057'];

  async function listModal(list) {
    let name = list?.name || '', color = list?.color || LIST_COLORS[0],
        folderId = list?.folder_id || '';
    const ok = await UI.modal({
      title: list ? 'Editar lista' : 'Nova lista',
      bodyHTML: `
        <label class="fld">Nome<input data-name value="${esc(name)}" maxlength="60" placeholder="ex.: Trabalho"></label>
        <div class="fld">Cor
          <div class="color-picker">
            ${LIST_COLORS.map(cc => `<button type="button" class="color-dot${cc === color ? ' on' : ''}" data-c="${cc}" style="background:${cc}"></button>`).join('')}
          </div>
        </div>
        ${Store.folders.length ? `
        <label class="fld">Pasta
          <select data-folder>
            <option value="">Nenhuma</option>
            ${Store.folders.map(f => `<option value="${f.id}" ${f.id === folderId ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}
          </select>
        </label>` : ''}`,
      onOpen(w) {
        w.querySelectorAll('.color-dot').forEach(b => b.onclick = () => {
          w.querySelectorAll('.color-dot').forEach(x => x.classList.remove('on'));
          b.classList.add('on');
        });
      },
      validate(w) {
        name = w.querySelector('[data-name]').value.trim();
        color = w.querySelector('.color-dot.on')?.dataset.c || color;
        folderId = w.querySelector('[data-folder]')?.value || null;
        return !!name;
      }
    });
    if (!ok) return;
    if (list) Store.updateList(list.id, { name, color, folder_id: folderId || null });
    else {
      const l = Store.addList({ name, color, folder_id: folderId || null });
      Router.go('tasks/list/' + l.id);
    }
  }

  /* ══ CONTEÚDO PRINCIPAL ═══════════════════════════════ */
  function renderMain() {
    const main = document.getElementById('t-main');
    if (!main) return;
    const c = ctx();
    const isKanban = c.type === 'list' && c.list.view_mode === 'kanban';

    main.innerHTML = `
      <header class="view-head">
        <button class="icon-btn drawer-btn" data-drawer><i class="ti ti-menu-2"></i></button>
        <h2>${esc(c.title)}</h2>
        <span class="head-count">${c.tasks.length || ''}</span>
        <span class="head-actions">
          ${c.type === 'list' ? `
            <button class="icon-btn" data-toggle-view title="${isKanban ? 'Ver como lista' : 'Ver como kanban'}">
              <i class="ti ti-${isKanban ? 'list' : 'layout-kanban'}"></i>
            </button>
            <button class="icon-btn" data-list-menu><i class="ti ti-dots"></i></button>` : ''}
        </span>
      </header>
      ${c.type !== 'smart' || c.key !== 'completed' ? `
      <div class="quick-add">
        <i class="ti ti-plus"></i>
        <input id="qa-input" placeholder="Adicionar tarefa em “${esc(c.title)}” — Enter salva" maxlength="300">
      </div>` : ''}
      <div class="task-scroll" id="t-body"></div>`;

    main.querySelector('[data-drawer]').onclick = openDrawer;
    main.querySelector('[data-toggle-view]')?.addEventListener('click', () => {
      const mode = isKanban ? 'list' : 'kanban';
      if (mode === 'kanban' && !(c.list.kanban_cols || []).length) {
        Store.updateList(c.list.id, {
          view_mode: 'kanban',
          kanban_cols: [{ id: uid(), name: 'A fazer' }, { id: uid(), name: 'Fazendo' }, { id: uid(), name: 'Feito' }]
        });
      } else Store.updateList(c.list.id, { view_mode: mode });
    });
    main.querySelector('[data-list-menu]')?.addEventListener('click', e => listMenu(e.currentTarget, c.list));

    const qa = document.getElementById('qa-input');
    if (qa) qa.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      const title = qa.value.trim();
      if (!title) return;
      Store.addTask({ title, ...quickAddDefaults(c) });
      qa.value = '';
      setTimeout(() => document.getElementById('qa-input')?.focus());
    });

    const body = document.getElementById('t-body');
    if (isKanban) renderKanban(body, c);
    else renderList(body, c);
  }

  function quickAddDefaults(c) {
    if (c.type === 'list') return { list_id: c.list.id };
    if (c.type === 'tag') return { tags: [decodeURIComponent(c.tag)] };
    if (c.key === 'today') return { due_date: DT.today() };
    if (c.key === 'tomorrow') return { due_date: DT.tomorrow() };
    if (c.key === 'next7') return { due_date: DT.today() };
    return {};
  }

  function listMenu(anchor, list) {
    UI.dropdown(anchor, [
      { icon: 'pencil', label: 'Editar lista', onClick: () => listModal(list) },
      '-',
      { icon: 'trash', label: 'Apagar lista e tarefas', danger: true,
        onClick: async () => {
          if (await UI.confirm(`Apagar "${list.name}" e todas as suas tarefas?`)) {
            Store.deleteList(list.id);
            Router.go('tasks/today');
          }
        } }
    ]);
  }

  /* ── item de tarefa ── */
  function taskHTML(t, { showList = true } = {}) {
    const list = t.list_id && Store.lists.find(l => l.id === t.list_id);
    const overdue = t.due_date && !t.completed && t.due_date < DT.today();
    const subDone = (t.subtasks || []).filter(s => s.done).length;
    const chips = [
      t.due_date ? `<span class="chip ${overdue ? 'overdue' : 'due'}">
          <i class="ti ti-calendar"></i>${DT.label(t.due_date)}${t.due_time ? ' ' + t.due_time : ''}</span>` : '',
      t.recur ? `<span class="chip"><i class="ti ti-repeat"></i></span>` : '',
      (t.subtasks || []).length ? `<span class="chip"><i class="ti ti-list-check"></i>${subDone}/${t.subtasks.length}</span>` : '',
      ...(t.tags || []).map(tag => `<span class="chip tag">#${esc(tag)}</span>`),
      showList && list ? `<span class="chip"><span class="dot" style="background:${esc(list.color)}"></span>${esc(list.name)}</span>` : ''
    ].filter(Boolean).join('');

    return `
      <div class="task-item${t.completed ? ' done' : ''}${t.id === selId ? ' sel' : ''}" data-id="${t.id}">
        <button class="tcheck p${t.priority}${t.completed ? ' done' : ''}" data-check="${t.id}"
                aria-label="Concluir"><i class="ti ti-check"></i></button>
        <div class="task-mid">
          <div class="task-title">${esc(t.title)}</div>
          ${chips ? `<div class="task-chips">${chips}</div>` : ''}
        </div>
      </div>`;
  }

  function bindTaskItems(scope) {
    scope.querySelectorAll('[data-check]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      Store.toggleComplete(b.dataset.check);
    });
    scope.querySelectorAll('.task-item').forEach(item => item.onclick = () => {
      selId = item.dataset.id;
      renderAll();
    });
  }

  /* ── lista (com agrupamento p/ hoje e próximos 7) ── */
  function renderList(body, c) {
    let html = '';
    const today = DT.today();

    if (!c.tasks.length) {
      body.innerHTML = `
        <div class="empty-state">
          <i class="ti ti-${c.key === 'completed' ? 'archive' : 'checklist'}"></i>
          <h3>${c.key === 'completed' ? 'Nada concluído ainda' : 'Tudo em dia por aqui'}</h3>
          <p>${c.key === 'completed' ? 'Suas tarefas concluídas aparecem aqui.' : 'Adicione uma tarefa no campo acima.'}</p>
        </div>`;
      return;
    }

    if (c.type === 'smart' && c.key === 'today') {
      const over = c.tasks.filter(t => t.due_date < today);
      const cur = c.tasks.filter(t => t.due_date === today);
      if (over.length) html += `<div class="group-label overdue-label">Atrasadas</div>` + over.map(t => taskHTML(t)).join('');
      html += over.length && cur.length ? `<div class="group-label">Hoje</div>` : '';
      html += cur.map(t => taskHTML(t)).join('');
    } else if (c.type === 'smart' && c.key === 'next7') {
      for (let i = 0; i < 7; i++) {
        const d = DT.addDays(today, i);
        const dayTasks = c.tasks.filter(t => t.due_date === d);
        if (!dayTasks.length) continue;
        html += `<div class="group-label">${DT.label(d)}</div>` + dayTasks.map(t => taskHTML(t)).join('');
      }
    } else if (c.type === 'smart' && c.key === 'completed') {
      html = c.tasks.map(t => taskHTML(t)).join('');
    } else {
      html = c.tasks.map(t => taskHTML(t, { showList: c.type !== 'list' })).join('');
    }

    body.innerHTML = `<div class="task-list">${html}</div>`;
    bindTaskItems(body);

    /* reordenar dentro da lista corrente */
    const wrap = body.querySelector('.task-list');
    dndRefresh = UI.dnd(wrap, {
      itemSelector: '.task-item',
      onDrop(id, { beforeId, afterId }) {
        const anchorId = beforeId || afterId;
        const list = c.tasks;
        const i = list.findIndex(t => t.id === anchorId);
        if (i < 0) return;
        const prev = beforeId ? list[i - 1] : list[i];
        const next = beforeId ? list[i] : list[i + 1];
        Store.updateTask(id, {
          sort_order: Store.orderBetween(prev, next, Store.tasks, 'tasks')
        });
      }
    });
    dndRefresh();
  }

  /* ── kanban ── */
  function renderKanban(body, c) {
    const cols = c.list.kanban_cols || [];
    const colTasks = col => c.tasks.filter(t =>
      (t.kanban_col || cols[0]?.id) === col.id);

    body.innerHTML = `
      <div class="kanban">
        ${cols.map(col => `
          <div class="kb-col" data-col="${col.id}">
            <header class="kb-head">
              <strong>${esc(col.name)}</strong>
              <span class="head-count">${colTasks(col).length || ''}</span>
              <button class="icon-btn" data-col-menu="${col.id}"><i class="ti ti-dots"></i></button>
            </header>
            <div class="kb-cards" data-col-drop="${col.id}">
              ${colTasks(col).map(t => taskHTML(t, { showList: false })).join('')}
            </div>
            <button class="kb-add" data-col-add="${col.id}"><i class="ti ti-plus"></i> Adicionar</button>
          </div>`).join('')}
        <button class="kb-newcol" data-newcol><i class="ti ti-plus"></i> Nova coluna</button>
      </div>`;

    bindTaskItems(body);

    body.querySelectorAll('[data-col-add]').forEach(b => b.onclick = async () => {
      let title = '';
      const ok = await UI.modal({
        title: 'Nova tarefa',
        bodyHTML: `<label class="fld">Título<input data-t maxlength="300"></label>`,
        okLabel: 'Adicionar',
        validate: w => { title = w.querySelector('[data-t]').value.trim(); return !!title; }
      });
      if (ok) Store.addTask({ title, list_id: c.list.id, kanban_col: b.dataset.colAdd });
    });

    body.querySelectorAll('[data-col-menu]').forEach(b => b.onclick = () => {
      const col = cols.find(x => x.id === b.dataset.colMenu);
      UI.dropdown(b, [
        { icon: 'pencil', label: 'Renomear coluna', onClick: async () => {
            let name = col.name;
            const ok = await UI.modal({
              title: 'Renomear coluna',
              bodyHTML: `<label class="fld">Nome<input data-n value="${esc(name)}" maxlength="40"></label>`,
              validate: w => { name = w.querySelector('[data-n]').value.trim(); return !!name; }
            });
            if (ok) Store.updateList(c.list.id, {
              kanban_cols: cols.map(x => x.id === col.id ? { ...x, name } : x)
            });
          } },
        { icon: 'trash', label: 'Apagar coluna', danger: true, onClick: async () => {
            if (cols.length <= 1) { toast('A última coluna não pode ser apagada'); return; }
            if (!await UI.confirm(`Apagar a coluna "${col.name}"? As tarefas dela vão para a primeira coluna.`)) return;
            const rest = cols.filter(x => x.id !== col.id);
            c.tasks.filter(t => t.kanban_col === col.id)
              .forEach(t => Store.updateTask(t.id, { kanban_col: rest[0].id }));
            Store.updateList(c.list.id, { kanban_cols: rest });
          } }
      ]);
    });

    body.querySelector('[data-newcol]').onclick = async () => {
      let name = '';
      const ok = await UI.modal({
        title: 'Nova coluna',
        bodyHTML: `<label class="fld">Nome<input data-n maxlength="40"></label>`,
        okLabel: 'Criar',
        validate: w => { name = w.querySelector('[data-n]').value.trim(); return !!name; }
      });
      if (ok) Store.updateList(c.list.id, { kanban_cols: [...cols, { id: uid(), name }] });
    };

    /* drag entre colunas + reordenar dentro da coluna */
    const kb = body.querySelector('.kanban');
    dndRefresh = UI.dnd(kb, {
      itemSelector: '.task-item',
      zoneSelector: '[data-col-drop]',
      onDrop(id, { zoneEl, beforeId, afterId }) {
        if (zoneEl) {
          Store.updateTask(id, { kanban_col: zoneEl.dataset.colDrop });
          return;
        }
        const anchorId = beforeId || afterId;
        const anchor = Store.tasks.find(t => t.id === anchorId);
        if (!anchor) return;
        const colId = anchor.kanban_col || cols[0]?.id;
        const inCol = c.tasks.filter(t => (t.kanban_col || cols[0]?.id) === colId);
        const i = inCol.findIndex(t => t.id === anchorId);
        const prev = beforeId ? inCol[i - 1] : inCol[i];
        const next = beforeId ? inCol[i] : inCol[i + 1];
        Store.updateTask(id, {
          kanban_col: colId,
          sort_order: Store.orderBetween(prev, next, Store.tasks, 'tasks')
        });
      }
    });
    dndRefresh();
  }

  /* ══ DETALHE ══════════════════════════════════════════ */
  function renderDetail() {
    document.getElementById('t-detail')?.remove();
    const t = selId && Store.tasks.find(x => x.id === selId);
    if (!t) { selId = null; return; }

    const detail = document.createElement('section');
    detail.className = 'pane-detail';
    detail.id = 't-detail';
    const list = t.list_id && Store.lists.find(l => l.id === t.list_id);

    detail.innerHTML = `
      <header class="detail-head">
        <button class="icon-btn" data-close><i class="ti ti-arrow-left"></i></button>
        <button class="tcheck p${t.priority}${t.completed ? ' done' : ''}" data-check><i class="ti ti-check"></i></button>
        <button class="detail-date" data-date>
          <i class="ti ti-calendar"></i>
          ${t.due_date
            ? `${DT.label(t.due_date)}${t.due_time ? ' ' + t.due_time : ''}${t.recur ? ' · ' + esc(Recur.describe(t.recur)) : ''}`
            : 'Definir data'}
        </button>
        <span class="head-actions">
          <button class="icon-btn" data-pri title="Prioridade">
            <i class="ti ti-flag-3${t.priority ? '-filled' : ''}" style="${t.priority ? `color:var(--pri-${t.priority})` : ''}"></i>
          </button>
          <button class="icon-btn" data-menu><i class="ti ti-dots"></i></button>
        </span>
      </header>

      <div class="detail-body">
        <textarea class="detail-title" data-title rows="1" maxlength="300"
                  placeholder="Título">${esc(t.title)}</textarea>

        <div class="subtasks" data-subtasks>
          ${(t.subtasks || []).map(s => `
            <div class="subtask" data-sid="${s.id}">
              <button class="sub-check${s.done ? ' on' : ''}" data-sub-toggle="${s.id}"><i class="ti ti-check"></i></button>
              <input class="sub-title${s.done ? ' done' : ''}" data-sub-title="${s.id}" value="${esc(s.title)}" maxlength="200">
              <button class="icon-btn" data-sub-del="${s.id}"><i class="ti ti-x"></i></button>
            </div>`).join('')}
          <button class="sub-add" data-sub-add><i class="ti ti-plus"></i> Adicionar subtarefa</button>
        </div>

        <textarea class="detail-notes" data-notes
                  placeholder="Anotações…">${esc(t.notes || '')}</textarea>

        <div class="detail-tags" data-tags>
          ${(t.tags || []).map(tag => `
            <span class="chip tag">#${esc(tag)}
              <i class="ti ti-x" data-tag-del="${esc(tag)}"></i></span>`).join('')}
          <input class="tag-input" data-tag-input placeholder="+ tag" maxlength="30" list="tag-dl">
          <datalist id="tag-dl">${Store.allTags().map(x => `<option value="${esc(x)}">`).join('')}</datalist>
        </div>
      </div>

      <footer class="detail-foot">
        <button class="btn ghost" data-move>
          ${list ? `<span class="dot" style="background:${esc(list.color)}"></span>${esc(list.name)}` : '<i class="ti ti-inbox"></i> Entrada'}
        </button>
        <button class="btn ghost" data-focus title="Iniciar pomodoro nesta tarefa"><i class="ti ti-brand-peanut"></i> Foco</button>
      </footer>`;

    el.appendChild(detail);

    const upd = patch => Store.updateTask(t.id, patch);

    detail.querySelector('[data-close]').onclick = () => { selId = null; renderAll(); };
    detail.querySelector('[data-check]').onclick = () => Store.toggleComplete(t.id);

    /* título: autosize + salvar com debounce */
    const titleEl = detail.querySelector('[data-title]');
    const autosize = ta => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
    autosize(titleEl);
    titleEl.addEventListener('input', debounce(() => {
      const v = titleEl.value.trim();
      if (v) upd({ title: v });
    }, 500));
    titleEl.addEventListener('input', () => autosize(titleEl));
    titleEl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); titleEl.blur(); } });

    const notesEl = detail.querySelector('[data-notes]');
    notesEl.addEventListener('input', debounce(() => upd({ notes: notesEl.value }), 500));

    detail.querySelector('[data-date]').onclick = e =>
      UI.datePicker(e.currentTarget, {
        date: t.due_date, time: t.due_time, recur: t.recur,
        onApply: ({ date, time, recur }) => {
          if (recur && recur.type === 'monthly' && !recur.day && date)
            recur = { ...recur, day: Number(date.slice(8, 10)) };
          upd({ due_date: date, due_time: time, recur });
        },
        onClear: () => upd({ due_date: null, due_time: null, recur: null })
      });

    detail.querySelector('[data-pri]').onclick = e =>
      UI.dropdown(e.currentTarget, [3, 2, 1, 0].map(p => ({
        icon: p ? 'flag-3-filled' : 'flag-3',
        label: ['Sem prioridade', 'Baixa', 'Média', 'Alta'][p],
        active: t.priority === p,
        onClick: () => upd({ priority: p })
      })));

    detail.querySelector('[data-menu]').onclick = e =>
      UI.dropdown(e.currentTarget, [
        { icon: 'copy', label: 'Duplicar', onClick: () => {
            const { id, ...rest } = t;
            Store.addTask({ ...rest, title: t.title + ' (cópia)', completed: false, completed_at: null,
                            subtasks: (t.subtasks || []).map(s => ({ ...s, id: uid() })) });
            toast('Tarefa duplicada');
          } },
        '-',
        { icon: 'trash', label: 'Apagar tarefa', danger: true, onClick: async () => {
            if (await UI.confirm(`Apagar "${t.title}"?`)) { selId = null; Store.deleteTask(t.id); }
          } }
      ], { align: 'right' });

    /* subtarefas */
    const subs = () => t.subtasks || [];
    detail.querySelector('[data-sub-add]').onclick = () => {
      upd({ subtasks: [...subs(), { id: uid(), title: '', done: false }] });
      setTimeout(() => {
        const inputs = document.querySelectorAll('[data-sub-title]');
        inputs[inputs.length - 1]?.focus();
      });
    };
    detail.querySelectorAll('[data-sub-toggle]').forEach(b => b.onclick = () =>
      upd({ subtasks: subs().map(s => s.id === b.dataset.subToggle ? { ...s, done: !s.done } : s) }));
    detail.querySelectorAll('[data-sub-del]').forEach(b => b.onclick = () =>
      upd({ subtasks: subs().filter(s => s.id !== b.dataset.subDel) }));
    detail.querySelectorAll('[data-sub-title]').forEach(inp => {
      inp.addEventListener('input', debounce(() => {
        const arr = subs().map(s => s.id === inp.dataset.subTitle ? { ...s, title: inp.value } : s);
        t.subtasks = arr;
        SB.upsert('tasks', t);       // sem re-render p/ não perder o foco do input
      }, 500));
      inp.addEventListener('keydown', e => {
        if (e.key === 'Enter') detail.querySelector('[data-sub-add]').click();
      });
    });

    /* tags */
    const tagInput = detail.querySelector('[data-tag-input]');
    tagInput.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      const v = tagInput.value.trim().replace(/^#/, '');
      if (!v) return;
      if (!(t.tags || []).includes(v)) upd({ tags: [...(t.tags || []), v] });
      tagInput.value = '';
    });
    tagInput.addEventListener('change', () => {
      const v = tagInput.value.trim().replace(/^#/, '');
      if (v && !(t.tags || []).includes(v)) { upd({ tags: [...(t.tags || []), v] }); tagInput.value = ''; }
    });
    detail.querySelectorAll('[data-tag-del]').forEach(i => i.onclick = () =>
      upd({ tags: (t.tags || []).filter(x => x !== i.dataset.tagDel) }));

    /* mover de lista */
    detail.querySelector('[data-move]').onclick = e =>
      UI.dropdown(e.currentTarget, [
        { icon: 'inbox', label: 'Entrada', active: !t.list_id,
          onClick: () => upd({ list_id: null, kanban_col: null }) },
        ...Store.lists.map(l => ({
          icon: 'point-filled', label: l.name, active: t.list_id === l.id,
          onClick: () => upd({ list_id: l.id, kanban_col: null })
        }))
      ]);

    detail.querySelector('[data-focus]').onclick = () => {
      Pomo.start(t.id);
      Router.go('pomodoro');
    };
  }

  /* ── quick add (FAB mobile) ── */
  async function quickAddModal() {
    let title = '';
    const ok = await UI.modal({
      title: 'Nova tarefa',
      okLabel: 'Adicionar',
      bodyHTML: `<label class="fld">Título<input data-t maxlength="300" placeholder="O que precisa ser feito?"></label>`,
      validate: w => { title = w.querySelector('[data-t]').value.trim(); return !!title; }
    });
    if (ok) Store.addTask({ title, ...quickAddDefaults(ctx()) });
  }

  /* ── drawer mobile ── */
  function openDrawer() {
    const side = document.getElementById('t-side');
    side.classList.add('open');
    const bd = document.createElement('div');
    bd.className = 'drawer-backdrop';
    bd.onclick = closeDrawer;
    document.body.appendChild(bd);
  }
  function closeDrawer() {
    document.getElementById('t-side')?.classList.remove('open');
    document.querySelector('.drawer-backdrop')?.remove();
  }

  return { mount, unmount };
})();
