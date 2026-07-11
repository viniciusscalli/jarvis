/* ── FLUXO — engine do Pomodoro (vive fora das views) ── */
'use strict';

const Pomo = (() => {
  const st = {
    phase: 'idle',          // 'idle' | 'focus' | 'short' | 'long'
    paused: false,
    endsAt: null,           // epoch ms do fim da fase
    remainingSec: 0,        // congelado quando pausado
    taskId: null,
    cyclesDone: 0,          // focos completos desde o início
    startedAt: null         // início da fase de foco corrente
  };
  let interval = null;

  const cfg = () => ({
    focus:  Store.settings.pomoFocus  || 25,
    short:  Store.settings.pomoShort  || 5,
    long:   Store.settings.pomoLong   || 15,
    cycles: Store.settings.pomoCycles || 4,
    autoBreak: Store.settings.pomoAutoBreak !== false
  });

  const phaseMin = p => p === 'focus' ? cfg().focus : p === 'short' ? cfg().short : cfg().long;

  function remaining() {
    if (st.phase === 'idle') return 0;
    if (st.paused) return st.remainingSec;
    return Math.max(0, Math.round((st.endsAt - Date.now()) / 1000));
  }

  function beginPhase(phase) {
    st.phase = phase;
    st.paused = false;
    st.endsAt = Date.now() + phaseMin(phase) * 60000;
    if (phase === 'focus') st.startedAt = Date.now();
    tickLoop();
    emit();
  }

  function start(taskId = st.taskId) {
    st.taskId = taskId || null;
    st.cyclesDone = 0;
    askNotify();
    beginPhase('focus');
  }

  /* troca o vínculo sem mexer no timer */
  function setTask(taskId) {
    st.taskId = taskId || null;
    emit();
  }

  function pause() {
    if (st.phase === 'idle' || st.paused) return;
    st.remainingSec = remaining();
    st.paused = true;
    stopLoop();
    emit();
  }

  function resume() {
    if (!st.paused) return;
    st.endsAt = Date.now() + st.remainingSec * 1000;
    st.paused = false;
    tickLoop();
    emit();
  }

  /* pular fase atual (foco pulado não conta como sessão) */
  function skip() { advance(false); }

  function stop() {
    st.phase = 'idle';
    st.paused = false;
    st.endsAt = null;
    st.taskId = null;
    stopLoop();
    emit();
  }

  function tickLoop() {
    stopLoop();
    interval = setInterval(() => {
      if (remaining() <= 0) advance(true);
      else emit();
    }, 1000);
  }
  function stopLoop() { if (interval) { clearInterval(interval); interval = null; } }

  /* fim (natural ou pulado) da fase corrente */
  function advance(natural) {
    const was = st.phase;
    if (was === 'focus' && natural) {
      st.cyclesDone++;
      Store.addFocusSession({ task_id: st.taskId, started_at: st.startedAt, minutes: cfg().focus });
      notify('Foco concluído! 🎉', 'Hora de uma pausa.');
      beep();
    } else if (was !== 'focus' && natural) {
      notify('Pausa encerrada', 'Vamos para o próximo foco?');
      beep();
    }

    if (was === 'focus') {
      const next = st.cyclesDone > 0 && st.cyclesDone % cfg().cycles === 0 ? 'long' : 'short';
      if (cfg().autoBreak || !natural) beginPhase(next);
      else waitAt(next);
    } else {
      if (cfg().autoBreak || !natural) beginPhase('focus');
      else waitAt('focus');
    }
  }

  /* fase pronta mas aguardando clique (autoBreak desligado) */
  function waitAt(phase) {
    st.phase = phase;
    st.paused = true;
    st.remainingSec = phaseMin(phase) * 60;
    stopLoop();
    emit();
  }

  /* ── notificação + som ── */
  function askNotify() {
    if ('Notification' in window && Notification.permission === 'default')
      Notification.requestPermission();
  }
  function notify(title, body) {
    if ('Notification' in window && Notification.permission === 'granted')
      new Notification(title, { body, icon: 'icons/icon-192.png' });
  }
  function beep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, .18, .36].forEach(t => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.frequency.value = 880;
        g.gain.setValueAtTime(.001, ctx.currentTime + t);
        g.gain.exponentialRampToValueAtTime(.22, ctx.currentTime + t + .02);
        g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + t + .15);
        o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + .16);
      });
    } catch { /* áudio bloqueado — ok */ }
  }

  /* ── espelha no rail e no título da aba ── */
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  function emit() {
    const badge = document.getElementById('rail-pomo');
    if (badge) {
      const active = st.phase !== 'idle';
      badge.hidden = !active;
      if (active) badge.textContent = fmt(remaining());
    }
    document.title = st.phase !== 'idle'
      ? `(${fmt(remaining())}) Fluxo`
      : 'Fluxo — organize tarefas, tempo e hábitos';
    Store.emit('pomodoro');
  }

  return {
    start, setTask, pause, resume, skip, stop,
    get state() { return { ...st, remainingSec: remaining() }; },
    get totalSec() { return st.phase === 'idle' ? 0 : phaseMin(st.phase) * 60; },
    fmt
  };
})();
