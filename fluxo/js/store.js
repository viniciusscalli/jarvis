/* ── FLUXO — estado em memória + CRUD otimista ───────── */
'use strict';

const Store = (() => {
  const S = {
    userId: null,
    folders: [], lists: [], tasks: [], habits: [],
    habitLog: {},          // { habitId: { 'YYYY-MM-DD': value } }
    focusSessions: []
  };

  /* ── settings (por dispositivo) ── */
  const SETTINGS_KEY = 'fluxo_settings';
  const settings = Object.assign({
    theme: 'system',                     // 'system' | 'light' | 'dark'
    pomoFocus: 25, pomoShort: 5, pomoLong: 15, pomoCycles: 4, pomoAutoBreak: true
  }, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'));

  function saveSettings(patch) {
    Object.assign(settings, patch);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    emit('settings');
  }

  /* ── pub/sub ── */
  const subs = {};   // { event: Set<fn> }
  function on(ev, fn)  { (subs[ev] ??= new Set()).add(fn); return () => subs[ev].delete(fn); }
  function emit(ev)    { (subs[ev] || []).forEach(fn => fn()); (subs['*'] || []).forEach(fn => fn(ev)); }

  function init(userId, data) {
    S.userId = userId;
    Object.assign(S, data);
    emit('init');
  }

  function reset() {
    S.userId = null;
    S.folders = []; S.lists = []; S.tasks = []; S.habits = [];
    S.habitLog = {}; S.focusSessions = [];
  }

  /* ── sort_order fracionário ── */
  function nextOrder(coll) {
    return coll.length ? Math.max(...coll.map(x => x.sort_order || 0)) + 1 : 0;
  }
  function firstOrder(coll) {
    return coll.length ? Math.min(...coll.map(x => x.sort_order || 0)) - 1 : 0;
  }
  /* ordem para inserir entre prev e next (qualquer um pode ser null);
     renormaliza a coleção se o intervalo colapsou */
  function orderBetween(prev, next, coll, table) {
    if (!prev && !next) return 0;
    if (!prev) return (next.sort_order || 0) - 1;
    if (!next) return (prev.sort_order || 0) + 1;
    const mid = ((prev.sort_order || 0) + (next.sort_order || 0)) / 2;
    if (Math.abs((next.sort_order || 0) - (prev.sort_order || 0)) < 1e-9) {
      const sorted = [...coll].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
      sorted.forEach((x, i) => { x.sort_order = i; SB.upsert(table, x); });
      return ((prev.sort_order || 0) + (next.sort_order || 0)) / 2;
    }
    return mid;
  }

  /* ── TAREFAS ── */
  function addTask(patch) {
    const t = {
      id: uid(), list_id: null, title: '', notes: '', priority: 0,
      due_date: null, due_time: null, completed: false, completed_at: null,
      tags: [], subtasks: [], recur: null, kanban_col: null,
      sort_order: firstOrder(S.tasks), created: Date.now(), ...patch
    };
    S.tasks.push(t);
    emit('tasks');
    SB.upsert('tasks', t);
    return t;
  }

  function updateTask(id, patch) {
    const t = S.tasks.find(x => x.id === id);
    if (!t) return;
    Object.assign(t, patch);
    emit('tasks');
    SB.upsert('tasks', t);
    return t;
  }

  function deleteTask(id) {
    S.tasks = S.tasks.filter(x => x.id !== id);
    emit('tasks');
    SB.remove('tasks', id);
  }

  function toggleComplete(id) {
    const t = S.tasks.find(x => x.id === id);
    if (!t) return;
    if (!t.completed && t.recur && t.due_date) {
      /* recorrente: grava cópia concluída no histórico e avança a original */
      const done = { ...t, id: uid(), recur: null, completed: true,
                     completed_at: Date.now(), subtasks: (t.subtasks || []).map(s => ({ ...s })) };
      S.tasks.push(done);
      SB.upsert('tasks', done);
      t.due_date = Recur.nextOccurrence(t.recur, t.due_date);
      t.subtasks = (t.subtasks || []).map(s => ({ ...s, done: false }));
      SB.upsert('tasks', t);
    } else {
      t.completed = !t.completed;
      t.completed_at = t.completed ? Date.now() : null;
      SB.upsert('tasks', t);
    }
    emit('tasks');
  }

  /* ── LISTAS / PASTAS ── */
  function addList(patch) {
    const l = { id: uid(), name: '', color: '#4772fa', folder_id: null,
                view_mode: 'list', kanban_cols: [], sort_order: nextOrder(S.lists),
                created: Date.now(), ...patch };
    S.lists.push(l);
    emit('lists');
    SB.upsert('lists', l);
    return l;
  }

  function updateList(id, patch) {
    const l = S.lists.find(x => x.id === id);
    if (!l) return;
    Object.assign(l, patch);
    emit('lists');
    SB.upsert('lists', l);
  }

  function deleteList(id) {
    S.lists = S.lists.filter(x => x.id !== id);
    S.tasks = S.tasks.filter(t => t.list_id !== id);
    emit('lists'); emit('tasks');
    SB.removeWhere('tasks', 'list_id', id).then(() => SB.remove('lists', id));
  }

  function addFolder(name) {
    const f = { id: uid(), name, sort_order: nextOrder(S.folders), created: Date.now() };
    S.folders.push(f);
    emit('lists');
    SB.upsert('folders', f);
    return f;
  }

  function updateFolder(id, patch) {
    const f = S.folders.find(x => x.id === id);
    if (!f) return;
    Object.assign(f, patch);
    emit('lists');
    SB.upsert('folders', f);
  }

  function deleteFolder(id) {
    S.folders = S.folders.filter(x => x.id !== id);
    S.lists.forEach(l => { if (l.folder_id === id) { l.folder_id = null; SB.upsert('lists', l); } });
    emit('lists');
    SB.remove('folders', id);
  }

  /* ── HÁBITOS ── */
  function addHabit(patch) {
    const h = { id: uid(), name: '', emoji: '', color: '#4772fa', type: 'yesno',
                target: 1, freq: { type: 'daily' }, archived: false,
                sort_order: nextOrder(S.habits), created: Date.now(), ...patch };
    S.habits.push(h);
    emit('habits');
    SB.upsert('habits', h);
    return h;
  }

  function updateHabit(id, patch) {
    const h = S.habits.find(x => x.id === id);
    if (!h) return;
    Object.assign(h, patch);
    emit('habits');
    SB.upsert('habits', h);
  }

  function deleteHabit(id) {
    S.habits = S.habits.filter(x => x.id !== id);
    delete S.habitLog[id];
    emit('habits');
    SB.remove('habits', id);   // habit_log cai por ON DELETE CASCADE
  }

  function setHabitLog(habitId, date, value) {
    const log = (S.habitLog[habitId] ??= {});
    if (!value) {
      delete log[date];
      emit('habits');
      SB.remove('habit_log', `${habitId}_${date}`);
    } else {
      log[date] = value;
      emit('habits');
      SB.upsert('habit_log', { id: `${habitId}_${date}`, habit_id: habitId, log_date: date, value });
    }
  }

  /* ── FOCO ── */
  function addFocusSession(sess) {
    const s = { id: uid(), task_id: null, created: Date.now(), ...sess };
    S.focusSessions.push(s);
    emit('focus');
    SB.upsert('focus_sessions', s);
  }

  /* ── seletores ── */
  const active = () => S.tasks.filter(t => !t.completed);

  function smartList(kind) {
    const today = DT.today();
    switch (kind) {
      case 'inbox':     return active().filter(t => !t.list_id);
      case 'today':     return active().filter(t => t.due_date && t.due_date <= today);
      case 'tomorrow':  return active().filter(t => t.due_date === DT.tomorrow());
      case 'next7':     return active().filter(t => t.due_date && t.due_date >= today && t.due_date <= DT.addDays(today, 6));
      case 'all':       return active();
      case 'completed': return S.tasks.filter(t => t.completed)
                          .sort((a, b) => (b.completed_at || 0) - (a.completed_at || 0)).slice(0, 100);
      default:
        if (kind.startsWith('tag:')) {
          const tag = decodeURIComponent(kind.slice(4));
          return active().filter(t => (t.tags || []).includes(tag));
        }
        return [];
    }
  }

  const tasksOfList = listId =>
    S.tasks.filter(t => t.list_id === listId && !t.completed);

  const tasksOfDate = date =>
    S.tasks.filter(t => t.due_date === date);

  function allTags() {
    const set = new Set();
    S.tasks.forEach(t => (t.tags || []).forEach(tag => set.add(tag)));
    return [...set].sort((a, b) => a.localeCompare(b, 'pt'));
  }

  /* dia é "devido" para o hábito? */
  function habitDue(h, dateStr) {
    const f = h.freq || { type: 'daily' };
    if (f.type === 'weekdays') return (f.days || []).includes(DT.weekday(dateStr));
    return true;   // daily e times_per_week: qualquer dia conta
  }

  function habitDone(h, dateStr) {
    const v = S.habitLog[h.id]?.[dateStr] || 0;
    return v >= (h.type === 'counter' ? (h.target || 1) : 1);
  }

  function habitStreak(h) {
    const f = h.freq || { type: 'daily' };
    let current = 0, best = 0;

    if (f.type === 'times_per_week') {
      /* streak em semanas: semana conta se nº de dias com check ≥ times */
      const weeks = wk => {
        const start = DT.weekStart(wk);
        let n = 0;
        for (let i = 0; i < 7; i++) if (habitDone(h, DT.addDays(start, i))) n++;
        return n >= (f.times || 1);
      };
      let wk = DT.today(), run = 0;
      /* semana corrente só conta se já cumprida; não quebra streak se incompleta */
      if (weeks(wk)) run = 1;
      wk = DT.addDays(DT.weekStart(wk), -7);
      for (let i = 0; i < 520; i++) {
        if (weeks(wk)) run++;
        else break;
        wk = DT.addDays(wk, -7);
      }
      current = run;
      /* best: varre desde o primeiro log */
      const dates = Object.keys(S.habitLog[h.id] || {}).sort();
      if (dates.length) {
        let w = DT.weekStart(dates[0]), streak = 0;
        const end = DT.today();
        while (w <= end) {
          if (weeks(w)) { streak++; best = Math.max(best, streak); }
          else streak = 0;
          w = DT.addDays(w, 7);
        }
      }
      best = Math.max(best, current);
      return { current, best, unit: 'sem' };
    }

    /* diário / weekdays: anda de hoje para trás; dias não-devidos não quebram */
    let d = DT.today();
    if (habitDue(h, d) && !habitDone(h, d)) d = DT.addDays(d, -1); // hoje incompleto não quebra
    for (let i = 0; i < 3660; i++) {
      if (habitDue(h, d)) {
        if (habitDone(h, d)) current++;
        else break;
      }
      d = DT.addDays(d, -1);
    }
    /* best: varre do primeiro log até hoje */
    const dates = Object.keys(S.habitLog[h.id] || {}).sort();
    if (dates.length) {
      let streak = 0;
      for (let dd = dates[0]; dd <= DT.today(); dd = DT.addDays(dd, 1)) {
        if (!habitDue(h, dd)) continue;
        if (habitDone(h, dd)) { streak++; best = Math.max(best, streak); }
        else streak = 0;
      }
    }
    best = Math.max(best, current);
    return { current, best, unit: 'dias' };
  }

  function focusStats() {
    const today = DT.today();
    const weekStart = DT.weekStart(today);
    let todayMin = 0, weekMin = 0, todayCount = 0;
    const byTask = {};
    S.focusSessions.forEach(s => {
      const d = DT.iso(new Date(s.started_at));
      if (d === today) { todayMin += s.minutes; todayCount++; }
      if (d >= weekStart) weekMin += s.minutes;
      if (s.task_id) byTask[s.task_id] = (byTask[s.task_id] || 0) + s.minutes;
    });
    const ranking = Object.entries(byTask)
      .map(([taskId, min]) => ({ taskId, min, task: S.tasks.find(t => t.id === taskId) }))
      .sort((a, b) => b.min - a.min).slice(0, 8);
    const recent = [...S.focusSessions].sort((a, b) => b.started_at - a.started_at).slice(0, 12);
    return { todayMin, weekMin, todayCount, ranking, recent };
  }

  return {
    get userId() { return S.userId; },
    get folders() { return S.folders; },
    get lists() { return S.lists; },
    get tasks() { return S.tasks; },
    get habits() { return S.habits; },
    get habitLog() { return S.habitLog; },
    get focusSessions() { return S.focusSessions; },
    settings, saveSettings,
    on, emit, init, reset,
    nextOrder, firstOrder, orderBetween,
    addTask, updateTask, deleteTask, toggleComplete,
    addList, updateList, deleteList, addFolder, updateFolder, deleteFolder,
    addHabit, updateHabit, deleteHabit, setHabitLog, habitDue, habitDone, habitStreak,
    addFocusSession, focusStats,
    smartList, tasksOfList, tasksOfDate, allTags
  };
})();
