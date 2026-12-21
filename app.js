// JARVIS – Web-App mit direkter Spracherkennung (Safari / iPhone)
{
const $ = id => document.getElementById(id);
const TABS = ['home','voice','firmen','websites','emails','setup','video'];
const store = {
  get(k, d){ try{ const v = localStorage.getItem('jarvis.'+k); return v==null ? d : JSON.parse(v); }catch{ return d; } },
  set(k, v){ try{ localStorage.setItem('jarvis.'+k, JSON.stringify(v)); }catch{} },
};

/* ---------- Routing ---------- */
function show(){
  let t = location.hash.slice(1);
  if (!TABS.includes(t)) t = 'home';
  for (const id of TABS) $(id).classList.toggle('on', id === t);
  for (const a of document.querySelectorAll('nav a')) a.classList.toggle('on', a.dataset.t === (t==='video' ? 'websites' : t));
  scrollTo(0,0);
}
addEventListener('hashchange', show);

const h = new Date().getHours();
$('greet').textContent = (h<5?'Gute Nacht':h<11?'Guten Morgen':h<18?'Guten Tag':'Guten Abend') + ', Luca.';

/* ---------- Config ---------- */
let cfg = store.get('cfg', {url:'', pin:''});
const configured = () => /^https:\/\/.+/.test(cfg.url) && cfg.pin;

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const status = {};
function renderSys(){
  const rows = [
    ['Claude (KI-Gehirn)', status.claude || (configured() ? 'Eingerichtet' : 'Setup nötig')],
    ['Spracherkennung', SR ? 'Aktiv' : 'Nicht unterstützt'],
    ['Vorlesen', window.speechSynthesis ? 'Aktiv' : 'Nicht unterstützt'],
    ['Gesprächsverlauf', 'Auf diesem iPhone'],
    ['Firmensuche','Folgt in Phase 4'],
    ['Website-Generator','Folgt in Phase 5'],
    ['Werbevideos', window.MediaRecorder ? 'Aktiv' : 'Nicht unterstützt'],
    ['E-Mail-Assistent','Folgt in Phase 6']];
  $('sys').innerHTML = rows.map(([n,s]) => `<div class="sys"><span>${n}</span><span class="badge ${/^(Aktiv|Verbunden|Eingerichtet|Auf)/.test(s)?'ok':''}">${s}</span></div>`).join('');
}

/* ---------- Orb ---------- */
const orb = $('orb'), bars = [...$('bars').children];
let barTimer = null;
const LABEL = {idle:'Tippe auf den Kreis und sprich', listening:'Ich höre zu …', thinking:'Ich denke nach …', speaking:'Ich antworte …'};
function setState(s, label){
  orb.dataset.s = s;
  $('state').textContent = label || LABEL[s];
  clearInterval(barTimer);
  if (s==='listening'||s==='speaking') barTimer = setInterval(()=>bars.forEach((b,i)=>{const c=1-Math.abs(i-4)/9;b.style.transform=`scaleY(${.25+Math.random()*.75*c})`}),140);
  else bars.forEach(b=>b.style.transform='scaleY(.15)');
}

/* ---------- History ---------- */
let history = store.get('history', []);
function bubble(m){
  const d = document.createElement('div');
  d.className = 'msg ' + m.r;
  d.textContent = m.t;
  $('chat').append(d);
}
function renderChat(){ $('chat').innerHTML=''; history.forEach(bubble); }
function remember(m){ history.push(m); history = history.slice(-60); store.set('history', history); bubble(m); }

/* ---------- Speaking ---------- */
let voice = null;
function pickVoice(){
  const v = (speechSynthesis.getVoices?.() || []).filter(v => /^de/i.test(v.lang));
  voice = v.find(v=>/premium|erweitert|enhanced/i.test(v.name)) || v.find(v=>/anna|helena|markus|petra|yannick/i.test(v.name)) || v[0] || null;
}
if (window.speechSynthesis){ pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function speak(text){
  return new Promise(res => {
    if (!window.speechSynthesis) return res();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'de-DE'; if (voice) u.voice = voice; u.rate = 1.02;
    u.onstart = () => setState('speaking');
    u.onend = u.onerror = () => res();
    speechSynthesis.speak(u);
  });
}

/* ---------- Claude ---------- */
let ctrl = null;
async function askClaude(){
  const msgs = history.slice(-10).map(m=>({role:m.r==='u'?'user':'assistant', content:m.t}));
  ctrl = new AbortController();
  const timer = setTimeout(()=>ctrl.abort(), 60000);
  try{
    const r = await fetch(cfg.url, {method:'POST', signal:ctrl.signal, headers:{'Content-Type':'application/json','x-jarvis-pin':cfg.pin}, body:JSON.stringify({messages:msgs})});
    const j = await r.json().catch(()=>({}));
    if (r.status===401) throw new Error('Der PIN stimmt nicht. Bitte prüfe ihn im Setup.');
    if (!r.ok || !j.text) throw new Error('Ich erreiche Claude gerade nicht. Prüfe das Setup oder dein Guthaben.');
    status.claude = 'Verbunden';
    return j.text;
  } catch(e){
    if (e.name==='AbortError') throw new Error(convo ? 'Das hat zu lange gedauert.' : 'Abgebrochen.');
    if (e instanceof TypeError) throw new Error('Keine Verbindung zum Backend. Prüfe die Adresse im Setup.');
    throw e;
  } finally { clearTimeout(timer); ctrl = null; }
}

/* ---------- Conversation loop ---------- */
let convo = false, rec = null;
function listen(){
  if (!convo) return;
  rec = new SR();
  rec.lang = 'de-DE'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
  let final = '', interim = '';
  rec.onstart = () => { setState('listening'); $('heard').textContent=''; };
  rec.onresult = e => {
    interim = '';
    for (let i=e.resultIndex;i<e.results.length;i++){
      const t = e.results[i][0].transcript;
      e.results[i].isFinal ? final += t : interim += t;
    }
    $('heard').textContent = (final + interim).trim();
  };
  rec.onerror = e => {
    if (e.error==='not-allowed' || e.error==='service-not-allowed'){
      stop('Mikrofon nicht erlaubt. Erlaube es in Safari und tippe erneut.');
    }
  };
  rec.onend = async () => {
    rec = null;
    if (!convo) return;
    const text = (final || interim).trim();
    if (!text){ stop(); return; }
    $('heard').textContent = '';
    remember({r:'u', t:text, ts:Date.now()});
    setState('thinking');
    let answer;
    try { answer = await askClaude(); remember({r:'a', t:answer, ts:Date.now()}); }
    catch(e){ answer = e.message; }
    renderSys();
    if (!convo) return;
    await speak(answer);
    if (convo) listen(); else setState('idle');
  };
  try { rec.start(); } catch { stop(); }
}
function start(){
  if (!SR){ setState('idle','Spracherkennung wird hier nicht unterstützt. Öffne JARVIS in Safari.'); return; }
  if (!configured()){ location.hash='setup'; return; }
  // iOS: Sprachausgabe innerhalb des Tippens freischalten
  try{ speechSynthesis.speak(new SpeechSynthesisUtterance('')); }catch{}
  convo = true; listen();
}
function stop(msg){
  convo = false;
  try{ rec?.abort(); }catch{}
  rec = null; ctrl?.abort();
  try{ speechSynthesis.cancel(); }catch{}
  setState('idle', msg);
}

/* ---------- Events ---------- */
$('orbBtn').addEventListener('click', () => convo ? stop() : start());
$('logT').addEventListener('click', e => {
  const on = $('chat').hidden; $('chat').hidden = !on;
  e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.textContent = on ? 'Verlauf ausblenden' : 'Verlauf zeigen';
});
let armed = false;
$('clearB').addEventListener('click', e => {
  if (!armed){ armed = true; e.currentTarget.textContent='Wirklich löschen?'; setTimeout(()=>{armed=false;$('clearB').textContent='Verlauf löschen'},4000); return; }
  armed = false; $('clearB').textContent='Verlauf löschen';
  history = []; store.set('history', history); renderChat();
});
$('urlI').value = cfg.url; $('pinI').value = cfg.pin;
$('saveB').addEventListener('click', async () => {
  cfg = {url: $('urlI').value.trim(), pin: $('pinI').value.trim()};
  store.set('cfg', cfg);
  if (!configured()){ $('setupMsg').textContent = 'Bitte Adresse (https://…) und PIN eintragen.'; return; }
  $('setupMsg').textContent = 'Teste Verbindung …';
  const saved = history; history = [{r:'u', t:'Sag nur: Verbindung steht.'}];
  try{ const t = await askClaude(); $('setupMsg').textContent = 'Verbunden ✓ JARVIS sagt: ' + t; }
  catch(e){ $('setupMsg').textContent = e.message; }
  history = saved; renderSys();
});
$('fq').addEventListener('keydown', e => { if (e.key==='Enter') e.target.blur(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && convo) stop(); });

renderSys(); renderChat(); show();
if (!configured() && !location.hash) location.hash = 'setup';
}
