/* ── FLUXO — componentes de UI compartilhados ────────── */
'use strict';

const UI = (() => {
  const root = () => document.getElementById('modal-root');

  /* ── modal genérico; resolve com true (Ok) / false (cancelar) ── */
  function modal({ title, bodyHTML, okLabel = 'Salvar', cancelLabel = 'Cancelar',
                   danger = false, onOpen, validate }) {
    return new Promise(resolve => {
      const wrap = document.createElement('div');
      wrap.className = 'modal-overlay';
      wrap.innerHTML = `
        <div class="modal" role="dialog" aria-modal="true">
          <header class="modal-head">
            <h3>${esc(title)}</h3>
            <button class="icon-btn" data-x aria-label="Fechar"><i class="ti ti-x"></i></button>
          </header>
          <div class="modal-body">${bodyHTML}</div>
          <footer class="modal-foot">
            <button class="btn ghost" data-cancel>${esc(cancelLabel)}</button>
            <button class="btn ${danger ? 'danger' : 'primary'}" data-ok>${esc(okLabel)}</button>
          </footer>
        </div>`;
      root().appendChild(wrap);

      const close = val => { wrap.remove(); resolve(val); };
      wrap.addEventListener('click', e => { if (e.target === wrap) close(false); });
      wrap.querySelector('[data-x]').onclick = () => close(false);
      wrap.querySelector('[data-cancel]').onclick = () => close(false);
      wrap.querySelector('[data-ok]').onclick = () => {
        if (validate && !validate(wrap)) return;
        close(true);
      };
      wrap.addEventListener('keydown', e => {
        if (e.key === 'Escape') close(false);
        if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') {
          e.preventDefault();
          wrap.querySelector('[data-ok]').click();
        }
      });
      onOpen?.(wrap);
      (wrap.querySelector('input, textarea, select') || wrap.querySelector('[data-ok]')).focus();
    });
  }

  function confirm(msg, okLabel = 'Apagar') {
    return modal({ title: 'Confirmar', bodyHTML: `<p>${esc(msg)}</p>`, okLabel, danger: true });
  }

  /* ── popover ancorado; fecha em clique fora / Esc ── */
  function popover(anchor, contentEl, { align = 'left' } = {}) {
    closePopovers();
    const pop = document.createElement('div');
    pop.className = 'popover';
    pop.appendChild(contentEl);
    document.body.appendChild(pop);

    const r = anchor.getBoundingClientRect();
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    let x = align === 'right' ? r.right - pw : r.left;
    let y = r.bottom + 6;
    x = Math.max(8, Math.min(x, innerWidth - pw - 8));
    if (y + ph > innerHeight - 8) y = Math.max(8, r.top - ph - 6);
    pop.style.left = x + 'px';
    pop.style.top = y + 'px';

    const off = e => { if (!pop.contains(e.target)) kill(); };
    const esc_ = e => { if (e.key === 'Escape') kill(); };
    function kill() {
      pop.remove();
      document.removeEventListener('pointerdown', off, true);
      document.removeEventListener('keydown', esc_);
    }
    setTimeout(() => {
      document.addEventListener('pointerdown', off, true);
      document.addEventListener('keydown', esc_);
    });
    pop._kill = kill;
    return { el: pop, close: kill };
  }

  function closePopovers() {
    document.querySelectorAll('.popover').forEach(p => p._kill ? p._kill() : p.remove());
  }

  /* ── dropdown de ações: items = [{icon, label, danger, onClick}] ── */
  function dropdown(anchor, items, opts = {}) {
    const box = document.createElement('div');
    box.className = 'menu';
    items.forEach(it => {
      if (it === '-') { box.appendChild(Object.assign(document.createElement('hr'), { className: 'menu-sep' })); return; }
      const b = document.createElement('button');
      b.className = 'menu-item' + (it.danger ? ' danger' : '') + (it.active ? ' active' : '');
      b.innerHTML = `${it.icon ? `<i class="ti ti-${it.icon}"></i>` : ''}<span>${esc(it.label)}</span>`;
      b.onclick = () => { pop.close(); it.onClick?.(); };
      box.appendChild(b);
    });
    const pop = popover(anchor, box, opts);
    return pop;
  }

  /* ── mini calendário mensal (grade) ── */
  function calendarGrid(container, { value, month, onPick }) {
    let [y, m] = (month || value || DT.today()).split('-').map(Number);

    function render() {
      const first = `${y}-${DT.pad(m)}-01`;
      const startWd = DT.weekday(first);
      const nDays = DT.daysInMonth(y, m);
      const today = DT.today();
      let cells = '';
      for (let i = 0; i < startWd; i++) cells += '<span class="cal-cell off"></span>';
      for (let d = 1; d <= nDays; d++) {
        const ds = `${y}-${DT.pad(m)}-${DT.pad(d)}`;
        cells += `<button class="cal-cell${ds === value ? ' sel' : ''}${ds === today ? ' today' : ''}" data-d="${ds}">${d}</button>`;
      }
      container.innerHTML = `
        <div class="cal-head">
          <button class="icon-btn" data-nav="-1"><i class="ti ti-chevron-left"></i></button>
          <strong>${DT.MONTHS[m - 1]} ${y}</strong>
          <button class="icon-btn" data-nav="1"><i class="ti ti-chevron-right"></i></button>
        </div>
        <div class="cal-wd">${DT.WD_SHORT.map(w => `<span>${w[0].toUpperCase()}</span>`).join('')}</div>
        <div class="cal-grid">${cells}</div>`;
      container.querySelectorAll('[data-nav]').forEach(b => b.onclick = e => {
        e.stopPropagation();
        m += Number(b.dataset.nav);
        if (m < 1) { m = 12; y--; }
        if (m > 12) { m = 1; y++; }
        render();
      });
      container.querySelectorAll('.cal-cell[data-d]').forEach(b => b.onclick = () => onPick(b.dataset.d));
    }
    render();
  }

  /* ── datePicker completo: presets + calendário + hora + recorrência ── */
  function datePicker(anchor, { date, time, recur, onApply, onClear }) {
    let selDate = date || null, selTime = time || null, selRecur = recur || null;

    const box = document.createElement('div');
    box.className = 'datepicker';

    function recurLabel() { return selRecur ? Recur.describe(selRecur) : 'Não repetir'; }

    function render() {
      box.innerHTML = `
        <div class="dp-presets">
          <button data-p="today"><i class="ti ti-sun"></i> Hoje</button>
          <button data-p="tomorrow"><i class="ti ti-sunrise"></i> Amanhã</button>
          <button data-p="nextweek"><i class="ti ti-calendar-plus"></i> Próx. semana</button>
        </div>
        <div class="dp-cal"></div>
        <div class="dp-row">
          <i class="ti ti-clock"></i>
          <input type="time" class="dp-time" value="${selTime || ''}">
          ${selTime ? '<button class="icon-btn" data-cleartime><i class="ti ti-x"></i></button>' : ''}
        </div>
        <div class="dp-row">
          <i class="ti ti-repeat"></i>
          <button class="dp-recur" data-recur>${esc(recurLabel())}</button>
        </div>
        <div class="dp-actions">
          <button class="btn ghost" data-clear>Limpar</button>
          <button class="btn primary" data-apply>Ok</button>
        </div>`;

      calendarGrid(box.querySelector('.dp-cal'), {
        value: selDate, month: selDate,
        onPick: d => { selDate = d; render(); }
      });
      box.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
        selDate = b.dataset.p === 'today' ? DT.today()
                : b.dataset.p === 'tomorrow' ? DT.tomorrow()
                : DT.addDays(DT.weekStart(DT.today()), 8);   // próxima segunda
        render();
      });
      box.querySelector('.dp-time').onchange = e => { selTime = e.target.value || null; };
      box.querySelector('[data-cleartime]')?.addEventListener('click', () => { selTime = null; render(); });
      box.querySelector('[data-recur]').onclick = e => {
        e.stopPropagation();
        recurMenu(e.currentTarget, r => { selRecur = r; render(); }, selRecur);
      };
      box.querySelector('[data-clear]').onclick = () => { pop.close(); onClear?.(); };
      box.querySelector('[data-apply]').onclick = () => {
        pop.close();
        onApply({ date: selDate, time: selDate ? selTime : null, recur: selDate ? selRecur : null });
      };
    }
    render();
    const pop = popover(anchor, box);
    return pop;
  }

  /* submenu de recorrência (usado pelo datePicker) */
  function recurMenu(anchor, onPick, current) {
    const mk = (label, r) => ({
      label, active: JSON.stringify(current) === JSON.stringify(r),
      onClick: () => onPick(r)
    });
    dropdown(anchor, [
      mk('Não repetir', null),
      mk('Diariamente', { type: 'daily', interval: 1 }),
      mk('Dias úteis (seg–sex)', { type: 'weekly', interval: 1, weekdays: [1, 2, 3, 4, 5] }),
      mk('Semanalmente', { type: 'weekly', interval: 1, weekdays: [] }),
      mk('Mensalmente', { type: 'monthly', interval: 1, day: null }),
      '-',
      { icon: 'settings', label: 'Personalizar…', onClick: () => customRecur(onPick, current) }
    ]);
  }

  async function customRecur(onPick, current) {
    const cur = current || { type: 'weekly', interval: 1, weekdays: [] };
    const days = cur.type === 'weekly' ? (cur.weekdays || []) : [];
    let result = null;
    const ok = await modal({
      title: 'Repetição personalizada',
      okLabel: 'Aplicar',
      validate(wrap) {
        const type = wrap.querySelector('[data-type]').value;
        const interval = Math.max(1, Number(wrap.querySelector('[data-interval]').value) || 1);
        if (type === 'daily') result = { type, interval };
        else if (type === 'weekly') {
          result = { type, interval,
                     weekdays: [...wrap.querySelectorAll('.wd.on')].map(b => Number(b.dataset.wd)) };
        } else {
          result = { type, interval,
                     day: Math.min(31, Math.max(1, Number(wrap.querySelector('[data-day]').value) || 1)) };
        }
        return true;
      },
      bodyHTML: `
        <label class="fld">Frequência
          <select data-type>
            <option value="daily" ${cur.type === 'daily' ? 'selected' : ''}>Diária</option>
            <option value="weekly" ${cur.type === 'weekly' ? 'selected' : ''}>Semanal</option>
            <option value="monthly" ${cur.type === 'monthly' ? 'selected' : ''}>Mensal</option>
          </select>
        </label>
        <label class="fld">A cada
          <input type="number" min="1" max="99" value="${cur.interval || 1}" data-interval>
        </label>
        <div class="fld" data-wd-row style="${cur.type === 'weekly' ? '' : 'display:none'}">
          <span>Dias da semana</span>
          <div class="wd-picker">
            ${DT.WD_SHORT.map((w, i) =>
              `<button type="button" class="wd${days.includes(i) ? ' on' : ''}" data-wd="${i}">${w[0].toUpperCase()}</button>`).join('')}
          </div>
        </div>
        <label class="fld" data-day-row style="${cur.type === 'monthly' ? '' : 'display:none'}">Dia do mês
          <input type="number" min="1" max="31" value="${cur.day || 1}" data-day>
        </label>`,
      onOpen(wrap) {
        wrap.querySelector('[data-type]').onchange = e => {
          wrap.querySelector('[data-wd-row]').style.display = e.target.value === 'weekly' ? '' : 'none';
          wrap.querySelector('[data-day-row]').style.display = e.target.value === 'monthly' ? '' : 'none';
        };
        wrap.querySelectorAll('.wd').forEach(b => b.onclick = () => b.classList.toggle('on'));
      }
    });
    if (ok && result) onPick(result);
  }

  /* ── drag & drop: HTML5 (mouse) + long-press (touch) ──
     dnd(container, {
       itemSelector, handleSelector?,
       zoneSelector?,                 // dropzones adicionais (ex.: célula de calendário, item da sidebar)
       onDrop(draggedId, ctx)         // ctx = {beforeId?, zoneEl?}
     }) */
  function dnd(container, { itemSelector, zoneSelector, onDrop }) {
    let dragId = null;

    container.addEventListener('dragstart', e => {
      const item = e.target.closest(itemSelector);
      if (!item) return;
      dragId = item.dataset.id;
      e.dataTransfer.setData('text/plain', dragId);
      e.dataTransfer.effectAllowed = 'move';
      item.classList.add('dragging');
    });
    container.addEventListener('dragend', e => {
      e.target.closest(itemSelector)?.classList.remove('dragging');
      clearMarks();
      dragId = null;
    });
    container.addEventListener('dragover', e => {
      if (!dragId) return;
      const zone = zoneSelector && e.target.closest(zoneSelector);
      const item = e.target.closest(itemSelector);
      if (zone || item) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }
      clearMarks();
      if (zone) zone.classList.add('drop-target');
      else if (item && item.dataset.id !== dragId) {
        const r = item.getBoundingClientRect();
        item.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after');
      }
    });
    container.addEventListener('drop', e => {
      if (!dragId) return;
      e.preventDefault();
      const zone = zoneSelector && e.target.closest(zoneSelector);
      const item = e.target.closest(itemSelector);
      const id = dragId;
      clearMarks();
      if (zone) onDrop(id, { zoneEl: zone });
      else if (item && item.dataset.id !== id) {
        const r = item.getBoundingClientRect();
        const before = e.clientY < r.top + r.height / 2;
        onDrop(id, { beforeId: before ? item.dataset.id : null, afterId: before ? null : item.dataset.id });
      }
      dragId = null;
    });

    function clearMarks() {
      container.querySelectorAll('.drop-target, .drop-before, .drop-after')
        .forEach(el => el.classList.remove('drop-target', 'drop-before', 'drop-after'));
    }

    /* torna itens arrastáveis (chamar após cada render) */
    return function refresh() {
      container.querySelectorAll(itemSelector).forEach(el => { el.draggable = true; });
    };
  }

  return { modal, confirm, popover, closePopovers, dropdown, calendarGrid,
           datePicker, recurMenu, dnd };
})();
