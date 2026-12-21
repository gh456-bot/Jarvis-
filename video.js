// JARVIS – Werbevideo-Generator (Canvas + MediaRecorder, läuft direkt in Safari)
{
const $ = id => document.getElementById(id);
const W = 1080, H = 1920, DUR = 15, FPS = 30;

/* ---------- Stile ---------- */
const THEMES = {
  pizza:  {name:'Pizzeria / Italienisch', bg:['#d84a3e','#b3261e','#7d1610'], ink:'#fff8ec', soft:'rgba(255,248,236,.75)', pill:'#fff8ec', pillInk:'#b3261e', acc:'#2e6b3a', serif:true, stripes:['#2e6b3a','#fff8ec','#d84a3e'], icon:'pizza', offer:'Unsere Klassiker', cta:'Jetzt bestellen'},
  grill:  {name:'Grill / Imbiss', bg:['#2a1a12','#17100c','#0b0706'], ink:'#fff3e6', soft:'rgba(255,243,230,.7)', pill:'#ff8a2a', pillInk:'#1a0f08', acc:'#ff8a2a', serif:false, icon:'flame', offer:'Frisch vom Grill', cta:'Vorbeikommen & genießen'},
  cafe:   {name:'Café / Bäckerei', bg:['#f4e7d6','#e8d3b8','#c9a57f'], ink:'#3b2516', soft:'rgba(59,37,22,.7)', pill:'#3b2516', pillInk:'#f4e7d6', acc:'#a0603a', serif:true, icon:'cup', offer:'Bei uns gibt’s', cta:'Wir freuen uns auf Sie'},
  asia:   {name:'Asiatisch / Sushi', bg:['#1b1b1f','#111114','#050506'], ink:'#f7f3ea', soft:'rgba(247,243,234,.7)', pill:'#d7263d', pillInk:'#fff', acc:'#d7263d', serif:false, icon:'bowl', offer:'Unsere Spezialitäten', cta:'Jetzt reservieren'},
  service:{name:'Dienstleistung / Handwerk', bg:['#123a6b','#0b2547','#06152b'], ink:'#f2f7ff', soft:'rgba(242,247,255,.72)', pill:'#ffc53d', pillInk:'#0b2547', acc:'#ffc53d', serif:false, icon:'star', offer:'Unsere Leistungen', cta:'Jetzt Termin vereinbaren'},
  jarvis: {name:'Modern / Neutral', bg:['#0a1a33','#050d1c','#020409'], ink:'#e8f7ff', soft:'rgba(232,247,255,.7)', pill:'#00e5ff', pillInk:'#03060f', acc:'#00e5ff', serif:false, icon:'star', offer:'Unser Angebot', cta:'Besuchen Sie uns'},
};

/* ---------- Helfer ---------- */
const clamp = (x,a=0,b=1) => Math.max(a, Math.min(b, x));
const ease = t => 1 - Math.pow(1 - clamp(t), 3);
const lines = s => (s||'').split('\n').map(x=>x.trim()).filter(Boolean);
function splitPair(l){ const m = l.split(/\s*[|]\s*|\s+[–-]\s+(?=[\d.,]+\s*€?$)/); return m.length>1 ? [m[0], m.slice(1).join(' ')] : [l, '']; }
function font(th, size, weight=700, italic){ return `${italic?'italic ':''}${weight} ${size}px ${th.serif ? 'Georgia, "Times New Roman", serif' : 'Inter, -apple-system, system-ui, sans-serif'}`; }
function rrect(c,x,y,w,h,r){ c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }
function wrap(c, text, maxW){
  const out = []; let cur = '';
  for (const w of text.split(/\s+/)){ const t = cur ? cur+' '+w : w; if (c.measureText(t).width > maxW && cur){ out.push(cur); cur = w; } else cur = t; }
  if (cur) out.push(cur); return out;
}
function fit(c, th, text, size, maxW, weight, italic){ // Schrift verkleinern bis es passt (max. 2 Zeilen)
  for (let s=size; s>40; s-=4){ c.font = font(th,s,weight,italic); const l = wrap(c,text,maxW); if (l.length<=2) return {size:s, lines:l}; }
  c.font = font(th,40,weight,italic); return {size:40, lines:wrap(c,text,maxW).slice(0,3)};
}

/* ---------- Icons ---------- */
function icon(c, kind, th, t){
  c.save(); c.rotate(Math.sin(t*1.2)*0.05);
  if (kind==='pizza'){
    c.fillStyle='#e9b86a'; c.beginPath(); c.arc(0,0,210,0,7); c.fill();
    c.fillStyle='#d4482f'; c.beginPath(); c.arc(0,0,178,0,7); c.fill();
    c.strokeStyle='rgba(233,184,106,.7)'; c.lineWidth=4; for(let i=0;i<6;i++){ c.beginPath(); c.moveTo(0,0); c.lineTo(Math.cos(i*Math.PI/3)*178, Math.sin(i*Math.PI/3)*178); c.stroke(); }
    c.fillStyle='#fff6e0'; for (const [x,y,r] of [[-60,-50,34],[55,-25,30],[-20,40,36],[-95,35,26],[85,60,26]]){ c.beginPath(); c.arc(x,y,r,0,7); c.fill(); }
    c.fillStyle='#2e7d32'; for (const [x,y] of [[10,-80],[-40,0],[30,70],[110,10]]){ c.beginPath(); c.ellipse(x,y,14,8,.6,0,7); c.fill(); }
  } else if (kind==='flame'){
    for (const [s,col] of [[1,'#ff5a1f'],[.7,'#ff9a2a'],[.4,'#ffd84a']]){
      c.fillStyle=col; c.beginPath(); const f = 1+Math.sin(t*9*s)*0.04;
      c.moveTo(0,190*s); c.bezierCurveTo(-170*s,150*s,-150*s,-20*s,-40*s,-120*s*f); c.bezierCurveTo(-30*s,-40*s,10*s,-60*s,0,-210*s*f);
      c.bezierCurveTo(110*s,-110*s,180*s,60*s,0,190*s); c.fill();
    }
  } else if (kind==='cup'){
    c.strokeStyle=th.ink; c.fillStyle=th.ink; c.lineWidth=18; c.lineCap='round';
    rrect(c,-150,-40,240,200,50); c.fill();
    c.beginPath(); c.arc(110,50,55,-1.3,1.3); c.stroke();
    c.fillStyle=th.acc; c.fillRect(-190,175,320,22);
    c.strokeStyle=th.acc; c.lineWidth=12; for (const x of [-90,-30,30]){ c.beginPath(); for(let i=0;i<=20;i++){ const y=-80-i*6; c.lineTo(x+Math.sin(i/3+t*4)*12, y); } c.globalAlpha=.6; c.stroke(); c.globalAlpha=1; }
  } else if (kind==='bowl'){
    c.fillStyle=th.acc; c.beginPath(); c.arc(0,20,200,0,Math.PI); c.closePath(); c.fill();
    c.fillStyle=th.ink; c.fillRect(-230,0,460,26);
    c.strokeStyle=th.ink; c.lineWidth=14; c.lineCap='round';
    c.beginPath(); c.moveTo(40,-10); c.lineTo(200,-210); c.moveTo(90,-10); c.lineTo(240,-180); c.stroke();
  } else {
    c.fillStyle=th.acc; c.beginPath(); for (let i=0;i<10;i++){ const r = i%2?90:210, a = i*Math.PI/5 - Math.PI/2; c.lineTo(Math.cos(a)*r, Math.sin(a)*r); } c.closePath(); c.fill();
  }
  c.restore();
}

/* ---------- Szenen ---------- */
function frame(c, d, t){
  const th = THEMES[d.theme] || THEMES.jarvis;
  // Hintergrund
  const g = c.createRadialGradient(W/2, H*.3, 80, W/2, H*.5, H*.85);
  g.addColorStop(0, th.bg[0]); g.addColorStop(.55, th.bg[1]); g.addColorStop(1, th.bg[2]);
  c.fillStyle = g; c.fillRect(0,0,W,H);
  // langsam wandernde Lichtpunkte
  c.fillStyle = th.soft; c.globalAlpha = .08;
  for (let i=0;i<14;i++){ const x = (i*173 + t*18*(1+i%3)) % W, y = (i*311 + t*30) % H; c.beginPath(); c.arc(x, H-y, 10+i%4*6, 0, 7); c.fill(); }
  c.globalAlpha = 1;
  if (th.stripes){ const sw = W/3; th.stripes.forEach((col,i)=>{ c.fillStyle=col; c.fillRect(i*sw,0,sw+1,14); c.fillRect(i*sw,H-14,sw+1,14); }); }

  const items = lines(d.offer).slice(0,5).map(splitPair);
  const hours = lines(d.hours).slice(0,3).map(splitPair);
  // Szenen-Zeiten (Angebot/Öffnungszeiten entfallen, wenn leer)
  const sc = [['intro',3.5]]; if (items.length) sc.push(['offer',4]); if (hours.length) sc.push(['hours',3.5]); sc.push(['cta',0]);
  const fixed = sc.reduce((s,x)=>s+x[1],0); sc[sc.length-1][1] = DUR - fixed;
  let s0 = 0, cur = sc[0], lt = 0;
  for (const x of sc){ if (t < s0 + x[1] || x===sc[sc.length-1]){ cur = x; lt = t - s0; break; } s0 += x[1]; }
  const len = cur[1], out = cur===sc[sc.length-1] ? 1 : clamp((len - lt)/0.45);
  c.save(); c.globalAlpha = out; c.translate(0, (1-out)*-60);
  const cx = W/2;
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';

  if (cur[0]!=='intro') c.translate(0, 170); // Inhalte mittig
  if (cur[0]==='intro'){
    const a = ease(lt/0.9);
    c.save(); c.translate(cx, 720); c.scale(.4+.6*a, .4+.6*a); c.globalAlpha = out*a; icon(c, th.icon, th, t); c.restore();
    const b = ease((lt-.5)/0.8);
    c.globalAlpha = out*b; c.fillStyle = th.soft; c.font = font({serif:false}, 34, 600);
    if (d.place){ c.save(); c.letterSpacing = '8px'; c.fillText(d.place.toUpperCase(), cx, 1130 + (1-b)*40); c.restore(); }
    const f = fit(c, th, d.name || 'Firmenname', 120, 900, 700, th.serif);
    c.fillStyle = th.ink; c.font = font(th, f.size, 700, th.serif);
    f.lines.forEach((l,i)=>c.fillText(l, cx, 1260 + i*f.size*1.1 + (1-b)*60));
  }
  else if (cur[0]==='offer'){
    const a = ease(lt/0.6);
    c.globalAlpha = out*a; c.fillStyle = th.ink; c.font = font(th, 84, 700, th.serif);
    c.fillText(d.offerTitle || th.offer, cx, 560 + (1-a)*40);
    items.forEach(([n,p],i)=>{
      const b = ease((lt - .4 - i*.35)/.6); if (b<=0) return;
      const y = 760 + i*150, x0 = 150, x1 = W-150;
      c.globalAlpha = out*b; c.save(); c.translate((1-b)*-80, 0);
      c.textAlign = 'left'; c.fillStyle = th.ink; c.font = font(th, 60, 700, th.serif);
      let name = n; while (c.measureText(name).width > (p ? 560 : 780) && name.length>4) name = name.slice(0,-2)+'…';
      c.fillText(name, x0, y);
      const nw = c.measureText(name).width;
      if (p){
        c.textAlign = 'right'; c.font = font({serif:false}, 54, 700); c.fillStyle = th.acc==th.bg[0] ? th.ink : (th.stripes ? th.ink : th.acc);
        c.fillText(p, x1, y); const pw = c.measureText(p).width;
        c.strokeStyle = th.soft; c.lineWidth = 3; c.setLineDash([4,10]); c.beginPath(); c.moveTo(x0+nw+24, y-14); c.lineTo(x1-pw-24, y-14); c.stroke(); c.setLineDash([]);
      }
      c.restore();
    });
  }
  else if (cur[0]==='hours'){
    const a = ease(lt/0.6);
    c.globalAlpha = out*a; c.fillStyle = th.ink; c.font = font(th, 84, 700, th.serif);
    c.fillText(d.hoursTitle || 'Für Sie geöffnet', cx, 560 + (1-a)*40);
    hours.forEach(([day,time],i)=>{
      const b = ease((lt - .35 - i*.3)/.6); if (b<=0) return;
      const y = 680 + i*260;
      c.globalAlpha = out*b; c.save(); c.translate(cx, y + 110); c.scale(.85+.15*b, .85+.15*b);
      c.fillStyle = th.pill; rrect(c, -420, -110, 840, 220, 40); c.fill();
      c.fillStyle = th.pillInk; c.font = font(th, time ? 76 : 64, 700, th.serif);
      c.fillText(time || day, 0, time ? 0 : 22);
      if (time){ c.font = font({serif:false}, 40, 500); c.globalAlpha = out*b*.75; c.fillText(day, 0, 66); }
      c.restore();
    });
  }
  else {
    const a = ease(lt/0.6);
    c.globalAlpha = a; c.fillStyle = th.soft; c.font = font({serif:false}, 34, 600);
    if (d.ctaKicker){ c.save(); c.letterSpacing = '8px'; c.fillText(d.ctaKicker.toUpperCase(), cx, 560); c.restore(); }
    const f = fit(c, th, d.cta || th.cta, 110, 880, 700, th.serif);
    c.fillStyle = th.ink; c.font = font(th, f.size, 700, th.serif);
    f.lines.forEach((l,i)=>c.fillText(l, cx, 700 + i*f.size*1.08 + (1-a)*50));
    let y = 700 + f.lines.length*f.size*1.08 + 60;
    if (d.phone){
      const b = ease((lt-.4)/.6), pulse = 1 + Math.sin(Math.max(0,lt-1)*4)*0.025;
      c.save(); c.globalAlpha = b; c.translate(cx, y+95); c.scale(pulse*(.8+.2*b), pulse*(.8+.2*b));
      c.font = font({serif:false}, 84, 800); const pw = Math.min(900, c.measureText(d.phone).width + 120);
      c.fillStyle = th.pill; rrect(c, -pw/2, -95, pw, 190, 36); c.fill();
      c.fillStyle = th.pillInk; c.fillText(d.phone, 0, 30); c.restore();
      y += 270;
    }
    const b = ease((lt-.8)/.6); c.globalAlpha = b; c.fillStyle = th.soft; c.font = font({serif:false}, 46, 500);
    lines(d.address).slice(0,3).forEach((l,i)=>c.fillText(l, cx, y+40+i*62));
  }
  c.restore();
  // Entwurf-Kennzeichnung
  c.globalAlpha = .55; c.fillStyle = th.soft; c.font = font({serif:false}, 26, 600); c.textAlign = 'right';
  c.fillText('ENTWURF', W-40, H-44); c.globalAlpha = 1;
}

/* ---------- UI ---------- */
const store = {
  get(k, d){ try{ const v = localStorage.getItem('jarvis.'+k); return v==null ? d : JSON.parse(v); }catch{ return d; } },
  set(k, v){ try{ localStorage.setItem('jarvis.'+k, JSON.stringify(v)); }catch{} },
};
const FIELDS = ['name','place','theme','offerTitle','offer','hours','ctaKicker','cta','phone','address'];
const sel = $('v_theme');
sel.innerHTML = Object.entries(THEMES).map(([k,v])=>`<option value="${k}">${v.name}</option>`).join('');
const read = () => Object.fromEntries(FIELDS.map(f=>[f, $('v_'+f).value.trim()]));
function fill(d){ for (const f of FIELDS) if (d[f]!=null) $('v_'+f).value = d[f]; }

const cv = $('vCanvas'), ctx = cv.getContext('2d');
let raf = 0, t0 = 0, busy = false;
function draw(t){ ctx.setTransform(1,0,0,1,0,0); frame(ctx, read(), t); }
function play(onEnd){
  cancelAnimationFrame(raf); t0 = performance.now();
  const loop = now => { const t = (now - t0)/1000; draw(Math.min(t, DUR)); $('vBar').style.width = (100*Math.min(t,DUR)/DUR)+'%';
    if (t < DUR) raf = requestAnimationFrame(loop); else onEnd?.(); };
  raf = requestAnimationFrame(loop);
}
function msg(t){ $('vMsg').textContent = t; }

function pickType(){
  if (!window.MediaRecorder || !cv.captureStream) return null;
  for (const m of ['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm'])
    if (MediaRecorder.isTypeSupported?.(m)) return m;
  return '';
}
let lastBlob = null, lastName = 'werbevideo.mp4';
async function record(){
  if (busy) return;
  const d = read(); if (!d.name){ msg('Bitte zuerst den Firmennamen eintragen.'); $('v_name').focus(); return; }
  const type = pickType();
  if (type===null){ msg('Dieser Browser kann keine Videos aufnehmen. Bitte Safari ab iOS 14.3 verwenden.'); return; }
  busy = true; $('vRec').disabled = true; msg('Video wird erstellt … bitte Bildschirm anlassen (15 Sek.).');
  await document.fonts?.ready;
  const stream = cv.captureStream(FPS);
  const rec = new MediaRecorder(stream, type ? {mimeType:type, videoBitsPerSecond:8e6} : {videoBitsPerSecond:8e6});
  const chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec.onstop = () => {
    stream.getTracks().forEach(tr=>tr.stop());
    const mt = rec.mimeType || type || 'video/mp4';
    lastBlob = new Blob(chunks, {type: mt});
    lastName = (d.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'werbevideo') + '-werbevideo.' + (/webm/.test(mt) ? 'webm' : 'mp4');
    const v = $('vOut'); if (v.src) URL.revokeObjectURL(v.src);
    v.src = URL.createObjectURL(lastBlob); $('vResult').hidden = false;
    busy = false; $('vRec').disabled = false;
    msg(`Fertig: ${(lastBlob.size/1e6).toFixed(1)} MB. Nur ein Entwurf, nichts wurde veröffentlicht.`);
    saveDraft(d);
  };
  draw(0); rec.start(500);
  play(() => setTimeout(() => rec.state!=='inactive' && rec.stop(), 150));
}
async function share(){
  if (!lastBlob) return;
  const file = new File([lastBlob], lastName, {type: lastBlob.type});
  if (navigator.canShare?.({files:[file]})){
    try { await navigator.share({files:[file]}); } catch(e){ if (e.name!=='AbortError') msg('Teilen nicht möglich: '+e.message); }
  } else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(lastBlob); a.download = lastName; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
  }
}

