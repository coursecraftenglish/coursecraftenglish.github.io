/* Personal practice pages (Teacher Omar). One personal link = the child's HOME (list of practice sets, newest first).
   Each set = one analysed recording (sets/<id>.json), opened at #set=<id>. Word cards come from the shared library (ra/_lib/words/<key>/),
   incl. WORD PARTS (card.json "parts": chunks, sound spellings, stress, tip, part clips).
   Dec 15, 2026 (Omar, v6): each practice word also gets its BOOK SENTENCE (D.sentences: text, words, hl = red target letters,
   audio = model from the narration or the narrator's TTS, evidence = the child's own whole-sentence clip; the Words-section
   "In my reading" plays that same whole-sentence clip). Word parts: the word-parts breakdown is shown ONLY when EVERY part has its own verified sound
   (parts.version>=2 and every chunk v:1). If ANY part is unverified there is NO breakdown: the card shows the whole word
   as one sound (clip.mp3) + the slow turtle whole word. A part button never plays the whole word; no unclickable parts. Every practice word has an "In my reading" clip cut from the child's own
   recording (set json "evidence"), and the sentence can have the child's attempt (sentence.evidence).
   Say it = the read-along / phonics-site engine (Whisper tiny.en on the phone; no audio ever leaves the phone).
   Dec 22, 2026 (v9): an unscored sentence recording (no check, or the scorer is off) never praises: neutral "Here is your reading..." message.
   Dec 22, 2026 (v8): Read the sentences earns stars too (all green ★★★, one pink word ★★, a few ★), shown under the sentence and on each numbered chip, counted in the set's stars.
  Stars live only in this phone's localStorage: per set, and a word with ★★★ in any set counts as mastered everywhere. */
(async function(){
'use strict';
const $=id=>document.getElementById(id);
const ENGINE_BASE=location.origin+'/ph/miaomiao-wb1-k7c2/';   // shared speech model (same files and phone cache as her phonics site)
let H;
try{H=await (await fetch('sets.json?t='+Date.now(),{cache:'no-store'})).json()}catch(e){document.body.insertAdjacentHTML('afterbegin','<p style="padding:20px">Please check the internet and open the page again.</p>');return}
const LIB=H.lib, first=H.student;
document.querySelectorAll('.back,.backb').forEach(a=>a.textContent='← '+first+'’s home');{const d=document.getElementById('shdl');if(d)d.setAttribute('download',first.replace(/\s+/g,'-')+'-stars.png')}
const SETS=H.sets.slice().sort((a,b)=>b.date<a.date?-1:b.date>a.date?1:0);   // newest first
const K='pp-'+location.pathname.replace(/[^a-z0-9]/gi,'').slice(-24);
let D=null, SID=null;            // the open set
const SETCACHE={};
function loadSet(id){const s=SETS.find(x=>x.id===id);if(!s)return Promise.reject(new Error('noset'));
  if(!SETCACHE[id])SETCACHE[id]=fetch(s.file+'?t='+Date.now(),{cache:'no-store'}).then(r=>{if(!r.ok)throw 0;return r.json()}).catch(e=>{delete SETCACHE[id];throw e});
  return SETCACHE[id]}

/* ---------- storage (try/catch: private mode, full storage) ---------- */
function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lsSet(k,v){try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v);return true}catch(e){return false}}
let P;try{P=JSON.parse(lsGet(K)||'{}')||{}}catch(e){P={}}
if(!P.v){   // v1 (one page): best stars P.b, mastered dates P.d, sentence P.sent -> the first set (Dec 10 recording)
  const first0=SETS.length?SETS[SETS.length-1].id:'x';const o={v:2,s:{},m:{}};
  if(P.b&&Object.keys(P.b).length){o.s[first0]={b:P.b,sent:P.sent||{}};Object.keys(P.b).forEach(k=>{if(P.b[k]>=3)o.m[k]=(P.d&&P.d[k])||Date.now()})}
  P=o;save(true)}
P.s=P.s||{};P.m=P.m||{};
function save(quiet){if(!lsSet(K,JSON.stringify(P))&&!quiet)toast('Stars could not be saved on this phone (storage is full or private mode).',3500)}
function S_(id){id=id||SID;if(!P.s[id])P.s[id]={b:{},sent:{}};P.s[id].b=P.s[id].b||{};P.s[id].sent=P.s[id].sent||{};return P.s[id]}
const mastered=k=>!!P.m[k];
const bestIn=(id,k)=>mastered(k)?3:((P.s[id]&&P.s[id].b&&P.s[id].b[k])||0);
const best=k=>bestIn(SID,k);

/* ---------- library cards ---------- */
const CARD={},SAYS={};
function card(k){if(!CARD[k])CARD[k]=fetch(LIB+k+'/card.json').then(r=>{if(!r.ok)throw 0;return r.json()}).catch(e=>{delete CARD[k];throw e});return CARD[k]}
function sayItem(k){if(D&&D.nosay&&D.nosay.indexOf(k)>=0)return Promise.resolve(null);   // no Say it calibration yet: don't fetch (no 404)
  if(!SAYS[k])SAYS[k]=fetch(LIB+k+'/say.json').then(r=>r.ok?r.json():null).catch(()=>null);return SAYS[k]}
const pic=k=>LIB+k+'/picture.jpg', clip=k=>LIB+k+'/clip.mp3';
const label=k=>k.split('__')[0].replace(/_/g,' ');
const fmtDate=d=>new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});
function sentList(d){const L=(d.sentences||[]).slice();if(d.sentence&&!L.some(x=>x.text===d.sentence.text))L.push(d.sentence);return L.filter(x=>x.check&&x.check.ids)}
const sentId=x=>x.text;
const sentBest=(id,x)=>{const st=P.s[id];return (st&&st.sent&&st.sent.b&&st.sent.b[sentId(x)])||0};
function sentStarsN(red){const n=red.filter(Boolean).length,L=red.length;return n===0?3:n===1?2:(n<=Math.max(2,Math.round(L*0.25))?1:0)}   // Dec 22 (Omar): stars for Read the sentences: all green = ★★★, one pink word = ★★, a few = ★
function setKeys(d){return d.words.concat(d.sound?d.sound.words:[]).filter((k,i,a)=>a.indexOf(k)===i)}

