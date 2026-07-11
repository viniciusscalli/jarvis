# Fluxo — Guia de configuração

O **Fluxo** é um app de produtividade (tarefas + calendário + matriz de Eisenhower + Pomodoro + hábitos) que roda 100% no navegador — computador e celular — e guarda seus dados num projeto **Supabase** gratuito, exclusivo seu.

A configuração leva ~5 minutos e só precisa ser feita uma vez.

---

## 1. Criar o banco de dados (Supabase)

1. Acesse [supabase.com](https://supabase.com) e crie uma conta gratuita (pode entrar com GitHub).
2. Clique em **New project**:
   - **Name**: `fluxo` (ou o que preferir)
   - **Database password**: gere uma e guarde (não será usada pelo app)
   - **Region**: `South America (São Paulo)` para menor latência
3. Aguarde ~1 minuto até o projeto ficar pronto.

## 2. Criar as tabelas

1. No menu lateral do Supabase, abra o **SQL Editor**.
2. Copie **todo** o conteúdo do arquivo [`schema.sql`](schema.sql) deste diretório.
3. Cole no editor e clique em **Run** (ou `Ctrl+Enter`).
4. Deve aparecer "Success. No rows returned". No **Table Editor** você verá as tabelas: `folders`, `lists`, `tasks`, `habits`, `habit_log`, `focus_sessions` — todas com RLS (cadeado) ativo.

## 3. Conectar o app

1. No Supabase, vá em **Settings → API** (ícone de engrenagem).
2. Copie dois valores:
   - **Project URL** — algo como `https://abcdefgh.supabase.co`
   - **anon public** key — um token longo
3. Abra o arquivo [`js/config.js`](js/config.js) e substitua os placeholders:

```js
const FLUXO_SUPABASE_URL      = 'https://abcdefgh.supabase.co';
const FLUXO_SUPABASE_ANON_KEY = 'eyJhbGciOi...';
```

> **É seguro?** Sim — a anon key é feita para ficar no navegador. Seus dados são protegidos por Row Level Security: cada usuário só lê e escreve as próprias linhas.

**Dica**: em **Authentication → Sign In / Up → Email**, você pode desativar *Confirm email* para entrar direto após criar a conta, sem clicar em link de confirmação.

## 4. Rodar localmente (computador)

Qualquer servidor estático serve. Na raiz do repositório:

```bash
python3 -m http.server 8080
# → http://localhost:8080/fluxo/
```

Ou use a extensão **Live Server** do VS Code. Abrir o `index.html` direto (duplo clique) também funciona.

## 5. Publicar como site (GitHub Pages)

1. No GitHub, abra o repositório → **Settings → Pages**.
2. Em **Source**, escolha **Deploy from a branch**; branch `main`, pasta `/ (root)`; **Save**.
3. Em ~1 minuto o app estará em:
   `https://SEU_USUARIO.github.io/NOME_DO_REPO/fluxo/`

> Se o repositório for privado, o GitHub Pages exige plano pago; a alternativa gratuita é tornar o repositório público (seguro — os dados ficam no Supabase, não no código) ou hospedar em [netlify.com](https://netlify.com)/[vercel.com](https://vercel.com), que publicam repositórios privados de graça.

## 6. Instalar no celular (PWA)

1. Abra a URL do app no navegador do celular (Chrome/Safari).
2. Menu do navegador → **Adicionar à tela inicial** (Android) ou **Compartilhar → Adicionar à Tela de Início** (iPhone).
3. O Fluxo abre em tela cheia, com ícone próprio, como um app nativo. Login e dados são os mesmos do computador.

---

## Solução de problemas

| Sintoma | Causa provável |
|---|---|
| Tela "Falta conectar seu banco" | `js/config.js` ainda com placeholders |
| "Não foi possível carregar seus dados" | `schema.sql` não foi executado no projeto |
| Criou conta mas não entra | *Confirm email* ativo — confirme pelo link no e-mail ou desative (passo 3) |
| Toast "Erro ao salvar" | Sem internet, ou RLS/policies ausentes (rode o `schema.sql` completo) |
