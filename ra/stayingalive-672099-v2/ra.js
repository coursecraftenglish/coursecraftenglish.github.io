/* Read-along page v2: narration + highlight (unchanged), word cards, SEARCH, SAY IT (on-device check), MY WORDS. */
(async function(){
'use strict';
const SLUG='stayingalive';
const A='../stayingalive-672099/';   // preview: pages, pictures, story audio and old clips come from the live site folder
const ENGINE_BASE=location.origin+'/ph/miaomiao-wb1-k7c2/';   // shared speech model (same files and phone cache as the phonics site)
const D=await (await fetch('data.json?v=4')).json();
const picUrl=g=>g.img?(g.img.indexOf('/')>=0?g.img:A+'pics/'+g.img+'.jpg'):'';
const $=id=>document.getElementById(id);
const au=$('au'),spread=$('spread');
const mq=matchMedia('(max-width:760px)');
let view=0,cur=null,stopAt=null,meanings=true,sel=null;
const all=[],every=[];D.pages.forEach((p,pi)=>p.words.forEach(w=>{w.pi=pi;every.push(w);if(w.s>=0)all.push(w)}));all.sort((a,b)=>a.s-b.s);
function groups(){const n=D.pages.length;const g=[];if(mq.matches){for(let i=0;i<n;i++)g.push([i])}else{for(let i=0;i<n;i+=2)g.push([i,i+1].filter(x=>x<n))}return g}
let G=groups();
function render(){
  spread.innerHTML='';
  G[view].forEach(pi=>{
    const p=D.pages[pi];const d=document.createElement('div');d.className='page';
    const im=document.createElement('img');im.src=p.img;im.alt='Book page '+((D.start||68)+pi);im.draggable=false;d.appendChild(im);
    p.words.forEach(w=>{const s=document.createElement('span');s.className='w'+(w.g&&meanings?' g':'');
      s.style.left=(w.x-0.25)+'%';s.style.top=(w.y-0.2)+'%';s.style.width=(w.w+0.5)+'%';s.style.height=(w.h+0.5)+'%';
      s.tabIndex=0;s.setAttribute('role','button');s.setAttribute('aria-label',w.t);w.el=s;
      s.onclick=()=>tap(w);s.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tap(w)}};d.appendChild(s)});
    spread.appendChild(d)});
  const a=G[view][0]+(D.start||68),b=G[view][G[view].length-1]+(D.start||68);
  $('pg').textContent=a===b?'Page '+a:'Pages '+a+' to '+b;
  $('prev').disabled=view===0;$('next').disabled=view===G.length-1;
  if(cur&&cur.el)cur.el.classList.add('on');
}
function viewOf(pi){return G.findIndex(g=>g.includes(pi))}
function setCur(w){if(cur===w)return;if(cur&&cur.el)cur.el.classList.remove('on');cur=w;if(!w)return;
  const v=viewOf(w.pi);if(v!==view){view=v;render()}if(w.el)w.el.classList.add('on')}
function fmt(t){t=Math.max(0,t|0);return (t/60|0)+':'+String(t%60).padStart(2,'0')}
au.addEventListener('timeupdate',tick);
function tick(){const t=au.currentTime;
  if(stopAt!=null&&t>=stopAt){au.pause();stopAt=null}
  let w=null;for(const x of all){if(x.s<=t+0.05)w=x;else break}
  if(w&&t<=w.e+0.6)setCur(w);
  $('seek').value=au.duration?t/au.duration*1000:0;
  $('tm').textContent=fmt(t)+' / '+fmt(au.duration||0)}