/* ---------- views ---------- */
const vHome=$('home'),vSet=$('set');
function route(){
  const m=/(?:^|[#&])set=([\w-]+)/.exec(location.hash);
  closeCard(true);$('share').hidden=true;
  if(m&&SETS.some(s=>s.id===m[1]))openSet(m[1]);else showHome()}
window.addEventListener('hashchange',route);
function showHome(){SID=null;D=null;vSet.hidden=true;vHome.hidden=false;
  document.title=first+'’s Practice Pages';$('htitle').textContent=first+'’s Practice Pages';drawHome();window.scrollTo(0,0)}
async function openSet(id){
  let d;try{d=await loadSet(id)}catch(e){toast('Please check the internet and try again.',3000);return showHome()}
  SID=id;D=d;const s=SETS.find(x=>x.id===id);vHome.hidden=true;vSet.hidden=false;
  document.title=s.title+' · '+first;$('stitle').textContent=s.title;
  $('sdate').textContent='From my reading on '+fmtDate(s.date)+(s.book?' · '+s.book:'');
  S_(id);drawSetPage();window.scrollTo(0,0)}

/* ---------- home ---------- */
function setProgress(id,d){const ks=setKeys(d),sl=sentList(d);const got=ks.reduce((a,k)=>a+bestIn(id,k),0)+sl.reduce((a,x)=>a+sentBest(id,x),0);return {got,max:(ks.length+sl.length)*3,mast:ks.filter(mastered).length,n:ks.length,sents:sl.length,sentDone:sl.filter(x=>sentBest(id,x)>=3).length}}
function drawHome(){const L=$('setlist');L.innerHTML='';
  SETS.forEach((s,i)=>{const a=document.createElement('a');a.className='setc'+(i===0?' new':'');a.href='#set='+s.id;
    a.innerHTML='<span class="sn">'+(SETS.length-i)+'</span><span class="sb"><span class="st"></span><span class="sd"></span><span class="sp"><span class="sbar"><i></i></span><span class="ss"></span></span></span><span class="go" aria-hidden="true">›</span>';
    a.querySelector('.st').textContent=s.title;a.querySelector('.sd').textContent=(i===0?'New · ':'')+fmtDate(s.date);
    a.querySelector('.ss').textContent='★ …';L.appendChild(a);
    loadSet(s.id).then(d=>{const p=setProgress(s.id,d);a.querySelector('.ss').textContent='★ '+p.got+' / '+p.max;
      a.querySelector('.sbar i').style.width=Math.round(100*p.got/Math.max(1,p.max))+'%';
      a.setAttribute('aria-label',s.title+', '+fmtDate(s.date)+', '+p.got+' of '+p.max+' stars')}).catch(()=>{a.querySelector('.ss').textContent=''})});
  drawWall($('hwall'),$('hwallnote'))}
function drawWall(w,note){w.innerHTML='';
  const m=Object.keys(P.m).sort((a,b)=>P.m[a]-P.m[b]);
  m.forEach(k=>{const s=document.createElement('span');s.className='m';s.textContent=label(k);w.appendChild(s)});
  note.textContent=m.length?('You mastered '+m.length+' word'+(m.length>1?'s':'')+'! Keep going!'):'Get ★★★ on a word and it shows up here.'}

/* ---------- set page ---------- */
function starsHTML(n){return '★'.repeat(n)+'<span class="e">'+'★'.repeat(3-n)+'</span>'}
function wbtn(k){const b=document.createElement('button');b.type='button';b.className='wbtn'+(mastered(k)?' done':'');b.dataset.k=k;
  b.innerHTML='<img alt="" loading="lazy" src="'+pic(k)+'"><span><span class="ww'+(label(k).length>11?' xlong':label(k).length>8?' long':'')+'">'+label(k)+'</span><br><span class="ws" aria-label="'+best(k)+' of 3 stars">'+starsHTML(best(k))+'</span></span>';
  const im=b.querySelector('img');im.onerror=()=>{im.style.visibility='hidden'};
  b.onclick=()=>openCard(k);return b}
function current(){return D.words.concat((D.queue||[]).filter(k=>evSrc(k))).filter((k,i,a)=>a.indexOf(k)===i&&!mastered(k)).slice(0,D.show||5)}   // Omar Dec 20: a fill-in word must have its own "In my reading" clip
function evSrc(k){return D&&D.evidence&&D.evidence[k]?D.evidence[k]:null}
function wcell(k){const d=document.createElement('div');d.className='wcell';d.appendChild(wbtn(k));const ev=evSrc(k);
  if(ev){const e=document.createElement('button');e.type='button';e.className='evb';e.dataset.k=k;e.innerHTML='In my reading <span aria-hidden="true">▶</span>';
    e.setAttribute('aria-label','Hear '+label(k)+' in my reading');e.onclick=ev2=>{ev2.stopPropagation();playEv(e,ev)};d.appendChild(e)}
  return d}
function playEv(btn,src){document.querySelectorAll('.evb.on').forEach(b=>b.classList.remove('on'));btn.classList.add('on');play(src,1,()=>btn.classList.remove('on'))}
function drawWords(){const g=$('wgrid');g.innerHTML='';const c=current();
  if(!D.words.length&&!(D.queue||[]).length){g.innerHTML='<p class="help great">'+(D.great||'Great reading! 🎉 No words to practice from this reading. Read the sentence below.')+'</p>';$('secWords').querySelector('.help:not(.great)').hidden=true;return}
  $('secWords').querySelector('.help').hidden=false;
  if(!c.length){g.innerHTML='<p class="help">Wow! You mastered every word. 🎉 Teacher Omar will add new ones soon.</p>';return}
  c.forEach(k=>g.appendChild(wcell(k)))}
function drawSound(){const s=D.sound;$('secSound').hidden=!s;let n=0;['secWords','secSound','secSent','secWall'].forEach(id=>{const e=$(id);if(e&&!e.hidden){const b=e.querySelector('.num');if(b)b.textContent=++n}});if(!s)return;$('sttl').textContent=s.title;$('show').textContent=s.how;$('stip').textContent=s.tip;$('sbig').textContent=s.big||'-s';
  const g=$('sgrid');g.innerHTML='';s.words.forEach(k=>g.appendChild(wcell(k)))}
function drawMine(){const p=setProgress(SID,D);$('mystars').innerHTML='<b>★ '+p.got+' / '+p.max+'</b> stars in this set';drawWall($('wall'),$('wallnote'))}
function redraw(){if(!D)return;drawWords();drawSound();drawMine()}
let SL=[];   // Dec 15 (Omar): one sentence per practice word (the book sentence, target part in red, model audio, the child's own clip) + the smooth-reading sentence
function drawSetPage(){redraw();SL=(D.sentences||[]).slice();if(D.sentence&&!SL.some(x=>x.text===D.sentence.text))SL.push(D.sentence);
  const tb=$('stabs');tb.innerHTML='';tb.hidden=SL.length<2;
  const h=$('secSent').querySelector('h2 .ttl');if(h)h.textContent=SL.length>1?'Read the sentences':'Read it smoothly';
  SL.forEach((x,i)=>{const b=document.createElement('button');b.type='button';b.className='stab';b.onclick=()=>pickSent(i);tb.appendChild(b)});drawTabs();
  pickSent(0)}
function drawTabs(){document.querySelectorAll('#stabs .stab').forEach((b,i)=>{const x=SL[i];if(!x)return;const n=x.check&&x.check.ids?sentBest(SID,x):-1;
  b.innerHTML='';b.appendChild(document.createTextNode((i+1)+(x.label?' · '+x.label:'')));b.classList.toggle('done',n>=3);
  if(n>=0){const sp=document.createElement('span');sp.className='tst';sp.innerHTML=' '+starsHTML(n);sp.setAttribute('aria-label',n+' of 3 stars');b.appendChild(sp)}})}
function drawSentStars(n,best){const el=$('sst');if(!el)return;if(n==null){el.innerHTML=best>0?'<span class="lbl">Best: </span>'+starsHTML(best):'';el.className='st3 sst'+(best>0?' best':'');return}
  el.className='st3 sst';el.innerHTML=starsHTML(n);el.setAttribute('aria-label',n+' of 3 stars')}
function pickSent(i){if(rec)rec.stop();stopAll();S=SL[i];document.querySelectorAll('#stabs .stab').forEach((b,j)=>b.classList.toggle('on',j===i));
  $('snote').textContent=S.note||'';drawSent(null);msg2('');sme.hidden=true;sentRec=null;$('shear').hidden=!S.audio;drawSentStars(null,S.check&&S.check.ids?sentBest(SID,S):0);
  const se=$('sev');if(se){se.hidden=!S.evidence;se.onclick=()=>{if(S.evidence)playEv(se,S.evidence)}}}
$('back').onclick=$('back2').onclick=e=>{e.preventDefault();location.hash='';if(location.hash)location.hash='';showHome()};

/* ---------- audio ---------- */
const au=$('au');
let meSrc=null,seq=null;
function stopAll(){document.querySelectorAll('.evb.on').forEach(b=>b.classList.remove('on'));if(seq){seq.cancel();seq=null}try{au.pause()}catch(e){}if(meSrc){try{meSrc.stop()}catch(e){}meSrc=null}}
function play(src,rate,onend){stopAll();au.src=src;au.playbackRate=rate||1;try{au.preservesPitch=true;au.webkitPreservesPitch=true}catch(e){}
  au.onended=onend||null;au.onerror=onend||null;
  const p=au.play();if(p&&p.catch)p.catch(()=>{if(onend)onend()})}
let toastT=null;function toast(t,ms){let el=document.querySelector('.toast');if(!el){el=document.createElement('div');el.className='toast';el.setAttribute('role','status');document.body.appendChild(el)}
  el.textContent=t;el.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{el.hidden=true},ms||2200)}

/* ---------- word card + WORD PARTS ---------- */
const sheet=$('sheet');let sel=null,selParts=null;
const chunksEl=$('chunks'),ctip=$('ctip');
const WHOLE=/^(clip|slow)\.mp3$/i;   // whole-word files: never a part sound
function partsOf(c,k){   // Omar Dec 15 (final): show the breakdown ONLY when EVERY part has a real verified sound.
  // If any part is not verified: no breakdown at all, just the whole word as one sound + the slow (turtle) whole word.
  const w=(c&&c.word)||label(k),whole={whole:true,list:[{t:w,say:'',clip:clip(k),ok:true,a:0,b:w.length}],stress:null,tip:''};
  if(c&&c.parts&&c.parts.chunks&&c.parts.chunks.length>1){const v2=(c.parts.version||1)>=2;let a=0;
    const list=c.parts.chunks.map(x=>{const ok=v2&&x.v===1&&!!x.clip&&!WHOLE.test(x.clip);
      const o={t:x.t,say:x.say,clip:ok?LIB+k+'/'+x.clip:null,ok,a,b:a+x.t.length};a+=x.t.length;return o});
    if(list.every(x=>x.ok))return {list,stress:c.parts.stress,tip:c.parts.tip||''}}
  return whole}
function drawChunks(p,red){chunksEl.innerHTML='';if(!p){chunksEl.hidden=true;return}chunksEl.hidden=false;
  const row=document.createElement('div');row.className='crow';
  if(p.whole){const x=p.list[0];
    const b=document.createElement('button');b.type='button';b.className='chunk whole'+(red?(red[0]?' bad':' ok'):'');b.dataset.i=0;
    b.innerHTML='<span class="ct"></span><span class="cs">🔊 whole word</span>';b.querySelector('.ct').textContent=x.t;b.setAttribute('aria-label','Hear the whole word: '+x.t);b.onclick=()=>playPart(0);row.appendChild(b);
    const t=document.createElement('button');t.type='button';t.className='chunk turtle';t.id='turtle';t.innerHTML='<span class="ct">🐢</span><span class="cs">slow</span>';t.setAttribute('aria-label','Hear the whole word slowly');
    t.onclick=()=>{if(!sel)return;stopAll();t.classList.add('lit');play(clip(sel),0.7,()=>t.classList.remove('lit'))};row.appendChild(t);
    chunksEl.appendChild(row);ctip.textContent='';ctip.hidden=true;return}
  p.list.forEach((x,i)=>{if(i){const d=document.createElement('span');d.className='cdot';d.textContent='·';d.setAttribute('aria-hidden','true');row.appendChild(d)}
    const b=document.createElement('button');b.type='button';b.className='chunk'+(p.stress===i?' str':'')+(red?(red[i]?' bad':' ok'):'');b.dataset.i=i;
    b.innerHTML='<span class="ct"></span><span class="cs"></span>';b.querySelector('.ct').textContent=x.t;b.querySelector('.cs').textContent=x.say;
    b.setAttribute('aria-label','Part '+(i+1)+': '+x.t+(x.say?', say '+x.say:'')+(p.stress===i?', the strong part':''));
    b.onclick=()=>playPart(i);row.appendChild(b)});
  chunksEl.appendChild(row);
  const all=document.createElement('button');all.type='button';all.className='btn allp';all.id='allp';all.textContent='▶ Play all parts';all.onclick=playAll;chunksEl.appendChild(all);
  ctip.textContent=p.tip?('💡 '+p.tip):'';ctip.hidden=!p.tip}
function lightOnly(i){chunksEl.querySelectorAll('.chunk').forEach(b=>b.classList.toggle('lit',+b.dataset.i===i||i==='all'))}
function playPart(i){if(!selParts||!selParts.list[i].ok)return;stopAll();lightOnly(i);play(selParts.list[i].clip,1,()=>lightOnly(-1))}
function playAll(){if(!selParts||selParts.whole)return;stopAll();const L=selParts.list;let i=0,dead=false,t=null;
  const me={cancel(){dead=true;clearTimeout(t);lightOnly(-1)}};
  function next(){if(dead)return;
    while(i<L.length&&!L[i].ok)i++;   // parts without a verified sound are skipped (never the whole word)
    if(i<L.length){const j=i++;lightOnly(j);au.src=L[j].clip;au.playbackRate=1;au.onended=au.onerror=()=>{if(dead)return;lightOnly(-1);t=setTimeout(next,320)};au.play().catch(()=>{t=setTimeout(next,320)})}
    else if(i===L.length){i++;lightOnly('all');au.src=clip(sel);au.onended=au.onerror=()=>{if(!dead){lightOnly(-1);seq=null}};au.play().catch(()=>{lightOnly(-1)})}}
  seq=me;try{au.pause()}catch(e){}next()}
async function openCard(k){sel=k;selParts=null;resetSay();
  $('cword').textContent=label(k);$('cpos').textContent='';$('cdef').textContent='';$('cex').textContent='';drawChunks(null);ctip.hidden=true;
  const im=$('cpic');im.hidden=false;im.src=pic(k);im.onerror=()=>{im.hidden=true};
  sheet.hidden=false;play(clip(k),1);prefetchEngine();sayItem(k);
  try{const c=await card(k);if(sel!==k)return;$('cword').textContent=c.word;$('cpos').textContent=c.part_of_speech||'';$('cdef').textContent=c.definition||'';$('cex').textContent=c.example?('“'+c.example+'”'):'';
    selParts=partsOf(c,k);drawChunks(selParts)}catch(e){if(sel===k){$('cdef').textContent='(Check the internet to see the meaning.)';selParts=partsOf(null,k);drawChunks(selParts)}}}
function closeCard(silent){if(rec)rec.stop();stopAll();sheet.hidden=true;sel=null;selParts=null;if(!silent)redraw()}
$('close').onclick=()=>closeCard();
sheet.addEventListener('click',e=>{if(e.target===sheet)closeCard()});
$('again').onclick=()=>{if(sel){lightOnly(-1);play(clip(sel),1)}};
$('slowc').onclick=()=>{if(sel){lightOnly(-1);play(clip(sel),0.7)}};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('share').hidden)$('share').hidden=true;else if(!sheet.hidden)closeCard()}});

