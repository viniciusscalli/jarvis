/* ── SUPABASE CONFIG ──────────────────────────────────────
   Substitua pelas credenciais do seu projeto:
   Dashboard → Settings → API
   ─────────────────────────────────────────────────────── */
const SUPABASE_URL      = 'https://mvaagxxbhztkcadmyzqp.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_rlwJwpzP8V3-J7G4LAKDew_iXJqmBiB';

const _sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/* ── AUTH ─────────────────────────────────────────────── */
const sbGetUser  = async () => (await _sb.auth.getUser()).data?.user ?? null;
const sbSignIn   = (email, pw) => _sb.auth.signInWithPassword({email, password: pw});
const sbSignUp   = (email, pw) => _sb.auth.signUp({email, password: pw});
const sbSignOut  = ()          => _sb.auth.signOut();
const sbResetPwd = email       => _sb.auth.resetPasswordForEmail(email, {redirectTo: location.origin});

/* ── LOAD ALL ─────────────────────────────────────────── */
async function sbLoadAll() {
  const [t, n, r, h, hl, tg, cm] = await Promise.all([
    _sb.from('tasks').select('*').order('created', {ascending: false}),
    _sb.from('notes').select('*').order('created', {ascending: false}),
    _sb.from('reminders').select('*').order('created', {ascending: false}),
    _sb.from('habits').select('*').order('created',  {ascending: false}),
    _sb.from('habit_log').select('*'),
    _sb.from('tags').select('*'),
    _sb.from('chat_messages').select('*').order('created', {ascending: true})
  ]);

  const habitLog = {};
  (hl.data || []).forEach(row => {
    if (!habitLog[row.log_date]) habitLog[row.log_date] = {};
    habitLog[row.log_date][row.habit_id] = row.value;
  });

  return {
    tasks:     t.data  || [],
    notes:     n.data  || [],
    reminders: r.data  || [],
    habits:    h.data  || [],
    habitLog,
    tags:      tg.data || [],
    chat:      (cm.data || []).map(m => ({role: m.role, content: m.content}))
  };
}

/* ── HELPERS ──────────────────────────────────────────── */
async function _uid() { return (await sbGetUser())?.id; }

/* ── TASKS ────────────────────────────────────────────── */
async function sbSaveTask(task) {
  const uid = await _uid(); if (!uid) return;
  _sb.from('tasks').upsert({...task, user_id: uid});
}
function sbDelTask(id) { _sb.from('tasks').delete().eq('id', id); }

/* ── NOTES ────────────────────────────────────────────── */
async function sbSaveNote(note) {
  const uid = await _uid(); if (!uid) return;
  _sb.from('notes').upsert({...note, user_id: uid});
}
function sbDelNote(id) { _sb.from('notes').delete().eq('id', id); }

/* ── REMINDERS ────────────────────────────────────────── */
async function sbSaveRem(rem) {
  const uid = await _uid(); if (!uid) return;
  _sb.from('reminders').upsert({...rem, user_id: uid});
}
function sbDelRem(id) { _sb.from('reminders').delete().eq('id', id); }

/* ── HABITS ───────────────────────────────────────────── */
async function sbSaveHabit(habit) {
  const uid = await _uid(); if (!uid) return;
  _sb.from('habits').upsert({...habit, user_id: uid});
}
function sbDelHabit(id) { _sb.from('habits').delete().eq('id', id); }

/* ── HABIT LOG ────────────────────────────────────────── */
async function sbSaveLog(hid, date, value) {
  const uid = await _uid(); if (!uid) return;
  if (!value) {
    _sb.from('habit_log').delete().eq('habit_id', hid).eq('log_date', date);
    return;
  }
  _sb.from('habit_log').upsert({
    id: `${hid}_${date}`, user_id: uid, habit_id: hid, log_date: date,
    value: value === true ? 1 : Number(value)
  });
}

/* ── TAGS ─────────────────────────────────────────────── */
async function sbSaveTag(tag) {
  const uid = await _uid(); if (!uid) return;
  _sb.from('tags').upsert({...tag, user_id: uid});
}
function sbDelTag(id) { _sb.from('tags').delete().eq('id', id); }

/* ── CHAT ─────────────────────────────────────────────── */
async function sbSaveMsg(msg) {
  const uid = await _uid(); if (!uid) return;
  _sb.from('chat_messages').insert({
    id: uid + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    user_id: uid, role: msg.role, content: msg.content, created: Date.now()
  });
}

/* ── EXPORT ───────────────────────────────────────────── */
async function sbExport() {
  toast('Preparando backup...');
  const data = await sbLoadAll();
  const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `jarvis-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  toast('Backup baixado ✓');
}
