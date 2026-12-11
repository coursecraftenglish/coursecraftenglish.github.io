/* Personal practice page (Teacher Omar). Everything comes from data.json + the shared word library (ra/_lib/words/).
   Say it = the read-along / phonics-site engine (Whisper tiny.en on the phone; no audio ever leaves the phone).
   Progress (best stars per word, sentence tries) lives only in this phone's localStorage. */
(async function(){
'use strict';
const $=id=>document.getElementById(id);
const ENGINE_BASE=location.origin+'/ph/miaomiao-wb1-k7c2/';   // shared speech model (same files and phone cache as her phonics site)
let D;
try{D=await (await fetch('data.json?t='+Date.now(),{cache:'no-store'})).json()}catch(e){document.body.insertAdjacentHTML('afterbegin','<p style="padding:20px">Please check the internet and open the page again.</p>');return}
const LIB=D.lib;
const first=D.student.split(' ').length>1?D.student:D.student;   // first name only (e.g. "Miao Miao")
const K='pp-'+location.pathname.replace(/[^a-z0-9]/gi,'').slice(-24);

/* ---------- storage (try/catch: private mode, full storage) ---------- */
function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lsSet(k,v){try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v);return true}catch(e){return false}}
let P;try{P=JSON.parse(lsGet(K)||'{}')||{}}catch(e){P={}}
P.b=P.b||{};P.d=P.d||{};P.sent=P.sent||{};
function save(){if(!lsSet(K,JSON.stringify(P)))toast('Stars could not be saved on this phone (storage is full or private mode).',3500)}
const best=k=>P.b[k]||0;
const mastered=k=>best(k)>=3;

/* ---------- library cards ---------- */
const CARD={},SAYS={};
function card(k){if(!CARD[k])CARD[k]=fetch(LIB+k+'/card.json').then(r=>{if(!r.ok)throw 0;return r.json()}).catch(e=>{delete CARD[k];throw e});return CARD[k]}
function sayItem(k){if(!SAYS[k])SAYS[k]=fetch(LIB+k+'/say.json').then(r=>r.ok?r.json():null).catch(()=>null);return SAYS[k]}
const pic=k=>LIB+k+'/picture.jpg', clip=k=>LIB+k+'/clip.mp3';
const label=k=>k.split('__')[0].replace(/_/g,' ');

/* ---------- header ---------- */
$('title').textContent=first+'’s Practice Page';
document.title=first+'’s Practice Page';
$('lesson').textContent=D.lesson;
const dt=new Date(D.date+'T12:00:00');
$('date').textContent='Updated '+dt.toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});

/* ---------- word buttons ---------- */
function starsHTML(n){return '★'.repeat(n)+'<span class="e">'+'★'.repeat(3-n)+'</span>'}
function wbtn(k){const b=document.createElement('button');b.type='button';b.className='wbtn'+(mastered(k)?' done':'');b.dataset.k=k;
  b.innerHTML='<img alt="" loading="lazy" src="'+pic(k)+'"><span><span class="ww'+(label(k).length>11?' xlong':label(k).length>8?' long':'')+'">'+label(k)+'</span><br><span class="ws" aria-label="'+best(k)+' of 3 stars">'+starsHTML(best(k))+'</span></span>';
  const im=b.querySelector('img');im.onerror=()=>{im.style.visibility='hidden'};
  b.onclick=()=>openCard(k);return b}
function current(){return D.words.concat(D.queue||[]).filter((k,i,a)=>a.indexOf(k)===i&&!mastered(k)).slice(0,D.show||5)}
function drawWords(){const g=$('wgrid');g.innerHTML='';const c=current();
  if(!c.length){g.innerHTML='<p class="help">Wow! You mastered every word. 🎉 Teacher Omar will add new ones soon.</p>';return}
  c.forEach(k=>g.appendChild(wbtn(k)))}
function drawSound(){const s=D.sound;$('sttl').textContent=s.title;$('show').textContent=s.how;$('stip').textContent=s.tip;
  const g=$('sgrid');g.innerHTML='';s.words.forEach(k=>g.appendChild(wbtn(k)))}
function allKeys(){return D.words.concat(D.queue||[],D.sound.words)}
function drawWall(){const w=$('wall');w.innerHTML='';
  const m=Object.keys(P.b).filter(mastered).sort((a,b)=>(P.d[a]||0)-(P.d[b]||0));
  m.forEach(k=>{const s=document.createElement('span');s.className='m';s.textContent=label(k);w.appendChild(s)});
  $('wallnote').textContent=m.length?('You mastered '+m.length+' word'+(m.length>1?'s':'')+'! Keep going!'):'Get ★★★ on a word and it moves here.'}
