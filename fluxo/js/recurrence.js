/* ── FLUXO — engine de recorrência ───────────────────── */
'use strict';

const Recur = (() => {

  /* próxima ocorrência a partir de fromDate ('YYYY-MM-DD'), sempre > fromDate.
     Se o resultado ficar no passado, repete até >= hoje. */
  function nextOccurrence(recur, fromDate) {
    let next = step(recur, fromDate);
    const today = DT.today();
    for (let i = 0; i < 1000 && next < today; i++) next = step(recur, next);
    return next;
  }

  function step(recur, from) {
    const interval = Math.max(1, recur.interval || 1);
    switch (recur.type) {
      case 'daily':
        return DT.addDays(from, interval);

      case 'weekly': {
        const days = (recur.weekdays && recur.weekdays.length)
          ? [...recur.weekdays].sort((a, b) => a - b)
          : [DT.weekday(from)];
        /* procura o próximo weekday do conjunto, avançando dia a dia;
           ao cruzar para a semana seguinte com interval > 1, pula (interval-1) semanas */
        let d = from;
        for (let i = 0; i < 8; i++) {
          const crossed = DT.weekday(d) === 6;   // sábado→domingo muda de semana (0=Dom)
          d = DT.addDays(d, 1);
          if (crossed && interval > 1) d = DT.addDays(d, (interval - 1) * 7);
          if (days.includes(DT.weekday(d))) return d;
        }
        return DT.addDays(from, 7 * interval);   // fallback defensivo
      }

      case 'monthly': {
        const base = DT.parse(from);
        const day = recur.day || base.getDate();
        let y = base.getFullYear(), m = base.getMonth() + 1 + interval; // m 1-based
        y += Math.floor((m - 1) / 12);
        m = ((m - 1) % 12) + 1;
        const dd = Math.min(day, DT.daysInMonth(y, m));
        return `${y}-${DT.pad(m)}-${DT.pad(dd)}`;
      }

      default:
        return DT.addDays(from, 1);
    }
  }

  /* descrição pt-BR para a UI */
  function describe(recur) {
    if (!recur) return '';
    const n = recur.interval || 1;
    switch (recur.type) {
      case 'daily':
        return n === 1 ? 'Diariamente' : `A cada ${n} dias`;
      case 'weekly': {
        const days = recur.weekdays || [];
        if (!days.length || days.length === 7) return n === 1 ? 'Semanalmente' : `A cada ${n} semanas`;
        const names = [...days].sort((a, b) => a - b).map(d => DT.WD_SHORT[d]);
        const list = names.length > 1
          ? names.slice(0, -1).join(', ') + ' e ' + names.at(-1)
          : names[0];
        return `Toda ${list}`;
      }
      case 'monthly':
        return n === 1 ? `Todo dia ${recur.day}` : `Dia ${recur.day} a cada ${n} meses`;
      default:
        return '';
    }
  }

  return { nextOccurrence, describe };
})();
