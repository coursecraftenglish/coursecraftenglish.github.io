(function () {
  'use strict';
  var DATA = null, KEY = 'ph-mm1', prog = {};
  var $app = document.getElementById('app'), $sheet = document.getElementById('sheet'), $toast = document.getElementById('toast');
  var UNITC = { 1: '#f28c28', 2: '#2f8fe0', 3: '#3aa64a', 4: '#8f4fd1' };
  var UNITN = { 1: 'Unit 1 · c says /k/', 2: 'Unit 2 · s at the end (cats)', 3: 'Unit 3 · action words + s (runs)', 4: 'Unit 4 · g says /g/' };

  /* ---------- progress ---------- */
  function loadProg() { try { prog = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { prog = {}; } }
  function saveProg() { try { localStorage.setItem(KEY, JSON.stringify(prog)); } catch (e) {} }
  function best(id) { return prog[id] || 0; }
  function setBest(id, s) { if (s > best(id)) { prog[id] = s; saveProg(); } }
  function mastered(id) { return best(id) >= 5; }

  /* ---------- helpers ---------- */
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'html') e.innerHTML = attrs[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function toast(t, ms) {
    $toast.textContent = t; $toast.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { $toast.hidden = true; }, ms || 2600);
  }
  /* Nov 29, 2026 (Pilot Packet 1): when data.json has a 'packet', home and Page ◀ ▶ walk only the packet's pages and
     every label shows the PRINTED packet page number (p.pn); the URL hash stays #p<WB1 n> (what the QR codes open). */
  function VIS() { return DATA.packet ? DATA.packet.pages.map(function (x) { return pageByN(x.n); }) : DATA.pages; }
  function PN(p) { return p.pn || p.n; }
  function pageByN(n) { for (var i = 0; i < DATA.pages.length; i++) if (DATA.pages[i].n === n) return DATA.pages[i]; return null; }
  function starsHTML(n) { var s = ''; for (var i = 1; i <= 5; i++) s += '<span class="' + (i <= n ? 'on' : '') + '">★</span>'; return s; }

  /* ---------- groups (days) ---------- */
  function groups() {
    var g = [], map = {};
    VIS().forEach(function (p) {
      var key, label;
      if (!p.unit) { key = 'front'; label = 'Start here'; }
      else if (p.type === 'READ' || p.type === 'STORY' || p.type === 'WRITE') { var d = /Day (\d)/.exec(p.day)[1]; key = 'u' + p.unit + 'd' + d; label = 'Day ' + d; }
      else if (p.type === 'CHECK') { key = 'u' + p.unit + 'c'; label = DATA.packet ? 'Day 4 · Check' : 'Check'; }
      else { key = 'u' + p.unit + 'r'; label = 'Try again'; }
      if (!map[key]) { map[key] = { key: key, unit: p.unit, label: label, pages: [] }; g.push(map[key]); }
      map[key].pages.push(p);
    });
    return g;
  }
  function groupOf(p) { var G = groups(); for (var i = 0; i < G.length; i++) if (G[i].pages.indexOf(p) >= 0) return G[i]; return { pages: [p], unit: p.unit }; }
  function groupItems(gr) { var it = []; gr.pages.forEach(function (p) { p.items.forEach(function (x) { if (it.indexOf(x) < 0) it.push(x); }); }); return it; }
  function itemKey(x) { return x.indexOf('w:') === 0 ? x : x; }
  function countDone(items) { return items.filter(function (x) { return mastered(itemKey(x)); }).length; }
  function tabName(p) {
    return { COVER: 'Cover', 'HOW_TO_USE (grown-up)': 'How to use', MY_PATH: 'My Path', READ: 'Read', STORY: 'Story', WRITE: 'Write', CHECK: 'Check', RETAKE_PRACTICE: 'Try again', RETAKE_CHECK: 'Try again check' }[p.type] || p.type;
  }
  function pageTitle(p) {
    if (!p.unit) return (DATA.packet ? 'Packet 1 · ' : 'Workbook 1 · ') + tabName(p);
    if (DATA.packet) return p.type === 'CHECK' ? 'Day 4 · Check' : p.day.replace(/^Unit \d+ · /, '');   // REVIEW_packet1 T3: no "Unit 1" in the packet
    return p.day.replace(' · ', ' · ');
  }

  /* ---------- audio ---------- */
  var player = new Audio(); player.preload = 'auto';
  var playToken = 0, rafId = 0;
  function stopAudio() { playToken++; try { player.pause(); } catch (e) {} cancelAnimationFrame(rafId); clearHL(); }
  function clearHL() { document.querySelectorAll('.hl').forEach(function (e) { e.classList.remove('hl'); }); document.querySelectorAll('.hs.playing, .line.playing, .bigbtn.playing').forEach(function (e) { e.classList.remove('playing'); }); }
  function playSrc(src, from, to, onTime) {
    var tok = playToken;
    return new Promise(function (res) {
      var url = src;
      function go() {
        if (tok !== playToken) return res(false);
        // always start at `from` (or 0): a clip that was paused mid-way or ended must not resume where it stopped
        var p = player.play();
        if (p && p.catch) p.catch(function () { res(false); });
        try { if (from || player.currentTime > 0.05 || player.ended) player.currentTime = from || 0; } catch (e) {}
        function loop() {
          if (tok !== playToken) return res(false);
          var t = player.currentTime;
          if (onTime) onTime(t);
          if ((to && t >= to) || player.ended) { if (to) player.pause(); return res(true); }
          rafId = requestAnimationFrame(loop);
        }
        rafId = requestAnimationFrame(loop);
      }
      if (player.getAttribute('data-src') !== url) {
        player.setAttribute('data-src', url); player.src = url;
        var ok = false;
        player.oncanplay = function () { if (!ok) { ok = true; go(); } };
        player.onerror = function () { res(false); };
        player.load();
      } else go();
    });
  }
  function playList(list, gap) {
    stopAudio(); var tok = playToken, i = 0;
    function next() {
      if (tok !== playToken || i >= list.length) return Promise.resolve();
      return playSrc(list[i++]).then(function () {
        return new Promise(function (r) { setTimeout(r, gap || 300); });
      }).then(next);
    }
    return next();
  }
  /* light a tapped box while its clip plays: added AFTER playList's stopAudio (which clears highlights),
     removed when this clip ends; a newer tap clears it through stopAudio -> clearHL */
  function lightWhilePlaying(b, pr) {
    var tok = playToken; b.classList.add('playing');
    pr.then(function () { if (tok === playToken) b.classList.remove('playing'); });
  }
  /* sentence playback with word highlighting */
  function playSentence(s, spans, wordIdx) {
    stopAudio();
    var off = s.seg ? s.seg[0] : 0, end = s.seg ? s.seg[1] : 0;
    if (wordIdx != null) {
      var tm = s.tm[wordIdx];
      spans[wordIdx].classList.add('hl');
      return playSrc(s.a, off + Math.max(0, tm[0] - 0.06), off + tm[1] + 0.08).then(clearHL);
    }
    return playSrc(s.a, off, end || 0, function (t) {
      var rt = t - off;
      for (var i = 0; i < spans.length; i++) {
        var on = s.tm[i] && rt >= s.tm[i][0] - 0.02 && rt < s.tm[i][1] + 0.05;
        spans[i].classList.toggle('hl', !!on);
      }
    }).then(clearHL);
  }

  /* ---------- recorder ----------
     Nov 30, 2026 (iPad/iPhone report "My turn does nothing"):
     - getUserMedia and the AudioContext unlock happen INSIDE the tap (iOS needs the user gesture); one shared
       AudioContext, resumed in every tap, is used for recording and for Hear me.
     - The first tap only checks the microphone and downloads the listening helper; then it says "Ready! Tap My turn".
       (Before, it recorded automatically after a long download, outside the tap.)
     - Every way it can fail shows a message: no microphone API, blocked, no microphone, busy, no answer from the
       microphone (WeChat on iPhone can leave getUserMedia hanging), download failed, engine failed, no sound.
     - If the speech engine cannot run on this device (or the tab died while it was starting), My turn still records
       and plays her voice back so she can compare, with a note that stars need Safari or Chrome.
     - A MediaRecorder (audio/mp4 on iOS, webm/ogg elsewhere, picked by isTypeSupported) records in parallel as a
       backup when the AudioContext gives no samples. */
  var UA = navigator.userAgent || '';
  var IN_WECHAT = /MicroMessenger/i.test(UA);
  var IS_IOS = /iPad|iPhone|iPod/.test(UA) || (/Macintosh/.test(UA) && (navigator.maxTouchPoints || 0) > 1);
  var OPEN_IN_BROWSER = IS_IOS ? 'Tap ··· (top right) and choose “Open in Safari”.' : 'Tap ··· (top right) and choose “Open in browser”.';
  var MT_VER = 'ort-1.18.0';   // engine version: a crash/failure mark only counts for this version
  var K_TRY = 'ph-mt-try', K_BAD = 'ph-mt-bad';
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  // the tab died while the engine was STARTING last time (the few seconds after the download, when iOS may kill a tab
  // that uses too much memory): use record-and-compare instead. The mark is only set while the page is visible and is
  // dropped on a normal close (pagehide) or when the page goes to the background; it expires after 7 days.
  (function () { var t = lsGet(K_TRY); if (t && t.indexOf(MT_VER) === 0) lsSet(K_BAD, MT_VER + ' crash ' + Date.now()); lsSet(K_TRY, null); })();
  window.addEventListener('pagehide', function () { lsSet(K_TRY, null); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) lsSet(K_TRY, null); });
  function scorerOff() {
    var b = lsGet(K_BAD);
    if (b && b.indexOf(MT_VER) === 0) {
      var m = / (crash|engine) (\d+)/.exec(b);   // review M3: both marks expire (crash 7 days, engine error 1 day)
      if (m && Date.now() - +m[2] < (m[1] === 'crash' ? 7 : 1) * 864e5) return true;
      lsSet(K_BAD, null);
    }
    return !(typeof WebAssembly === 'object' && window.MT && typeof ort !== 'undefined');
  }
  function hasGUM() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
  function starsNote() { return IN_WECHAT ? 'Stars need Safari or Chrome: tap ··· (top right) and choose “Open in ' + (IS_IOS ? 'Safari' : 'browser') + '”.' : 'Stars need Safari or Chrome on a newer phone or iPad.'; }

  var AC0 = null;   // shared AudioContext, created/resumed inside a tap
  function unlockAudio() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { if (!AC0 || AC0.state === 'closed') AC0 = new AC(); if (AC0.state !== 'running' && AC0.resume) AC0.resume().catch(function () {}); } catch (e) { AC0 = null; }
    return AC0;
  }
  function recType() {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return null;
    var T = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
    for (var i = 0; i < T.length; i++) { try { if (MediaRecorder.isTypeSupported(T[i])) return T[i]; } catch (e) {} }
    return null;
  }
  function rms(buf) { var x = buf.getChannelData(0), s = 0, n = 0; for (var i = 0; i < x.length; i += 8) { s += x[i] * x[i]; n++; } return n ? Math.sqrt(s / n) : 0; }

  var rec = null;
  /* record from an open stream; auto-stop after speech + silence; onStop(AudioBuffer, heardSpeech) */
  function record(stream, kind, onStop) {
    var maxS = kind === 'word' ? 5 : 16, tail = kind === 'word' ? 1.0 : 1.6;
    var ctx = AC0 || unlockAudio();
    try { if (ctx && ctx.state !== 'running' && ctx.resume) ctx.resume().catch(function () {}); } catch (e) {}   // iOS may 'interrupt' it when the mic opens
    var chunks = [], speech = false, lastLoud = 0, floor = 0.01, stopped = false, frames = 0, t0 = Date.now();
    var src = null, proc = null;
    if (ctx) {
      try {
        src = ctx.createMediaStreamSource(stream);
        proc = ctx.createScriptProcessor(4096, 1, 1);
        proc.onaudioprocess = function (e) {
          if (stopped) return;
          var x = e.inputBuffer.getChannelData(0); chunks.push(new Float32Array(x)); frames++;
          var s = 0; for (var i = 0; i < x.length; i++) s += x[i] * x[i]; var r = Math.sqrt(s / x.length);
          var t = (Date.now() - t0) / 1000;
          if (t < 0.3) { floor = Math.max(floor, r); return; }
          if (r > Math.max(0.02, floor * 2.5)) { speech = true; lastLoud = t; }
          if (speech && t - lastLoud > tail) stop();
        };
        src.connect(proc); proc.connect(ctx.destination);
      } catch (e) { src = proc = null; }
    }
    // backup recorder (plays back even when the AudioContext gives no samples)
    var mr = null, mrParts = [], type = recType();
    if (type) { try { mr = new MediaRecorder(stream, { mimeType: type }); mr.ondataavailable = function (e) { if (e.data && e.data.size) mrParts.push(e.data); }; mr.start(); } catch (e) { mr = null; } }
    var timer = setInterval(function () {
      var t = (Date.now() - t0) / 1000;
      if (t > maxS || (!speech && t > 6)) stop();
    }, 200);
    function finish(buf, heard) { rec = null; onStop(buf, heard); }
    function stop() {
      if (stopped) return; stopped = true; clearInterval(timer);
      try { if (proc) proc.disconnect(); if (src) src.disconnect(); } catch (e) {}
      var len = chunks.reduce(function (a, c) { return a + c.length; }, 0);
      var pcm = null;
      if (len && ctx) {
        var all = new Float32Array(len), o = 0;
        chunks.forEach(function (c) { all.set(c, o); o += c.length; });
        pcm = ctx.createBuffer(1, len, ctx.sampleRate); if (pcm.copyToChannel) pcm.copyToChannel(all, 0); else pcm.getChannelData(0).set(all);
      }
      function end() { stream.getTracks().forEach(function (t) { t.stop(); }); }
      if ((pcm && (speech || !mr)) || !mr) { if (mr) try { mr.stop(); } catch (e) {} end(); return finish(pcm, speech); }
      // no samples (or only silence) from the AudioContext: use the MediaRecorder copy
      mr.onstop = function () {
        end();
        var blob = new Blob(mrParts, { type: type });
        blob.arrayBuffer().then(function (ab) {
          return new Promise(function (res, rej) { var p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
        }).then(function (b) { finish(b, rms(b) > 0.01); }, function () { finish(pcm, speech); });
      };
      try { mr.stop(); } catch (e) { end(); finish(pcm, speech); }
    }
    rec = { stop: stop, frames: function () { return frames; } };
    return rec;
  }
  var lastRec = null;
  function hearMe() {
    if (!lastRec) return;
    stopAudio();
    var ctx = unlockAudio(); if (!ctx) return;
    var s = ctx.createBufferSource(); s.buffer = lastRec; s.connect(ctx.destination); s.start();
  }
  /* review M1/M2: one download, shown in EVERY card where My turn was tapped while it runs (the old card may be closed) */
  var DL = { on: false, text: '', frac: 0, subs: [] };
  function dlShow(text, frac) {
    DL.text = text; DL.frac = frac;
    DL.subs = DL.subs.filter(function (o) { return o.load.isConnected; });
    DL.subs.forEach(function (o) { setLoad1(o.load, text, frac); });
  }
  function dlJoin(o) {
    if (DL.subs.indexOf(o) < 0) DL.subs.push(o);
    setLoad1(o.load, DL.text, DL.frac);
    try { o.load.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
  }
  function setLoad(loadEl, text, frac) { dlShow(text, frac); }
  function setLoad1(loadEl, text, frac) {
    if (!loadEl) return;
    loadEl.innerHTML = '';
    if (!text) return;
    loadEl.appendChild(el('div', { text: text }));
    if (frac != null) loadEl.appendChild(el('div', { class: 'dl' }, [el('i', { style: 'width:' + Math.round(frac * 100) + '%' })]));
  }
  function ensureModel(loadEl) {
    if (window.MT.ready()) return Promise.resolve();
    DL.on = true;
    setLoad(loadEl, 'Getting the listening helper ready (first time only, about 52 MB). Please wait…', 0);
    var failed = false;   // after one file fails, the other files still report progress: ignore it
    return window.MT.load(function (f, got, total) {
      if (failed) return;
      setLoad(loadEl, got != null ?
        'Getting the listening helper ready (first time only): ' + (got / 1e6).toFixed(1) + ' of ' + Math.round(total / 1e6) + ' MB' :
        'Getting the listening helper ready… ' + Math.round(f * 100) + '%', f);
      if (f >= 1) {   // all bytes in: the engine starts now
        setLoad(loadEl, 'Starting the listening helper…', 1);
        if (!document.hidden) lsSet(K_TRY, MT_VER + ' ' + Date.now());
      }
    }).then(function () { lsSet(K_TRY, null); setLoad(loadEl, ''); DL.on = false; })
      .catch(function (e) {
        failed = true; lsSet(K_TRY, null); setLoad(loadEl, ''); DL.on = false;
        var x = new Error('model'); x.kind = (e && e.stage === 'download') ? 'model' : 'engine'; x.cause = e;
        if (x.kind === 'engine') {
          lsSet(K_BAD, MT_VER + ' engine ' + Date.now() + ' ' + String(e && e.message || e).replace(/\d{10,}/g, '').slice(0, 80));
          try { if (window.caches) caches.delete('mt-v1'); } catch (z) {}   // a damaged cached file is downloaded fresh next time
        }
        throw x;
      });
  }
  /* the right message for each way the microphone or the listening helper can fail */
  function micMessage(e) {
    if (e && e.kind === 'model') return 'The listening helper could not download. Check the internet (Wi-Fi is best) and tap My turn again.';
    var n = e ? (e.message === 'nomic' ? 'nomic' : e.message === 'timeout' ? 'timeout' : (e.name || e.message || '')) : '';
    if (n === 'nomic') return IN_WECHAT ? 'The microphone isn’t available in this app. ' + OPEN_IN_BROWSER :
      'This browser can’t use the microphone. Open this page in Safari or Chrome.';
    if (n === 'timeout') return IN_WECHAT ? 'The microphone didn’t start in WeChat. ' + OPEN_IN_BROWSER :
      'The microphone didn’t start. If a question about the microphone is showing, tap “Allow”. Then tap My turn again.';
    if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError')
      return IN_WECHAT ? 'The microphone is blocked in WeChat. ' + OPEN_IN_BROWSER + ' Then tap “Allow”.' :
        IS_IOS ? 'The microphone is blocked. Open Settings > ' + (/CriOS/.test(UA) ? 'Chrome' : 'Safari') + ' > Microphone and choose Allow. Then tap My turn again.' :
        'The microphone is blocked. Allow the microphone for this page in the browser settings, then tap My turn again.';
    if (n === 'NotFoundError' || n === 'DevicesNotFoundError' || n === 'OverconstrainedError')
      return 'No microphone was found on this device.';
    if (n === 'NotReadableError' || n === 'TrackStartError' || n === 'AbortError')
      return 'The microphone is busy (another app or call may be using it). Close it and tap My turn again.';
    return IN_WECHAT ? 'The microphone could not start. ' + OPEN_IN_BROWSER : 'The microphone could not start. Tap My turn again, or open this page in Safari or Chrome.';
  }
  function micError(e, msgEl) {
    var t = micMessage(e);
    if (msgEl) { msgEl.textContent = t; msgEl.className = msgEl.className.replace(/\s*good/, ''); } else toast(t, 6000);
  }
  /* getUserMedia called synchronously (inside the tap); never left hanging: after 4 s a hint, after 15 s a message */
  var AUDIO = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } };
  function askMic(msgEl) {
    var done = false, hint, kill;
    return new Promise(function (res, rej) {
      var p;
      try { p = navigator.mediaDevices.getUserMedia(AUDIO); } catch (e) { return rej(e); }
      hint = setTimeout(function () { if (!done && msgEl) msgEl.textContent = 'Waiting for the microphone… If a question about the microphone is showing, tap “Allow”.'; }, 4000);
      kill = setTimeout(function () { if (!done) { done = true; rej(new Error('timeout')); } }, 15000);
      p.then(function (s) {
        if (done) { s.getTracks().forEach(function (t) { t.stop(); }); return; }   // answered too late: release it
        done = true; clearTimeout(hint); clearTimeout(kill); if (msgEl && /^Waiting/.test(msgEl.textContent)) msgEl.textContent = ''; res(s);
      }, function (e) { if (done) return; done = true; clearTimeout(hint); clearTimeout(kill); rej(e); });
    });
  }
  var micStarting = false;
  /* My turn. Call it straight from the tap handler.
     opts: {load, msg, kind, onStop(buf, heard), onRec()} */
  var asking = null;   // the card whose microphone question is open
  function myTurn(o) {
    if (micStarting) {
      // review M1: never silent. A download is running: show it here too and say "Ready!" here when it ends.
      if (DL.on) { dlJoin(o); o.msg.textContent = 'Please wait. The listening helper is still downloading.'; o.msg.className = o.msg.className.replace(/\s*good/, ''); }
      else { o.msg.textContent = 'Waiting for the microphone… If a question about the microphone is showing, tap “Allow”.'; if (asking && asking !== o && !asking.msg.isConnected) asking = o; }
      return;
    }
    unlockAudio();
    if (!hasGUM()) return micError(new Error('nomic'), o.msg);
    var off = scorerOff(), first = !off && !window.MT.ready();
    micStarting = true;
    var p = askMic(o.msg);   // inside the tap
    asking = o;
    if (first) {
      // 1) the microphone works and is allowed, 2) download the helper, 3) she taps My turn again to read
      var everyone = function (f) {   // every card that asked during the download and is still on screen
        var L = DL.subs.slice(); if (L.indexOf(o) < 0) L.push(o); if (asking && L.indexOf(asking) < 0) L.push(asking);
        L.filter(function (x) { return x.msg.isConnected; }).forEach(f);
      };
      p.then(function (s) { s.getTracks().forEach(function (t) { t.stop(); }); DL.subs = [o].concat(asking && asking !== o ? [asking] : []); asking = null; return ensureModel(o.load); })
        .then(function () { everyone(function (x) { x.msg.textContent = 'Ready! Tap 🎤 My turn and read it out loud.'; x.msg.className = x.msg.className.replace(/\s*good/, '') + ' good'; }); })
        .catch(function (e) {
          if (e && e.kind === 'engine') { everyone(function (x) { x.msg.textContent = 'Stars can’t start on this device. Tap 🎤 My turn to record yourself and compare. ' + starsNote(); }); return; }
          everyone(function (x) { micError(e, x.msg); });
        })
        .then(function () { micStarting = false; asking = null; DL.subs = []; });
      return;
    }
    p.then(function (s) {
      micStarting = false; asking = null;
      record(s, o.kind, o.onStop); if (o.onRec) o.onRec();
    }, function (e) { micStarting = false; var to = asking && asking.msg.isConnected ? asking : o; asking = null; micError(e, to.msg); });
  }
  /* no stars on this device: play her voice back so she can compare with 🔊 Listen */
  function compareOnly(buf, heard, msgEl) {
    if (!msgEl.isConnected) return;   // the sheet was closed while recording
    if (!heard) { msgEl.textContent = 'I didn’t hear you. Tap My turn and read it out loud.'; return; }
    msgEl.textContent = 'Here is your voice. Tap 🔊 Listen and compare. ' + starsNote();
    hearMe();
  }
  function feedback(stars, isSent) {
    if (stars >= 5) return ['Mastered! Great reading!', true];
    if (stars === 4) return [isSent ? 'So close! Try the red words again.' : 'So close! Listen once more and try again.', false];
    if (stars === 3) return [isSent ? 'Good try. Listen, then read it again.' : 'Good try. Listen, then say it again.', false];
    return ['Let’s listen first, then try again.', false];
  }

  /* ---------- practice sheet ---------- */
  function openPractice(list, idx, onClose) {
    stopAudio();
    $sheet.hidden = false; $sheet.innerHTML = '';
    var cur = idx;
    function close() { if (rec) rec.stop(); stopAudio(); $sheet.hidden = true; $sheet.innerHTML = ''; if (onClose) onClose(); }
    $sheet.onclick = function (e) { if (e.target === $sheet) close(); };
    function render() {
      stopAudio(); lastRec = null;
      var id = list[cur], isSent = id.indexOf('w:') !== 0;
      var item = isSent ? DATA.sents[id] : DATA.words[id.slice(2)];
      var panel = el('div', { class: 'panel' });
      panel.appendChild(el('div', { class: 'phead' }, [
        el('span', { class: 'cnt', text: (cur + 1) + ' of ' + list.length + (mastered(id) ? '  ✓ mastered' : '') }),
        el('button', { class: 'x', text: 'Close ✕', onclick: close })
      ]));
      var spans = [];
      if (isSent) {
        var line = el('div', { class: 'sent' });
        item.tok.forEach(function (t, i) {
          var sp = el('span', { text: t, onclick: function () { playSentence(item, spans, i); } });
          spans.push(sp); line.appendChild(sp); line.appendChild(document.createTextNode(' '));
        });
        panel.appendChild(line);
      } else panel.appendChild(el('div', { class: 'big', text: item.w }));
      var stars = el('div', { class: 'stars', html: starsHTML(best(id)) });
      var msg = el('div', { class: 'msg' });
      var load = el('div', { class: 'load' });
      var listen = el('button', { text: '🔊 Listen', onclick: function () { if (isSent) playSentence(item, spans); else playList([item.a]); } });
      var mic = el('button', { class: 'mic', text: '🎤 My turn' });
      var hear = el('button', { text: '▶ Hear me', onclick: hearMe }); hear.disabled = true;
      mic.onclick = function () {
        if (rec) { rec.stop(); return; }
        stopAudio(); msg.textContent = ''; msg.className = 'msg';
        myTurn({ load: load, msg: msg, kind: isSent ? 'sent' : 'word',
          onRec: function () { mic.classList.add('rec'); mic.textContent = '⏹ Stop'; msg.textContent = 'Read it now…'; },
          onStop: function (buf, heard) {
            mic.classList.remove('rec'); mic.textContent = '🎤 My turn';
            lastRec = buf; hear.disabled = !buf;
            if (scorerOff() || !window.MT.ready()) return compareOnly(buf, heard, msg);
            if (!heard) { msg.textContent = 'I didn’t hear you. Tap My turn and read it out loud.'; return; }
            msg.textContent = 'Listening…'; mic.disabled = true;
            window.MT.to16k(buf).then(function (x) {
              return isSent ? window.MT.scoreSent(x, item) : window.MT.scoreWord(x, item);
            }).then(function (r) {
              mic.disabled = false;
              setBest(id, r.stars);
              stars.innerHTML = starsHTML(r.stars);
              var f = feedback(r.stars, isSent); msg.textContent = f[0]; msg.className = 'msg' + (f[1] ? ' good' : '');
              if (isSent) spans.forEach(function (sp, i) { sp.classList.toggle('low', r.stars < 5 && r.words[i] < -3.5); });
              panel.querySelector('.cnt').textContent = (cur + 1) + ' of ' + list.length + (mastered(id) ? '  ✓ mastered' : '');
            }).catch(function () { mic.disabled = false; msg.textContent = 'Something went wrong. Tap My turn and try again.'; });
          } });
      };
      panel.appendChild(el('div', { class: 'acts' }, [listen, mic]));
      panel.appendChild(load);
      panel.appendChild(stars); panel.appendChild(msg);
      panel.appendChild(el('div', { class: 'acts' }, [hear]));
      if (isSent) panel.appendChild(el('div', { class: 'tip', text: 'Tap a word to hear it.' }));
      var back = el('button', { text: '◀ Back', onclick: function () { if (cur > 0) { cur--; render(); } } });
      var next = el('button', { text: 'Next ▶', onclick: function () { if (cur < list.length - 1) { cur++; render(); } else close(); } });
      back.disabled = cur === 0;
      panel.appendChild(el('div', { class: 'pnav' }, [back, next]));
      $sheet.innerHTML = ''; $sheet.appendChild(panel);
      if (isSent) playSentence(item, spans); else playList([item.a]);
    }
    render();
  }

  /* ---------- story reader ---------- */
  function openStory(p, onClose) {
    stopAudio();
    var st = p.story;
    $sheet.hidden = false; $sheet.innerHTML = '';
    function close() { if (rec) rec.stop(); stopAudio(); $sheet.hidden = true; $sheet.innerHTML = ''; if (onClose) onClose(); }
    $sheet.onclick = function (e) { if (e.target === $sheet) close(); };
    var panel = el('div', { class: 'panel story' });
    panel.appendChild(el('div', { class: 'phead' }, [el('span', { class: 'cnt', text: 'Story' }), el('button', { class: 'x', text: 'Close ✕', onclick: close })]));
    panel.appendChild(el('h2', { text: st.title, onclick: function () { playList([st.ta]); } }));
    var load = el('div', { class: 'load' });
    var blocks = [];
    var playAll = el('button', { text: '🔊 Listen to the story' });
    panel.appendChild(el('div', { class: 'acts' }, [playAll]));
    panel.appendChild(load);
    st.ids.forEach(function (sid) {
      var s = DATA.sents[sid], spans = [];
      var box = el('div', { class: 'sb' + (mastered(sid) ? ' done' : '') });
      var line = el('div');
      s.tok.forEach(function (t, i) {
        var sp = el('span', { text: t, onclick: function () { playSentence(s, spans, i); } });
        spans.push(sp); line.appendChild(sp); line.appendChild(document.createTextNode(' '));
      });
      box.appendChild(line);
      var stars = el('span', { class: 'st', html: starsHTML(best(sid)) });
      var rl = el('div', { class: 'load rl' });   // review M2: this sentence's own download line, in view
      var m = el('span', { class: 'm' });
      var lb = el('button', { text: '🔊', 'aria-label': 'Listen', onclick: function () { playSentence(s, spans); } });
      var mic = el('button', { class: 'mic', text: '🎤 My turn' });
      mic.onclick = function () {
        if (rec) { rec.stop(); return; }
        stopAudio(); m.textContent = ''; m.style.color = '';
        myTurn({ load: rl, msg: m, kind: 'sent',
          onRec: function () { mic.classList.add('rec'); mic.textContent = '⏹ Stop'; m.textContent = 'Read it now…'; },
          onStop: function (buf, heard) {
            mic.classList.remove('rec'); mic.textContent = '🎤 My turn'; lastRec = buf; hb.disabled = !buf;
            if (scorerOff() || !window.MT.ready()) return compareOnly(buf, heard, m);
            if (!heard) { m.textContent = 'I didn’t hear you.'; return; }
            m.textContent = 'Listening…'; mic.disabled = true;
            window.MT.to16k(buf).then(function (x) { return window.MT.scoreSent(x, s); }).then(function (r) {
              mic.disabled = false; setBest(sid, r.stars);
              stars.innerHTML = starsHTML(r.stars);
              m.textContent = r.stars >= 5 ? 'Mastered!' : 'Try the red words again.';
              m.style.color = r.stars >= 5 ? 'var(--ok)' : 'var(--bad)';
              spans.forEach(function (sp, i) { sp.classList.toggle('low', r.stars < 5 && r.words[i] < -3.5); });
              box.classList.toggle('done', mastered(sid));
            }).catch(function () { mic.disabled = false; m.textContent = 'Something went wrong. Try again.'; });
          } });
      };
      var hb = el('button', { text: '▶ Hear me', onclick: hearMe }); hb.disabled = true;   // review M4: only after a recording
      box.appendChild(el('div', { class: 'row' }, [lb, mic, hb, stars, m]));
      box.appendChild(rl);
      panel.appendChild(box);
      blocks.push({ s: s, spans: spans });
    });
    playAll.onclick = function () {
      stopAudio(); var tok = playToken, all = [];
      blocks.forEach(function (b) { all = all.concat(b.spans.map(function (sp, i) { return { sp: sp, a: b.s.seg[0] + b.s.tm[i][0] - 0.05, b: b.s.seg[0] + b.s.tm[i][1] - 0.05 }; })); });
      var lastBox = null;
      playSrc(st.a, 0, 0, function (t) {
        if (tok !== playToken) return;
        for (var i = 0; i < all.length; i++) {
          var on = t >= all[i].a && t < all[i].b + 0.05;
          all[i].sp.classList.toggle('hl', on);
          if (on) {   // keep the lit sentence in view while the story plays
            var bx = all[i].sp.closest('.sb');
            if (bx && bx !== lastBox) { lastBox = bx; try { bx.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { bx.scrollIntoView(); } }
          }
        }
      }).then(clearHL);
    };
    panel.appendChild(el('div', { class: 'tip', text: 'Tap any word to hear it. Read each sentence with 🎤 My turn.' }));
    $sheet.appendChild(panel);
  }

  /* ---------- One page: tap to hear AND draw (Nov 30, 2026: "no mode switching, effortless for a 6-7-year-old") ----------
     The ink canvas lies over the page image ALL the time and gets every pointer (finger, stylus, mouse alike):
     - TAP  = up within TAP_MS of down, never moved more than TAP_PX from the start point. The hotspot under that
              point gets a click (same handlers as before: clip + highlight, practice sheet with My turn, story box).
              The click is fired from the browser's own trusted 'click' on the canvas (a real user gesture for iOS audio),
              or from a short fallback timer if no click comes. No hotspot under the point = nothing happens. No dot.
     - STROKE = moved past TAP_PX. Ink starts at the down point (the buffered points are kept), and no audio plays.
     - Two fingers: the browser pans/pinches (canvas touch-action: pinch-zoom; one finger never scrolls on the page).
       If a browser does not take over the gesture (no pointercancel), the page is scrolled by hand.
     - After a stylus has been used, fingers no longer draw (palm), but finger taps still play and two fingers still scroll.
     Strokes are stored PAGE-RELATIVE (0..1) in localStorage 'ph-mm1-ink:p<n>' (try/catch) and redrawn on resize/rotation. */
  var INK_COLORS = [['#e0403a', 'Red'], ['#2f6fe0', 'Blue'], ['#22a447', 'Green'], ['#1f2340', 'Black']];
  var TAP_PX = 10, TAP_MS = 500, CLICK_WAIT = 350, ERASER_IDLE = 5000;
  var inkColor = INK_COLORS[0][0], inkTool = 'pen', HAS_PE = !!window.PointerEvent;   // colour kept while she moves between pages
  var K_HINT = KEY + '-hint-one';
  function inkKey(n) { return KEY + '-ink:p' + n; }
  function inkLoad(n) {
    try { var d = JSON.parse(localStorage.getItem(inkKey(n)) || 'null'); return d && d.s instanceof Array ? d.s : []; } catch (e) { return []; }
  }
  function inkSave(n, strokes) {
    try {
      if (!strokes.length) localStorage.removeItem(inkKey(n));
      else localStorage.setItem(inkKey(n), JSON.stringify({ v: 1, s: strokes }));
      return true;
    } catch (e) { toast('The drawing could not be saved on this device (storage full or private mode).', 4000); return false; }
  }
  /* the hotspot (topmost) under a screen point, looking through the canvas */
  function hotspotAt(x, y, box) {
    var L = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [];
    for (var i = 0; i < L.length; i++) {
      var h = L[i].closest ? L[i].closest('.hs') : null;
      if (h && box.contains(h)) return h;
    }
    return null;
  }
  function inkLayer(p, box, img) {
    var cv = el('canvas', { class: 'ink' + (HAS_PE ? '' : ' off'), 'aria-hidden': 'true' });
    box.appendChild(cv);
    var g = cv.getContext('2d'), strokes = inkLoad(p.n), cur = null, penSeen = false;
    var P = {}, nP = 0, pan = false;   // live pointers: {x0,y0,t0,y,moved,draw,buf,touch}
    var lastTap = null, tapTimer = 0, erTimer = 0;
    function size() {
      var W = box.clientWidth, H = img.clientHeight || W * 3508 / 2480, dpr = Math.min(3, window.devicePixelRatio || 1);
      if (!W) return;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
      draw();
    }
    function visible() {   // strokes after the last "Clear page" mark (Clear is undoable)
      var i = strokes.length - 1; while (i >= 0 && !strokes[i].x) i--;
      return strokes.slice(i + 1);
    }
    function line(st) {
      var W = cv.width, H = cv.height, Q = st.p;
      g.globalCompositeOperation = st.e ? 'destination-out' : 'source-over';
      g.strokeStyle = st.c || '#e0403a'; g.fillStyle = g.strokeStyle;
      g.lineWidth = Math.max(1, st.w * W); g.lineCap = 'round'; g.lineJoin = 'round';
      if (Q.length === 2) { g.beginPath(); g.arc(Q[0] * W, Q[1] * H, g.lineWidth / 2, 0, 7); g.fill(); return; }
      g.beginPath(); g.moveTo(Q[0] * W, Q[1] * H);
      for (var i = 2; i < Q.length - 2; i += 2) {   // smooth: quadratic through midpoints
        var mx = (Q[i] + Q[i + 2]) / 2 * W, my = (Q[i + 1] + Q[i + 3]) / 2 * H;
        g.quadraticCurveTo(Q[i] * W, Q[i + 1] * H, mx, my);
      }
      g.lineTo(Q[Q.length - 2] * W, Q[Q.length - 1] * H); g.stroke();
    }
    function draw() { g.clearRect(0, 0, cv.width, cv.height); visible().forEach(line); if (cur) line(cur); g.globalCompositeOperation = 'source-over'; }
    function rel(x, y) {
      var r = cv.getBoundingClientRect();
      return [Math.round(Math.min(1, Math.max(0, (x - r.left) / r.width)) * 1e4) / 1e4, Math.round(Math.min(1, Math.max(0, (y - r.top) / r.height)) * 1e4) / 1e4];
    }
    function addPt(q) { var Q = cur.p, lx = Q[Q.length - 2], ly = Q[Q.length - 1]; if (Math.abs(q[0] - lx) + Math.abs(q[1] - ly) > 0.0015) Q.push(q[0], q[1]); }
    function dropCur() { if (cur) { cur = null; draw(); } }
    function commit() {
      if (!cur) return;
      var st = cur; cur = null;
      if (st.p.length >= 4) { strokes.push(st); inkSave(p.n, strokes); }
      draw(); upd();
      if (st.e) armEraser();
    }
    function startPan() { pan = true; Object.keys(P).forEach(function (k) { P[k].draw = false; P[k].tapOk = false; }); }
    function down(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.pointerType === 'pen') penSeen = true;
      e.preventDefault();   // mouse: no text selection / image drag. (Touch scrolling is governed by touch-action.)
      try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      clearTimeout(tapTimer); lastTap = null;
      P[e.pointerId] = { x0: e.clientX, y0: e.clientY, t0: Date.now(), y: e.clientY, moved: false, tapOk: true, buf: [rel(e.clientX, e.clientY)],
        mayDraw: !(penSeen && e.pointerType === 'touch') };   // after a stylus, fingers do not draw (palm)
      nP++;
      if (nP >= 2) {   // a second finger: scroll / pinch, never draw. A stroke that only just began is dropped.
        Object.keys(P).forEach(function (k) { var o = P[k]; if (o.draw && cur && Date.now() - o.t0 > 300) commit(); });
        dropCur(); startPan();
      }
    }
    function move(e) {
      var o = P[e.pointerId]; if (!o) return;
      if (pan) {   // fallback when the browser did not take over the two-finger gesture
        var dy = e.clientY - o.y; o.y = e.clientY;
        if (nP >= 2 && dy) window.scrollBy(0, -dy / nP);
        return;
      }
      o.y = e.clientY;
      var list = e.getCoalescedEvents ? e.getCoalescedEvents() : null; if (!list || !list.length) list = [e];
      list.forEach(function (ev) {
        if (!o.moved && Math.max(Math.abs(ev.clientX - o.x0), Math.abs(ev.clientY - o.y0)) > TAP_PX) {
          o.moved = true; o.tapOk = false;
          if (o.mayDraw) {   // it is a stroke: start the ink at the down point, with every point so far
            o.draw = true;
            cur = { c: inkTool === 'eraser' ? '#000' : inkColor, w: inkTool === 'eraser' ? 0.035 : 0.0075, p: o.buf[0].slice() };
            if (inkTool === 'eraser') { cur.e = 1; clearTimeout(erTimer); }
            for (var i = 1; i < o.buf.length; i++) addPt(o.buf[i]);
          }
        }
        var q = rel(ev.clientX, ev.clientY);
        if (o.draw && cur) addPt(q); else if (!o.moved) o.buf.push(q);
      });
      if (o.draw) draw();
    }
    function up(e) {
      var o = P[e.pointerId]; if (!o) return;
      delete P[e.pointerId]; nP = Math.max(0, nP - 1);
      dismissHint();   // the hint floats over the page (no layout jump when it goes)
      if (e.type !== 'pointerup') {   // pointercancel / lost capture: the browser took the gesture (two-finger pan or pinch)
        if (o.draw) dropCur();
        if (nP === 0) pan = false; else startPan();
        return;
      }
      if (pan) { if (nP === 0) pan = false; return; }
      if (o.draw) { commit(); return; }
      if (o.tapOk && !o.moved && Date.now() - o.t0 <= TAP_MS) {
        // a TAP: play it from the browser's trusted click on the canvas (iOS audio needs a user gesture); fallback timer
        lastTap = { x: o.x0, y: o.y0 };
        tapTimer = setTimeout(fireTap, CLICK_WAIT);
      }
    }
    function fireTap() {
      clearTimeout(tapTimer);
      var t = lastTap; lastTap = null; if (!t) return;
      var h = hotspotAt(t.x, t.y, box);
      if (h) h.click();   // the hotspot's own handler: clip + highlight, practice sheet, story box
    }
    if (HAS_PE) {
      cv.addEventListener('pointerdown', down);
      cv.addEventListener('pointermove', move);
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { cv.addEventListener(t, function (e) { if (t !== 'lostpointercapture' || P[e.pointerId]) up(e); }); });
      cv.addEventListener('click', function () { if (lastTap) fireTap(); });
    }
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    /* the toolbar: always visible, one row */
    var bar = el('div', { class: 'inkbar' });
    var tools = el('div', { class: 'tools' });
    var sw = INK_COLORS.map(function (c) {
      var b = el('button', { type: 'button', class: 'sw', 'aria-label': c[1] + ' pen', title: c[1], style: 'background:' + c[0] });
      b.addEventListener('click', function () { inkColor = c[0]; setTool('pen'); });
      tools.appendChild(b); return b;
    });
    var bEr = el('button', { type: 'button', class: 'tool', 'data-t': 'eraser', 'aria-label': 'Eraser', title: 'Eraser' }, [el('span', { text: '🧽' }), el('span', { class: 'lbl', text: ' Eraser' })]);
    var bUndo = el('button', { type: 'button', class: 'tool', 'data-t': 'undo', 'aria-label': 'Undo', title: 'Undo' }, [el('span', { text: '↶' }), el('span', { class: 'lbl', text: ' Undo' })]);
    var bClr = el('button', { type: 'button', class: 'tool', 'data-t': 'clear', 'aria-label': 'Clear page', title: 'Clear page' }, [el('span', { text: '🗑' }), el('span', { class: 'lbl', text: ' Clear' })]);
    function armEraser() { clearTimeout(erTimer); if (inkTool === 'eraser') erTimer = setTimeout(function () { if (!cur) setTool('pen'); else armEraser(); }, ERASER_IDLE); }
    function setTool(t) { inkTool = t; clearTimeout(erTimer); if (t === 'eraser') armEraser(); upd(); }
    bEr.addEventListener('click', function () { setTool(inkTool === 'eraser' ? 'pen' : 'eraser'); });
    bUndo.addEventListener('click', function () { if (strokes.length) { strokes.pop(); draw(); inkSave(p.n, strokes); upd(); } });
    bClr.addEventListener('click', function () { if (visible().length) { strokes.push({ x: 1, p: [] }); draw(); inkSave(p.n, strokes); upd(); } });
    [bEr, bUndo, bClr].forEach(function (b) { tools.appendChild(b); });
    bar.appendChild(tools);
    function upd() {
      sw.forEach(function (b, i) { var on = inkTool === 'pen' && inkColor === INK_COLORS[i][0]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      bEr.classList.toggle('on', inkTool === 'eraser'); bEr.setAttribute('aria-pressed', inkTool === 'eraser');
      bUndo.disabled = !strokes.length; bClr.disabled = !visible().length;
    }
    // one-time hint (the first page she opens), closed by a tap on it or by using the page
    var hint = null;
    function dismissHint() { if (hint) { hint.remove(); hint = null; lsSet(K_HINT, '1'); } }   // seen = closed, used the page, or 20 s on screen
    if (HAS_PE && !lsGet(K_HINT)) {
      hint = el('button', { type: 'button', class: 'inkhint' }, [
        el('span', { text: 'Tap a word to hear it. Draw with your finger to circle or write. Use two fingers to scroll.' }),
        el('b', { text: ' OK' })]);
      hint.addEventListener('click', dismissHint);
      bar.appendChild(hint);
      setTimeout(function () { if (hint && hint.isConnected) dismissHint(); }, 20000);
    }
    var onResize = function () { size(); };
    window.addEventListener('resize', onResize); window.addEventListener('orientationchange', onResize);
    var ro = null;
    if (window.ResizeObserver) { try { ro = new ResizeObserver(onResize); ro.observe(box); } catch (e) {} }
    if (img.complete) size(); else img.addEventListener('load', size);
    upd();
    return { bar: bar, cleanup: function () {
      window.removeEventListener('resize', onResize); window.removeEventListener('orientationchange', onResize);
      if (ro) ro.disconnect(); clearTimeout(tapTimer); clearTimeout(erTimer);
    } };
  }

  /* ---------- views ---------- */
  function setAcc(u) { document.documentElement.style.setProperty('--acc', UNITC[u] || '#f28c28'); }
  function home() {
    stopAudio(); if (inkNow) { inkNow.cleanup(); inkNow = null; } setAcc(1); document.title = 'Miao Miao · ' + (DATA.packet ? DATA.packet.title : 'Phonics & Spelling · Workbook 1');
    var w = el('div', { class: 'wrap' });
    $app.innerHTML = '';
    $app.appendChild(el('div', { class: 'top' }, [el('h1', { text: DATA.packet ? DATA.packet.title : 'Phonics & Spelling · Workbook 1' })]));
    w.appendChild(el('div', { class: 'hero' }, [el('h1', { text: 'Hello, Miao Miao!' }), el('p', { text: 'Listen, read, and get 5 stars. CourseCraft English' })]));
    var ol = el('ol');
    [(DATA.packet ? 'Scan the QR code on a page of the packet, or tap a day below.' : 'Scan the QR code on a page of the book, or tap a day below.') + ' The same page opens here.',
      'Tap any part of the page to hear it: the sound, the words, the sentences, and the instructions. On a Story page, tap the story box to open the story.',
      'To circle or write, draw on the page with a finger. To scroll, use two fingers on the page.',
      'Above the page: pick a color, 🧽 erase, ↶ undo, or 🗑 clear the page.',
      'Tap a word or a sentence. Listen, then tap 🎤 My turn and read it out loud. The first time, My turn downloads about 52 MB (once only), so use Wi-Fi.',
      '5 stars = mastered (a green ✓ on the page). Fewer stars? Listen again and try again until the bar is full.',
      'If the microphone does not work in WeChat, tap ··· (top right) and choose “Open in Safari” (Android: “Open in browser”). Then allow the microphone.'
    ].forEach(function (t) { ol.appendChild(el('li', { text: t })); });
    w.appendChild(el('div', { class: 'howto' }, [el('h2', { text: 'How to use this page (for grown-ups)' }), ol]));
    var G = groups(), units = {};
    G.forEach(function (g) { var u = g.unit || 0; (units[u] = units[u] || []).push(g); });
    Object.keys(units).sort().forEach(function (u) {
      u = +u; var card = el('div', { class: 'unit' });
      card.appendChild(el('h2', { text: u ? (DATA.packet ? 'Packet 1 · c says /k/' : UNITN[u]) : 'Start here', style: 'background:' + (UNITC[u] || '#f28c28') }));
      var grid = el('div', { class: 'grid' });
      units[u].forEach(function (g) {
        if (!u) {
          g.pages.forEach(function (p) { grid.appendChild(el('a', { class: 'day', href: '#p' + p.n }, [el('b', { text: tabName(p) }), el('small', { text: 'page ' + PN(p) })])); });
          return;
        }
        var it = groupItems(g), done = countDone(it);
        var pct = it.length ? Math.round(done / it.length * 100) : 0;
        var sub = g.pages.map(tabName).join(' · ');
        var a = el('a', { class: 'day', href: '#p' + g.pages[0].n }, [el('b', { text: g.label }), el('small', { text: sub })]);
        if (it.length) { a.appendChild(el('div', { class: 'bar' }, [el('i', { style: 'width:' + pct + '%' })])); a.appendChild(el('div', { class: 'bartxt', text: done + ' of ' + it.length + ' mastered' })); }
        else a.appendChild(el('div', { class: 'bartxt', text: 'listen only' }));
        grid.appendChild(a);
      });
      card.appendChild(grid); w.appendChild(card);
    });
    w.appendChild(el('p', { class: 'tip', text: 'Progress and drawings are saved on this device.' }));
    $app.appendChild(w);
    window.scrollTo(0, 0);
  }
  var inkNow = null;
  function page(n) {
    stopAudio();
    var p = pageByN(n); if (!p) return home();
    setAcc(p.unit || 1);
    var g = groupOf(p);
    document.title = pageTitle(p) + ' · Miao Miao';
    $app.innerHTML = '';
    $app.appendChild(el('div', { class: 'top' }, [
      el('button', { class: 'btn-home', text: '⌂ Home', onclick: function () { location.hash = ''; } }),
      el('h1', { text: p.unit ? pageTitle(p) : (DATA.packet ? 'Packet 1' : 'Workbook 1') })
    ]));
    var w = el('div', { class: 'wrap' });
    if (g.pages.length > 1) {
      var tabs = el('div', { class: 'tabs' });
      g.pages.forEach(function (q) { tabs.appendChild(el('a', { href: '#p' + q.n, class: q === p ? 'on' : '', text: tabName(q) })); });   // v9: no Write mode any more, so plain Read / Story / Write
      w.appendChild(tabs);
    } else w.appendChild(el('div', { style: 'height:10px' }));
    var it = groupItems(g);
    var barI = el('i'), barT = el('span');
    function upd() { var d = countDone(it); barI.style.width = (it.length ? d / it.length * 100 : 0) + '%'; barT.textContent = d + ' of ' + it.length + ' mastered'; }
    if (it.length) { w.appendChild(el('div', { class: 'mast' }, [el('span', { text: 'Today:' }), el('div', { class: 'bar' }, [barI]), barT])); upd(); }
    var box = el('div', { class: 'pagebox' });
    var img = el('img', { src: 'img/p' + p.n + '.jpg?v=1', alt: 'Page ' + PN(p) });
    box.appendChild(img);
    img.setAttribute('draggable', 'false');
    var pageList = p.items.filter(function (x) { return x.indexOf('st:') !== 0; });
    var hsEls = [];
    function refreshChecks() {
      hsEls.forEach(function (o) {
        var id = o.h.k === 'w' ? 'w:' + o.h.id : o.h.id;
        var has = o.e.querySelector('.ck');
        if ((o.h.k === 'w' || o.h.k === 's') && mastered(id)) { if (!has) o.e.appendChild(el('span', { class: 'ck', text: '✓' })); }
        if (o.h.k === 'story') {
          var all = p.story.ids.every(mastered);
          if (all && !has) o.e.appendChild(el('span', { class: 'ck', text: '✓' }));
        }
      });
      upd();
    }
    p.hs.forEach(function (h, i) {
      var b = el('button', { class: 'hs pulse', 'data-k': h.k, 'data-i': i, 'aria-label': h.l || h.k, style: 'left:' + h.b[0] + '%;top:' + h.b[1] + '%;width:' + h.b[2] + '%;height:' + h.b[3] + '%;animation-delay:' + (Math.min(i, 30) * 0.03) + 's' });
      b.addEventListener('click', function () {
        if (h.k === 'a') { b.classList.remove('pulse'); lightWhilePlaying(b, playList(h.src, 250)); }
        else if (h.k === 'w') openPractice(pageList, pageList.indexOf('w:' + h.id), refreshChecks);
        else if (h.k === 's') openPractice(pageList, pageList.indexOf(h.id), refreshChecks);
        else if (h.k === 'story') openStory(p, refreshChecks);
      });
      box.appendChild(b); hsEls.push({ e: b, h: h });
    });
    if (inkNow) inkNow.cleanup();
    inkNow = inkLayer(p, box, img);
    w.appendChild(inkNow.bar);
    w.appendChild(box);
    refreshChecks();
    w.appendChild(el('p', { class: 'tip', text: p.type === 'STORY' ? 'Tap the story to listen and read it with 🎤 My turn.' : p.items.length ? 'Tap the page to hear it. Tap a word or sentence for 🎤 My turn.' : 'Tap the page to hear the instructions.' }));
    if (p.big) w.appendChild(bigBlock(p));
    if (p.type === 'HOW_TO_USE (grown-up)') w.appendChild(el('p', { class: 'tip inktip', text: 'On every page: tap a word to hear it. Draw with a finger to circle or write. Use two fingers to scroll.' }));
    if (p.lines) w.appendChild(linesBlock(p));
    if (p.dict) w.appendChild(grownBlock(p));
    var V = VIS(), idx = V.indexOf(p), prev = idx >= 0 ? V[idx - 1] : null, next = idx >= 0 ? V[idx + 1] : null;
    w.appendChild(el('div', { class: 'nav' }, [
      prev ? el('a', { href: '#p' + prev.n, text: '◀ Page ' + PN(prev) }) : el('span'),
      next ? el('a', { href: '#p' + next.n, text: 'Page ' + PN(next) + ' ▶' }) : el('span')
    ]));
    $app.appendChild(w);
    var topEl = $app.querySelector('.top'); if (topEl) document.documentElement.style.setProperty('--toph', topEl.offsetHeight + 'px');
    growTargets(box, hsEls);
    window.scrollTo(0, 0);
  }
  /* phone tap targets: any hotspot smaller than 28 px grows to 28 px around its centre,
     but never past the midpoint to a neighbour it did not already overlap */
  function growTargets(box, list) {
    var W = box.clientWidth; if (!W) return;
    var H = W * 3508 / 2480, mh = 28 / H * 100, mw = 28 / W * 100;
    var R = list.map(function (o) { var b = o.h.b; return { x0: b[0], y0: b[1], x1: b[0] + b[2], y1: b[1] + b[3] }; });
    function ov(a0, a1, b0, b1) { return Math.min(a1, b1) - Math.max(a0, b0) > 0; }
    R.forEach(function (a, i) {
      var h = a.y1 - a.y0, w = a.x1 - a.x0, top = a.y0, bot = a.y1, lef = a.x0, rig = a.x1;
      var tLim = 0, bLim = 100, lLim = 0, rLim = 100;
      R.forEach(function (b, j) {
        if (i === j) return;
        if (ov(a.x0, a.x1, b.x0, b.x1) && ov(a.y0, a.y1, b.y0, b.y1)) {
          var inside = (b.x0 <= a.x0 && b.x1 >= a.x1 && b.y0 <= a.y0 && b.y1 >= a.y1) || (a.x0 <= b.x0 && a.x1 >= b.x1 && a.y0 <= b.y0 && a.y1 >= b.y1);
          if (inside) return;   // a word inside a big instruction panel may grow inside it
          // already touching: never grow further towards it
          if ((b.y0 + b.y1) < (a.y0 + a.y1)) tLim = Math.max(tLim, a.y0); else bLim = Math.min(bLim, a.y1);
          if ((b.x0 + b.x1) < (a.x0 + a.x1)) lLim = Math.max(lLim, a.x0); else rLim = Math.min(rLim, a.x1);
          return;
        }
        if (ov(a.x0, a.x1, b.x0, b.x1)) {
          if (b.y1 <= a.y0) tLim = Math.max(tLim, (b.y1 + a.y0) / 2);
          if (b.y0 >= a.y1) bLim = Math.min(bLim, (a.y1 + b.y0) / 2);
        }
        if (ov(a.y0, a.y1, b.y0, b.y1)) {
          if (b.x1 <= a.x0) lLim = Math.max(lLim, (b.x1 + a.x0) / 2);
          if (b.x0 >= a.x1) rLim = Math.min(rLim, (a.x1 + b.x0) / 2);
        }
      });
      if (h < mh) { top = Math.max(tLim, a.y0 - (mh - h) / 2); bot = Math.min(bLim, a.y1 + (mh - h) / 2); }
      if (w < mw) { lef = Math.max(lLim, a.x0 - (mw - w) / 2); rig = Math.min(rLim, a.x1 + (mw - w) / 2); }
      if (top !== a.y0 || bot !== a.y1 || lef !== a.x0 || rig !== a.x1) {
        var e = list[i].e.style;
        e.left = lef + '%'; e.top = top + '%'; e.width = (rig - lef) + '%'; e.height = (bot - top) + '%';
      }
    });
  }
  /* READ and TRY AGAIN pages: big buttons for LISTEN AND CIRCLE 1-6 and LISTEN AND BLEND 1-3 (review M1) */
  function bigBlock(p) {
    var wrap = el('div', { class: 'big' });
    p.big.forEach(function (g) {
      wrap.appendChild(el('h3', { text: g.t }));
      var row = el('div', { class: 'bigrow' });
      g.b.forEach(function (x) {
        var b = el('button', { class: 'bigbtn', type: 'button', text: x.t, 'aria-label': g.t + ' ' + x.t.replace('🔊 ', '') });
        b.addEventListener('click', function () { lightWhilePlaying(b, playList(x.src, 250)); });
        row.appendChild(b);
      });
      wrap.appendChild(row);
    });
    return wrap;
  }
  /* How-to page: the same lines as a big tappable list (the printed lines are tiny on a phone) */
  function linesBlock(p) {
    var wrap = el('div', { class: 'lines' });
    wrap.appendChild(el('h3', { text: 'Tap a line to hear it' }));
    p.lines.forEach(function (l) {
      var b = el('button', { class: 'line' + (l.h ? ' lh' : ''), type: 'button', text: l.t });
      b.addEventListener('click', function () { lightWhilePlaying(b, playList(l.src, 250)); });
      wrap.appendChild(b);
    });
    return wrap;
  }
  function grownBlock(p) {
    var wrap = el('div');
    var fill = el('i', { class: 'fill' });
    var btn = el('button', { class: 'grown', type: 'button' }, [fill, el('span', { text: '🔒 For grown-ups: dictation (press and hold)' })]);
    var timer = null, start = 0, raf = 0, panel = null;
    function down(e) {
      e.preventDefault(); start = Date.now();
      (function step() {
        var f = Math.min(1, (Date.now() - start) / 1200); fill.style.width = f * 100 + '%';
        if (f >= 1) { up(); open(); return; }
        raf = requestAnimationFrame(step);
      })();
    }
    function up() { cancelAnimationFrame(raf); fill.style.width = '0'; }
    var autoClose = 0;
    function shut() { clearTimeout(autoClose); if (panel) { if (panel.isConnected) stopAudio(); panel.remove(); panel = null; } }
    function open() {
      if (panel) { shut(); return; }
      panel = el('div', { class: 'dict' });
      panel.appendChild(el('div', { class: 'dhead' }, [el('h3', { text: 'Dictation (grown-up plays it, she writes)' }), el('button', { class: 'dclose', type: 'button', text: 'Close ✕', onclick: shut })]));
      // hide the answers again after 60 s without a tap, so she does not see them
      var arm = function () { clearTimeout(autoClose); autoClose = setTimeout(shut, 60000); };
      panel.addEventListener('pointerdown', arm); arm();
      panel.appendChild(el('p', { text: p.type === 'WRITE' ? 'Play each word, then the sentence. She writes them on the practice test lines.' : 'For each number: play the word, then the sentence, then the word again. She writes only the word.' }));
      p.dict.forEach(function (r, i) {
        var row = el('div', { class: 'drow' });
        row.appendChild(el('b', { text: r.w ? (i + 1) + '.' : '' }));
        row.appendChild(el('span', { class: 't', text: r.w ? r.w + (r.s ? ' — ' + r.s : '') : 'Sentence: ' + r.s }));
        if (r.w && r.s) row.appendChild(el('button', { text: '▶ word · sentence · word', onclick: function () { playList([r.wa, r.sa, r.wa], 700); } }));
        if (r.w) row.appendChild(el('button', { text: '▶ word', onclick: function () { playList([r.wa]); } }));
        if (r.s) row.appendChild(el('button', { text: '▶ sentence', onclick: function () { playList([r.sa]); } }));
        panel.appendChild(row);
      });
      wrap.appendChild(panel);
    }
    btn.addEventListener('pointerdown', down);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { btn.addEventListener(ev, up); });
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    wrap.appendChild(btn);
    return wrap;
  }
  function route() {
    $sheet.hidden = true; $sheet.innerHTML = '';
    var m = /^#p0*(\d+)/i.exec(location.hash);
    if (m) page(+m[1]); else home();
  }

  /* test hook: score a reference clip on this device */
  window.__phScore = function (url, key) {
    return fetch(url).then(function (r) { return r.arrayBuffer(); }).then(function (ab) {
      var AC = window.AudioContext || window.webkitAudioContext, ctx = new AC();
      return new Promise(function (res, rej) { ctx.decodeAudioData(ab, res, rej); });
    }).then(window.MT.to16k).then(function (x) {
      return key.indexOf('w:') === 0 ? window.MT.scoreWord(x, DATA.words[key.slice(2)]) : window.MT.scoreSent(x, DATA.sents[key]);
    });
  };

  loadProg();
  fetch('data.json?v=2').then(function (r) { return r.json(); }).then(function (d) {
    DATA = d; window.__phData = d;
    if (d.packet) d.packet.pages.forEach(function (x) { var p = pageByN(x.n); if (p) p.pn = x.pn; });
    window.addEventListener('hashchange', route);
    route();
  }).catch(function () { $app.textContent = 'Could not load the page. Check the internet and reload.'; });
})();