/* ---------- SAY IT engine glue (from the read-along v2 page, ra.js) ---------- */
let engP=null,CACHED=false;
function addScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.appendChild(s)})}
function prefetchEngine(){if(engP)return engP;window.RA_MT_BASE=ENGINE_BASE;
  engP=addScript(ENGINE_BASE+'lib/ort118.min.js').then(()=>addScript('lib/mt-ra.js?v=1')).catch(e=>{engP=null});
  const ep=engP;
  try{if(window.caches)caches.open('mt-v1').then(c=>c.match(ENGINE_BASE+'m/enc.onnx')).then(h=>{CACHED=!!h}).catch(()=>{})}catch(e){}
  return ep}
const UA=navigator.userAgent||'';
const IN_WECHAT=/MicroMessenger/i.test(UA);
const IS_IOS=/iPad|iPhone|iPod/.test(UA)||(/Macintosh/.test(UA)&&(navigator.maxTouchPoints||0)>1);
const OPEN_IN_BROWSER=IS_IOS?'Tap ··· (top right) and choose “Open in Safari”.':'Tap ··· (top right) and choose “Open in browser”.';
const MT_VER='ort-1.18.0',K_TRY='ph-mt-try',K_BAD='ph-mt-bad';
(function(){const t=lsGet(K_TRY);if(t&&t.indexOf(MT_VER)===0)lsSet(K_BAD,MT_VER+' crash '+Date.now());lsSet(K_TRY,null)})();
window.addEventListener('pagehide',()=>lsSet(K_TRY,null));
document.addEventListener('visibilitychange',()=>{if(document.hidden)lsSet(K_TRY,null)});
function badMark(){const b=lsGet(K_BAD);
  if(b&&b.indexOf(MT_VER)===0){const m=/ (crash|engine) (\d+)/.exec(b);if(m&&Date.now()-+m[2]<(m[1]==='crash'?7:1)*864e5)return true;lsSet(K_BAD,null)}
  return typeof WebAssembly!=='object'}