function redraw(){drawWords();drawSound();drawWall()}

/* ---------- audio ---------- */
const au=$('au');
let meSrc=null;
function stopAll(){try{au.pause()}catch(e){}if(meSrc){try{meSrc.stop()}catch(e){}meSrc=null}}
function play(src,rate){stopAll();au.src=src;au.playbackRate=rate||1;try{au.preservesPitch=true;au.webkitPreservesPitch=true}catch(e){}
  const p=au.play();if(p&&p.catch)p.catch(()=>{})}

/* ---------- word card ---------- */
const sheet=$('sheet');let sel=null;
async function openCard(k){sel=k;resetSay();
  $('cword').textContent=label(k);$('cpos').textContent='';$('cdef').textContent='';$('cex').textContent='';
  const im=$('cpic');im.hidden=false;im.src=pic(k);im.onerror=()=>{im.hidden=true};
  sheet.hidden=false;play(clip(k),1);prefetchEngine();sayItem(k);
  try{const c=await card(k);if(sel!==k)return;$('cword').textContent=c.word;$('cpos').textContent=c.part_of_speech||'';$('cdef').textContent=c.definition||'';$('cex').textContent=c.example?('“'+c.example+'”'):''}catch(e){if(sel===k)$('cdef').textContent='(Check the internet to see the meaning.)'}}
function closeCard(){if(rec)rec.stop();stopAll();sheet.hidden=true;sel=null;redraw()}
$('close').onclick=closeCard;
sheet.addEventListener('click',e=>{if(e.target===sheet)closeCard()});
$('again').onclick=()=>{if(sel)play(clip(sel),1)};
$('slowc').onclick=()=>{if(sel)play(clip(sel),0.7)};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('share').hidden)$('share').hidden=true;else if(!sheet.hidden)closeCard()}});
let toastT=null;function toast(t,ms){let el=document.querySelector('.toast');if(!el){el=document.createElement('div');el.className='toast';el.setAttribute('role','status');document.body.appendChild(el)}
  el.textContent=t;el.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{el.hidden=true},ms||2200)}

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

/* ---------- Say it (word card) ---------- */
const sayEl=$('say'),partsEl=$('parts'),st3=$('st3'),smsg=$('smsg'),sayb=$('sayb'),meb=$('me');
let micStarting=false,lastRec=null;
function msg(t,good){smsg.textContent=t||'';smsg.className='smsg'+(good?' good':'')}
function drawParts(item,red){partsEl.innerHTML='';const w=item.w;
  item.ch.forEach((g,i)=>{if(i){const d=document.createElement('span');d.className='dot';d.textContent=w[item.ch[i-1][1]]===' '?' ':'·';partsEl.appendChild(d)}
    const s=document.createElement('span');s.className='gp'+(red==null?'':red[i]?' bad':' ok');s.textContent=w.slice(g[0],g[1]).trim();partsEl.appendChild(s)})}
function drawStars(n){if(n==null){st3.innerHTML='';st3.removeAttribute('aria-label');return}
  st3.innerHTML=starsHTML(n);st3.setAttribute('aria-label',n+' of 3 stars')}
function resetSay(){if(rec)rec.stop();sayEl.hidden=true;lastRec=null;meb.hidden=true;drawStars(null);msg('');loadEl=$('sload');setLoad('');sayb.textContent='🎤 Say it';sayb.classList.remove('on');sayb.disabled=false}
async function showSay(k){const item=await sayItem(k);if(sel!==k)return null;sayEl.hidden=false;if(item)drawParts(item,null);else partsEl.textContent=label(k);return item}
sayb.onclick=function(){
  if(rec){rec.stop();return}
  stopAll();loadEl=$('sload');
  if(micStarting){msg('Waiting for the microphone… If a question about the microphone is showing, tap “Allow”.');return}
  unlockAudio();const k=sel;if(!k)return;
  sayEl.hidden=false;showSay(k);drawStars(null);msg('');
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
          drawParts(item,res.red);drawStars(res.stars);addStars(k,res.stars);
          msg(...feedback(res,item));
        }).catch(()=>{sayb.disabled=false;msg('Something went wrong. Tap 🎤 Say it and try again.')})})})},
  e=>{micStarting=false;msg(micMessage(e))})};
