/* ── CONSTANTS ── */
const COLORS=[
  {dot:'#f87171',bg:'rgba(248,113,113,.12)',fg:'#fca5a5'},
  {dot:'#d4a853',bg:'rgba(212,168,83,.12)',fg:'#f0c876'},
  {dot:'#34d399',bg:'rgba(52,211,153,.12)',fg:'#6ee7b7'},
  {dot:'#60a5fa',bg:'rgba(96,165,250,.12)',fg:'#93c5fd'},
  {dot:'#a78bfa',bg:'rgba(167,139,250,.12)',fg:'#c4b5fd'},
  {dot:'#f472b6',bg:'rgba(244,114,182,.12)',fg:'#f9a8d4'},
  {dot:'#94a3b8',bg:'rgba(148,163,184,.12)',fg:'#cbd5e1'},
  {dot:'#4ade80',bg:'rgba(74,222,128,.12)',fg:'#86efac'},
];

/* ── STATE ── */
let S={tasks:[],notes:[],reminders:[],habits:[],tags:[],habitLog:{},chat:[]};
let TF='all',stTask=[],stNote=[],sColor=0,isDark=true,timers=[];

/* ── UTILS ── */
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const esc=s=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const today=()=>new Date().toISOString().slice(0,10);
function toast(msg){
  const t=document.createElement('div');t.className='toast';t.textContent=msg;
  document.body.appendChild(t);setTimeout(()=>t.remove(),2600);
}
function ag(el){el.style.height='auto';el.style.height=Math.min(el.scrollHeight,120)+'px';}

/* ── AUTH STATE ── */
_sb.auth.onAuthStateChange((event, session) => {
  if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session) {
    initApp();
  } else if (event === 'SIGNED_OUT' || (event === 'INITIAL_SESSION' && !session)) {
    showAuthScreen();
  }
});

/* ── APP INIT ── */
let _appReady = false;

async function initApp() {
  if (_appReady) return;
  _appReady = true;

  const th=localStorage.getItem('ap4_theme');
  isDark=th!=='light';
  document.documentElement.setAttribute('data-theme',isDark?'dark':'light');
  updateThemeUI();
  const k=localStorage.getItem('ap4_key');
  if(k)document.getElementById('ak').value=k;

  document.getElementById('auth-overlay').style.display='none';

  const data = await sbLoadAll();
  if (data) S = {...S, ...data};

  renderAll();renderTags();renderTTS();renderNTS();renderChat();renderOV();
  badges();loadWeather();schedRems();updateTop();buildSw();

  if (!window._remInterval)
    window._remInterval = setInterval(()=>{renderRems();updateTop();},60000);
}

function showAuthScreen() {
  _appReady = false;
  S={tasks:[],notes:[],reminders:[],habits:[],tags:[],habitLog:{},chat:[]};
  document.getElementById('auth-overlay').style.display='flex';
  showAuthForm('login');
}

/* ── AUTH UI ── */
function showAuthForm(form) {
  ['login','signup','reset'].forEach(f=>{
    document.getElementById('auth-form-'+f).style.display = f===form?'flex':'none';
  });
}

async function authSignIn() {
  const email=document.getElementById('auth-email').value.trim();
  const pw=document.getElementById('auth-password').value;
  const err=document.getElementById('auth-error');
  err.textContent='';
  if(!email||!pw){err.textContent='Preencha email e senha.';return;}
  const btn=document.getElementById('auth-submit-login');
  btn.disabled=true;btn.textContent='Entrando...';
  const {error}=await sbSignIn(email,pw);
  btn.disabled=false;btn.textContent='Entrar';
  if(error){
    err.textContent=error.message==='Invalid login credentials'?'Email ou senha incorretos.':error.message;
  }
}

async function authSignUp() {
  const email=document.getElementById('auth-email-signup').value.trim();
  const pw=document.getElementById('auth-password-signup').value;
  const err=document.getElementById('auth-error-signup');
  err.textContent='';err.style.color='var(--red-t)';
  if(!email||!pw){err.textContent='Preencha email e senha.';return;}
  if(pw.length<6){err.textContent='Senha deve ter no mínimo 6 caracteres.';return;}
  const btn=document.getElementById('auth-submit-signup');
  btn.disabled=true;btn.textContent='Criando...';
  const {data,error}=await sbSignUp(email,pw);
  btn.disabled=false;btn.textContent='Criar conta';
  if(error){err.textContent=error.message;return;}
  if(data?.user&&!data?.session){
    err.style.color='var(--green-t)';
    err.textContent='Conta criada! Confirme seu email para continuar.';
  }
}

async function authReset() {
  const email=document.getElementById('auth-email-reset').value.trim();
  const err=document.getElementById('auth-error-reset');
  err.textContent='';err.style.color='var(--red-t)';
  if(!email){err.textContent='Digite seu email.';return;}
  const btn=document.getElementById('auth-submit-reset');
  btn.disabled=true;btn.textContent='Enviando...';
  const {error}=await sbResetPwd(email);
  btn.disabled=false;btn.textContent='Enviar link';
  if(error){err.textContent=error.message;return;}
  err.style.color='var(--green-t)';
  err.textContent='Link enviado! Verifique seu email.';
}

function authSignOut(){sbSignOut();}

/* ── THEME ── */
function toggleTheme(){
  isDark=!isDark;
  document.documentElement.setAttribute('data-theme',isDark?'dark':'light');
  localStorage.setItem('ap4_theme',isDark?'dark':'light');
  updateThemeUI();renderAll();buildSw();renderTags();renderTTS();renderNTS();
}
function updateThemeUI(){
  document.getElementById('t-icon').className=isDark?'ti ti-moon':'ti ti-sun';
  document.getElementById('t-label').textContent=isDark?'Modo escuro':'Modo claro';
}

/* ── NAV ── */
function go(id){
  document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  document.getElementById('panel-'+id).classList.add('active');
  document.getElementById('nav-'+id).classList.add('active');
  if(id==='overview')renderOV();
  badges();
}

/* ── TOPBAR ── */
function updateTop(){
  const n=new Date(),h=n.getHours();
  document.getElementById('tg').textContent=h<12?'Bom dia ☀️':h<18?'Boa tarde 🌤️':'Boa noite 🌙';
  const days=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
  const months=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  document.getElementById('td').textContent=`${days[n.getDay()]}, ${n.getDate()} de ${months[n.getMonth()]}`;
  const hdate=document.getElementById('hdate');if(hdate)hdate.textContent=`${n.getDate()}/${n.getMonth()+1}/${n.getFullYear()}`;
}