function scorerOff(){return badMark()||!(window.MT&&typeof ort!=='undefined')}
function hasGUM(){return !!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)}
function starsNote(){return IN_WECHAT?'Stars need Safari or Chrome: '+OPEN_IN_BROWSER:'Stars need Safari or Chrome on a newer phone or iPad.'}
let AC0=null;
function unlockAudio(){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
  try{if(!AC0||AC0.state==='closed')AC0=new AC();if(AC0.state!=='running'&&AC0.resume)AC0.resume().catch(()=>{})}catch(e){AC0=null}return AC0}
/* ---------- feedback sounds (Dec 11): a soft chime per star earned, a small happy fanfare at ★★★, NEVER a wrong/buzzer sound.
   Synthesized with WebAudio (no files). One-tap mute (🔔/🔕), saved on this phone. ---------- */
const K_MUTE='pp-mute';let MUTED=lsGet(K_MUTE)==='1';window.__ppFxLog=[];
function tone(ctx,t0,f,dur,vol,type){const o=ctx.createOscillator(),g=ctx.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t0);
  g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(vol,t0+0.012);g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
  o.connect(g);g.connect(ctx.destination);o.start(t0);o.stop(t0+dur+0.05)}
function chime(ctx,t,f){tone(ctx,t,f,0.5,0.10,'sine');tone(ctx,t,f*2,0.32,0.03,'sine');tone(ctx,t,f*3.01,0.18,0.01,'sine')}
function fx(stars){window.__ppFxLog.push({stars,muted:MUTED});if(MUTED||!stars)return;const ctx=unlockAudio();if(!ctx)return;
  try{const t=ctx.currentTime+0.05,N=[1046.5,1318.5,1568];for(let i=0;i<Math.min(3,stars);i++)chime(ctx,t+i*0.17,N[i]);
    if(stars>=3){const s=t+0.66;[[523.25,0,.15],[659.25,.12,.15],[783.99,.24,.15],[1046.5,.38,.75]].forEach(([f,d,L])=>{tone(ctx,s+d,f,L,0.07,'triangle');tone(ctx,s+d,f*2,L*.7,0.018,'sine')})}}catch(e){}}
