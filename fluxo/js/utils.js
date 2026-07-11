/* ── FLUXO — utilitários puros ───────────────────────── */
'use strict';

/* id único curto, ordenável por criação */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* escapa HTML para interpolação segura em templates */
function esc(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

/* toast global */
function toast(msg, ms = 2600) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), ms);
}

/* debounce simples */
function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

/* ── datas (sempre locais, formato 'YYYY-MM-DD') ─────── */
const DT = (() => {
  const pad = n => String(n).padStart(2, '0');

  /* Date → 'YYYY-MM-DD' local */
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  /* 'YYYY-MM-DD' → Date local (meio-dia evita edge de DST) */
  const parse = s => {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d, 12);
  };

  const today    = () => iso(new Date());
  const addDays  = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const tomorrow = () => addDays(today(), 1);

  const daysInMonth = (y, m) => new Date(y, m, 0).getDate(); // m 1-based
  const weekday     = s => parse(s).getDay();                // 0=Dom

  /* domingo da semana que contém a data */
  const weekStart = s => addDays(s, -weekday(s));

  const WD_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const WD_LONG  = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const MONTHS   = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
                    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  /* rótulo humano pt-BR: Hoje | Amanhã | Ontem | 'sex, 12 jul' (+ ano se ≠ atual) */
  function label(s) {
    if (!s) return '';
    if (s === today()) return 'Hoje';
    if (s === tomorrow()) return 'Amanhã';
    if (s === addDays(today(), -1)) return 'Ontem';
    const d = parse(s);
    const base = `${WD_SHORT[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3).toLowerCase()}`;
    return d.getFullYear() === new Date().getFullYear() ? base : `${base} ${d.getFullYear()}`;
  }

  return { iso, parse, today, tomorrow, addDays, daysInMonth, weekday, weekStart,
           label, pad, WD_SHORT, WD_LONG, MONTHS };
})();