setInterval(()=>{if(!au.paused)tick()},80);
const playB=$('play');
au.onplay=()=>{playB.textContent='❚❚';playB.setAttribute('aria-label','Pause')};
au.onpause=()=>{playB.textContent='▶';playB.setAttribute('aria-label','Play')};
playB.onclick=()=>{stopAt=null;stopClip();au.paused?au.play():au.pause()};
$('seek').oninput=e=>{if(au.duration){au.currentTime=e.target.value/1000*au.duration;tick()}};
const slow=$('slow');slow.onclick=()=>{const on=slow.getAttribute('aria-pressed')!=='true';slow.setAttribute('aria-pressed',on);au.playbackRate=on?0.75:1};
const mean=$('mean');mean.onclick=()=>{meanings=mean.getAttribute('aria-pressed')!=='true';mean.setAttribute('aria-pressed',meanings);if(!meanings)closeCard();render()};
const CLIPS=new Set(D.clips||[]);let wa=null;
function wkey(t){return t.replace(/[‘’]/g,"'").toLowerCase().replace(/[^a-z'\-]/g,'').replace(/^['\-]+|['\-]+$/g,'')}
function seekWord(w){if(!(w.s>=0))return;au.currentTime=Math.max(0,w.s-0.03);stopAt=w.e+0.08;au.play()}
function stopClip(){if(wa){try{wa.pause()}catch(e){}}if(meSrc){try{meSrc.stop()}catch(e){}meSrc=null}}
function playFile(f,rate,fallback){stopAt=null;au.pause();stopClip();
  wa=new Audio(f);wa.playbackRate=rate||1;try{wa.preservesPitch=true;wa.webkitPreservesPitch=true}catch(e){}
  wa.play().catch(()=>fallback&&fallback());wa.onerror=()=>fallback&&fallback()}
function playWord(w){const gg=w.g&&D.gloss[w.g];if(gg&&gg.hc){playFile(gg.hc,au.playbackRate,()=>seekWord(w));return}
  const k=w.c||wkey(w.t);
  if(k&&CLIPS.has(k)){playFile(A+'w/'+k.replace(/['\-]/g,'_')+'.mp3',au.playbackRate,()=>seekWord(w));return}
  seekWord(w)}
function tap(w){setCur(w);playWord(w);if(meanings&&w.g)openCard(w);else closeCard()}

/* ---------- storage (try/catch: private mode or full storage must never break the page) ---------- */
function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lsSet(k,v){try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){}}
const K_MY='ra-'+SLUG+'-mywords',K_TL='ra-'+SLUG+'-teacher';
let MY={};try{MY=JSON.parse(lsGet(K_MY)||'{}')||{}}catch(e){MY={}}
function saveMy(){lsSet(K_MY,JSON.stringify(MY))}
function addMy(k,how){const e=MY[k]||{t:0,s:0,b:0};e.t=Date.now();if(how==='star')e.s=1;if(how==='search'&&!e.q)e.q=1;MY[k]=e;saveMy()}
function myList(){return Object.keys(MY).filter(k=>D.gloss[k]&&(MY[k].s||MY[k].q)).sort((a,b)=>MY[b].t-MY[a].t)}

/* ---------- search index: every card word + the forms that appear in the story ---------- */
const FIRST={},FORMS={};   // key -> first occurrence (prefer the plain form), key -> set of forms
every.slice().sort((a,b)=>a.pi-b.pi||a.y-b.y||a.x-b.x).forEach(w=>{if(!w.g)return;const f=wkey(w.t);(FORMS[w.g]=FORMS[w.g]||new Set()).add(f);
  const hw=D.gloss[w.g].w.toLowerCase();if(!FIRST[w.g]||(FIRST[w.g]._f!==hw&&f===hw)){FIRST[w.g]=w;w._f=f}});
Object.keys(D.gloss).forEach(k=>{const b=D.gloss[k].b;if(b&&!FIRST[b]&&FIRST[k])FIRST[b]=FIRST[k]});
const KEYS=Object.keys(D.gloss);
function lev(a,b){const m=a.length,n=b.length;if(Math.abs(m-n)>2)return 9;let p=Array.from({length:n+1},(_,i)=>i);
  for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
function search(q){q=q.toLowerCase().replace(/[^a-z' \-]/g,'').trim();if(!q)return[];const out=[];
  KEYS.forEach(k=>{const hw=D.gloss[k].w.toLowerCase();let r=9;
    if(hw===q)r=0;else if(hw.startsWith(q))r=1;else if([...(FORMS[k]||[])].some(f=>f.startsWith(q)))r=2;
    else if(q.length>=3&&hw.includes(q))r=3;
    else if(q.length>=4){const d=Math.min(lev(q,hw),lev(q,hw.slice(0,q.length)));if(d<=(q.length>6?2:1))r=4+d}
    if(r<9)out.push([r,hw.length,k])});
  out.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);return out.slice(0,7).map(x=>x[2])}

/* ---------- search UI (collapsed by default: one 🔍 in the sticky bar) ---------- */
const bar=$('dlbar'),sbtn=$('sbtn'),sform=$('sform'),sq=$('sq'),sugg=$('sugg');let hi=-1,shown=[];
function openSearch(){bar.classList.add('searching');sform.hidden=false;sbtn.setAttribute('aria-expanded','true');sq.value='';drawSugg();sq.focus()}
function closeSearch(){bar.classList.remove('searching');sform.hidden=true;sugg.hidden=true;sbtn.setAttribute('aria-expanded','false');sq.blur()}
sbtn.onclick=openSearch;$('sx').onclick=()=>{closeSearch();sbtn.focus()};
function esc(t){return t.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function starsTxt(n){return n?'★'.repeat(n):''}
function chip(k){const b=document.createElement('button');b.type='button';b.className='chip';b.innerHTML=esc(D.gloss[k].w)+(MY[k]&&MY[k].b?'<span class="cs">'+starsTxt(MY[k].b)+'</span>':'');b.onclick=()=>choose(k);return b}
function drawSugg(){const q=sq.value;sugg.innerHTML='';hi=-1;shown=[];
  if(!q.trim()){
    const tl=teacher();if(tl.length){sugg.insertAdjacentHTML('beforeend','<div class="shead">From your teacher</div>');const c=document.createElement('div');c.className='chips';tl.forEach(k=>c.appendChild(chip(k)));sugg.appendChild(c)}
    const my=myList();if(my.length){const h=document.createElement('div');h.className='shead';h.innerHTML='<span>⭐ My words</span>';const cl=document.createElement('button');cl.type='button';cl.textContent='Clear';
      cl.onclick=()=>{MY={};saveMy();drawSugg();sq.focus()};h.appendChild(cl);sugg.appendChild(h);const c=document.createElement('div');c.className='chips';my.forEach(k=>c.appendChild(chip(k)));sugg.appendChild(c)}
    if(!tl.length&&!my.length)sugg.insertAdjacentHTML('beforeend','<div class="shint">Type a word from the story, like <b>camouflage</b>.</div>');
    sugg.hidden=false;return}
  shown=search(q);
  if(!shown.length){sugg.innerHTML='<div class="shint">No card for “'+esc(q)+'” in this story. Check the spelling, or try another word.</div>';sugg.hidden=false;return}
  const ql=q.toLowerCase().trim();
  shown.forEach((k,i)=>{const g=D.gloss[k];const b=document.createElement('button');b.type='button';b.className='sopt';b.id='so'+i;b.setAttribute('role','option');
    const w=esc(g.w);const m=g.w.toLowerCase().startsWith(ql)?'<mark>'+w.slice(0,ql.length)+'</mark>'+w.slice(ql.length):w;
    b.innerHTML=(g.img?'<img loading="lazy" alt="" src="'+picUrl(g)+'">':'')+'<span>'+m+'</span><span class="pp">'+esc(g.pos||'')+'</span>';
    b.onmousedown=e=>e.preventDefault();b.onclick=()=>choose(k);sugg.appendChild(b)});
  sugg.hidden=false}
sq.addEventListener('input',drawSugg);
sq.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!shown.length)return;e.preventDefault();hi=(hi+(e.key==='ArrowDown'?1:-1)+shown.length)%shown.length;
    sugg.querySelectorAll('.sopt').forEach((b,i)=>b.setAttribute('aria-selected',i===hi));sq.setAttribute('aria-activedescendant','so'+hi)}
  else if(e.key==='Escape'){closeSearch();sbtn.focus()}});
sform.addEventListener('submit',e=>{e.preventDefault();if(shown.length)choose(shown[Math.max(0,hi)])});
document.addEventListener('pointerdown',e=>{if(!sform.hidden&&!bar.contains(e.target))closeSearch()});

/* jump to the word in the passage, flash it, open its card */
function choose(k){closeSearch();addMy(k,'search');const w=FIRST[k];if(!w){stopAt=null;au.pause();openCard({g:k,t:D.gloss[k].w,s:-1,e:-1,pi:-1},true);return}
  stopAt=null;au.pause();
  const v=viewOf(w.pi);if(v!==view){view=v;render()}
  setCur(w);
  requestAnimationFrame(()=>{const el=w.el;if(!el)return;const r=el.getBoundingClientRect();
    const top=window.scrollY+r.top-(mq.matches?Math.max(70,innerHeight*0.14):innerHeight*0.35);
    window.scrollTo({top:Math.max(0,top),behavior:'smooth'});
    el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),3200)});
  openCard(w,true)}

/* ---------- teacher's list: ?words=camouflage,adaptation ---------- */
function resolve(t){const r=search(t);return r.length?r[0]:null}
(function(){const p=new URLSearchParams(location.search).get('words');
  if(p!=null){const ks=[];p.split(/[,;|]+/).forEach(t=>{const k=resolve(decodeURIComponent(t));if(k&&!ks.includes(k))ks.push(k)});lsSet(K_TL,ks.length?JSON.stringify(ks):null)}})();
function teacher(){try{return (JSON.parse(lsGet(K_TL)||'[]')||[]).filter(k=>D.gloss[k])}catch(e){return[]}}
function drawTeacher(){const tl=teacher(),box=$('tlist');box.innerHTML='';if(!tl.length){box.hidden=true;return}
  box.insertAdjacentHTML('beforeend','<b>📋 Words to practice</b>');tl.forEach(k=>box.appendChild(chip(k)));
  const x=document.createElement('button');x.type='button';x.className='tx';x.setAttribute('aria-label','Hide this list');x.textContent='×';
  x.onclick=()=>{lsSet(K_TL,null);drawTeacher()};box.appendChild(x);box.hidden=false}

/* ---------- word card ---------- */
const sheet=$('sheet');
function hwFile(k){const g=D.gloss[k];return g&&g.hc?g.hc:null}
function hearIt(rate){if(!sel)return;const f=hwFile(sel.g);if(f)playFile(f,rate||1,()=>playWord(sel));else playWord(sel)}
function openCard(w,fromSearch){sel=w;const g=D.gloss[w.g];
  const pic=$('cpic');if(g.img){pic.src=picUrl(g);pic.alt=g.w;pic.hidden=false}else pic.hidden=true;
  $('cword').textContent=g.w;$('cpos').textContent=g.pos;$('cdef').textContent=g.d;$('cex').textContent=g.ex;
  const st=$('star'),on=!!(MY[w.g]&&MY[w.g].s);st.setAttribute('aria-pressed',on);st.textContent=on?'★':'☆';st.setAttribute('aria-label',on?'Remove from My words':'Add to My words');
  $('fromhere').hidden=!(w.s>=0);resetSay();sheet.hidden=false;sheet.scrollTop=0;
  if(fromSearch)hearIt(1);
  prefetchEngine()}
function closeCard(){if(rec)rec.stop();sheet.hidden=true;sel=null}
$('close').onclick=closeCard;
$('again').onclick=()=>hearIt(1);
$('slowc').onclick=()=>hearIt(0.7);
$('star').onclick=()=>{if(!sel)return;const k=sel.g,e=MY[k]||{t:0,s:0,b:0};e.s=e.s?0:1;e.t=Date.now();MY[k]=e;saveMy();
  $('star').setAttribute('aria-pressed',!!e.s);$('star').textContent=e.s?'★':'☆';toast(e.s?'Added to ⭐ My words (tap 🔍 to see them)':'Removed from My words')};
$('fromhere').onclick=()=>{if(sel){stopClip();au.currentTime=Math.max(0,sel.s-0.03);stopAt=null;au.play();closeCard()}};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sform.hidden)closeCard()});
$('prev').onclick=()=>{if(view>0){view--;render();window.scrollTo({top:0})}};
$('next').onclick=()=>{if(view<G.length-1){view++;render();window.scrollTo({top:0})}};
mq.addEventListener('change',()=>{const pi=G[view][0];G=groups();view=viewOf(pi);render()});
let toastT=null;function toast(t,ms){let el=document.querySelector('.toast');if(!el){el=document.createElement('div');el.className='toast';el.setAttribute('role','status');document.body.appendChild(el)}
  el.textContent=t;el.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{el.hidden=true},ms||2200)}