function drawMute(){const b=$('mute');if(!b)return;b.textContent=MUTED?'🔕':'🔔';b.setAttribute('aria-label',MUTED?'Sounds are off. Tap to turn them on.':'Sounds are on. Tap to turn them off.');b.classList.toggle('off',MUTED)}
if($('mute')){$('mute').onclick=()=>{MUTED=!MUTED;lsSet(K_MUTE,MUTED?'1':null);drawMute();toast(MUTED?'🔕 Sounds off':'🔔 Sounds on',1400);if(!MUTED){const c=unlockAudio();if(c)try{chime(c,c.currentTime+0.05,1046.5)}catch(e){}}};drawMute()}
function recType(){if(typeof MediaRecorder==='undefined'||!MediaRecorder.isTypeSupported)return null;
  const T=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'];for(const t of T){try{if(MediaRecorder.isTypeSupported(t))return t}catch(e){}}return null}
function rms(buf){const x=buf.getChannelData(0);let s=0,n=0;for(let i=0;i<x.length;i+=8){s+=x[i]*x[i];n++}return n?Math.sqrt(s/n):0}
let rec=null;
function record(stream,onStop,maxS,tail){
  maxS=maxS||5;tail=tail||1.0;const ctx=AC0||unlockAudio();
  try{if(ctx&&ctx.state!=='running'&&ctx.resume)ctx.resume().catch(()=>{})}catch(e){}
  const chunks=[];let speech=false,lastLoud=0,floor=0.01,stopped=false;const t0=Date.now();let src=null,proc=null;
  if(ctx){try{src=ctx.createMediaStreamSource(stream);proc=ctx.createScriptProcessor(4096,1,1);
    proc.onaudioprocess=e=>{if(stopped)return;const x=e.inputBuffer.getChannelData(0);chunks.push(new Float32Array(x));
      let s=0;for(let i=0;i<x.length;i++)s+=x[i]*x[i];const r=Math.sqrt(s/x.length);const t=(Date.now()-t0)/1000;
      if(t<0.3){floor=Math.max(floor,r);return}
      if(r>Math.max(0.02,floor*2.5)){speech=true;lastLoud=t}
      if(speech&&t-lastLoud>tail)stop()};
    src.connect(proc);proc.connect(ctx.destination)}catch(e){src=proc=null}}
  let mr=null;const mrParts=[],type=recType();
  if(type){try{mr=new MediaRecorder(stream,{mimeType:type});mr.ondataavailable=e=>{if(e.data&&e.data.size)mrParts.push(e.data)};mr.start()}catch(e){mr=null}}
  const timer=setInterval(()=>{const t=(Date.now()-t0)/1000;if(t>maxS||(!speech&&t>6))stop()},200);
  function finish(buf,heard){rec=null;onStop(buf,heard)}
  function stop(){if(stopped)return;stopped=true;clearInterval(timer);
    try{if(proc)proc.disconnect();if(src)src.disconnect()}catch(e){}
    const len=chunks.reduce((a,c)=>a+c.length,0);let pcm=null;
    if(len&&ctx){const all=new Float32Array(len);let o=0;chunks.forEach(c=>{all.set(c,o);o+=c.length});
      pcm=ctx.createBuffer(1,len,ctx.sampleRate);if(pcm.copyToChannel)pcm.copyToChannel(all,0);else pcm.getChannelData(0).set(all)}
    const end=()=>stream.getTracks().forEach(t=>t.stop());
    if((pcm&&(speech||!mr))||!mr){if(mr)try{mr.stop()}catch(e){}end();return finish(pcm,speech)}
    mr.onstop=()=>{end();const blob=new Blob(mrParts,{type});
      blob.arrayBuffer().then(ab=>new Promise((res,rej)=>{const p=ctx.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej)}))
        .then(b=>finish(b,rms(b)>0.01),()=>finish(pcm,speech))};
    try{mr.stop()}catch(e){end();finish(pcm,speech)}}
  rec={stop};return rec}
function playBuf(buf){if(!buf)return;stopAll();const ctx=unlockAudio();if(!ctx)return;
  const s=ctx.createBufferSource();s.buffer=buf;s.connect(ctx.destination);s.start();meSrc=s}
let loadEl=$('sload');
function setLoad(text,frac){const el=loadEl;el.innerHTML='';if(!text)return;
  const d=document.createElement('div');d.textContent=text;el.appendChild(d);
  if(frac!=null){const b=document.createElement('div');b.className='dl2';b.innerHTML='<i style="width:'+Math.round(frac*100)+'%"></i>';el.appendChild(b)}}
function ensureModel(){return (engP||prefetchEngine()).then(()=>{if(!window.MT||typeof ort==='undefined'){const x=new Error('model');x.kind='model';throw x}return ensureModel1()})}
function ensureModel1(){if(window.MT.ready())return Promise.resolve();
  setLoad('Getting the listening helper ready (first time only, about 52 MB). Please wait…',0);let failed=false;
  return window.MT.load((f,got,total)=>{if(failed)return;
      setLoad(got!=null?'Getting the listening helper ready (first time only): '+(got/1e6).toFixed(1)+' of '+Math.round(total/1e6)+' MB':'Getting the listening helper ready… '+Math.round(f*100)+'%',f);
      if(f>=1){setLoad('Starting the listening helper…',1);if(!document.hidden)lsSet(K_TRY,MT_VER+' '+Date.now())}})
    .then(()=>{lsSet(K_TRY,null);setLoad('')})
    .catch(e=>{failed=true;lsSet(K_TRY,null);setLoad('');const x=new Error('model');x.kind=(e&&e.stage==='download')?'model':'engine';
      if(x.kind==='engine'){lsSet(K_BAD,MT_VER+' engine '+Date.now());try{if(window.caches)caches.delete('mt-v1')}catch(z){}}throw x})}
function micMessage(e,what){what=what||'🎤 Say it';
  if(e&&e.kind==='model')return 'The listening helper could not download. Check the internet (Wi-Fi is best) and tap '+what+' again. 🔊 Hear it still works.';
  const n=e?(e.message==='nomic'?'nomic':e.message==='timeout'?'timeout':(e.name||e.message||'')):'';
  if(n==='nomic')return IN_WECHAT?'The microphone isn’t available in WeChat. '+OPEN_IN_BROWSER:'This browser can’t use the microphone. Open this page in Safari or Chrome. 🔊 Hear it still works.';
  if(n==='timeout')return IN_WECHAT?'The microphone didn’t start in WeChat. '+OPEN_IN_BROWSER:'The microphone didn’t start. If a question about the microphone is showing, tap “Allow”. Then tap '+what+' again.';
  if(n==='NotAllowedError'||n==='SecurityError'||n==='PermissionDeniedError')
    return IN_WECHAT?'The microphone is blocked in WeChat. '+OPEN_IN_BROWSER+' Then tap “Allow”.':
      IS_IOS?'The microphone is blocked. Open Settings > '+(/CriOS/.test(UA)?'Chrome':'Safari')+' > Microphone and choose Allow. Then tap '+what+' again.':
      'The microphone is blocked. Allow the microphone for this page in the browser settings, then tap '+what+' again.';
  if(n==='NotFoundError'||n==='DevicesNotFoundError'||n==='OverconstrainedError')return 'No microphone was found on this device. 🔊 Hear it still works.';
  if(n==='NotReadableError'||n==='TrackStartError'||n==='AbortError')return 'The microphone is busy (another app or call may be using it). Close it and tap '+what+' again.';
  return IN_WECHAT?'The microphone could not start. '+OPEN_IN_BROWSER:'The microphone could not start. Tap '+what+' again, or open this page in Safari or Chrome.'}
