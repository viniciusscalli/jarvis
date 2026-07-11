/* ── FLUXO — camada Supabase ─────────────────────────── */
'use strict';

const SB = (() => {
  const configured =
    typeof FLUXO_SUPABASE_URL === 'string' &&
    FLUXO_SUPABASE_URL.startsWith('https://') &&
    FLUXO_SUPABASE_ANON_KEY && !FLUXO_SUPABASE_ANON_KEY.startsWith('COLE_AQUI');

  const client = configured
    ? window.supabase.createClient(FLUXO_SUPABASE_URL, FLUXO_SUPABASE_ANON_KEY)
    : null;

  /* ── auth ── */
  const getUser  = async () => (await client.auth.getUser()).data?.user ?? null;
  const signIn   = (email, pw) => client.auth.signInWithPassword({ email, password: pw });
  const signUp   = (email, pw) => client.auth.signUp({ email, password: pw });
  const signOut  = () => client.auth.signOut();
  const resetPwd = email => client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });

  /* ── leitura ── */
  async function loadAll() {
    const [fo, li, ta, ha, hl, fs] = await Promise.all([
      client.from('folders').select('*'),
      client.from('lists').select('*'),
      client.from('tasks').select('*'),
      client.from('habits').select('*'),
      client.from('habit_log').select('*'),
      client.from('focus_sessions').select('*')
    ]);
    const err = [fo, li, ta, ha, hl, fs].find(r => r.error);
    if (err) throw err.error;

    /* habitLog indexado: { habitId: { 'YYYY-MM-DD': value } } */
    const habitLog = {};
    (hl.data || []).forEach(r => {
      (habitLog[r.habit_id] ??= {})[r.log_date] = Number(r.value);
    });

    return {
      folders: fo.data || [], lists: li.data || [], tasks: ta.data || [],
      habits: ha.data || [], habitLog, focusSessions: fs.data || []
    };
  }

  /* ── escrita (sempre await + erro visível) ── */
  async function upsert(table, row) {
    if (!client) return false;
    const { error } = await client.from(table).upsert({ ...row, user_id: Store.userId });
    if (error) { console.error('[fluxo]', table, error); toast('Erro ao salvar — verifique a conexão'); }
    return !error;
  }

  async function remove(table, id) {
    if (!client) return false;
    const { error } = await client.from(table).delete().eq('id', id);
    if (error) { console.error('[fluxo]', table, error); toast('Erro ao apagar — verifique a conexão'); }
    return !error;
  }

  async function removeWhere(table, col, val) {
    if (!client) return false;
    const { error } = await client.from(table).delete().eq(col, val);
    if (error) { console.error('[fluxo]', table, error); toast('Erro ao apagar — verifique a conexão'); }
    return !error;
  }

  return { configured, client, getUser, signIn, signUp, signOut, resetPwd,
           loadAll, upsert, remove, removeWhere };
})();