meb.onclick=()=>playBuf(lastRec);
function addStars(k,n){if(n>best(k)){P.b[k]=n;if(n>=3&&!P.d[k])P.d[k]=Date.now();save();if(n>=3)toast('⭐ “'+label(k)+'” mastered! It moved to your wall.',2600)}}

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
function feedback(res,item){
  if(res.stars===3)return ['Great! You said it! 🎉',true];
  if(item&&/s$/.test(item.w)&&res.red[res.red.length-1]&&res.red.filter(Boolean).length===1)return ['So close! Say the s at the very end: sss 🐍',false];
  if(res.stars===2)return ['Almost! Say the red part again.',false];
  if(res.stars===1)return ['Good try. Tap 🔊 Hear it, then say it again.',false];
  return ['That sounded like a different word. Tap 🔊 Hear it, then try again.',false]}

/* ---------- sound section ---------- */
$('splay').onclick=()=>play(D.sound.audio,1);

/* ---------- sentence ---------- */
const S=D.sentence,srec=$('srec'),sme=$('sme'),smsg2=$('smsg2');let sentRec=null,sentStarting=false;
function drawSent(red){const el=$('stext');el.innerHTML='';
  S.check.words.forEach((w,i)=>{if(i)el.appendChild(document.createTextNode(' '));const s=document.createElement('span');s.className='wd'+(red==null?'':red[i]?' bad':' ok');s.textContent=w;el.appendChild(s)})}
function msg2(t,good){smsg2.textContent=t||'';smsg2.className='smsg'+(good?' good':'')}
$('snote').textContent=S.note;
$('shear').onclick=()=>play(S.audio,1);
sme.onclick=()=>playBuf(sentRec);
srec.onclick=function(){
  if(rec){rec.stop();return}
  stopAll();loadEl=$('sload2');
  if(sentStarting){msg2('Waiting for the microphone… If a question is showing, tap “Allow”.');return}
  unlockAudio();drawSent(null);msg2('');
  if(!hasGUM()){msg2(micMessage(new Error('nomic'),'🎤 Record'));return}
  sentStarting=true;prefetchEngine();
  askMic(()=>msg2('Waiting for the microphone… If a question is showing, tap “Allow”.')).then(s=>{sentStarting=false;
    srec.textContent='⏹ Stop';srec.classList.add('on');msg2('Read the sentence now… Tap ⏹ when you finish.');
    const off=badMark();
    const ready=off?Promise.resolve(new Error('off')):ensureModel().catch(e=>e);
    record(s,(buf,heard)=>{srec.textContent='🎤 Record';srec.classList.remove('on');
      sentRec=buf;sme.hidden=!buf;
      if(!heard){msg2('I didn’t hear you. Tap 🎤 Record and read it out loud.');return}
      P.sent.n=(P.sent.n||0)+1;P.sent.t=Date.now();save();
      ready.then(r=>{
        if(r instanceof Error||scorerOff()||!window.MT.ready()){msg2('Great reading! Tap ▶ Hear yourself, then 🔊 Hear it, and compare.',true);return}
        msg2('Listening…');srec.disabled=true;
        return window.MT.to16k(buf).then(x=>window.MT.scoreSent(x,S.check)).then(res=>{srec.disabled=false;
          const red=res.words.map(v=>v<S.check.ok);window.__ppSent={words:res.words,red};drawSent(red);
          const nRed=red.filter(Boolean).length;
          if(!nRed){P.sent.ok=(P.sent.ok||0)+1;save();msg2('Smooth and clear! 🎉 Tap ▶ Hear yourself.',true)}
          else msg2('Nice reading! Practice the pink word'+(nRed>1?'s':'')+', then read the whole sentence again.');
        }).catch(()=>{srec.disabled=false;msg2('Tap ▶ Hear yourself, then 🔊 Hear it, and compare.')})})},12,2.0)},
  e=>{sentStarting=false;msg2(micMessage(e,'🎤 Record'))})};