const AUDIO={audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}};
function askMic(onWait){let done=false,hint,kill;return new Promise((res,rej)=>{let p;
  try{p=navigator.mediaDevices.getUserMedia(AUDIO)}catch(e){return rej(e)}
  hint=setTimeout(()=>{if(!done&&onWait)onWait()},4000);
  kill=setTimeout(()=>{if(!done){done=true;rej(new Error('timeout'))}},15000);
  p.then(s=>{if(done){s.getTracks().forEach(t=>t.stop());return}done=true;clearTimeout(hint);clearTimeout(kill);res(s)},
    e=>{if(done)return;done=true;clearTimeout(hint);clearTimeout(kill);rej(e)})})}


/* ---------- Say it (word card): result colours the SAME word parts green / red ---------- */
const sayEl=$('say'),st3=$('st3'),smsg=$('smsg'),sayb=$('sayb'),meb=$('me');
let micStarting=false,lastRec=null;
function msg(t,good){smsg.textContent=t||'';smsg.className='smsg'+(good?' good':'')}
function partRed(item,red){   // engine groups (say.json ch, letter spans) -> word parts: a part is red when any group inside it is red
  const p=selParts;if(!p||!item)return null;
  return p.list.map(x=>item.ch.some((g,i)=>red[i]&&g[0]<x.b&&x.a<g[1]))}
function drawStars(n){if(n==null){st3.innerHTML='';st3.removeAttribute('aria-label');return}
  st3.innerHTML=starsHTML(n);st3.setAttribute('aria-label',n+' of 3 stars')}
function resetSay(){if(rec)rec.stop();sayEl.hidden=true;lastRec=null;meb.hidden=true;drawStars(null);msg('');loadEl=$('sload');setLoad('');sayb.textContent='🎤 Say it';sayb.classList.remove('on');sayb.disabled=false}
sayb.onclick=function(){
  if(rec){rec.stop();return}
  stopAll();loadEl=$('sload');
  if(micStarting){msg('Waiting for the microphone… If a question about the microphone is showing, tap “Allow”.');return}
  unlockAudio();const k=sel;if(!k)return;
  sayEl.hidden=false;if(selParts)drawChunks(selParts);drawStars(null);msg('');
  if(!hasGUM()){msg(micMessage(new Error('nomic')));return}
  const off=badMark(),firstTime=!off&&!(window.MT&&window.MT.ready())&&!CACHED;
  micStarting=true;const p=askMic(()=>msg('Waiting for the microphone… If a question about the microphone is showing, tap “Allow”.'));   // inside the tap (iOS)
  if(firstTime){   // 1) microphone allowed, 2) download the helper once, 3) she taps Say it again
    p.then(s=>{s.getTracks().forEach(t=>t.stop());return Promise.all([ensureModel(),sayItem(k)])})
     .then(()=>{msg('Ready! Tap 🎤 Say it and say the word.',true)})
     .catch(e=>{if(e&&e.kind==='engine'){msg('Stars can’t start on this device. Tap 🎤 Say it to record yourself and compare. '+starsNote());return}msg(micMessage(e))})
     .then(()=>{micStarting=false});
    return}
  p.then(s=>{micStarting=false;
    sayb.textContent='⏹ Stop';sayb.classList.add('on');msg('Say it now…');
    const ready=off?Promise.resolve(new Error('off')):Promise.all([ensureModel(),sayItem(k)]).catch(e=>e);
    record(s,(buf,heard)=>{sayb.textContent='🎤 Say it';sayb.classList.remove('on');
      lastRec=buf;meb.hidden=!buf;
      if(sel!==k)return;
      if(!heard){msg('I didn’t hear you. Tap 🎤 Say it and say the word out loud.');return}
      ready.then(async r=>{
        const item=await sayItem(k);
        if(r instanceof Error||scorerOff()||!window.MT.ready()){msg('Here is your voice. Tap 🔊 Hear it and compare. '+(r&&r.kind==='model'?micMessage(r):starsNote()));playBuf(lastRec);return}
        if(!item){msg('Here is your voice. Tap 🔊 Hear it and compare.');playBuf(lastRec);return}
        msg('Listening…');sayb.disabled=true;
        return window.MT.to16k(buf).then(x=>window.MT.scoreWordAll(x,item)).then(r=>{sayb.disabled=false;
          const res=judge(item,r);window.__ppLast={k,t:r.t,m:res.m,s5:res.s5,rival:res.rival,stars:res.stars,red:res.red};if(sel!==k)return;
          showResult(k,item,res);
        }).catch(()=>{sayb.disabled=false;msg('Something went wrong. Tap 🎤 Say it and try again.')})})})},
  e=>{micStarting=false;msg(micMessage(e))})};
function showResult(k,item,res){const pr=partRed(item,res.red);sayEl.hidden=false;if(selParts)drawChunks(selParts,pr);drawStars(res.stars);addStars(k,res.stars);msg(...feedback(res,item,pr));fx(res.stars)}
meb.onclick=()=>playBuf(lastRec);
function addStars(k,n){const st=S_();if(n>(st.b[k]||0)){st.b[k]=n;if(n>=3&&!P.m[k]){P.m[k]=Date.now();toast('⭐ “'+label(k)+'” mastered! It’s on your wall now.',2600)}save()}}

/* stars and green/red parts: same rule as the read-along v2 page (engine 5 = ★★★, 4 = ★★, 3 = ★) */
function judge(item,r){
  const t=r.t,fits=r.fits,n=item.ch.length,red=new Array(n).fill(false);
  let bst=-1e9,bi=-1;item.ck.forEach((k,i)=>{if(k==='r'&&fits[i]>bst){bst=fits[i];bi=i}});
  const m=bi<0?5:t-bst;let s5=window.MT.starsWord(t,m,item.t5,item.m5);
  item.ck.forEach((k,i)=>{const gm=t-fits[i];
    if(k==='r'){if(gm<item.m5)item.cg[i].forEach(g=>red[g]=true)}
    else{const g=item.cg[i][0];if(gm<item.g5[g])red[g]=true}});
  (item.tw||[]).forEach(([i,need])=>{if(t-fits[i]<need){if(s5>=5)s5=4;item.cg[i].forEach(g=>red[g]=true)}});
  if(!red.some(x=>x)&&t<item.t5&&r.tok){const sp=item.tsp[r.tv]||[];r.tok.forEach((lp,j)=>{if(lp<item.t5&&sp[j])item.ch.forEach((g,gi)=>{if(g[0]<sp[j][1]&&sp[j][0]<g[1])red[gi]=true})})}
  let anyRed=red.some(x=>x);
  if(s5>=5&&anyRed)s5=4;
  if(s5<5&&!anyRed){red.fill(true);anyRed=true}
  if(s5>=5)red.fill(false);
  const stars=s5>=5?3:s5===4?2:s5===3?1:0;
  return {stars,red,s5,t,m,rival:bi>=0?item.cw[bi]:null}}
