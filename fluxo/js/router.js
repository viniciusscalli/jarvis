/* ── FLUXO — hash router ─────────────────────────────── */
'use strict';

const Router = (() => {
  let current = null;        // view montada
  let currentName = '';

  const views = () => ({
    tasks:    Views.tasks,
    calendar: Views.calendar,
    matrix:   Views.matrix,
    pomodoro: Views.pomodoro,
    habits:   Views.habits,
    settings: Views.settings
  });

  function parse() {
    const h = location.hash.replace(/^#\/?/, '');
    const parts = h.split('/').filter(Boolean);
    return { name: parts[0] || 'tasks', args: parts.slice(1) };
  }

  function go(path) { location.hash = '#/' + path; }

  function apply() {
    const { name, args } = parse();
    const view = views()[name];
    if (!view) { go('tasks/today'); return; }

    current?.unmount?.();
    UI.closePopovers();

    currentName = name;
    document.querySelectorAll('[data-nav-view]').forEach(b =>
      b.classList.toggle('active', b.dataset.navView === name));

    current = view;
    view.mount(document.getElementById('panel-main'), args);
  }

  function start() {
    window.addEventListener('hashchange', apply);
    if (!location.hash) go('tasks/today');
    else apply();
  }

  return { start, go, parse, get currentName() { return currentName; } };
})();