/* ---------- share picture ---------- */
function wrap(ctx,text,x,y,maxW,lh){const words=text.split(' ');let line='';for(const w of words){const t=line?line+' '+w:w;if(ctx.measureText(t).width>maxW&&line){ctx.fillText(line,x,y);y+=lh;line=w}else line=t}if(line){ctx.fillText(line,x,y);y+=lh}return y}
function rr(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function makePicture(){
  const W=1080,FONT='-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",Roboto,Arial,sans-serif';
  const rows=D.words.concat(D.sound.words).filter((k,i,a)=>a.indexOf(k)===i);
  const extra=Object.keys(P.b).filter(k=>mastered(k)&&rows.indexOf(k)<0);rows.push(...extra);
  const m=Object.keys(P.b).filter(mastered);
  const H=470+rows.length*84+60+Math.max(1,Math.ceil(m.length/3))*70+230;
  const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  const g=x.createLinearGradient(0,0,W,360);g.addColorStop(0,'#ffd9a8');g.addColorStop(.55,'#ffc2d1');g.addColorStop(1,'#d9ccff');
  x.fillStyle='#fff8ee';x.fillRect(0,0,W,H);x.fillStyle=g;rr(x,0,-40,W,400,60);x.fill();
  x.textAlign='center';x.fillStyle='#2b2340';x.font='800 64px '+FONT;x.fillText(first+'’s Stars',W/2,120);
  x.font='600 38px '+FONT;x.fillText(D.lesson,W/2,185);
  const today=new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});
  x.font='34px '+FONT;x.fillStyle='#5b5170';x.fillText(today,W/2,240);
  const tot=rows.reduce((a,k)=>a+best(k),0);
  x.font='700 40px '+FONT;x.fillStyle='#2b2340';x.fillText('★ '+tot+' stars · '+m.length+' word'+(m.length===1?'':'s')+' mastered',W/2,310);
  let y=470;x.textAlign='left';
  rows.forEach((k,i)=>{x.fillStyle=mastered(k)?'#effbf3':'#ffffff';rr(x,60,y-58,W-120,72,20);x.fill();
    x.strokeStyle=mastered(k)?'#9be3b6':'#f0e3cf';x.lineWidth=3;x.stroke();
    x.fillStyle='#2b2340';x.font='700 40px '+FONT;x.fillText(label(k),90,y-8);
    x.textAlign='right';x.font='48px '+FONT;const n=best(k);
    x.fillStyle='#ffb800';x.fillText('★'.repeat(n),W-90-(3-n)*48,y-6);x.fillStyle='#e3dccf';x.fillText('★'.repeat(3-n),W-90,y-6);
    x.textAlign='left';y+=84});
  y+=30;x.font='700 40px '+FONT;x.fillStyle='#2b2340';x.fillText('Words I’ve mastered',70,y);y+=60;
  x.font='600 36px '+FONT;x.fillStyle='#1f7a45';
  if(!m.length){x.fillStyle='#6d6680';x.fillText('(none yet, I’m practicing!)',70,y);y+=70}
  else{let col=0;m.forEach(k=>{x.fillText('⭐ '+label(k),70+col*320,y);col++;if(col===3){col=0;y+=70}});if(col)y+=70}
  x.fillStyle='#2b2340';x.font='36px '+FONT;
  y=wrap(x,'Sentence practice: '+(P.sent.n?('read '+P.sent.n+' time'+(P.sent.n>1?'s':'')+(P.sent.ok?', smooth '+P.sent.ok+'×':'')):'not yet'),70,y+10,W-140,46);
  x.textAlign='center';x.fillStyle='#7b5cff';x.font='600 32px '+FONT;x.fillText('For Teacher Omar · CourseCraft English',W/2,H-40);
  return c}
$('send').onclick=()=>{try{const c=makePicture();const url=c.toDataURL('image/png');$('shimg').src=url;$('shdl').href=url;$('share').hidden=false;window.__ppShare=url.length}catch(e){toast('The picture could not be made on this phone.',3000)}};
$('sclose').onclick=()=>{$('share').hidden=true};
$('share').addEventListener('click',e=>{if(e.target===$('share'))$('share').hidden=true});

/* test hooks (Playwright): score a clip URL against a library word exactly like the Say it button */
window.__ppScore=async function(url,k){window.RA_MT_BASE=ENGINE_BASE;await prefetchEngine();await window.MT.load();const item=await sayItem(k);
  const ab=await (await fetch(url)).arrayBuffer();const ctx=new (window.AudioContext||window.webkitAudioContext)();
  const buf=await new Promise((res,rej)=>{const p=ctx.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej)});
  const x=await window.MT.to16k(buf);const r=await window.MT.scoreWordAll(x,item);const j=judge(item,r);
  return {k,stars:j.stars,s5:j.s5,t:r.t,m:j.m,rival:j.rival,red:j.red,parts:item.ch.map(g=>item.w.slice(g[0],g[1]).trim())}};
window.__ppShow=async function(k,res){await openCard(k);const item=await sayItem(k);sayEl.hidden=false;drawParts(item,res.red);drawStars(res.stars);meb.hidden=false;msg(...feedback(res,item));addStars(k,res.stars)};
window.__ppSentScore=async function(url){await prefetchEngine();await window.MT.load();const ab=await (await fetch(url)).arrayBuffer();const ctx=new (window.AudioContext||window.webkitAudioContext)();
  const buf=await new Promise((res,rej)=>{const p=ctx.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej)});const x=await window.MT.to16k(buf);const r=await window.MT.scoreSent(x,S.check);
  const red=r.words.map(v=>v<S.check.ok);drawSent(red);return {words:r.words,red}};

drawSent(null);redraw();
})();