function feedback(res,item,pr){
  if(res.stars===3)return ['Great! You said it! 🎉',true];
  const r=pr||res.red;
  if(item&&/s$/.test(item.w)&&r[r.length-1]&&r.filter(Boolean).length===1)return ['So close! Say the s at the very end: sss 🐍',false];
  if(res.stars===2)return ['Almost! Tap the red part to hear it, then say the word again.',false];
  if(res.stars===1)return ['Good try. Tap ▶ Play all parts, then say it again.',false];
  return ['That sounded like a different word. Tap 🔊 Hear it, then try again.',false]}

/* ---------- sound section ---------- */
$('splay').onclick=()=>{if(D&&D.sound)play(D.sound.audio,1)};

/* ---------- sentence ---------- */
(function(){if(!document.getElementById('sst')){const m=document.getElementById('smsg2');if(m){const d=document.createElement('div');d.className='st3 sst';d.id='sst';m.parentNode.insertBefore(d,m)}}
  const st=document.createElement('style');st.textContent='.sst{font-size:34px;margin-top:4px}.sst.best{font-size:20px}.sst .lbl{font-size:14px;color:var(--ink,#5b5170);font-weight:700;vertical-align:middle} .stab .tst{font-size:13px;color:var(--gold);letter-spacing:-1px}.stab .tst .e{color:#d8cfbf}.stab.done{background:#e8f8ee;border-color:#7fd3a0}.stab.done.on{background:#ffe15a;border-color:#f0b400} @media (prefers-color-scheme:dark){.stab .tst .e{color:#555}.stab.done{background:#1f3a2b;border-color:#2f7a4d}}';document.head.appendChild(st)})();   // v8: stars box + styles added here, so index.html and pp.css stay unchanged
let S=null;const srec=$('srec'),sme=$('sme'),smsg2=$('smsg2');let sentRec=null,sentStarting=false;
function drawSent(red){const el=$('stext');el.innerHTML='';const ws=S.check&&S.check.words?S.check.words:S.words;const hl=S.hl||[];
  ws.forEach((w,i)=>{if(i&&!/[\u2014-]$/.test(ws[i-1]))el.appendChild(document.createTextNode(' '));const s=document.createElement('span');s.className='wd'+(red==null?'':red[i]?' bad':' ok');
    const H=hl.filter(h=>h[0]===i).sort((a,b)=>a[1]-b[1]);if(!H.length)s.textContent=w;else{let p=0;H.forEach(h=>{if(h[1]>p)s.appendChild(document.createTextNode(w.slice(p,h[1])));const t=document.createElement('span');t.className='tg';t.textContent=w.slice(h[1],h[2]);s.appendChild(t);p=h[2]});if(p<w.length)s.appendChild(document.createTextNode(w.slice(p)))}
    el.appendChild(s)})}
function msg2(t,good){smsg2.textContent=t||'';smsg2.className='smsg'+(good?' good':'')}
$('shear').onclick=()=>{if(S.audio)play(S.audio,1)};
sme.onclick=()=>playBuf(sentRec);
srec.onclick=function(){
  if(rec){rec.stop();return}
  stopAll();loadEl=$('sload2');
  if(sentStarting){msg2('Waiting for the microphone… If a question is showing, tap “Allow”.');return}
  unlockAudio();drawSent(null);msg2('');drawSentStars(null,0);
  if(!hasGUM()){msg2(micMessage(new Error('nomic'),'🎤 Record'));return}
  sentStarting=true;prefetchEngine();const sid=SID;
  askMic(()=>msg2('Waiting for the microphone… If a question is showing, tap “Allow”.')).then(s=>{sentStarting=false;
    srec.textContent='⏹ Stop';srec.classList.add('on');msg2('Read the sentence now… Tap ⏹ when you finish.');
    const off=badMark();
    const ready=off?Promise.resolve(new Error('off')):ensureModel().catch(e=>e);
    record(s,(buf,heard)=>{srec.textContent='🎤 Record';srec.classList.remove('on');
      sentRec=buf;sme.hidden=!buf;
      if(!heard){msg2('I didn’t hear you. Tap 🎤 Record and read it out loud.');return}
      const st=S_(sid);st.sent.n=(st.sent.n||0)+1;st.sent.t=Date.now();save();
      ready.then(r=>{
        if(r instanceof Error||scorerOff()||!window.MT.ready()||!(S.check&&S.check.ids)){msg2('Here is your reading. Tap ▶ Hear yourself, then 🔊 Hear it, and compare.',true);return}
        msg2('Listening…');srec.disabled=true;
        return window.MT.to16k(buf).then(x=>window.MT.scoreSent(x,S.check)).then(res=>{srec.disabled=false;
          const red=res.words.map(v=>v<S.check.ok);window.__ppSent={words:res.words,red};drawSent(red);
          const nRed=red.filter(Boolean).length,n=sentStarsN(red);drawSentStars(n);fx(n);
          st.sent.b=st.sent.b||{};const sk=sentId(S),was=st.sent.b[sk]||0;
          if(n>was){st.sent.b[sk]=n;if(n>=3)toast('⭐ Sentence mastered! Great reading!',2600)}
          if(!nRed){st.sent.ok=(st.sent.ok||0)+1;msg2('Smooth and clear! 🎉 Tap ▶ Hear yourself.',true)}
          else if(n===2)msg2('Almost! Practice the pink word, then read the whole sentence again for ★★★.');
          else msg2('Nice reading! Practice the pink word'+(nRed>1?'s':'')+', then read the whole sentence again.');
          save();if(sid===SID){drawTabs();drawMine()}
        }).catch(()=>{srec.disabled=false;msg2('Tap ▶ Hear yourself, then 🔊 Hear it, and compare.')})})},12,2.0)},
  e=>{sentStarting=false;msg2(micMessage(e,'🎤 Record'))})};

/* ---------- share picture (one set, or everything from home) ---------- */
function wrap(ctx,text,x,y,maxW,lh){const words=text.split(' ');let line='';for(const w of words){const t=line?line+' '+w:w;if(ctx.measureText(t).width>maxW&&line){ctx.fillText(line,x,y);y+=lh;line=w}else line=t}if(line){ctx.fillText(line,x,y);y+=lh}return y}
function rr(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
const FONT='-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",Roboto,Arial,sans-serif';
function canvasTop(x,W,H,title,sub,line){const g=x.createLinearGradient(0,0,W,360);g.addColorStop(0,'#ffd9a8');g.addColorStop(.55,'#ffc2d1');g.addColorStop(1,'#d9ccff');
  x.fillStyle='#fff8ee';x.fillRect(0,0,W,H);x.fillStyle=g;rr(x,0,-40,W,400,60);x.fill();
  x.textAlign='center';x.fillStyle='#2b2340';x.font='800 64px '+FONT;x.fillText(title,W/2,120);
  x.font='600 38px '+FONT;x.fillText(sub,W/2,185);
  x.font='34px '+FONT;x.fillStyle='#5b5170';x.fillText(new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}),W/2,240);
  x.font='700 40px '+FONT;x.fillStyle='#2b2340';x.fillText(line,W/2,310)}