/* ---------- SAY IT: the phonics-practice-site engine (Whisper tiny.en on the phone, no audio leaves it) ----------
   Recorder, microphone messages and the first-time download flow are the engine's own (ph/miaomiao-wb1-k7c2 app.js v15). */
let SAY=null,sayP=null;
function loadSay(){if(!sayP)sayP=fetch('say.json?v=4').then(r=>r.json()).then(j=>SAY=j).catch(e=>{sayP=null;throw e});return sayP}
let engP=null,CACHED=false;
function addScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.appendChild(s)})}
function prefetchEngine(){if(engP)return engP;window.RA_MT_BASE=ENGINE_BASE;
  engP=addScript(ENGINE_BASE+'lib/ort118.min.js').then(()=>addScript('lib/mt-ra.js?v=1')).catch(e=>{engP=null});
  const ep=engP;
  loadSay().catch(()=>{});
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
function scorerOff(){const b=lsGet(K_BAD);
  if(b&&b.indexOf(MT_VER)===0){const m=/ (crash|engine) (\d+)/.exec(b);if(m&&Date.now()-+m[2]<(m[1]==='crash'?7:1)*864e5)return true;lsSet(K_BAD,null)}
  return !(typeof WebAssembly==='object'&&window.MT&&typeof ort!=='undefined')}
function hasGUM(){return !!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)}
function starsNote(){return IN_WECHAT?'Stars need Safari or Chrome: '+OPEN_IN_BROWSER:'Stars need Safari or Chrome on a newer phone or iPad.'}
let AC0=null;
function unlockAudio(){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
  try{if(!AC0||AC0.state==='closed')AC0=new AC();if(AC0.state!=='running'&&AC0.resume)AC0.resume().catch(()=>{})}catch(e){AC0=null}return AC0}