/* ── WEATHER ── */
async function loadWeather(){
  document.getElementById('wv').textContent='...';
  try{
    const g=await fetch('https://ipapi.co/json/').then(r=>r.json());
    const w=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude||(-23.5)}&longitude=${g.longitude||(-46.6)}&current_weather=true`).then(r=>r.json());
    const c=w.current_weather,code=c.weathercode;
    const icons={0:'☀️',1:'🌤️',2:'⛅',3:'☁️',45:'🌫️',48:'🌫️',51:'🌦️',61:'🌧️',71:'🌨️',80:'🌦️',95:'⛈️'};
    const icon=icons[code]||(code<=3?'⛅':code<=48?'🌫️':code<=67?'🌧️':'⛈️');
    document.getElementById('wv').textContent=`${icon} ${Math.round(c.temperature)}°C`;
  }catch(e){document.getElementById('wv').textContent='N/D';}
}

/* ── NOTIFICATIONS ── */
async function askNotif(){
  if(!('Notification' in window)){toast('Não suportado neste navegador');return;}
  const p=await Notification.requestPermission();
  document.getElementById('n-label').textContent=p==='granted'?'Notificações ativas':'Negadas';
  if(p==='granted'){toast('Notificações ativadas ✓');schedRems();}
}
function schedRems(){
  timers.forEach(clearTimeout);timers=[];
  S.reminders.forEach(r=>{
    if(!r.dt)return;
    const d=new Date(r.dt).getTime()-Date.now();
    if(d>0&&d<7*864e5)timers.push(setTimeout(()=>new Notification('🔔 Lembrete',{body:r.title}),d));
  });
}

/* ── BADGES ── */
function badges(){
  document.getElementById('nb-tasks').textContent=S.tasks.filter(t=>t.status!=='concluida').length;
  document.getElementById('nb-notes').textContent=S.notes.length;
  document.getElementById('nb-rems').textContent=S.reminders.filter(r=>r.dt&&new Date(r.dt)>new Date()).length;
  document.getElementById('nb-habits').textContent=S.habits.length;
  document.getElementById('nb-tags').textContent=S.tags.length;
}

/* ── KEY ── */
function saveKey(){const k=document.getElementById('ak').value.trim();if(k)localStorage.setItem('ap4_key',k);toast('Chave salva no navegador ✓');}

/* ── TAGS ── */
function buildSw(){
  document.getElementById('sw').innerHTML=COLORS.map((c,i)=>
    `<div class="swatch${i===sColor?' sel':''}" style="background:${c.dot}" onclick="sColor=${i};buildSw()" title="Cor ${i+1}"></div>`
  ).join('');
}
function mkTag(){
  const n=document.getElementById('tni').value.trim();if(!n)return;
  if(S.tags.find(t=>t.name.toLowerCase()===n.toLowerCase())){toast('Tag já existe');return;}
  const tag={id:uid(),name:n,ci:sColor};
  S.tags.push(tag);
  document.getElementById('tni').value='';
  sbSaveTag(tag);renderTags();renderTTS();renderNTS();badges();
}
function delTag(id){
  S.tags=S.tags.filter(t=>t.id!==id);
  S.tasks.forEach(t=>{t.tags=(t.tags||[]).filter(x=>x!==id);sbSaveTask(t);});
  S.notes.forEach(n=>{n.tags=(n.tags||[]).filter(x=>x!==id);sbSaveNote(n);});
  sbDelTag(id);renderTags();renderTTS();renderNTS();renderTasks();renderNotes();badges();
}
const col=ci=>COLORS[ci]||COLORS[6];
function renderTags(){
  const c=document.getElementById('at');
  if(!S.tags.length){c.innerHTML='<span style="font-size:13px;color:var(--text3)">Nenhuma tag criada ainda.</span>';return;}
  c.innerHTML=S.tags.map(t=>{const co=col(t.ci);return`<span class="tag-pill" style="background:${co.bg};color:${co.fg}"><span style="width:7px;height:7px;border-radius:50%;background:${co.dot};display:inline-block"></span>${esc(t.name)}<button onclick="delTag('${t.id}')" style="background:none;border:none;cursor:pointer;font-size:12px;opacity:.5;padding:0 0 0 3px;color:inherit;line-height:1" aria-label="Remover">×</button></span>`;}).join('');
}
function pills(ids){return(ids||[]).map(id=>{const t=S.tags.find(x=>x.id===id);if(!t)return'';const co=col(t.ci);return`<span class="tag-pill" style="background:${co.bg};color:${co.fg}"><span style="width:6px;height:6px;border-radius:50%;background:${co.dot};display:inline-block"></span>${esc(t.name)}</span>`;}).join('');}
function renderTTS(){
  const c=document.getElementById('tts');if(!S.tags.length){c.innerHTML='';return;}
  c.innerHTML='<span style="font-size:10px;color:var(--text3);font-family:var(--font-d);letter-spacing:.04em;margin-right:2px">TAGS:</span>';
  S.tags.forEach(t=>{const co=col(t.ci);const s=stTask.includes(t.id);const el=document.createElement('span');el.className='tag-pill';el.style.cssText=`background:${s?co.dot:co.bg};color:${s?'#000':co.fg};cursor:pointer`;el.innerHTML=`<span style="width:6px;height:6px;border-radius:50%;background:${s?'rgba(0,0,0,.3)':co.dot};display:inline-block"></span>${esc(t.name)}`;el.onclick=()=>{if(stTask.includes(t.id))stTask=stTask.filter(x=>x!==t.id);else stTask.push(t.id);renderTTS();};c.appendChild(el);});
}
function renderNTS(){
  const c=document.getElementById('nts');c.innerHTML='';
  S.tags.forEach(t=>{const co=col(t.ci);const s=stNote.includes(t.id);const el=document.createElement('span');el.className='tag-pill';el.style.cssText=`background:${s?co.dot:co.bg};color:${s?'#000':co.fg};cursor:pointer`;el.innerHTML=`<span style="width:6px;height:6px;border-radius:50%;background:${s?'rgba(0,0,0,.3)':co.dot};display:inline-block"></span>${esc(t.name)}`;el.onclick=()=>{if(stNote.includes(t.id))stNote=stNote.filter(x=>x!==t.id);else stNote.push(t.id);renderNTS();};c.appendChild(el);});
}

/* ── TASKS ── */
const SO={urgente:0,normal:1,someday:2};
const abadge=a=>a==='profissional'?'<span class="badge b-prof">Profissional</span>':'<span class="badge b-pes">Pessoal</span>';
const pbadge=p=>({urgente:'<span class="badge b-urg">Urgente</span>',normal:'<span class="badge b-nor">Normal</span>',someday:'<span class="badge b-som">Someday</span>'})[p]||'';
const sbadge=s=>({pendente:'<span class="badge b-pen">Pendente</span>',andamento:'<span class="badge b-and">Em andamento</span>',concluida:'<span class="badge b-con">Concluída</span>'})[s]||'';
function dueTxt(d){
  if(!d)return'';const dt=new Date(d+'T00:00:00'),now=new Date();now.setHours(0,0,0,0);
  const df=Math.round((dt-now)/864e5),fmt=dt.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
  if(df<0)return`<span class="task-due late"><i class="ti ti-alert-circle"></i>${fmt}</span>`;
  if(df===0)return`<span class="task-due late"><i class="ti ti-clock"></i>Hoje</span>`;
  if(df===1)return`<span class="task-due"><i class="ti ti-clock"></i>Amanhã</span>`;
  return`<span class="task-due"><i class="ti ti-calendar"></i>${fmt}</span>`;
}
function addTask(){
  const el=document.getElementById('ti'),txt=el.value.trim();if(!txt)return;
  const task={id:uid(),title:txt,area:document.getElementById('ta').value,pri:document.getElementById('tp').value,due:document.getElementById('td2').value,status:'pendente',tags:[...stTask],created:Date.now()};
  S.tasks.unshift(task);
  el.value='';stTask=[];renderTTS();sbSaveTask(task);renderTasks();badges();toast('Tarefa adicionada ✓');
}
const togTask=id=>{const t=S.tasks.find(x=>x.id===id);if(!t)return;t.status=t.status==='concluida'?'pendente':'concluida';sbSaveTask(t);renderTasks();badges();}
function cycTask(id){const t=S.tasks.find(x=>x.id===id);if(!t)return;const c={pendente:'andamento',andamento:'concluida',concluida:'pendente'};t.status=c[t.status]||'pendente';sbSaveTask(t);renderTasks();badges();}
function delTask(id){if(!confirm('Excluir tarefa?'))return;S.tasks=S.tasks.filter(x=>x.id!==id);sbDelTask(id);renderTasks();badges();}
function flt(f,btn){TF=f;document.querySelectorAll('#tfl .chip').forEach(c=>c.classList.remove('active'));btn.classList.add('active');renderTasks();}
function renderTasks(){
  const el=document.getElementById('tl');
  let ts=[...S.tasks];
  if(TF!=='all')ts=ts.filter(t=>t.area===TF||t.pri===TF||t.status===TF);
  ts.sort((a,b)=>{if(a.status==='concluida'&&b.status!=='concluida')return 1;if(b.status==='concluida'&&a.status!=='concluida')return-1;return(SO[a.pri]||1)-(SO[b.pri]||1);});
  if(!ts.length){el.innerHTML='<div class="empty"><i class="ti ti-check"></i>Nenhuma tarefa aqui.</div>';return;}
  el.innerHTML=ts.map(t=>`
<div class="task-item${t.status==='concluida'?' done':''}">
  <input type="checkbox" class="task-check"${t.status==='concluida'?' checked':''} onchange="togTask('${t.id}')" aria-label="Concluir">
  <div class="task-body">
    <div class="task-title">${esc(t.title)}</div>
    <div class="task-meta">${abadge(t.area)}${pbadge(t.pri)}${sbadge(t.status)}${dueTxt(t.due)}${pills(t.tags)}</div>
  </div>
  <div class="task-actions">
    <button class="btn-icon" onclick="cycTask('${t.id}')" title="Mudar status"><i class="ti ti-arrows-exchange"></i></button>
    <button class="btn-icon" onclick="delTask('${t.id}')" title="Excluir"><i class="ti ti-trash"></i></button>
  </div>
</div>`).join('');
}

/* ── HABITS V2 ── */
const freqLbl=f=>({daily:'Todo dia',weekdays:'Dias úteis',weekend:'Fins de semana'})[f]||f;
const windowLbl=w=>({morning:'Manhã',afternoon:'Tarde',evening:'Noite'})[w]||'';
let hSelectedDate = today();
let hActiveTab = 'today';
let hHeatmapHabit = null;
let hHeatmapMonth = new Date();

const isCounter = h => h.type === 'counter';
const isDueOn = (h, ds) => {
  const d = new Date(ds+'T12:00:00').getDay();
  if(h.freq==='daily') return true;
  if(h.freq==='weekdays') return d>=1&&d<=5;
  if(h.freq==='weekend') return d===0||d===6;
  return true;
};

function getLog(hid, ds) { return (S.habitLog[ds]||{})[hid]; }

function setLog(hid, ds, val) {
  if(!S.habitLog[ds]) S.habitLog[ds]={};
  if(!val) {
    delete S.habitLog[ds][hid];
  } else {
    S.habitLog[ds][hid] = val;
  }
  sbSaveLog(hid, ds, val);
}

function isDoneOn(h, ds) {
  const log = getLog(h.id, ds);
  if(isCounter(h)) return typeof log === 'number' ? log >= 1 : false;
  return !!log;
}
function getCounterVal(h, ds) {
  const log = getLog(h.id, ds);
  return typeof log === 'number' ? log : 0;
}

function getPeriodProgress(h) {
  if(!isCounter(h) || !h.target) return null;
  const now = new Date();
  let total = 0, start, end;
  if(h.period==='year'){
    start = new Date(now.getFullYear(),0,1);
    end = new Date(now.getFullYear(),11,31);
  } else if(h.period==='month'){
    start = new Date(now.getFullYear(),now.getMonth(),1);
    end = new Date(now.getFullYear(),now.getMonth()+1,0);
  } else {
    const day = now.getDay();
    start = new Date(now); start.setDate(now.getDate()-(day===0?6:day-1));
    end = new Date(start); end.setDate(start.getDate()+6);
  }
  const ds = d => d.toISOString().slice(0,10);
  let cur = new Date(start);
  while(cur <= end) {
    const dayStr = ds(cur);
    const log = getLog(h.id, dayStr);
    if(typeof log === 'number') total += log;
    cur.setDate(cur.getDate()+1);
  }
  const totalDays = Math.round((end-start)/864e5)+1;
  const elapsed = Math.min(Math.round((now-start)/864e5)+1, totalDays);
  const pace = Math.round(h.target * elapsed / totalDays);
  return { total, target: h.target, pace, elapsed, totalDays, start, end };
}

function getStreak(id) {
  let s=0; const n=new Date();
  for(let i=0;i<365;i++){const d=new Date(n);d.setDate(d.getDate()-i);const ds=d.toISOString().slice(0,10);if((S.habitLog[ds]||{})[id])s++;else if(i>0)break;}
  return s;
}

function getSuccessRate(h, days) {
  let done=0, total=0;
  const now = new Date();
  for(let i=0;i<days;i++){
    const d=new Date(now);d.setDate(d.getDate()-i);
    const ds=d.toISOString().slice(0,10);
    if(isDueOn(h,ds)){total++;if(isDoneOn(h,ds))done++;}
  }
  return total ? Math.round(done/total*100) : 0;
}

function getMotivation(h, ds) {
  const st = getStreak(h.id);
  const r7 = getSuccessRate(h, 7);
  if(isCounter(h)) {
    const pp = getPeriodProgress(h);
    if(pp) {
      if(pp.total >= pp.target) return '🏆 Meta atingida!';
      if(pp.total > pp.pace) return '✅ No caminho certo';
      if(pp.total < pp.pace * 0.5) return '⚡ Acelere o ritmo';
      return '📈 Continue assim';
    }
  }
  if(st >= 7) return `🔥 ${st} dias seguidos!`;
  if(st >= 3) return `💪 ${st} dias de sequência`;
  if(r7 >= 80) return '⭐ Ótimo começo!';
  if(r7 === 0 && st === 0) return '🌱 Comece hoje';
  return `📅 Sequência: ${st} dias`;
}

function progColor(pct) {
  if(pct >= 100) return '#34d399';
  if(pct >= 60) return '#d4a853';
  return '#c0605a';
}

function addHabit() {
  const el=document.getElementById('hi'), txt=el.value.trim(); if(!txt) return;
  const type = document.getElementById('h-type').value;
  const target = type==='counter' ? parseInt(document.getElementById('h-target').value)||null : null;
  const period = type==='counter' ? document.getElementById('h-period').value : null;
  const habit = {
    id:uid(), name:txt, type, target, period,
    freq: document.getElementById('hf').value,
    window: document.getElementById('h-window').value,
    emoji: document.getElementById('h-emoji').value.trim(),
    created: Date.now()
  };
  S.habits.push(habit);
  el.value='';
  document.getElementById('h-target').value='';
  document.getElementById('h-emoji').value='';
  sbSaveHabit(habit); renderHabits(); badges(); toast('Hábito adicionado ✓');
}
function delHabit(id){
  if(!confirm('Excluir hábito e todo o histórico?')) return;
  S.habits=S.habits.filter(x=>x.id!==id);
  Object.keys(S.habitLog).forEach(ds=>{ if(S.habitLog[ds]) delete S.habitLog[ds][id]; });
  sbDelHabit(id); renderHabits(); badges();
}

function togHabitOn(hid, ds) {
  const h = S.habits.find(x=>x.id===hid); if(!h) return;
  if(isCounter(h)) {
    const cur = getCounterVal(h, ds);
    setLog(hid, ds, cur > 0 ? 0 : 1);
  } else {
    const cur = getLog(hid, ds);
    setLog(hid, ds, !cur);
  }
  renderHabits();
}
function incrHabit(hid, ds, delta) {
  const h = S.habits.find(x=>x.id===hid); if(!h) return;
  const cur = getCounterVal(h, ds);
  const next = Math.max(0, cur + delta);
  setLog(hid, ds, next || undefined);
  renderHabits();
}

function hTab(tab) {
  hActiveTab = tab;
  ['today','reports','manage'].forEach(t=>{
    document.getElementById('hv-'+t).style.display = t===tab?'block':'none';
    document.getElementById('ht-'+t).classList.toggle('active', t===tab);
  });
  if(tab==='reports') renderHabitReports();
  if(tab==='manage') renderHabitManage();
}

function buildDayStrip() {
  const strip = document.getElementById('h-day-strip');
  const days = ['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
  const now = new Date();
  const cells = [];
  for(let i=13;i>=0;i--) {
    const d = new Date(now); d.setDate(d.getDate()-i);
    const ds = d.toISOString().slice(0,10);
    const dayIdx = (d.getDay()+6)%7;
    const isFuture = d > now;
    const dueHabits = S.habits.filter(h=>isDueOn(h,ds));
    const doneHabits = dueHabits.filter(h=>isDoneOn(h,ds));
    const isPerfect = dueHabits.length > 0 && doneHabits.length === dueHabits.length;
    const hasData = doneHabits.length > 0;
    cells.push(`
<button class="h-day-btn${ds===hSelectedDate?' active':''}${isFuture?' future':''}${isPerfect?' perfect':''}${hasData&&!isPerfect?' has-data':''}"
  onclick="${isFuture?'':`selectDay('${ds}')`}" aria-label="${ds}">
  <span class="hd-name">${days[dayIdx]}</span>
  <span class="hd-num">${d.getDate()}</span>
  <span class="hd-dot"></span>
</button>`);
  }
  strip.innerHTML = cells.join('');
}

function selectDay(ds) {
  hSelectedDate = ds;
  buildDayStrip();
  renderHabitsToday();
}

function renderHabits() {
  buildDayStrip();
  renderHabitsToday();
  if(hActiveTab==='reports') renderHabitReports();
  if(hActiveTab==='manage') renderHabitManage();
}

function renderHabitsToday() {
  const ds = hSelectedDate;
  const dueHabits = S.habits.filter(h=>isDueOn(h,ds));
  const pending = dueHabits.filter(h=>!isDoneOn(h,ds));
  const done = dueHabits.filter(h=>isDoneOn(h,ds));
  const total = dueHabits.length;
  const doneCount = done.length;
  const pct = total ? Math.round(doneCount/total*100) : 0;

  const bar = document.getElementById('h-day-bar-fill');
  const lbl = document.getElementById('h-day-bar-label');
  bar.style.width = pct+'%';
  bar.className = 'h-day-bar-fill' + (pct===100?' perfect':'');
  lbl.textContent = `${doneCount}/${total} concluído`;

  const d = new Date(ds+'T12:00:00');
  const dayNames = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
  document.getElementById('h-progress-sub').textContent =
    `${dayNames[d.getDay()]}, ${d.getDate()}/${d.getMonth()+1} · ${pct}% do dia concluído`;

  const badge = document.getElementById('perfect-day-badge');
  badge.style.display = (pct===100 && total>0) ? 'flex' : 'none';

  const pl = document.getElementById('h-list-pending');
  document.getElementById('h-pending-section').style.display = pending.length ? 'block' : 'none';
  pl.innerHTML = pending.map(h => habitItemHTML(h, ds, false)).join('');

  const dl = document.getElementById('h-list-done');
  document.getElementById('h-done-section').style.display = done.length ? 'block' : 'none';
  dl.innerHTML = done.length ? done.map(h => habitItemHTML(h, ds, true)).join('') : '';

  if(!total) {
    document.getElementById('h-pending-section').style.display = 'block';
    pl.innerHTML = '<div class="empty" style="padding:.875rem"><i class="ti ti-repeat"></i>Nenhum hábito para este dia. Crie um em Gerenciar.</div>';
  }
}

function habitItemHTML(h, ds, isDone) {
  const emoji = h.emoji || '';
  const motivation = getMotivation(h, ds);
  const winLbl = windowLbl(h.window);

  let rightHTML = '';
  if(isCounter(h) && h.target) {
    const pp = getPeriodProgress(h);
    const val = pp ? pp.total : getCounterVal(h, ds);
    const target = h.target;
    const pct = Math.min(100, Math.round(val/target*100));
    const color = progColor(pct);
    const paceStatus = pp ? (val >= pp.pace ? 'ahead' : 'behind') : '';
    const paceTxt = pp ? (val >= pp.pace ? `✓ ${val} / ${pp.pace} esperado` : `⚡ ${val} / ${pp.pace} esperado`) : '';
    rightHTML = `
<div class="h-counter-wrap">
  <div class="h-counter-vals">${val}<span>/${target}</span></div>
  <div class="h-counter-bar"><div class="h-counter-fill" style="width:${pct}%;background:${color}"></div></div>
  ${paceTxt?`<div class="h-counter-pace ${paceStatus}">${paceTxt}</div>`:''}
  <div class="h-counter-btns" style="margin-top:4px">
    <button class="h-counter-btn" onclick="incrHabit('${h.id}','${ds}',-1)" title="−1">−</button>
    <button class="h-counter-btn" onclick="incrHabit('${h.id}','${ds}',1)" title="+1" style="background:var(--gold-dim);color:var(--gold2);border-color:var(--border2)">+1</button>
  </div>
</div>`;
  } else {
    rightHTML = `<span class="h-freq-tag">${freqLbl(h.freq)}</span>`;
  }

  return `
<div class="h-item${isDone?' done-item':''}">
  <div class="h-check-ring${isDone?' done':''}" onclick="togHabitOn('${h.id}','${ds}')" title="${isDone?'Desmarcar':'Marcar como feito'}">${isDone?'✓':''}</div>
  <div class="h-item-body">
    <div class="h-item-name">${emoji?`<span>${emoji}</span>`:''}${esc(h.name)}</div>
    <div class="h-item-meta">
      <span class="h-motivational">${motivation}</span>
      ${winLbl?`<span class="h-window-tag">${winLbl}</span>`:''}
    </div>
  </div>
  ${rightHTML}
</div>`;
}

function renderHeatmap(hid) {
  hHeatmapHabit = hid;
  const h = S.habits.find(x=>x.id===hid); if(!h) return;
  const containerId = 'hm-'+hid;
  const el = document.getElementById(containerId); if(!el) return;
  const now = new Date(hHeatmapMonth);
  const year = now.getFullYear(), month = now.getMonth();
  const monthNames = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month+1, 0);
  const startOffset = (firstDay.getDay()+6)%7;
  const today2 = today();
  const dayLabels = ['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];

  let cells = dayLabels.map(d=>`<div class="hm-day-label">${d}</div>`).join('');
  for(let i=0;i<startOffset;i++) cells+=`<div class="hm-cell empty"></div>`;
  for(let day=1;day<=lastDay.getDate();day++){
    const d = new Date(year,month,day);
    const ds = d.toISOString().slice(0,10);
    const isFuture = ds > today2;
    const isTod = ds === today2;
    if(isFuture){ cells+=`<div class="hm-cell future" title="${ds}"></div>`; continue; }
    const done = isDoneOn(h, ds);
    const val = isCounter(h) ? getCounterVal(h, ds) : (done?1:0);
    let level = 0;
    if(done) {
      if(isCounter(h) && h.target) {
        const pct = val/h.target*100;
        level = pct>=100?4:pct>=50?3:pct>=25?2:1;
      } else { level = 4; }
    }
    cells+=`<div class="hm-cell level-${level}${isTod?' today-cell':''}" onclick="hmToggle('${hid}','${ds}')" title="${ds}: ${done?'✓':'✗'}">${day}</div>`;
  }

  el.innerHTML = `
<div class="heatmap-wrap">
  <div class="heatmap-header">
    <div class="heatmap-month">
      <button class="heatmap-nav" onclick="hmNav('${hid}',-1)">‹</button>
      ${monthNames[month]} ${year}
      <button class="heatmap-nav" onclick="hmNav('${hid}',1)">›</button>
    </div>
    <span style="font-size:10px;color:var(--text3)">Clique para marcar dias anteriores</span>
  </div>
  <div class="heatmap-grid">${cells}</div>
</div>`;
}

function hmToggle(hid, ds) {
  if(ds > today()) return;
  const h = S.habits.find(x=>x.id===hid); if(!h) return;
  if(isCounter(h)) {
    const cur = getCounterVal(h, ds);
    setLog(hid, ds, cur > 0 ? undefined : 1);
  } else {
    const cur = getLog(hid, ds);
    setLog(hid, ds, !cur || undefined);
  }
  renderHeatmap(hid);
  renderHabits();
}

function hmNav(hid, dir) {
  hHeatmapHabit = hid;
  hHeatmapMonth.setMonth(hHeatmapMonth.getMonth()+dir);
  renderHeatmap(hid);
}

function renderHabitReports() {
  if(!S.habits.length){
    document.getElementById('h-report-summary').innerHTML='';
    document.getElementById('h-report-list').innerHTML='<div class="empty"><i class="ti ti-chart-bar"></i>Nenhum hábito cadastrado.</div>';
    return;
  }
  const rates = S.habits.map(h=>getSuccessRate(h,30));
  const avg = Math.round(rates.reduce((a,b)=>a+b,0)/rates.length);
  const streaks = S.habits.map(h=>getStreak(h.id));
  const maxStreak = Math.max(...streaks);
  const totalDone = S.habits.reduce((acc,h)=>acc+Object.keys(S.habitLog).filter(ds=>isDoneOn(h,ds)).length,0);
  document.getElementById('h-report-summary').innerHTML=`
<div class="h-rep-card"><div class="h-rep-num">${avg}%</div><div class="h-rep-label">Sucesso 30d</div></div>
<div class="h-rep-card"><div class="h-rep-num">${maxStreak}</div><div class="h-rep-label">Maior streak</div></div>
<div class="h-rep-card"><div class="h-rep-num">${totalDone}</div><div class="h-rep-label">Total registros</div></div>`;

  const listEl = document.getElementById('h-report-list');
  listEl.innerHTML = S.habits.map(h=>{
    const r7=getSuccessRate(h,7), r30=getSuccessRate(h,30), r90=getSuccessRate(h,90);
    const st=getStreak(h.id);
    const pp = isCounter(h) && h.target ? getPeriodProgress(h) : null;
    const barColor = progColor(r30);

    const counterInfo = pp ? `
<div style="display:flex;align-items:center;gap:8px;margin-top:6px;flex-wrap:wrap">
  <div class="h-counter-bar" style="flex:1;height:6px">
    <div class="h-counter-fill" style="width:${Math.min(100,Math.round(pp.total/pp.target*100))}%;background:${progColor(Math.round(pp.total/pp.target*100))}"></div>
  </div>
  <span style="font-size:11px;font-family:var(--font-d);color:var(--text2)">${pp.total}/${pp.target} ${periodLbl(h.period)}</span>
  <span style="font-size:10px;color:${pp.total>=pp.pace?'var(--green-t)':'var(--red-t)'}">${pp.total>=pp.pace?'✓ no ritmo':'⚡ abaixo do ritmo'}</span>
</div>` : '';

    return `
<div class="h-rep-item">
  <div class="h-rep-item-header">
    <div class="h-rep-name">${h.emoji||''} ${esc(h.name)}</div>
    <div class="h-rep-rates">
      <span class="h-rep-rate">7d: <strong>${r7}%</strong></span>
      <span class="h-rep-rate">30d: <strong>${r30}%</strong></span>
      <span class="h-rep-rate">90d: <strong>${r90}%</strong></span>
    </div>
  </div>
  <div class="h-rep-bar-wrap">
    <div class="h-rep-bar"><div class="h-rep-bar-fill" style="width:${r30}%;background:${barColor}"></div></div>
    <span style="font-size:11px;color:var(--text3);font-family:var(--font-d)">${st>0?`🔥 ${st}d`:'sem streak'}</span>
  </div>
  ${counterInfo}
  <div id="hm-${h.id}" style="margin-top:.75rem"></div>
  <button class="btn btn-ghost btn-sm" style="margin-top:.5rem;font-size:11px" onclick="toggleHeatmap('${h.id}')">
    <i class="ti ti-calendar"></i> Heatmap mensal
  </button>
</div>`;
  }).join('');
}

function toggleHeatmap(hid) {
  const el = document.getElementById('hm-'+hid);
  if(!el) return;
  if(el.innerHTML.trim()) { el.innerHTML=''; return; }
  hHeatmapMonth = new Date();
  renderHeatmap(hid);
}

function periodLbl(p){return{year:'este ano',month:'este mês',week:'esta semana'}[p]||'';}

function renderHabitManage() {
  const la = document.getElementById('hl-all');
  if(!S.habits.length){la.innerHTML='<div class="empty"><i class="ti ti-plus-circle"></i>Nenhum hábito ainda. Crie um acima.</div>';return;}
  la.innerHTML = S.habits.map(h=>{
    const st = getStreak(h.id);
    const r30 = getSuccessRate(h,30);
    return `
<div class="h-item">
  <div style="width:26px;height:26px;border-radius:50%;background:var(--s2);display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:15px">${h.emoji||'<i class="ti ti-repeat" style="font-size:12px;color:var(--text2)"></i>'}</div>
  <div class="h-item-body">
    <div class="h-item-name">${esc(h.name)} ${isCounter(h)&&h.target?`<span style="font-size:11px;color:var(--text3);font-family:var(--font-d)">· Meta: ${h.target} ${periodLbl(h.period)}</span>`:''}</div>
    <div class="h-item-meta">
      <span class="h-freq-tag">${freqLbl(h.freq)}</span>
      ${h.window?`<span class="h-window-tag">${windowLbl(h.window)}</span>`:''}
      <span style="font-size:10px;color:var(--text3)">${st>0?`🔥 ${st}d streak`:''} · ${r30}% em 30d</span>
    </div>
  </div>
  <button class="btn-icon" onclick="delHabit('${h.id}')"><i class="ti ti-trash"></i></button>
</div>`;
  }).join('');
}

document.addEventListener('DOMContentLoaded',()=>{
  const sel = document.getElementById('h-type');
  if(sel) sel.addEventListener('change',()=>{
    const row = document.getElementById('h-counter-row');
    if(row) row.style.display = sel.value==='counter'?'flex':'none';
  });
});

/* ── NOTES ── */
function addNote(){
  const el=document.getElementById('ni'),txt=el.value.trim();if(!txt)return;
  const note={id:uid(),text:txt,area:document.getElementById('na').value,tags:[...stNote],created:Date.now()};
  S.notes.unshift(note);
  el.value='';stNote=[];renderNTS();sbSaveNote(note);renderNotes();badges();toast('Nota salva ✓');
}
function delNote(id){if(!confirm('Excluir nota?'))return;S.notes=S.notes.filter(x=>x.id!==id);sbDelNote(id);renderNotes();badges();}
function renderNotes(){
  const g=document.getElementById('ng');
  if(!S.notes.length){g.innerHTML='<div class="empty" style="grid-column:1/-1"><i class="ti ti-notes"></i>Nenhuma nota ainda.</div>';return;}
  g.innerHTML=S.notes.map(n=>`
<div class="note-card">
  <div class="note-header"><span class="badge ${n.area==='profissional'?'b-prof':'b-pes'}">${n.area==='profissional'?'Profissional':'Pessoal'}</span><button class="btn-icon" onclick="delNote('${n.id}')"><i class="ti ti-x"></i></button></div>
  ${n.tags&&n.tags.length?`<div style="display:flex;gap:3px;flex-wrap:wrap;margin-bottom:6px">${pills(n.tags)}</div>`:''}
  <div class="note-text">${esc(n.text)}</div>
  <div class="note-date">${new Date(n.created).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</div>
</div>`).join('');
}

/* ── REMINDERS ── */
function addRem(){
  const ri=document.getElementById('ri'),dt=document.getElementById('rdt'),txt=ri.value.trim();if(!txt)return;
  const rem={id:uid(),title:txt,dt:dt.value,created:Date.now()};
  S.reminders.unshift(rem);
  ri.value='';dt.value='';sbSaveRem(rem);renderRems();badges();schedRems();toast('Lembrete adicionado ✓');
}
function delRem(id){S.reminders=S.reminders.filter(x=>x.id!==id);sbDelRem(id);renderRems();badges();schedRems();}
function renderRems(){
  const el=document.getElementById('rl');
  if(!S.reminders.length){el.innerHTML='<div class="empty"><i class="ti ti-bell"></i>Nenhum lembrete.</div>';return;}
  const sorted=[...S.reminders].sort((a,b)=>{if(!a.dt&&!b.dt)return 0;if(!a.dt)return 1;if(!b.dt)return-1;return new Date(a.dt)-new Date(b.dt);});
  el.innerHTML=sorted.map(r=>{
    let tt='Sem data',cls='';
    if(r.dt){const d=new Date(r.dt),df=(d-Date.now())/6e4;tt=d.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});if(df<0)cls='soon';else if(df<60){cls='soon';tt+=' — em breve!';}}
    return`<div class="rem-item"><i class="ti ti-bell rem-icon"></i><div class="rem-body"><div class="rem-title">${esc(r.title)}</div><div class="rem-time ${cls}"><i class="ti ti-clock"></i>${tt}</div></div><button class="btn-icon" onclick="delRem('${r.id}')"><i class="ti ti-trash"></i></button></div>`;
  }).join('');
}

/* ── AI CHAT ── */
function ckd(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMsg();}}
async function sendMsg(){
  const inp=document.getElementById('ci'),msg=inp.value.trim();if(!msg)return;
  const key=localStorage.getItem('ap4_key');
  if(!key){toast('Configure sua chave API primeiro');go('chat');return;}
  inp.value='';inp.style.height='auto';
  const userMsg={role:'user',content:msg};
  S.chat.push(userMsg);
  sbSaveMsg(userMsg);
  renderChat();
  const lid='l'+uid();
  const mc=document.getElementById('chat-msgs');
  const ld=document.createElement('div');ld.id=lid;ld.className='chat-msg';
  ld.innerHTML='<div class="chat-av ai">✦</div><div class="chat-bubble ai thinking">Pensando...</div>';
  mc.appendChild(ld);mc.scrollTop=mc.scrollHeight;
  try{
    const r=await fetch('https://api.anthropic.com/v1/messages',{
      method:'POST',
      headers:{'Content-Type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
      body:JSON.stringify({
        model:'claude-sonnet-4-20250514',max_tokens:1000,
        system:'Você é um assistente pessoal prestativo, direto e organizado. O usuário é Coordenador Comercial de software para varejo/supermercados. Responda em português brasileiro, de forma concisa e prática. Use formatação markdown quando ajudar.',
        messages:S.chat.slice(-14)
      })
    });
    const d=await r.json();
    const reply=d.content?.[0]?.text||'Erro ao obter resposta.';
    const assistantMsg={role:'assistant',content:reply};
    S.chat.push(assistantMsg);
    sbSaveMsg(assistantMsg);
  }catch(e){
    const errMsg={role:'assistant',content:'Erro de conexão. Verifique sua chave API.'};
    S.chat.push(errMsg);
    sbSaveMsg(errMsg);
  }
  document.getElementById(lid)?.remove();
  renderChat();mc.scrollTop=mc.scrollHeight;
}
function renderChat(){
  const mc=document.getElementById('chat-msgs');
  mc.innerHTML='<div class="chat-msg"><div class="chat-av ai">✦</div><div class="chat-bubble ai">Olá! Sou seu assistente com IA. Como posso te ajudar hoje?</div></div>'+
  S.chat.slice(-40).map(m=>`
<div class="chat-msg ${m.role==='user'?'user':''}">
  <div class="chat-av ${m.role==='user'?'usr':'ai'}">${m.role==='user'?'V':'✦'}</div>
  <div class="chat-bubble ${m.role==='user'?'usr':'ai'}">${esc(m.content).replace(/\n/g,'<br>').replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>').replace(/\*(.*?)\*/g,'<em>$1</em>')}</div>
</div>`).join('');
  mc.scrollTop=mc.scrollHeight;
}

/* ── OVERVIEW ── */
function renderOV(){
  const now=new Date(),ts=new Date(now);ts.setHours(0,0,0,0);const te=new Date(now);te.setHours(23,59,59,999);
  document.getElementById('sv-t').textContent=S.tasks.filter(t=>t.status!=='concluida').length;
  document.getElementById('sv-u').textContent=S.tasks.filter(t=>t.pri==='urgente'&&t.status!=='concluida').length;
  document.getElementById('sv-r').textContent=S.reminders.filter(r=>r.dt&&new Date(r.dt)>=ts&&new Date(r.dt)<=te).length;
  document.getElementById('sv-h').textContent=S.habits.filter(h=>isDueOn(h,today())).length;
  const urg=S.tasks.filter(t=>t.pri==='urgente'&&t.status!=='concluida').slice(0,5);
  document.getElementById('ov-urg').innerHTML=urg.length?urg.map(t=>`
<div class="task-item"><input type="checkbox" class="task-check" onchange="togTask('${t.id}');renderOV()" aria-label="Concluir"><div class="task-body"><div class="task-title">${esc(t.title)}</div><div class="task-meta">${abadge(t.area)}${dueTxt(t.due)}${pills(t.tags)}</div></div></div>`).join('')
  :'<div class="empty" style="padding:.875rem"><i class="ti ti-circle-check" style="color:var(--green)"></i>Nenhuma urgente em aberto!</div>';
  const rs=[...S.reminders].filter(r=>r.dt&&new Date(r.dt)>new Date()).sort((a,b)=>new Date(a.dt)-new Date(b.dt)).slice(0,3);
  document.getElementById('ov-rem').innerHTML=rs.length?rs.map(r=>`
<div class="rem-item"><i class="ti ti-bell rem-icon"></i><div class="rem-body"><div class="rem-title">${esc(r.title)}</div><div class="rem-time"><i class="ti ti-clock"></i>${new Date(r.dt).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</div></div></div>`).join('')
  :'<div class="empty" style="padding:.875rem"><i class="ti ti-bell"></i>Nenhum lembrete próximo.</div>';
  const hd=S.habits.filter(h=>isDueOn(h,today())).slice(0,5);
  document.getElementById('ov-hab').innerHTML=hd.length?hd.map(h=>{const dn=isDoneOn(h,today());return`
<div class="habit-item"><div class="habit-ring${dn?' done':''}" onclick="togHabitOn('${h.id}','${today()}');renderOV()"></div><div class="habit-body"><div class="habit-name">${h.emoji||''} ${esc(h.name)}</div></div><span class="habit-freq">${freqLbl(h.freq)}</span></div>`;}).join('')
  :'<div class="empty" style="padding:.875rem"><i class="ti ti-repeat"></i>Nenhum hábito cadastrado.</div>';
  document.getElementById('ov-not').innerHTML=S.notes.slice(0,3).map(n=>`
<div class="note-card" style="margin-bottom:5px">
  <div class="note-header"><span class="badge ${n.area==='profissional'?'b-prof':'b-pes'}">${n.area==='profissional'?'Profissional':'Pessoal'}</span></div>
  ${n.tags&&n.tags.length?`<div style="display:flex;gap:3px;flex-wrap:wrap;margin-bottom:5px">${pills(n.tags)}</div>`:''}
  <div class="note-text">${esc(n.text.slice(0,120))}${n.text.length>120?'…':''}</div>
</div>`).join('')||'<div class="empty" style="padding:.875rem"><i class="ti ti-notes"></i>Nenhuma nota.</div>';
}

/* ── VOZ → TAREFAS ── */
let recognition = null;
let isRecording = false;
let finalTranscript = '';
let interimTranscript = '';
let extractedItems = [];

function initSpeech() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return null;
  const r = new SpeechRecognition();
  r.continuous = true;
  r.interimResults = true;
  r.lang = 'pt-BR';
  r.maxAlternatives = 1;

  r.onresult = (e) => {
    interimTranscript = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) finalTranscript += t + ' ';
      else interimTranscript += t;
    }
    const el = document.getElementById('voice-transcript');
    el.textContent = finalTranscript + interimTranscript;
    el.classList.toggle('empty', !finalTranscript && !interimTranscript);
    const hasText = !!(finalTranscript || interimTranscript);
    document.getElementById('btn-extract').style.display = hasText ? 'inline-flex' : 'none';
    document.getElementById('btn-clear-voice').style.display = hasText ? 'inline-flex' : 'none';
  };

  r.onerror = (e) => {
    if (e.error === 'not-allowed') toast('Permissão de microfone negada. Habilite nas configurações do navegador.');
    else if (e.error === 'no-speech') toast('Nenhuma fala detectada. Tente novamente.');
    stopRecording();
  };

  r.onend = () => { if (isRecording) stopRecording(); };
  return r;
}

function toggleRecording() {
  if (isRecording) stopRecording();
  else startRecording();
}

function startRecording() {
  if (!window.SpeechRecognition && !window.webkitSpeechRecognition) {
    toast('Reconhecimento de voz não suportado. Use o Chrome.');
    return;
  }
  recognition = initSpeech();
  if (!recognition) return;
  try {
    recognition.start();
    isRecording = true;
    document.getElementById('mic-btn').classList.add('recording');
    document.getElementById('mic-icon').className = 'ti ti-player-stop';
    document.getElementById('mic-status').textContent = '● Gravando... fale agora';
    document.getElementById('mic-status').classList.add('live');
    const el = document.getElementById('voice-transcript');
    el.classList.add('empty');
  } catch(e) { toast('Erro ao iniciar microfone.'); }
}

function stopRecording() {
  if (recognition) { try { recognition.stop(); } catch(e){} recognition = null; }
  isRecording = false;
  document.getElementById('mic-btn').classList.remove('recording');
  document.getElementById('mic-icon').className = 'ti ti-microphone';
  document.getElementById('mic-status').textContent = finalTranscript ? 'Gravação concluída ✓' : 'Clique para gravar';
  document.getElementById('mic-status').classList.remove('live');
}

function clearVoice() {
  stopRecording();
  finalTranscript = '';
  interimTranscript = '';
  const el = document.getElementById('voice-transcript');
  el.textContent = '';
  el.classList.add('empty');
  document.getElementById('btn-extract').style.display = 'none';
  document.getElementById('btn-clear-voice').style.display = 'none';
  document.getElementById('voice-extracted').style.display = 'none';
  document.getElementById('mic-status').textContent = 'Clique para gravar';
}

async function extractFromVoice() {
  const text = (finalTranscript + interimTranscript).trim();
  if (!text) { toast('Nenhuma transcrição para analisar.'); return; }
  const key = localStorage.getItem('ap4_key');
  if (!key) { toast('Configure sua chave API no Chat IA primeiro.'); go('chat'); return; }

  const btn = document.getElementById('btn-extract');
  btn.innerHTML = '<i class="ti ti-loader" style="animation:spin .8s linear infinite"></i> Analisando...';
  btn.disabled = true;

  try {
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 800,
        system: `Você é um extrator de tarefas e lembretes. Analise o texto e retorne APENAS um JSON válido, sem markdown, sem explicação.
Formato exato:
{
  "items": [
    {"type":"task","title":"...","area":"profissional|pessoal","priority":"urgente|normal|someday","due":"YYYY-MM-DD ou null"},
    {"type":"reminder","title":"...","datetime":"YYYY-MM-DDTHH:mm ou null","detail":"..."}
  ]
}
Regras:
- Extraia TODAS as tarefas e lembretes mencionados, mesmo implícitos.
- Se mencionar "amanhã", calcule a data a partir de hoje ${new Date().toISOString().slice(0,10)}.
- Se mencionar hora sem data, assuma hoje.
- Tarefas com "urgente", "hoje", "agora" = priority urgente.
- "Semana que vem" ou sem prazo = priority normal.
- Se não identificar nenhum item, retorne {"items":[]}.`,
        messages: [{ role: 'user', content: text }]
      })
    });

    const data = await resp.json();
    const raw = data.content?.[0]?.text || '{"items":[]}';
    const clean = raw.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);
    extractedItems = parsed.items || [];

    renderExtracted();
  } catch(e) {
    toast('Erro ao analisar. Verifique sua chave API.');
    console.error(e);
  }

  btn.innerHTML = '<i class="ti ti-sparkles"></i> Extrair tarefas e lembretes';
  btn.disabled = false;
}

function renderExtracted() {
  const container = document.getElementById('voice-extracted');
  const list = document.getElementById('extracted-list');

  if (!extractedItems.length) {
    list.innerHTML = '<div class="empty" style="padding:1rem"><i class="ti ti-mood-confused"></i>Nenhuma tarefa ou lembrete identificado. Tente reformular.</div>';
    container.style.display = 'block';
    return;
  }

  list.innerHTML = extractedItems.map((item, i) => {
    const isTask = item.type === 'task';
    const typeLabel = isTask ? 'Tarefa' : 'Lembrete';
    const typeClass = isTask ? 'task' : 'reminder';
    const icon = isTask ? 'ti-check' : 'ti-bell';
    const detail = isTask
      ? [item.area === 'profissional' ? 'Profissional' : 'Pessoal', item.priority || 'normal', item.due ? `Prazo: ${new Date(item.due+'T00:00:00').toLocaleDateString('pt-BR')}` : null].filter(Boolean).join(' · ')
      : [item.datetime ? `${new Date(item.datetime).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}` : 'Sem data/hora', item.detail || ''].filter(Boolean).join(' — ');

    return `
<div class="extracted-item">
  <input type="checkbox" class="extracted-check" id="ei${i}" checked>
  <div class="extracted-body">
    <div class="extracted-type ${typeClass}"><i class="ti ${icon}"></i> ${typeLabel}</div>
    <div class="extracted-title">${esc(item.title)}</div>
    <div class="extracted-detail">${esc(detail)}</div>
  </div>
</div>`;
  }).join('');

  container.style.display = 'block';
}

function confirmExtracted() {
  let added = 0;
  extractedItems.forEach((item, i) => {
    const cb = document.getElementById('ei' + i);
    if (!cb || !cb.checked) return;

    if (item.type === 'task') {
      const task={id:uid(),title:item.title,area:item.area||'profissional',pri:item.priority||'normal',due:item.due||'',status:'pendente',tags:[],created:Date.now()};
      S.tasks.unshift(task);
      sbSaveTask(task);
    } else {
      const rem={id:uid(),title:item.title,dt:item.datetime||'',created:Date.now()};
      S.reminders.unshift(rem);
      sbSaveRem(rem);
    }
    added++;
  });

  renderTasks();
  renderRems();
  badges();
  schedRems();

  toast(`${added} item${added !== 1 ? 's' : ''} adicionado${added !== 1 ? 's' : ''} ao JARVIS ✓`);

  setTimeout(() => {
    clearVoice();
    extractedItems = [];
  }, 400);
}

/* ── RENDER ALL ── */
function renderAll(){renderTasks();renderNotes();renderRems();renderHabits();}

/* ── VOZ NO OVERVIEW ── */
let ovRecognition = null;
let ovIsRecording = false;
let ovFinalText = '';
let ovInterimText = '';
let ovExtractedItems = [];

function ovToggleRecording() {
  if (ovIsRecording) ovStopRecording();
  else ovStartRecording();
}

function ovStartRecording() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Use o Chrome para reconhecimento de voz.'); return; }
  ovRecognition = new SR();
  ovRecognition.continuous = true;
  ovRecognition.interimResults = true;
  ovRecognition.lang = 'pt-BR';

  ovRecognition.onresult = (e) => {
    ovInterimText = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) ovFinalText += t + ' ';
      else ovInterimText += t;
    }
    const mini = document.getElementById('ov-transcript-mini');
    const full = (ovFinalText + ovInterimText).trim();
    if (full) {
      mini.textContent = full;
      mini.style.display = 'block';
      document.getElementById('ov-voice-actions').style.display = 'flex';
    }
  };

  ovRecognition.onerror = (e) => {
    if (e.error === 'not-allowed') toast('Permissão de microfone negada.');
    ovStopRecording();
  };
  ovRecognition.onend = () => { if (ovIsRecording) ovStopRecording(); };

  try {
    ovRecognition.start();
    ovIsRecording = true;
    const banner = document.getElementById('ov-voice-banner');
    banner.classList.add('recording-ov');
    document.getElementById('ov-mic-icon').className = 'ti ti-player-stop';
    document.getElementById('ov-voice-title').textContent = 'Toque para parar a gravação';
    document.getElementById('ov-voice-sub').textContent = '● Ouvindo... fale suas tarefas e lembretes';
    document.getElementById('ov-voice-sub').classList.add('live');
    document.getElementById('ov-voice-arrow').style.display = 'none';
  } catch(e) { toast('Erro ao iniciar microfone.'); }
}

function ovStopRecording() {
  if (ovRecognition) { try { ovRecognition.stop(); } catch(e){} ovRecognition = null; }
  ovIsRecording = false;
  const banner = document.getElementById('ov-voice-banner');
  banner.classList.remove('recording-ov');
  document.getElementById('ov-mic-icon').className = 'ti ti-microphone';
  document.getElementById('ov-voice-arrow').style.display = '';
  const hasText = !!(ovFinalText || ovInterimText);
  document.getElementById('ov-voice-title').textContent = hasText ? 'Gravação concluída — clique em Extrair' : 'Gravar mensagem de voz';
  document.getElementById('ov-voice-sub').textContent = hasText ? (ovFinalText + ovInterimText).trim().slice(0, 80) + '...' : 'Fale suas tarefas, lembretes e compromissos — a IA organiza tudo';
  document.getElementById('ov-voice-sub').classList.remove('live');
}

function ovClear(e) {
  e.stopPropagation();
  ovStopRecording();
  ovFinalText = ''; ovInterimText = ''; ovExtractedItems = [];
  document.getElementById('ov-transcript-mini').style.display = 'none';
  document.getElementById('ov-transcript-mini').textContent = '';
  document.getElementById('ov-voice-actions').style.display = 'none';
  document.getElementById('ov-voice-title').textContent = 'Gravar mensagem de voz';
  document.getElementById('ov-voice-sub').textContent = 'Fale suas tarefas, lembretes e compromissos — a IA organiza tudo';
  document.getElementById('ov-voice-sub').classList.remove('live');
}

async function ovExtract(e) {
  e.stopPropagation();
  const text = (ovFinalText + ovInterimText).trim();
  if (!text) { toast('Nenhuma fala gravada.'); return; }
  const key = localStorage.getItem('ap4_key');
  if (!key) { toast('Configure sua chave API no Chat IA primeiro.'); go('chat'); return; }

  const btn = e.currentTarget;
  btn.innerHTML = '<i class="ti ti-loader" style="animation:spin .8s linear infinite"></i> Analisando...';
  btn.disabled = true;

  try {
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 800,
        system: `Você é um extrator de tarefas e lembretes. Analise o texto e retorne APENAS um JSON válido, sem markdown.
Formato:
{"items":[{"type":"task","title":"...","area":"profissional|pessoal","priority":"urgente|normal|someday","due":"YYYY-MM-DD ou null"},{"type":"reminder","title":"...","datetime":"YYYY-MM-DDTHH:mm ou null","detail":"..."}]}
Regras: extraia tudo que pareça tarefa ou lembrete. "amanhã" = ${new Date(Date.now()+86400000).toISOString().slice(0,10)}. Hoje = ${new Date().toISOString().slice(0,10)}. Urgente se mencionar hoje/urgente/agora.`,
        messages: [{ role: 'user', content: text }]
      })
    });
    const data = await resp.json();
    const raw = data.content?.[0]?.text || '{"items":[]}';
    const parsed = JSON.parse(raw.replace(/```json|```/g, '').trim());
    ovExtractedItems = parsed.items || [];
    ovShowExtractedModal();
  } catch(err) {
    toast('Erro ao analisar. Verifique sua chave API.');
  }

  btn.innerHTML = '<i class="ti ti-sparkles"></i> Extrair e criar';
  btn.disabled = false;
}

function ovShowExtractedModal() {
  extractedItems = ovExtractedItems;
  finalTranscript = ovFinalText;
  interimTranscript = ovInterimText;
  const el = document.getElementById('voice-transcript');
  if (el) { el.textContent = finalTranscript + interimTranscript; el.classList.remove('empty'); }
  document.getElementById('btn-extract').style.display = 'inline-flex';
  document.getElementById('btn-clear-voice').style.display = 'inline-flex';
  renderExtracted();
  go('voice');
  setTimeout(() => ovClear({ stopPropagation: ()=>{} }), 100);
}
