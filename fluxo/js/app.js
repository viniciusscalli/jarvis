/* ── FLUXO — bootstrap ───────────────────────────────── */
'use strict';

const App = (() => {

  /* tema: 'system' segue prefers-color-scheme */
  function applyTheme() {
    const t = Store.settings.theme;
    const dark = t === 'dark' ||
      (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', dark ? '#16181d' : '#ffffff');
  }

  /* logado: carrega tudo e entra no app */
  async function boot() {
    Auth.showApp();
    const main = document.getElementById('panel-main');
    main.innerHTML = '<div class="loading"><div class="spinner"></div><p>Carregando seus dados…</p></div>';
    try {
      const user = await SB.getUser();
      const data = await SB.loadAll();
      Store.init(user.id, data);
      document.getElementById('user-email').textContent = user.email || '';
      Router.start();
    } catch (e) {
      console.error('[fluxo]', e);
      main.innerHTML = `
        <div class="empty-state">
          <i class="ti ti-plug-x"></i>
          <h3>Não foi possível carregar seus dados</h3>
          <p>Confira se o <code>schema.sql</code> foi aplicado no projeto Supabase (veja SETUP.md) e recarregue a página.</p>
        </div>`;
    }
  }

  async function start() {
    applyTheme();
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
    Store.on('settings', applyTheme);

    if (!SB.configured) { Auth.showSetup(); return; }

    Auth.bind();
    const user = await SB.getUser();
    if (user) await boot();
    else Auth.showAuth();

    /* service worker (HTTPS/localhost) */
    if ('serviceWorker' in navigator &&
        (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  document.addEventListener('DOMContentLoaded', start);
  return { boot, applyTheme };
})();
