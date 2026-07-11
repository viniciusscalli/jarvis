/* ── FLUXO — telas de setup e autenticação ───────────── */
'use strict';

const Auth = (() => {
  const $ = id => document.getElementById(id);

  function showSetup() {
    $('screen-setup').hidden = false;
    $('screen-auth').hidden = true;
    $('app').hidden = true;
  }

  function showAuth() {
    $('screen-setup').hidden = true;
    $('screen-auth').hidden = false;
    $('app').hidden = true;
    $('auth-email').focus();
  }

  function showApp() {
    $('screen-setup').hidden = true;
    $('screen-auth').hidden = true;
    $('app').hidden = false;
  }

  function msg(text, isErr = true) {
    const el = $('auth-msg');
    el.textContent = text;
    el.className = 'auth-msg ' + (isErr ? 'err' : 'ok');
  }

  /* traduz erros comuns do Supabase */
  function ptError(e) {
    const m = e?.message || '';
    if (m.includes('Invalid login credentials')) return 'E-mail ou senha incorretos.';
    if (m.includes('already registered')) return 'Este e-mail já tem cadastro — use Entrar.';
    if (m.includes('at least 6 characters')) return 'A senha precisa de pelo menos 6 caracteres.';
    if (m.includes('valid email')) return 'Digite um e-mail válido.';
    if (m.includes('Email not confirmed')) return 'Confirme seu e-mail antes de entrar (veja sua caixa de entrada).';
    if (m.includes('rate limit') || m.includes('Too many')) return 'Muitas tentativas — aguarde um instante.';
    return 'Algo deu errado: ' + m;
  }

  function busy(on) {
    ['auth-signin', 'auth-signup', 'auth-forgot'].forEach(id => { $(id).disabled = on; });
  }

  function creds() {
    return { email: $('auth-email').value.trim(), pw: $('auth-pass').value };
  }

  async function signIn() {
    const { email, pw } = creds();
    if (!email || !pw) { msg('Preencha e-mail e senha.'); return; }
    busy(true); msg('');
    const { error } = await SB.signIn(email, pw);
    busy(false);
    if (error) { msg(ptError(error)); return; }
    await App.boot();
  }

  async function signUp() {
    const { email, pw } = creds();
    if (!email || !pw) { msg('Preencha e-mail e senha.'); return; }
    busy(true); msg('');
    const { data, error } = await SB.signUp(email, pw);
    busy(false);
    if (error) { msg(ptError(error)); return; }
    if (data?.session) { await App.boot(); return; }   // confirmação de e-mail desativada
    msg('Conta criada! Verifique seu e-mail para confirmar o cadastro.', false);
  }

  async function forgot() {
    const { email } = creds();
    if (!email) { msg('Digite seu e-mail para recuperar a senha.'); return; }
    busy(true); msg('');
    const { error } = await SB.resetPwd(email);
    busy(false);
    if (error) { msg(ptError(error)); return; }
    msg('Enviamos um link de recuperação para ' + email, false);
  }

  async function signOut() {
    await SB.signOut();
    Store.reset();
    location.hash = '';
    showAuth();
  }

  function bind() {
    $('auth-signin').onclick = signIn;
    $('auth-signup').onclick = signUp;
    $('auth-forgot').onclick = forgot;
    $('auth-pass').addEventListener('keydown', e => { if (e.key === 'Enter') signIn(); });
    $('auth-email').addEventListener('keydown', e => { if (e.key === 'Enter') $('auth-pass').focus(); });
  }

  return { showSetup, showAuth, showApp, signOut, bind };
})();