function mastWall(x,W,y,m){x.textAlign='left';x.font='700 40px '+FONT;x.fillStyle='#2b2340';x.fillText('Words I’ve mastered',70,y);y+=60;
  x.font='600 36px '+FONT;x.fillStyle='#1f7a45';
  if(!m.length){x.fillStyle='#6d6680';x.fillText('(none yet, I’m practicing!)',70,y);y+=70}
  else{let col=0;m.forEach(k=>{x.fillText('⭐ '+label(k),70+col*320,y);col++;if(col===3){col=0;y+=70}});if(col)y+=70}
  return y}
function makePicture(){
  const W=1080,s=SETS.find(z=>z.id===SID),rows=setKeys(D),m=Object.keys(P.m).sort((a,b)=>P.m[a]-P.m[b]),pr=setProgress(SID,D),st=S_();
  const H=470+rows.length*84+60+Math.max(1,Math.ceil(m.length/3))*70+230;
  const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  canvasTop(x,W,H,first+'’s Stars',s.title,'★ '+pr.got+' stars · '+pr.mast+' word'+(pr.mast===1?'':'s')+' mastered');
  let y=470;x.textAlign='left';
  rows.forEach(k=>{x.fillStyle=mastered(k)?'#effbf3':'#ffffff';rr(x,60,y-58,W-120,72,20);x.fill();
    x.strokeStyle=mastered(k)?'#9be3b6':'#f0e3cf';x.lineWidth=3;x.stroke();
    x.fillStyle='#2b2340';x.font='700 40px '+FONT;x.fillText(label(k),90,y-8);
    x.textAlign='right';x.font='48px '+FONT;const n=best(k);
    x.fillStyle='#ffb800';x.fillText('★'.repeat(n),W-90-(3-n)*48,y-6);x.fillStyle='#e3dccf';x.fillText('★'.repeat(3-n),W-90,y-6);
    x.textAlign='left';y+=84});
  y=mastWall(x,W,y+30,m);
  x.fillStyle='#2b2340';x.font='36px '+FONT;
  y=wrap(x,'Sentences: '+(pr.sents?(pr.sentDone+' of '+pr.sents+' with ★★★'+(st.sent.n?' · read '+st.sent.n+' time'+(st.sent.n>1?'s':''):'')):(st.sent.n?('read '+st.sent.n+' time'+(st.sent.n>1?'s':'')):'not yet')),70,y+10,W-140,46);
  x.textAlign='center';x.fillStyle='#7b5cff';x.font='600 32px '+FONT;x.fillText('For Teacher Omar · CourseCraft English',W/2,H-40);
  return c}
async function makeAllPicture(){
  const W=1080,ds=await Promise.all(SETS.map(s=>loadSet(s.id).catch(()=>null))),m=Object.keys(P.m).sort((a,b)=>P.m[a]-P.m[b]);
  const rows=SETS.map((s,i)=>({s,p:ds[i]?setProgress(s.id,ds[i]):null}));
  const tot=rows.reduce((a,r)=>a+(r.p?r.p.got:0),0);
  const H=470+rows.length*110+60+Math.max(1,Math.ceil(m.length/3))*70+150;
  const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  canvasTop(x,W,H,first+'’s Stars','All my practice sets','★ '+tot+' stars · '+m.length+' word'+(m.length===1?'':'s')+' mastered');
  let y=470;x.textAlign='left';
  rows.forEach(r=>{x.fillStyle='#ffffff';rr(x,60,y-62,W-120,96,20);x.fill();x.strokeStyle='#f0e3cf';x.lineWidth=3;x.stroke();
    x.fillStyle='#2b2340';x.font='700 34px '+FONT;x.fillText(r.s.title.length>34?r.s.title.slice(0,33)+'…':r.s.title,90,y-18);
    x.font='28px '+FONT;x.fillStyle='#6d6680';x.fillText(fmtDate(r.s.date),90,y+18);
    x.textAlign='right';x.font='700 38px '+FONT;x.fillStyle='#e0a000';x.fillText(r.p?('★ '+r.p.got+' / '+r.p.max):'',W-90,y);x.textAlign='left';y+=110});
  y=mastWall(x,W,y+30,m);
  x.textAlign='center';x.fillStyle='#7b5cff';x.font='600 32px '+FONT;x.fillText('For Teacher Omar · CourseCraft English',W/2,H-40);
  return c}
function showPic(c){try{const url=c.toDataURL('image/png');$('shimg').src=url;$('shdl').href=url;$('share').hidden=false;window.__ppShare=url.length}catch(e){toast('The picture could not be made on this phone.',3000)}}
$('send').onclick=()=>{try{showPic(makePicture())}catch(e){toast('The picture could not be made on this phone.',3000)}};
$('hsend').onclick=()=>{makeAllPicture().then(showPic,()=>toast('The picture could not be made on this phone.',3000))};
$('sclose').onclick=()=>{$('share').hidden=true};
$('share').addEventListener('click',e=>{if(e.target===$('share'))$('share').hidden=true});

/* test hooks (Playwright): score a clip URL against a library word exactly like the Say it button */
window.__ppScore=async function(url,k){window.RA_MT_BASE=ENGINE_BASE;await prefetchEngine();await window.MT.load();const item=await sayItem(k);
  const ab=await (await fetch(url)).arrayBuffer();const ctx=new (window.AudioContext||window.webkitAudioContext)();
  const buf=await new Promise((res,rej)=>{const p=ctx.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej)});
  const x=await window.MT.to16k(buf);const r=await window.MT.scoreWordAll(x,item);const j=judge(item,r);
  return {k,stars:j.stars,s5:j.s5,t:r.t,m:j.m,rival:j.rival,red:j.red,parts:item.ch.map(g=>item.w.slice(g[0],g[1]).trim())}};
window.__ppShow=async function(k,res){await openCard(k);const item=await sayItem(k);showResult(k,item,res);meb.hidden=false};
window.__ppSentScore=async function(url){await prefetchEngine();await window.MT.load();const ab=await (await fetch(url)).arrayBuffer();const ctx=new (window.AudioContext||window.webkitAudioContext)();
  const buf=await new Promise((res,rej)=>{const p=ctx.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej)});const x=await window.MT.to16k(buf);const r=await window.MT.scoreSent(x,S.check);
  const red=r.words.map(v=>v<S.check.ok);drawSent(red);const n=sentStarsN(red);drawSentStars(n);return {words:r.words,red,stars:n}};
window.__ppState=()=>JSON.parse(JSON.stringify(P));

route();
})();