/* ---------- Gespeicherte Entwürfe ---------- */
let drafts = store.get('videos', []);
function saveDraft(d){
  drafts = [{...d, ts:Date.now()}, ...drafts.filter(x=>x.name!==d.name)].slice(0,30);
  store.set('videos', drafts); renderDrafts();
}
function renderDrafts(){
  const box = $('vDrafts'); box.innerHTML = '';
  $('vDraftsCard').hidden = !drafts.length;
  drafts.forEach((d,i)=>{
    const row = document.createElement('div'); row.className = 'sys';
    const b = document.createElement('button'); b.style.textAlign='left'; b.textContent = d.name + (d.place ? ' · '+d.place : '');
    b.onclick = () => { fill(d); draw(3.6); scrollTo({top:0, behavior:'smooth'}); msg('Entwurf geladen.'); };
    const x = document.createElement('button'); x.className='chip'; x.textContent='Entfernen'; x.style.minHeight='32px';
    x.onclick = () => { drafts.splice(i,1); store.set('videos', drafts); renderDrafts(); };
    row.append(b, x); box.append(row);
  });
}

/* ---------- Recherche über Jarvis (Claude-Backend) ---------- */
async function research(){
  const cfg = store.get('cfg', {});
  const q = [$('v_name').value.trim(), $('v_place').value.trim()].filter(Boolean).join(', ');
  if (!q){ msg('Trage zuerst Firmenname und Ort ein.'); return; }
  if (!/^https:\/\//.test(cfg.url||'') || !cfg.pin){ msg('Für die Recherche bitte zuerst das Setup erledigen.'); return; }
  msg('Jarvis recherchiert öffentliche Angaben …'); $('vAsk').disabled = true;
  try{
    const r = await fetch(cfg.url, {method:'POST', headers:{'Content-Type':'application/json','x-jarvis-pin':cfg.pin}, body:JSON.stringify({task:'firma', query:q, messages:[{role:'user', content:q}]})});
    const j = await r.json().catch(()=>({}));
    if (!r.ok) throw new Error(r.status===401 ? 'Der PIN stimmt nicht.' : 'Jarvis ist gerade nicht erreichbar.');
    const data = j.data || JSON.parse((j.text||'').match(/\{[\s\S]*\}/)?.[0] || 'null');
    if (!data || !data.found) throw new Error('Keine verlässlichen öffentlichen Angaben gefunden. Bitte selbst eintragen.');
    const set = (f,v) => { if (v) $('v_'+f).value = Array.isArray(v) ? v.join('\n') : String(v); };
    set('name', data.name); set('offer', data.offer); set('hours', data.hours); set('phone', data.phone); set('address', data.address);
    if (data.category && THEMES[data.category]) sel.value = data.category;
    draw(3.6);
    msg('Angaben übernommen' + (data.source ? ' (Quelle: '+data.source+')' : '') + '. Bitte kurz prüfen, bevor du das Video erstellst.');
  } catch(e){ msg(e.message); }
  finally{ $('vAsk').disabled = false; }
}

/* ---------- Events ---------- */
$('vPlay').addEventListener('click', () => play());
$('vRec').addEventListener('click', record);
$('vShare').addEventListener('click', share);
$('vAsk').addEventListener('click', research);
$('vForm').addEventListener('input', () => { if (!busy){ cancelAnimationFrame(raf); draw(+($('vScene').value)); } });
$('vScene').addEventListener('input', e => { if (!busy){ cancelAnimationFrame(raf); draw(+e.target.value); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && busy) msg('Aufnahme unterbrochen? Bitte JARVIS im Vordergrund lassen und neu starten.'); });

if (!drafts.length) fill({theme:'jarvis'}); else fill(drafts[0]);
renderDrafts();
(document.fonts?.ready || Promise.resolve()).then(()=>draw(1.5));
window.JarvisVideo = {frame, THEMES, W, H, DUR};
}
