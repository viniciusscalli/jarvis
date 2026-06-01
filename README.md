# JARVIS — Seu Assistente Pessoal

Assistente pessoal e profissional completo, construído em HTML/CSS/JS puro.
Sem framework, sem build step, sem dependências locais.

## Estrutura do projeto

```
jarvis-project/
├── index.html          # Estrutura HTML principal
├── css/
│   └── style.css       # Todos os estilos (tokens, componentes, responsivo)
├── js/
│   └── app.js          # Lógica completa da aplicação
├── assets/             # Ícones, imagens e outros recursos estáticos
└── README.md           # Este arquivo
```

## Funcionalidades

- **Visão geral** — briefing diário com clima, stats e botão de gravação de voz
- **Chat IA** — powered by Claude API (Anthropic)
- **Tarefas** — área, prioridade, prazo, status, tags coloridas
- **Rotina** — tracker de hábitos com:
  - Hábito Sim/Não e Contador com meta numérica
  - Seletor de dias com backlog (marcar dias anteriores)
  - Heatmap mensal clicável
  - Taxa de sucesso 7d / 30d / 90d
  - Relatórios com pace line
  - Dia Perfeito
- **Lembretes** — com notificações reais do navegador
- **Notas** — com tags e área (Profissional / Pessoal)
- **Voz → Tarefas** — gravação de microfone + extração automática via IA
- **Tags** — coloridas, aplicáveis em tarefas e notas
- **Tema** — dark mode e light mode

## Como rodar localmente

### Opção 1 — Live Server (recomendado no VS Code)
1. Instale a extensão **Live Server** (Ritwick Dey)
2. Clique com botão direito em `index.html` → **Open with Live Server**
3. Acesse `http://127.0.0.1:5500`

### Opção 2 — Sem extensão
Abra o arquivo `index.html` diretamente no Chrome.
> ⚠️ Algumas APIs (microfone, notificações) exigem HTTPS ou localhost — use o Live Server para evitar limitações.

## Configuração da IA

1. Acesse [console.anthropic.com](https://console.anthropic.com) e gere uma API key
2. No JARVIS, vá em **Chat IA** e cole a chave no campo indicado
3. Clique em **Salvar** — a chave fica apenas no seu navegador (localStorage)

## Hospedagem (GitHub Pages)

1. Crie um repositório público no GitHub
2. Faça upload de todos os arquivos desta pasta
3. Vá em **Settings → Pages → Source: main branch → / (root)**
4. Acesse: `https://seu-usuario.github.io/nome-do-repo`

## Hospedagem (Vercel)

1. Instale a CLI: `npm i -g vercel`
2. Na pasta do projeto: `vercel --prod`
3. Ou conecte o repositório GitHub em [vercel.com](https://vercel.com)

## Stack

| Camada | Tecnologia |
|--------|-----------|
| Markup | HTML5 semântico |
| Estilo | CSS3 puro com custom properties |
| Lógica | JavaScript ES6+ vanilla |
| IA | Anthropic Claude API (claude-sonnet-4) |
| Clima | Open-Meteo API (gratuita, sem chave) |
| Voz | Web Speech API (nativa do Chrome) |
| Ícones | Tabler Icons (CDN) |
| Fontes | Google Fonts — Syne + Epilogue |
| Dados | localStorage (persistência local) |

## Extensões VS Code recomendadas

- **Live Server** — servidor local com hot reload
- **Prettier** — formatação automática
- **ESLint** — análise de código JS
- **CSS Variable Autocomplete** — autocomplete das CSS vars
- **Auto Rename Tag** — renomeia tags HTML pareadas
- **GitLens** — histórico e blame inline

## Próximos passos sugeridos

- [ ] Integração com Google Calendar via OAuth direto
- [ ] Notificações WhatsApp via Zapier webhook
- [ ] PWA (Progressive Web App) — instalável no celular
- [ ] Sincronização entre dispositivos (Supabase ou Firebase)
- [ ] Tracker numérico com gráfico de linha histórico
- [ ] Exportação de dados em CSV

---
Desenvolvido com Claude — Anthropic