function recType(){if(typeof MediaRecorder==='undefined'||!MediaRecorder.isTypeSupported)return null;
  const T=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'];for(const t of T){try{if(MediaRecorder.isTypeSupported(t))return t}catch(e){}}return null}
function rms(buf){const x=buf.getChannelData(0);let s=0,n=0;for(let i=0;i<x.length;i+=8){s+=x[i]*x[i];n++}return n?Math.sqrt(s/n):0}
let rec=null;
function record(stream,onStop){
  const maxS=5,tail=1.0;const ctx=AC0||unlockAudio();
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
let lastRec=null,meSrc=null;
function hearMe(){if(!lastRec)return;stopAt=null;au.pause();stopClip();const ctx=unlockAudio();if(!ctx)return;
  const s=ctx.createBufferSource();s.buffer=lastRec;s.connect(ctx.destination);s.start();meSrc=s}
function setLoad(text,frac){const el=$('sload');el.innerHTML='';if(!text)return;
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
function micMessage(e){
  if(e&&e.kind==='model')return 'The listening helper could not download. Check the internet (Wi-Fi is best) and tap 🎤 Say it again. 🔊 Hear it still works.';
  const n=e?(e.message==='nomic'?'nomic':e.message==='timeout'?'timeout':(e.name||e.message||'')):'';
  if(n==='nomic')return IN_WECHAT?'The microphone isn’t available in this app. '+OPEN_IN_BROWSER:'This browser can’t use the microphone. Open this page in Safari or Chrome. 🔊 Hear it still works.';
  if(n==='timeout')return IN_WECHAT?'The microphone didn’t start in WeChat. '+OPEN_IN_BROWSER:'The microphone didn’t start. If a question about the microphone is showing, tap “Allow”. Then tap 🎤 Say it again.';
  if(n==='NotAllowedError'||n==='SecurityError'||n==='PermissionDeniedError')
    return IN_WECHAT?'The microphone is blocked in WeChat. '+OPEN_IN_BROWSER+' Then tap “Allow”.':
      IS_IOS?'The microphone is blocked. Open Settings > '+(/CriOS/.test(UA)?'Chrome':'Safari')+' > Microphone and choose Allow. Then tap 🎤 Say it again.':
      'The microphone is blocked. Allow the microphone for this page in the browser settings, then tap 🎤 Say it again.';
  if(n==='NotFoundError'||n==='DevicesNotFoundError'||n==='OverconstrainedError')return 'No microphone was found on this device. 🔊 Hear it still works.';
  if(n==='NotReadableError'||n==='TrackStartError'||n==='AbortError')return 'The microphone is busy (another app or call may be using it). Close it and tap 🎤 Say it again.';
  return IN_WECHAT?'The microphone could not start. '+OPEN_IN_BROWSER:'The microphone could not start. Tap 🎤 Say it again, or open this page in Safari or Chrome.'}
const AUDIO={audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}};
function askMic(){let done=false,hint,kill;return new Promise((res,rej)=>{let p;
  try{p=navigator.mediaDevices.getUserMedia(AUDIO)}catch(e){return rej(e)}
  hint=setTimeout(()=>{if(!done)msg('Waiting for the microphone… If a question about the microphone is showing, tap “Allow”.')},4000);
  kill=setTimeout(()=>{if(!done){done=true;rej(new Error('timeout'))}},15000);
  p.then(s=>{if(done){s.getTracks().forEach(t=>t.stop());return}done=true;clearTimeout(hint);clearTimeout(kill);res(s)},
    e=>{if(done)return;done=true;clearTimeout(hint);clearTimeout(kill);rej(e)})})}

/* the Say-it block */
const sayEl=$('say'),partsEl=$('parts'),st3=$('st3'),smsg=$('smsg'),sayb=$('sayb'),meb=$('me');
let micStarting=false;
function msg(t,good){smsg.textContent=t||'';smsg.className='smsg'+(good?' good':'')}
function hwOf(k){return D.gloss[k].w}
function drawParts(item,red){partsEl.innerHTML='';const w=item.w;
  item.ch.forEach((g,i)=>{if(i){const d=document.createElement('span');d.className='dot';d.textContent=w[item.ch[i-1][1]]===' '?' ':'·';partsEl.appendChild(d)}
    const s=document.createElement('span');s.className='gp'+(red==null?'':red[i]?' bad':' ok');s.textContent=w.slice(g[0],g[1]).trim();partsEl.appendChild(s)})}
function drawStars(n){if(n==null){st3.innerHTML='';st3.removeAttribute('aria-label');return}
  st3.innerHTML='★'.repeat(n)+'<span class="e">'+'★'.repeat(3-n)+'</span>';st3.setAttribute('aria-label',n+' of 3 stars')}
function resetSay(){if(rec)rec.stop();sayEl.hidden=true;lastRec=null;meb.hidden=true;drawStars(null);msg('');setLoad('');sayb.textContent='🎤 Say it';sayb.classList.remove('rec');sayb.disabled=false}
function showSay(){if(!sel)return null;const k=sel.g,hw=hwOf(k);const item=SAY&&SAY[hw];
  sayEl.hidden=false;if(item)drawParts(item,null);else partsEl.textContent=hw;return item}
sayb.onclick=function(){
  if(rec){rec.stop();return}
  stopAt=null;au.pause();stopClip();
  if(micStarting){msg('Waiting for the microphone… If a question about the microphone is showing, tap “Allow”.');return}
  unlockAudio();
  sayEl.hidden=false;if(SAY)showSay();else{partsEl.textContent=sel?hwOf(sel.g):'';loadSay().then(()=>{if(sel)showSay()}).catch(()=>{})}
  drawStars(null);msg('');
  if(!hasGUM()){msg(micMessage(new Error('nomic')));return}
  const off=badMark(),first=!off&&!(window.MT&&window.MT.ready())&&!CACHED;
  micStarting=true;const p=askMic();   // inside the tap (iOS)
  if(first){   // engine rule: 1) microphone allowed, 2) download the helper once, 3) she taps Say it again
    p.then(s=>{s.getTracks().forEach(t=>t.stop());return Promise.all([ensureModel(),loadSay()])})
     .then(()=>{msg('Ready! Tap 🎤 Say it and say the word.',true)})
     .catch(e=>{if(e&&e.kind==='engine'){msg('Stars can’t start on this device. Tap 🎤 Say it to record yourself and compare. '+starsNote());return}msg(micMessage(e))})
     .then(()=>{micStarting=false});
    return}
  p.then(s=>{micStarting=false;const k=sel&&sel.g;
    sayb.textContent='⏹ Stop';sayb.classList.add('rec');msg('Say it now…');
    // the model may still be starting from the phone's cache: load it while she speaks
    const ready=off?Promise.resolve():Promise.all([ensureModel(),loadSay()]).catch(e=>e);
    record(s,(buf,heard)=>{sayb.textContent='🎤 Say it';sayb.classList.remove('rec');
      lastRec=buf;meb.hidden=!buf;
      if(!sel||sel.g!==k)return;
      if(!heard){msg('I didn’t hear you. Tap 🎤 Say it and say the word out loud.');return}
      ready.then(r=>{
        if(r instanceof Error||scorerOff()||!window.MT.ready()){msg('Here is your voice. Tap 🔊 Hear it and compare. '+(r&&r.kind==='model'?micMessage(r):starsNote()));hearMe();return}
        const item=SAY[hwOf(k)];if(!item){msg('Here is your voice. Tap 🔊 Hear it and compare.');hearMe();return}
        msg('Listening…');sayb.disabled=true;
        return window.MT.to16k(buf).then(x=>window.MT.scoreWordAll(x,item)).then(r=>{sayb.disabled=false;
          const res=judge(item,r);window.__raLast={t:r.t,m:res.m,s5:res.s5,rival:res.rival,stars:res.stars};if(!sel||sel.g!==k)return;
          drawParts(item,res.red);drawStars(res.stars);
          const e=MY[k]||{t:Date.now(),s:0,b:0};if(res.stars>(e.b||0)){e.b=res.stars;MY[k]=e;saveMy()}
          msg(...feedback(res));
        }).catch(()=>{sayb.disabled=false;msg('Something went wrong. Tap 🎤 Say it and try again.')})})})},
  e=>{micStarting=false;msg(micMessage(e))})};
meb.onclick=hearMe;

/* stars and green/red parts.
   Stars: the engine's own 5-star rule with the engine's thresholds (t5, m5 from native reference voices; real-word
   competitors), shown on 3 stars: engine 5 = ★★★ (mastered), 4 = ★★, 3 = ★, 1-2 = no star.
   Parts: a part is red when a likely slip in that part (or a real word that differs there) fits her voice too well
   (per-part threshold g5 from the same reference voices), or when the target's own sound tokens there are weak. */
function judge(item,r){
  const t=r.t,fits=r.fits,n=item.ch.length,red=new Array(n).fill(false);
  let best=-1e9,bi=-1;item.ck.forEach((k,i)=>{if(k==='r'&&fits[i]>best){best=fits[i];bi=i}});
  const m=bi<0?5:t-best;let s5=window.MT.starsWord(t,m,item.t5,item.m5);
  item.ck.forEach((k,i)=>{const gm=t-fits[i];
    if(k==='r'){if(gm<item.m5)item.cg[i].forEach(g=>red[g]=true)}
    else{const g=item.cg[i][0];if(gm<item.g5[g])red[g]=true}});
  // lesson twins (leaf/leave, shapes/shape): a card word that is one sound away from another card word must beat it clearly
  (item.tw||[]).forEach(([i,need])=>{if(t-fits[i]<need){if(s5>=5)s5=4;item.cg[i].forEach(g=>red[g]=true)}});
  // weak sound tokens mark parts only when no rival or slip already shows which part to fix (keeps "sh" alone red for sells/shells)
  if(!red.some(x=>x)&&t<item.t5&&r.tok){const sp=item.tsp[r.tv]||[];r.tok.forEach((lp,j)=>{if(lp<item.t5&&sp[j])item.ch.forEach((g,gi)=>{if(g[0]<sp[j][1]&&sp[j][0]<g[1])red[gi]=true})})}
  let anyRed=red.some(x=>x);
  if(s5>=5&&anyRed)s5=4;                       // a part that needs work: not mastered yet
  if(s5<5&&!anyRed){red.fill(true);anyRed=true}
  if(s5>=5)red.fill(false);
  const stars=s5>=5?3:s5===4?2:s5===3?1:0;
  return {stars,red,s5,t,m,rival:bi>=0?item.cw[bi]:null}}
function feedback(res){
  if(res.stars===3)return ['Great! You said it! 🎉',true];
  if(res.stars===2)return ['Almost! Say the red part again.',false];
  if(res.stars===1)return ['Good try. Tap 🔊 Hear it, then say it again.',false];
  return ['That sounded like a different word. Tap 🔊 Hear it, then try again.',false]}

/* test hook (Playwright): score a recorded clip URL against a word, exactly like the button does */
window.__raScore=async function(url,hw){window.RA_MT_BASE=ENGINE_BASE;await prefetchEngine();await loadSay();await window.MT.load();
  const ab=await (await fetch(url)).arrayBuffer();const ctx=new (window.AudioContext||window.webkitAudioContext)();
  const buf=await new Promise((res,rej)=>{const p=ctx.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej)});
  const x=await window.MT.to16k(buf);const item=SAY[hw];const r=await window.MT.scoreWordAll(x,item);const j=judge(item,r);
  return {hw,stars:j.stars,s5:j.s5,t:r.t,m:j.m,rival:j.rival,red:j.red,parts:item.ch.map(g=>item.w.slice(g[0],g[1]).trim())}};
window.__raShow=function(k,res){const w=FIRST[k];openCard(w);const item=SAY[hwOf(k)];sayEl.hidden=false;drawParts(item,res.red);drawStars(res.stars);lastRec=null;meb.hidden=false;msg(...feedback(res))};

render();tick();drawTeacher();
})();
