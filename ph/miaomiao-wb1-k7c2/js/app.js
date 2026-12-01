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
  /* Nov 30, 2026 (v11) stylus rules:
     - A pen's eraser end (buttons & 32 / button 5) or barrel button (buttons & 2 / button 2) erases that stroke;
       releasing the button = the next stroke draws again. A pen tap without movement still plays.
     - Apple Pencil gives web pages no eraser button, double-tap or squeeze. So once a pen has DRAWN in this session,
       a finger DRAG erases (like note apps); a finger TAP still plays. Palm guards: no finger ink while a pen is down,
       for 400 ms after the pen lifts, or for a very wide contact; a finger rub that is still going when the pen
       touches down is undone.
     - Before a pen has drawn (only seen), fingers do not draw (palm), as before. */
  var INK_COLORS = [['#e0403a', 'Red'], ['#2f6fe0', 'Blue'], ['#22a447', 'Green'], ['#1f2340', 'Black']];
  var TAP_PX = 10, TAP_PX_PEN = 3, TAP_MS = 500,   // v11: a pen is precise: short marks (t crossbar, k arms) are strokes, not taps
      TAP_FREE = 24, TAP_FREE_MS = 800, TINY_PX = 14, TINY_MS = 450, NEAR_PX = 22,   // v14: outside writing / circling places a touch is only ever a tap
      CLICK_WAIT = 350, ERASER_IDLE = 5000, ER_W = 0.035, PALM_MS = 400, PALM_PX = 44;
  var inkColor = INK_COLORS[0][0], inkTool = 'pen', HAS_PE = !!window.PointerEvent;   // colour kept while she moves between pages
  var penSeen = false, penDrew = false, penToast = false, penUpAt = 0;   // this session (kept between pages)
  function penEraseBtn(e) { return e.pointerType === 'pen' && (((e.buttons || 0) & 32) || ((e.buttons || 0) & 2) || e.button === 5 || e.button === 2); }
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
  /* v14: the nearest hotspot within r screen px (a pen tip that lands just beside a small number still plays it) */
  function hotspotNear(x, y, box, r) {
    var h = hotspotAt(x, y, box); if (h || !r) return h;
    for (var d = 6; d <= r; d += 6) for (var a = 0; a < 8; a++) {
      h = hotspotAt(x + d * Math.cos(a * Math.PI / 4), y + d * Math.sin(a * Math.PI / 4), box); if (h) return h;
    }
    return null;
  }
  function inkLayer(p, box, img, opts) {
    opts = opts || {};
    var cv = el('canvas', { class: 'ink' + (HAS_PE ? '' : ' off'), 'aria-hidden': 'true' });
    box.appendChild(cv);
    /* v14 (Omar, Dec 1: "it should only allow me to draw where we draw"): ink only starts inside the page's writing and
       circling places (letter boxes, circle answers, colour circles, grown-up boxes: opts.zoneAt). Anywhere else a
       finger or a pen is only ever a TAP (generous: up to TAP_FREE px of wobble, and the nearest hotspot within
       NEAR_PX), and a one-finger drag scrolls the page. Pages with no writing places never draw: the browser scrolls. */
    var ZONES = !!opts.zoneAt;
    if (!opts.hasZones) cv.style.touchAction = 'pan-x pan-y pinch-zoom';
    var g = cv.getContext('2d'), strokes = inkLoad(p.n), cur = null;
    var P = {}, pan = false;   // live pointers: {x0,y0,t0,last,y,moved,draw,buf,touch,pen,palm}
    /* v13 (stuck-state fix): the finger count is worked out from the live pointers (it was a counter: one lost
       pointerup left it at 1 for good, so every later touch looked like a second finger = scroll, nothing drew and
       nothing was checked until the page was reloaded; Clear page did not help). Palm-size contacts never count. */
    function fingers() { var n = 0; for (var k in P) if (P[k].touch && !P[k].palm) n++; return n; }
    function forget(k) {   // drop a pointer whose up never came (its stroke, if any, is kept)
      var o = P[k]; delete P[k]; if (o && o.draw && cur) commit(o);
      if (!fingers()) pan = false;
    }
    function inkNear(q, r) {   // is there visible pen ink within r (page widths) of page point q?
      var a = PH / PW, V = visible();
      for (var i = 0; i < V.length; i++) { var st = V[i]; if (st.e || st.x || !st.p) continue;
        for (var j = 0; j < st.p.length; j += 2) if (Math.abs(st.p[j] - q[0]) < r && Math.abs(st.p[j + 1] - q[1]) * a < r) return true; }
      return false;
    }
    function erasesSomething(st) { for (var j = 0; j < st.p.length; j += 6) if (inkNear([st.p[j], st.p[j + 1]], ER_W * 0.6)) return true; return false; }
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
      g.globalAlpha = st.fa == null ? 1 : st.fa;   // v11: a wrong circle fades out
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
    function draw() { g.clearRect(0, 0, cv.width, cv.height); visible().forEach(line); if (cur) line(cur); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
    function rel(x, y) {
      var r = cv.getBoundingClientRect();
      return [Math.round(Math.min(1, Math.max(0, (x - r.left) / r.width)) * 1e4) / 1e4, Math.round(Math.min(1, Math.max(0, (y - r.top) / r.height)) * 1e4) / 1e4];
    }
    function addPt(q) { var Q = cur.p, lx = Q[Q.length - 2], ly = Q[Q.length - 1]; if (Math.abs(q[0] - lx) + Math.abs(q[1] - ly) > 0.0015) Q.push(q[0], q[1]); }
    function dropCur() { if (cur) { cur = null; draw(); } }
    function commit(o) {
      if (!cur) return;
      var st = cur; cur = null;
      var erNothing = st.e && st.tool && st.p.length >= 4 && !erasesSomething(st);   // v13: the 🧽 rubbed only blank paper
      if (st.p.length >= 4) {
        strokes.push(st); inkSave(p.n, strokes);
        if (o && o.pen && !st.e && !penDrew) penDrew = true;   // from now on a finger drag erases
        if (opts.onInk) opts.onInk(st);
      }
      draw(); upd();
      if (erNothing) setTool('pen');   // v13: the eraser was left on by mistake: the pen comes back at once (no hidden 5 s eraser loop)
      else if (st.e && st.tool) armEraser();
    }
    function startPan() { pan = true; Object.keys(P).forEach(function (k) { if (P[k].pen) return; P[k].draw = false; P[k].tapOk = false; }); }   // a pen is never stopped by fingers
    function penDown() { return Object.keys(P).some(function (k) { return P[k].pen; }); }
    function down(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      var isPen = e.pointerType === 'pen', isTouch = e.pointerType === 'touch', now = Date.now();
      // v13: forget pointers that can no longer be down: the same id coming down again, every touch when this touch
      // is the browser's primary one (= no other finger is on the glass), and contacts silent for 1.5 s
      if (P[e.pointerId]) forget(e.pointerId);
      Object.keys(P).forEach(function (k) {
        var q = P[k];
        if ((isTouch && e.isPrimary && q.touch) || (q.touch && !q.draw && now - q.last > 1500)) forget(k);
      });
      if (isPen) {
        penSeen = true;
        if (!penToast) { penToast = true; toast('Pencil detected: draw with the pencil, rub with your finger to erase.', 4500); }
        // the pen wins: a finger rub (palm) that is still going is undone
        Object.keys(P).forEach(function (k) { var q = P[k]; if (q.touch) { if (q.draw) dropCur(); q.draw = false; q.mayDraw = false; q.tapOk = false; } });
      }
      e.preventDefault();   // mouse: no text selection / image drag. (Touch scrolling is governed by touch-action.)
      try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      if (opts.wantsSound) unlockAudio();   // inside the gesture (iOS), for the ✓ / ✗ sounds
      clearTimeout(tapTimer); lastTap = null;
      var wide = isTouch && Math.max(e.width || 0, e.height || 0) >= PALM_PX;
      var q0 = rel(e.clientX, e.clientY);
      var inZone = !opts.hasZones ? false : !ZONES || opts.zoneAt(q0[0], q0[1]);
      // erasing old ink works anywhere (the 🧽, a pen's eraser end, a finger rub that starts on ink after the pencil)
      var canErase = inkTool === 'eraser' || (isPen && !!penEraseBtn(e)) || (isTouch && penDrew && inkNear(q0, 0.03));
      var palmy = isTouch && (penDown() || Date.now() - penUpAt < PALM_MS || wide);
      P[e.pointerId] = { x0: e.clientX, y0: e.clientY, t0: now, last: now, palm: wide, y: e.clientY, sy: e.clientY, moved: false, tapOk: !wide, buf: [q0], q0: q0, free: !inZone && !canErase,
        pen: isPen, touch: isTouch,
        erase: isPen ? !!penEraseBtn(e) : (isTouch && penDrew),                // pen eraser/barrel button; finger after the pen drew
        mayDraw: (inZone || canErase) && (isTouch ? (penDrew ? !palmy : !penSeen) : true) };   // pen seen but not drawn yet: fingers do not draw (palm)
      if (isPen) return;   // pens never count as a finger for two-finger scrolling
      if (!wide && fingers() >= 2 && !penDown()) {   // a second finger: scroll / pinch, never draw. A stroke that only just began is dropped.
        Object.keys(P).forEach(function (k) { var o = P[k]; if (o.draw && cur && Date.now() - o.t0 > 300) commit(o); });
        dropCur(); startPan();
      }
    }
    function move(e) {
      var o = P[e.pointerId]; if (!o) return;
      o.last = Date.now();
      if (pan && !o.pen) {   // fallback when the browser did not take over the two-finger gesture
        var dy = e.clientY - o.y, nf = fingers(); o.y = e.clientY;
        if (nf >= 2 && dy) window.scrollBy(0, -dy / nf);
        return;
      }
      var dy0 = e.clientY - o.y; o.y = e.clientY;
      var list = e.getCoalescedEvents ? e.getCoalescedEvents() : null; if (!list || !list.length) list = [e];
      list.forEach(function (ev) {
        if (!o.moved && Math.max(Math.abs(ev.clientX - o.x0), Math.abs(ev.clientY - o.y0)) > (o.free ? TAP_FREE : o.pen ? TAP_PX_PEN : TAP_PX)) {
          o.moved = true; o.tapOk = false;
          if (o.mayDraw) {   // it is a stroke: start the ink at the down point, with every point so far
            o.draw = true; if (opts.onStart) opts.onStart();
            // v13: a finger after the pencil erases only when it starts ON ink; on blank paper it draws (a circle)
            var fingerEr = o.erase && !o.pen && inkTool !== 'eraser' && !inkNear(o.buf[0], 0.03);
            var er = inkTool === 'eraser' || (o.erase && !fingerEr) || (o.pen && penEraseBtn(ev));
            cur = { c: er ? '#000' : inkColor, w: er ? ER_W : 0.0075, p: o.buf[0].slice() };
            if (er) { cur.e = 1; if (inkTool === 'eraser') { cur.tool = 1; clearTimeout(erTimer); } }
            for (var i = 1; i < o.buf.length; i++) addPt(o.buf[i]);
          }
        }
        var q = rel(ev.clientX, ev.clientY);
        if (o.draw && cur) addPt(q); else if (!o.moved) o.buf.push(q);
      });
      if (o.draw) draw();
      else if (o.free && o.moved && o.touch && e.clientY !== o.sy) { window.scrollBy(0, -(e.clientY - o.sy)); o.sy = e.clientY; }   // v14: one finger outside the writing places scrolls (from where it started)
    }
    function up(e) {
      var o = P[e.pointerId]; if (!o) return;
      delete P[e.pointerId]; if (o.pen) penUpAt = Date.now();
      dismissHint();   // the hint floats over the page (no layout jump when it goes)
      // v13: capture lost while drawing (some browsers send it before pointerup) keeps the stroke, like pointerup
      if (e.type === 'pointercancel' || (e.type !== 'pointerup' && !o.draw)) {   // the browser took the gesture (two-finger pan or pinch)
        if (o.draw) dropCur();
        if (!fingers()) pan = false; else if (!o.pen) startPan();
        return;
      }
      if (pan && !o.pen) { if (!fingers()) pan = false; return; }
      if (o.draw && cur && !cur.e && Date.now() - o.t0 <= TINY_MS && tinyCur() && !(opts.inBox && opts.inBox(o.q0[0], o.q0[1])) && hotspotNear(o.x0, o.y0, box, 8)) {   // v15: never inside a letter box (a short letter stroke is writing)
        dropCur(); o.draw = false; o.tapOk = true; o.moved = false;   // v14: a pen tap that wobbled a few px on a word / number = a tap, not a dot
      }
      if (o.draw) { commit(o); return; }
      if (o.tapOk && !o.moved && Date.now() - o.t0 <= (o.free ? TAP_FREE_MS : TAP_MS)) {
        // a TAP: play it from the browser's trusted click on the canvas (iOS audio needs a user gesture); fallback timer
        lastTap = { x: o.x0, y: o.y0, touch: o.touch };
        tapTimer = setTimeout(fireTap, CLICK_WAIT);
      }
    }
    function tinyCur() {   // the stroke so far fits in TINY_PX screen px
      var Q = cur.p, r = cv.getBoundingClientRect(), x0 = 1, x1 = 0, y0 = 1, y1 = 0;
      for (var i = 0; i < Q.length; i += 2) { x0 = Math.min(x0, Q[i]); x1 = Math.max(x1, Q[i]); y0 = Math.min(y0, Q[i + 1]); y1 = Math.max(y1, Q[i + 1]); }
      return Math.max((x1 - x0) * r.width, (y1 - y0) * r.height) <= TINY_PX;
    }
    function fireTap() {
      clearTimeout(tapTimer);
      var t = lastTap; lastTap = null; if (!t) return;
      var h = hotspotNear(t.x, t.y, box, NEAR_PX);
      if (h) { h.click(); return; }   // the hotspot's own handler: clip + highlight, practice sheet, story box
      // v11: a tap inside a letter box (no hotspot there) is a dot, so she can dot an i
      var q = rel(t.x, t.y);
      if (inkTool === 'pen' && !(t.touch && penDrew) && opts.dotAt && opts.dotAt(q[0], q[1])) {
        if (opts.onStart) opts.onStart();
        var st = { c: inkColor, w: 0.0075, p: q.slice() }; strokes.push(st); inkSave(p.n, strokes); draw(); upd();
        if (opts.onInk) opts.onInk(st);
      }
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
    bUndo.addEventListener('click', function () { if (strokes.length) { var st = strokes.pop(); draw(); inkSave(p.n, strokes); upd(); if (opts.onInk) opts.onInk(st.x ? 'all' : st); } });
    bClr.addEventListener('click', function () {
      // v13: Clear page also resets the pointer state and puts the pen back (nothing hidden can keep the page dead)
      Object.keys(P).forEach(function (k) { if (!P[k].draw) delete P[k]; }); if (!fingers()) pan = false;
      if (inkTool === 'eraser') setTool('pen');
      if (visible().length) { strokes.push({ x: 1, p: [] }); draw(); inkSave(p.n, strokes); upd(); if (opts.onInk) opts.onInk('all'); } });
    var bMute = el('button', { type: 'button', class: 'tool', 'data-t': 'mute', 'aria-label': 'Sounds on or off', title: 'Sounds on / off' }, [el('span', { class: 'ic' })]);
    function updMute() { var m = fxMuted(); bMute.querySelector('.ic').textContent = m ? '🔇' : '🔈'; bMute.setAttribute('aria-pressed', m); bMute.classList.toggle('on', m); }
    bMute.addEventListener('click', function () { lsSet(K_MUTE, fxMuted() ? null : '1'); updMute(); });
    updMute();
    [bEr, bUndo, bClr, bMute].forEach(function (b) { tools.appendChild(b); });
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
    /* v11 API for the letter boxes */
    function vis0() { var i = strokes.length - 1; while (i >= 0 && !strokes[i].x) i--; return i + 1; }
    var api = {
      visible: visible,
      /* remove the pen ink inside rect [x0,y0,x1,y1] (page-relative); returns the removed pieces (for "Mark it right") */
      cutRect: function (r) {
        var cut = [], out = strokes.slice(0, vis0());
        strokes.slice(vis0()).forEach(function (st) {
          if (st.e || st.x || !st.p) { out.push(st); return; }
          var Q = st.p, seg = [], inn = [];
          function flush(arr, into) { if (arr.length >= 2) into.push({ c: st.c, w: st.w, p: arr.slice() }); }
          var keep = [];
          for (var i = 0; i < Q.length; i += 2) {
            var inside = Q[i] >= r[0] && Q[i] <= r[2] && Q[i + 1] >= r[1] && Q[i + 1] <= r[3];
            if (inside) { if (seg.length) { flush(seg, keep); seg = []; } inn.push(Q[i], Q[i + 1]); }
            else { if (inn.length) { flush(inn, cut); inn = []; } seg.push(Q[i], Q[i + 1]); }
          }
          flush(seg, keep); flush(inn, cut);
          if (keep.length === 1 && keep[0].p.length === Q.length) out.push(st); else keep.forEach(function (k) { out.push(k); });
        });
        if (cut.length) { strokes.length = 0; out.forEach(function (s2) { strokes.push(s2); }); inkSave(p.n, strokes); draw(); upd(); }
        return cut;
      },
      remove: function (st0) { var i = strokes.indexOf(st0); if (i >= 0) { strokes.splice(i, 1); inkSave(p.n, strokes); draw(); upd(); } },
      redraw: function () { draw(); }, save: function () { inkSave(p.n, strokes); },
      add: function (list) { if (!list || !list.length) return; list.forEach(function (s2) { strokes.push(s2); }); inkSave(p.n, strokes); draw(); upd(); }
    };
    return { bar: bar, api: api, cleanup: function () {
      window.removeEventListener('resize', onResize); window.removeEventListener('orientationchange', onResize);
      if (ro) ro.disconnect(); clearTimeout(tapTimer); clearTimeout(erTimer);
    } };
  }

  /* ---------- v11: letter boxes + ✓ check, and 👁 Hide (cover-and-write) on the WRITE / CHECK pages ----------
     wr.json (write/items.py) gives, per page, items {k:'fix'|'set', a:[answers], b:[boxes %], ck:[✓ %], grp} and
     hide [{w, r:[x,y,w,h] %, btn:'left'|'below'}]. Strokes are page-relative; boxes are converted to the same 0..1 frame.
     Check: every box's ink (minus what a later eraser stroke rubbed out) is read by window.LETTERS (on-device).
     Right = green. Wrong = red outline, the ink fades and is removed, she rewrites that letter. Empty box that needs a
     letter = red dashed. Press and hold ✓ (grown-up) = "Mark it right" (the removed ink comes back).
     States are saved per page: 'ph-mm1-chk:p<n>' {itemIndex: {s:[...], w:matchedWord}}; hidden words 'ph-mm1-hide:p<n>'. */
  /* v11: tiny synthesised ✓ / ✗ sounds (WebAudio, < 0.4 s, quiet). Separate from the word player: never stops it.
     One at a time (a new one cuts the last one). 🔈 in the toolbar mutes them ('ph-mm1-mute'). */
  var K_MUTE = KEY + '-mute', fxNode = null;
  function fxMuted() { return lsGet(K_MUTE) === '1'; }
  function fx(kind) {
    window.__fx = (window.__fx || []).concat([kind + (fxMuted() ? ':muted' : '')]);   // test hook
    if (fxMuted()) return;
    var ctx = AC0 || unlockAudio(); if (!ctx) return;
    try {
      if (fxNode) { try { fxNode.stop(); } catch (e) {} fxNode = null; }
      var t = ctx.currentTime + 0.01, gn = ctx.createGain(), o = ctx.createOscillator();
      o.type = 'sine'; gn.connect(ctx.destination); o.connect(gn);
      if (kind === 'ding') {   // soft bell: 1320 Hz, then 1760 Hz, 0.35 s decay
        o.frequency.setValueAtTime(1320, t); o.frequency.setValueAtTime(1760, t + 0.07);
        gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.07, t + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.start(t); o.stop(t + 0.37);
      } else {   // gentle low boop: 260 -> 190 Hz, 0.3 s
        o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(190, t + 0.28);
        gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.06, t + 0.03); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        o.start(t); o.stop(t + 0.32);
      }
      fxNode = o; o.onended = function () { if (fxNode === o) fxNode = null; try { gn.disconnect(); } catch (e) {} };
    } catch (e) {}
  }
  /* v13 (Dec 2026 feedback: "far too strict for a child"): forgiving circle detection. Pure function (page px math),
     exposed for tests as window.__circleHit. A finished stroke counts as circling ONE option when:
     A. it goes around the option's centre by at least about half a turn (open loops, half circles, overshoots,
        egg shapes; a lead-in or tail line adds almost no turn, so it is ignored), and it is not a straight line; or
     B. its loop part (the stroke minus any lead-in / tail) is a small loop whose centre is INSIDE the option's box.
     If A finds several options (one big loop around two), the option whose box holds the loop's centre wins; when the
     centre is not clearly in one of them, nothing happens (no guessing between neighbours). Dots, lines, zigzags = nothing. */
  var CIRC_TURN = 0.44, CIRC_FAT = 0.2;
  function circPts(Q) {   // page px, resampled every ~3 px (removes speed effects; tiny jitters merge)
    var P = [], lx = null, ly = null;
    for (var i = 0; i < Q.length; i += 2) {
      var x = Q[i] * PW, y = Q[i + 1] * PH;
      if (lx == null) { P.push([x, y]); lx = x; ly = y; continue; }
      var d = Math.hypot(x - lx, y - ly); if (d < 3) continue;
      var k = Math.floor(d / 3);
      for (var j = 1; j <= k; j++) P.push([lx + (x - lx) * j / k, ly + (y - ly) * j / k]);
      lx = x; ly = y;
    }
    return P;
  }
  function circFat(L) {   // thinness: sqrt(minor / major variance); a straight line ~0, a circle 1, a half circle ~0.45
    var n = L.length; if (n < 3) return 0;
    var mx = 0, my = 0; L.forEach(function (p) { mx += p[0]; my += p[1]; }); mx /= n; my /= n;
    var a = 0, b = 0, c = 0; L.forEach(function (p) { var dx = p[0] - mx, dy = p[1] - my; a += dx * dx; b += dx * dy; c += dy * dy; });
    var t = (a + c) / 2, d = Math.sqrt(Math.max(0, (a - c) * (a - c) / 4 + b * b)), l1 = t + d, l2 = t - d;
    return l1 > 0 ? Math.sqrt(Math.max(0, l2) / l1) : 0;
  }
  function circTurn(L, cx, cy, sx, sy, rin2, rout2) {   // net turns of L around (cx,cy) in a scaled frame; points too near / far are skipped
    var s = 0, pa = null;
    for (var i = 0; i < L.length; i++) {
      var u = (L[i][0] - cx) / sx, v = (L[i][1] - cy) / sy, r2 = u * u + v * v;
      var dp2 = (L[i][0] - cx) * (L[i][0] - cx) + (L[i][1] - cy) * (L[i][1] - cy);
      if (r2 < rin2 || dp2 > rout2) { pa = null; continue; }
      var a = Math.atan2(v, u);
      if (pa != null) { var d = a - pa; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; s += d; }
      pa = a;
    }
    return Math.abs(s) / (2 * Math.PI);
  }
  function circShape(P, size) {   // heading turns along the stroke: total |turn|, net turn, and how much of it sits in one corner
    var st = Math.max(1, Math.min(3, Math.round(size / 30))), H = [], abs = 0, net = 0, steps = [];
    for (var i = 0; i + st < P.length; i++) H.push(Math.atan2(P[i + st][1] - P[i][1], P[i + st][0] - P[i][0]));
    for (var j = 1; j < H.length; j++) { var d = H[j] - H[j - 1]; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; abs += Math.abs(d); net += d; steps.push(Math.abs(d)); }
    var w = Math.max(3, Math.round(0.15 * steps.length)), mw = 0, cur = 0;
    for (var k = 0; k < steps.length; k++) { cur += steps[k]; if (k >= w) cur -= steps[k - w]; if (cur > mw) mw = cur; }
    return { abs: abs / (2 * Math.PI), net: Math.abs(net) / (2 * Math.PI), corner: abs ? mw / abs : 0 };
  }
  function circLoop(P) {   // the loop part: the longest stretch that comes back near its own start (lead-in / tail dropped)
    var n = P.length, cum = [0];
    for (var i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    var best = null, bl = 0;
    for (var i2 = 0; i2 < n; i2++) for (var j = n - 1; j > i2 + 6; j--) {
      var arc = cum[j] - cum[i2]; if (arc <= bl) break;
      if (arc >= 24 && Math.hypot(P[j][0] - P[i2][0], P[j][1] - P[i2][1]) <= 0.12 * arc) { best = [i2, j]; bl = arc; break; }
    }
    return best ? { L: P.slice(best[0], best[1] + 1), closed: true } : { L: P, closed: false };
  }
  function circFit(L) {   // least-squares circle centre (Kasa); the centre of an arc too, not just of a full loop
    var n = L.length, mx = 0, my = 0; L.forEach(function (p) { mx += p[0]; my += p[1]; }); mx /= n; my /= n;
    var suu = 0, svv = 0, suv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
    L.forEach(function (p) { var u = p[0] - mx, v = p[1] - my; suu += u * u; svv += v * v; suv += u * v; suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u; });
    var det = suu * svv - suv * suv; if (Math.abs(det) < 1e-9) return [mx, my];
    var a = (suuu + suvv) / 2, b = (svvv + svuu) / 2;
    return [mx + (a * svv - b * suv) / det, my + (b * suu - a * suv) / det];
  }
  function circleHit(Q, circ) {
    if (!circ || !circ.length || !Q || Q.length < 8) return null;
    var P = circPts(Q); if (P.length < 6) return null;
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    P.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    if (Math.max(x1 - x0, y1 - y0) < 10) return null;   // a dot
    var sh = circShape(P, Math.max(x1 - x0, y1 - y0));
    if (sh.corner >= 0.7 && sh.abs <= 0.8) return null;        // a tick, a V or an L: the turning sits in one corner
    if (sh.abs >= 4.5 && sh.net <= sh.abs / 3) return null;    // a back-and-forth scribble or zigzag
    var LP = circLoop(P), L = LP.L, lx = 0, ly = 0;
    L.forEach(function (p) { lx += p[0]; ly += p[1]; }); lx /= L.length; ly /= L.length;   // the loop's centre
    var all = [];
    circ.forEach(function (c, ci) { c.o.forEach(function (o, oi) {
      var hw = o[2] / 200 * PW, hh = o[3] / 200 * PH, R = Math.max(hw, hh);
      all.push({ c: ci, o: oi, cx: (o[0] + o[2] / 2) / 100 * PW, cy: (o[1] + o[3] / 2) / 100 * PH, hw: hw, hh: hh, sx: hw + 6, sy: hh + 6, rout: Math.max(2.6 * R, R + 60) });
    }); });
    function nd(a, x, y) { return Math.hypot((x - a.cx) / a.sx, (y - a.cy) / a.sy); }   // 1 = on the (padded) box edge
    // A. goes around the option's centre
    var cand = [];
    all.forEach(function (a) {
      var t = circTurn(P, a.cx, a.cy, a.sx, a.sy, 0.0625, a.rout * a.rout); if (t < CIRC_TURN) return;
      var near = P.filter(function (p) { return (p[0] - a.cx) * (p[0] - a.cx) + (p[1] - a.cy) * (p[1] - a.cy) <= a.rout * a.rout; })
                  .map(function (p) { return [(p[0] - a.cx) / a.sx, (p[1] - a.cy) / a.sy]; });
      if (circFat(near) < CIRC_FAT) return;   // a straight line that passes the picture is not a circle
      a.t = t; cand.push(a);
    });
    if (cand.length) {
      // the loop's own centre (circle fit of the loop part) must be nearest to the chosen option: a big loop
      // drawn around one option that also sweeps past its neighbour is never given to the neighbour
      var fc = circFit(L.length >= 0.45 * P.length ? L : P), byFit = all.slice().sort(function (p, q) { return nd(p, fc[0], fc[1]) - nd(q, fc[0], fc[1]); });
      if (cand.length === 1) {
        var a0 = cand[0], dA = nd(a0, fc[0], fc[1]), b0 = byFit[0];
        if (b0 !== a0 && nd(b0, fc[0], fc[1]) < 0.75 * dA) return null;
        return { c: a0.c, o: a0.o, f: 1 };
      }
      // one loop around several options: the loop's centre decides, only when it is clearly in one of them
      cand.sort(function (p, q) { return nd(p, fc[0], fc[1]) - nd(q, fc[0], fc[1]); });
      var d0 = nd(cand[0], fc[0], fc[1]), d1 = nd(cand[1], fc[0], fc[1]);
      var t0 = Math.min(1, cand[0].t), tOther = Math.max.apply(null, cand.slice(1).map(function (a) { return Math.min(1, a.t); }));
      var clear = t0 >= tOther + 0.2 ? d1 >= 1.6 * d0 + 0.3 : t0 >= tOther - 0.05 && d1 >= 2.5 * d0 + 0.5;
      return d0 <= 1 && byFit[0] === cand[0] && clear ? { c: cand[0].c, o: cand[0].o, f: 0.8 } : null;
    }
    // B. a small loop (or a half loop) drawn inside / on one option: its centre is in that box
    if (circFat(L) < 0.3) return null;
    if (circTurn(L, lx, ly, 1, 1, 4, 1e12) < (LP.closed ? 0.75 : 0.6)) return null;   // it must curl around its own centre
    var inb = all.filter(function (a) { return Math.abs(lx - a.cx) <= a.hw + 4 && Math.abs(ly - a.cy) <= a.hh + 4; });
    if (inb.length !== 1) return null;
    var a1 = inb[0], k = 0;
    L.forEach(function (p) { if (Math.abs(p[0] - a1.cx) <= a1.hw * 1.25 + 6 && Math.abs(p[1] - a1.cy) <= a1.hh * 1.25 + 6) k++; });
    return k >= 0.6 * L.length ? { c: a1.c, o: a1.o, f: 0.6 } : null;
  }
  window.__circleHit = circleHit;
  var WR = null, LETTERS_URL = 'lib/letters.bin?v=1', PW = 1240, PH = 1754;
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function writeLayer(p, box, ink) {
    var cfg = WR && WR.pages && WR.pages[p.n]; if (!cfg) return null;
    var KC = KEY + '-chk:p' + p.n, KH = KEY + '-hide:p' + p.n;
    var st = jget(KC, {}), hid = jget(KH, []), removed = {};
    var items = (cfg.items || []).map(function (it, i) {
      var o = { it: it, i: i, boxes: [], rects: it.b.map(function (r) { return [r[0] / 100, r[1] / 100, (r[0] + r[2]) / 100, (r[1] + r[3]) / 100]; }) };
      it.b.forEach(function (r) {
        var d = el('div', { class: 'lbox', style: 'left:' + r[0] + '%;top:' + r[1] + '%;width:' + r[2] + '%;height:' + r[3] + '%' });
        box.appendChild(d); o.boxes.push(d);
      });
      var c = it.ck;
      o.btn = el('button', { type: 'button', class: 'ckb', 'aria-label': 'Check the spelling', title: 'Check (grown-up: press and hold = mark it right)',
        style: 'left:' + c[0] + '%;top:' + c[1] + '%;width:' + c[2] + '%;height:' + c[3] + '%' }, [el('i', { class: 'fill' }), el('span', { text: '✓' })]);
      box.appendChild(o.btn);
      holdOrTap(o.btn, function () { check(o); }, function () { markRight(o); });
      return o;
    });
    function S(o) { return st[o.i] || (st[o.i] = { s: [] }); }
    function paint(o) {
      var s = S(o).s, any = false, all = o.boxes.length > 0, need = 0;
      o.boxes.forEach(function (d, j) {
        var v = s[j] || ''; d.className = 'lbox' + (v ? ' ' + v : '');
        if (v === 'bad' || v === 'miss') any = true;
      });
      // the word is right when every box that should hold a letter is ok/man and no other box is bad
      var w = S(o).w || o.it.a[0];
      for (var j = 0; j < o.boxes.length; j++) { var v2 = s[j] || ''; if (j < w.length) { need++; if (v2 !== 'ok' && v2 !== 'man') all = false; } else if (v2 === 'bad') all = false; }
      o.btn.classList.toggle('good', all && need > 0); o.btn.classList.toggle('bad', any);
    }
    function save() { jset(KC, st); }
    items.forEach(paint);
    /* ink -> the strokes of each box (pixel frame, so a letter keeps its shape) */
    function inkOf(o) {
      var V = ink.visible(), out = o.rects.map(function () { return []; });
      V.forEach(function (s, si) {
        if (s.e || !s.p || s.x) return;
        var er = V.slice(si + 1).filter(function (q) { return q.e; });
        var pts = [], Q = s.p;
        for (var i = 0; i < Q.length; i += 2) {
          var x = Q[i], y = Q[i + 1], gone = false;
          for (var k = 0; k < er.length && !gone; k++) {
            var E = er[k].p, rr = (er[k].w * PW) / 2 + (s.w * PW) / 2;
            for (var m = 0; m < E.length; m += 2) { var dx = (E[m] - x) * PW, dy = (E[m + 1] - y) * PH; if (dx * dx + dy * dy <= rr * rr) { gone = true; break; } }
          }
          pts.push(gone ? null : [x, y]);
        }
        // pieces between rubbed-out points; each piece goes to the box holding most of its points
        var piece = [];
        function flush() {
          if (!piece.length) return;
          var cnt = o.rects.map(function (r) { var n = 0; for (var a = 0; a < piece.length; a++) { var q = piece[a]; if (q[0] >= r[0] && q[0] <= r[2] && q[1] >= r[1] && q[1] <= r[3]) n++; } return n; });
          var best = -1, bn = 0; cnt.forEach(function (n, j) { if (n > bn) { bn = n; best = j; } });
          if (best >= 0 && bn >= Math.max(1, piece.length * 0.4)) { var f = []; piece.forEach(function (q) { f.push(q[0] * PW, q[1] * PH); }); out[best].push(f); }
          piece = [];
        }
        pts.forEach(function (q) { if (q) piece.push(q); else flush(); }); flush();
      });
      return out;
    }
    function inkSize(L) { var n = 0; L.forEach(function (f) { n += f.length / 2; }); return n; }
    /* v12: automatic check. When every box the word needs has ink and no new stroke has started for AUTO_MS,
       the word checks itself (same ✓ + ding / ✗ + fade). Every stroke start cancels the wait. Sort-column words
       (any length): when the filled boxes match a SHORTER answer's length, a quiet look first; it only shows if
       that reading is all right, otherwise it waits AUTO_MORE longer for more letters. The ✓ button still checks by
       hand, and press and hold ✓ is still "Mark it right". */
    var AUTO_MS = 500, AUTO_MORE = 2500, autoT = {};
    function cancelAuto() { Object.keys(autoT).forEach(function (k) { clearTimeout(autoT[k]); }); autoT = {}; }
    function filledOf(o) { return inkOf(o).map(function (L) { return inkSize(L) > 0; }); }
    function autoMode(o) {
      var f = filledOf(o), n = f.filter(Boolean).length; if (!n) return null;
      var pre = 0; while (pre < f.length && f[pre]) pre++;
      if (o.it.k === 'set') {
        var lens = o.it.a.map(function (w) { return w.length; }), mx = Math.max.apply(null, lens);
        if (n > pre || pre >= mx) return 'firm';
        return lens.indexOf(pre) >= 0 ? 'soft' : null;
      }
      var L = o.it.a[0].length;
      return (pre >= L || n > L) ? 'firm' : null;
    }
    function armAuto(o) {
      clearTimeout(autoT[o.i]);
      if (!autoMode(o)) return;
      if (window.LETTERS && !window.LETTERS.ready()) window.LETTERS.load(LETTERS_URL).catch(function () {});   // ready before the check
      autoT[o.i] = setTimeout(function () {
        delete autoT[o.i]; if (!box.isConnected) return;
        var m = autoMode(o); if (m) check(o, m);
      }, AUTO_MS);
    }
    function check(o, auto) {
      if (!auto) { stopAudio(); clearTimeout(autoT[o.i]); delete autoT[o.i]; }   // an automatic check never stops the word audio
      var per = inkOf(o), filled = per.map(function (L) { return inkSize(L) > 0; });
      if (!filled.some(Boolean)) { if (!auto) toast('Write the word first: one letter in each box.', 3500); return; }
      if (!auto) o.btn.classList.add('busy');
      window.LETTERS.load(LETTERS_URL).then(function () {
        o.btn.classList.remove('busy');
        if (!box.isConnected) return;
        var P2 = per.map(function (L, j) { return filled[j] ? window.LETTERS.classify(L) : null; });
        var word = o.it.a[0];
        if (o.it.k === 'set') {   // sort columns: the best not-yet-used answer of the group
          var used = {}; items.forEach(function (q) { if (q !== o && q.it.grp === o.it.grp && q.btn.classList.contains('good') && S(q).w) used[S(q).w] = 1; });
          var cand = o.it.a.filter(function (w) { return !used[w]; }); if (!cand.length) cand = o.it.a;
          var bestS = -1e9;
          cand.forEach(function (w) {
            var sc = 0;
            for (var j = 0; j < o.boxes.length; j++) {
              if (j < w.length) sc += P2[j] ? (window.LETTERS.judge(P2[j], w[j]).ok ? 2 : 0) : -1;
              else sc -= P2[j] ? 1 : 0;
            }
            if (sc > bestS) { bestS = sc; word = w; }
          });
        }
        var s = [], bad = [];
        if (auto === 'soft') {   // a shorter answer fits the filled boxes: show only if it is all right, else wait for more letters
          var allOk = true;
          for (var q = 0; q < o.boxes.length; q++) { var e2 = word[q] || ''; if (e2 ? !(P2[q] && window.LETTERS.judge(P2[q], e2).ok) : !!P2[q]) allOk = false; }
          if (!allOk) { clearTimeout(autoT[o.i]); autoT[o.i] = setTimeout(function () { delete autoT[o.i]; if (box.isConnected && autoMode(o)) check(o, 'firm'); }, AUTO_MORE); return; }
        }
        for (var j = 0; j < o.boxes.length; j++) {
          var exp = word[j] || '';
          if (exp && !P2[j]) s[j] = 'miss';
          else if (!exp && P2[j]) { s[j] = 'bad'; bad.push(j); }
          else if (exp) { var r = window.LETTERS.judge(P2[j], exp); s[j] = r.ok ? 'ok' : 'bad'; if (!r.ok) bad.push(j); }
          else s[j] = '';
        }
        st[o.i] = { s: s, w: word }; save(); paint(o);
        // wrong letters: the ink fades, then it is removed so she rewrites just that letter (kept for "Mark it right")
        if (bad.length) {
          o.boxes.forEach(function (d, j) { if (bad.indexOf(j) >= 0) d.classList.add('fade'); });
          setTimeout(function () {
            bad.forEach(function (j) { var r0 = o.rects[j]; removed[o.i + ':' + j] = ink.cutRect(r0); });
            o.boxes.forEach(function (d) { d.classList.remove('fade'); });
          }, 700);
        }
        var nm = s.filter(function (v) { return v === 'miss'; }).length;
        fx(!bad.length && !nm ? 'ding' : 'boop');
        if (bad.length || nm) {   // a red ✗ pops up beside the word's ✓, then fades
          var c0 = o.it.ck, xm = el('span', { class: 'cmark no fadeout', 'aria-hidden': 'true', text: '✗' });
          xm.style.left = (c0[0] + c0[2] + 0.3) + '%'; xm.style.top = (c0[1] + c0[3] / 2 - 1.1) + '%'; box.appendChild(xm);
          setTimeout(function () { xm.remove(); }, 1500);
        }
        if (!bad.length && !nm) toast('Great spelling! ⭐', 2200);
        else toast(bad.length ? 'Write the red box' + (bad.length > 1 ? 'es' : '') + ' again.' : 'One letter goes in each red box.', 2600);
      }, function () { o.btn.classList.remove('busy'); toast('The letter checker could not load. Check the internet and tap ✓ again.', 4000); });
    }
    function markRight(o) {
      var s = S(o).s, w = S(o).w || o.it.a[0];
      for (var j = 0; j < o.boxes.length; j++) {
        if (j < w.length && s[j] !== 'ok') s[j] = 'man';
        if (j >= w.length && s[j] === 'bad') s[j] = '';
        var k = o.i + ':' + j; if (removed[k]) { ink.add(removed[k]); delete removed[k]; }
      }
      S(o).w = w; save(); paint(o);
      toast('Marked right by a grown-up.', 2200);
    }
    /* circling items: ✓ / ✗ marks; results 'ph-mm1-circ:p<n>' {itemId: option} */
    var KO = KEY + '-circ:p' + p.n, cst = jget(KO, {}), circ = cfg.circ || [];
    var cmarks = circ.map(function (c) {
      var m = el('span', { class: 'cmark ok', 'aria-hidden': 'true', text: '✓' }); m.hidden = true; box.appendChild(m); return m;
    });
    function placeMark(m, o, right, c) {
      if (c && /^lc/.test(c.id)) {   // c / t rows: small letters, so the mark goes at the end of the row (after the t)
        var L = c.o[c.o.length - 1]; m.style.left = (L[0] + L[2] + (right ? 3.0 : 1.0)) + '%'; m.style.top = (L[1] + L[3] / 2 - 1.1) + '%'; return;
      }
      // pictures and words: ✓ on the top-right corner of the option, ✗ just right of it
      m.style.left = (o[0] + o[2] + (right ? -0.6 : 0.4)) + '%'; m.style.top = (o[1] - (right ? 1.0 : -o[3] / 2 + 1.1)) + '%';
    }
    function paintCirc() { circ.forEach(function (c, i) { var v = cst[c.id]; cmarks[i].hidden = v == null; if (v != null) placeMark(cmarks[i], c.o[v], true, c); }); }
    paintCirc();
    function circled(st0) {
      var h = circleHit(st0.p, circ); if (!h) return false;
      var c = circ[h.c], o = c.o[h.o];
      if (h.o === c.ans) {
        cst[c.id] = h.o; jset(KO, cst); st0.k = c.id; ink.save(); paintCirc(); fx('ding');
        var m = cmarks[h.c]; m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop');
      } else {
        fx('boop');
        var x = el('span', { class: 'cmark no', 'aria-hidden': 'true', text: '✗' }); placeMark(x, o, false, c); box.appendChild(x);
        var t0 = Date.now() + 700;
        (function fade() {   // after ~0.7 s the circle fades out (0.4 s), then it is erased; the ✗ fades with it
          var f = (Date.now() - t0) / 400;
          if (f < 0) return requestAnimationFrame(fade);
          if (f >= 1) { ink.remove(st0); x.remove(); return; }
          st0.fa = 1 - f; ink.redraw(); x.style.opacity = String(1 - f); requestAnimationFrame(fade);
        })();
      }
      return true;
    }
    /* new ink in a box: that box (and the word's ✓) goes back to plain */
    function onInk(stroke) {
      if (stroke === 'all') { cst = {}; jset(KO, cst); paintCirc(); }
      else if (stroke && stroke.k && !stroke.e && ink.visible().indexOf(stroke) < 0) { delete cst[stroke.k]; jset(KO, cst); paintCirc(); }   // undo of a right circle
      else if (stroke && !stroke.e && stroke.p && stroke.p.length >= 16 && !stroke.k && circ.length && ink.visible().indexOf(stroke) >= 0) circled(stroke);
      var hit = function () { return true; };
      if (stroke !== 'all') {
        var Q = stroke.p;   // a box resets only when the new stroke really goes into it (not when a letter on the next line grazes its edge)
        hit = function (r) { var n = 0, m = 0; for (var i = 0; i < Q.length; i += 2) { m++; if (Q[i] >= r[0] && Q[i] <= r[2] && Q[i + 1] >= r[1] && Q[i + 1] <= r[3]) n++; } return n >= Math.max(1, m * 0.25); };
      }
      var ch = false;
      items.forEach(function (o) {
        var s = S(o).s;
        o.rects.forEach(function (r, j) { if (s[j] && hit(r)) { s[j] = ''; ch = true; delete removed[o.i + ':' + j]; } });
        if (ch) paint(o);
      });
      if (ch) save();
      // v12: a stroke that went into a word's boxes (re)starts that word's automatic check
      if (stroke !== 'all' && stroke && !stroke.e && ink.visible().indexOf(stroke) >= 0)
        items.forEach(function (o) { if (o.rects.some(function (r) { return hit(r); })) armAuto(o); });
    }
    function dotAt(x, y) { return items.some(function (o) { return o.rects.some(function (r) { return x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]; }); }); }
    /* 👁 Hide (v14, Omar Dec 1): a sticky note covers the model word. Tapping the NOTE plays the word, so she can
       listen without uncovering it; 👁 shows it again. Look-Say-Cover-Write rows (no group) have one 👁 per word.
       Word boxes (copy, sort, finish the sentence, word clues: h.g) have ONE "👁 Hide all" button in free space
       (cfg.hg), so no button sits on the clue sentences or the writing lines. */
    function wordSrc(w) { var d = DATA.words && DATA.words[w]; return d && d.a; }
    var gbtn = {};
    function setHid(i, on) {
      var L = jget(KH, []).filter(function (x) { return x !== i; }); if (on) L.push(i); jset(KH, L);
      var o = hide[i]; o.patch.hidden = !on;
      if (o.b) { o.b.classList.toggle('on', on); o.b.setAttribute('aria-pressed', on); }
      if (o.g && gbtn[o.g]) updGroup(o.g);
    }
    function updGroup(g) {
      var all = hide.filter(function (o) { return o.g === g; }), on = all.every(function (o) { return !o.patch.hidden; });
      var b = gbtn[g]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      b.querySelector('.lbl').textContent = on ? ' Show all' : ' Hide all';
    }
    var hide = (cfg.hide || []).map(function (h, i) {
      var r = h.r, src = wordSrc(h.w);
      var patch = el('button', { type: 'button', class: 'patch', 'aria-label': 'Listen to the hidden word', title: 'Tap to hear the word',
        style: 'left:' + (r[0] - 0.6) + '%;top:' + (r[1] - 0.45) + '%;width:' + (r[2] + 1.2) + '%;height:' + (r[3] + 0.9) + '%' }, [el('span', { text: '🔊' })]);
      patch.addEventListener('click', function () { if (src) lightWhilePlaying(patch, playList([src])); });
      box.appendChild(patch);
      var o = { patch: patch, g: h.g || null, w: h.w };
      if (!h.g) {
        var pos = h.btn === 'left' ? 'right:' + (100 - 20.6) + '%;top:' + (r[1] + r[3] / 2) + '%' : 'left:' + (r[0] + r[2] / 2) + '%;top:' + (r[1] + r[3] + 0.35) + '%';
        o.b = el('button', { type: 'button', class: 'hideb ' + h.btn, 'aria-label': 'Hide or show the word ' + h.w, title: 'Hide / show the word', style: pos }, [el('span', { text: '👁' }), el('span', { class: 'lbl', text: ' Hide' })]);
        o.b.addEventListener('click', function () { setHid(i, patch.hidden); });
        box.appendChild(o.b);
      }
      return o;
    });
    Object.keys(cfg.hg || {}).forEach(function (g) {
      var c = cfg.hg[g];
      var b = el('button', { type: 'button', class: 'hideb grp', 'aria-label': 'Hide or show the words in the box', title: 'Hide / show the words',
        style: 'left:' + c[0] + '%;top:' + c[1] + '%' }, [el('span', { text: '👁' }), el('span', { class: 'lbl', text: ' Hide all' })]);
      if (c[2]) b.classList.add('compact');   // a tight spot (left of the word clue box): the eye only
      b.addEventListener('click', function () {
        var mine = []; hide.forEach(function (o, i) { if (o.g === g) mine.push(i); });
        var anyShown = mine.some(function (i) { return hide[i].patch.hidden; });
        mine.forEach(function (i) { setHid(i, anyShown); });
      });
      box.appendChild(b); gbtn[g] = b;
    });
    hide.forEach(function (o, i) { setHid(i, hid.indexOf(i) >= 0); });
    /* v14: 🔊 by each dictation number, so she can listen on her own (the grown-up panel stays for grown-ups) */
    (cfg.listen || []).forEach(function (l) {
      var r = p.dict && p.dict[l.d]; if (!r) return;
      var b = el('button', { type: 'button', class: 'lsb', 'aria-label': 'Listen ' + l.t, title: 'Listen',
        style: 'left:' + l.x + '%;top:' + l.y + '%' }, [el('span', { text: '🔊' })]);
      b.addEventListener('click', function () {
        var list = l.m === 'wsw' && r.wa && r.sa ? [r.wa, r.sa, r.wa] : l.m === 's' ? [r.sa] : [r.wa];
        lightWhilePlaying(b, playList(list, 700));
      });
      box.appendChild(b);
    });
    /* v14: where ink may start (page-relative): letter boxes, circle answers, extra zones (colour circles, grown-up boxes) */
    var Z = [];
    items.forEach(function (o) {
      var R = o.rects, x0 = 1, y0 = 1, x1 = 0, y1 = 0, bw = 0, bh = 0;
      R.forEach(function (r) { x0 = Math.min(x0, r[0]); y0 = Math.min(y0, r[1]); x1 = Math.max(x1, r[2]); y1 = Math.max(y1, r[3]); bw = Math.max(bw, r[2] - r[0]); bh = Math.max(bh, r[3] - r[1]); });
      Z.push([x0 - bw * 0.5, y0 - bh * 0.35, x1 + bw * 0.5, y1 + bh * 0.35]);
    });
    circ.forEach(function (c) { (c.o || []).forEach(function (r) {
      var x = r[0] / 100, y = r[1] / 100, w = r[2] / 100, h = r[3] / 100, px = Math.max(1.0 * w, 0.05), py = Math.max(1.0 * h, 0.05 * PW / PH);   // generous: a big child loop may start well outside the letter
      Z.push([x - px, y - py, x + w + px, y + h + py]);
    }); });
    (cfg.zones || []).forEach(function (r) { Z.push([r[0] / 100, r[1] / 100, (r[0] + r[2]) / 100, (r[1] + r[3]) / 100]); });
    var ZB = [];   // v15: the letter boxes themselves (+25%): strokes here are always writing, never a tap
    items.forEach(function (o) { o.rects.forEach(function (r) { var w = r[2] - r[0], h = r[3] - r[1]; ZB.push([r[0] - w * 0.25, r[1] - h * 0.25, r[2] + w * 0.25, r[3] + h * 0.25]); }); });
    function inBox(x, y) { for (var k = 0; k < ZB.length; k++) { var z = ZB[k]; if (x >= z[0] && x <= z[2] && y >= z[1] && y <= z[3]) return true; } return false; }
    function zoneAt(x, y) { for (var k = 0; k < Z.length; k++) { var z = Z[k]; if (x >= z[0] && x <= z[2] && y >= z[1] && y <= z[3]) return true; } return false; }
    return { onInk: onInk, onStart: cancelAuto, dotAt: dotAt, zoneAt: zoneAt, inBox: inBox, zones: Z, items: items, hide: hide, check: check, markRight: markRight, circ: circ, cmarks: cmarks };
  }
  /* tap = act; press and hold 0.8 s = the grown-up action (the button fills while held) */
  function holdOrTap(btn, tap, hold) {
    var t0 = 0, raf = 0, done = false, fill = btn.querySelector('.fill');
    function stop() { cancelAnimationFrame(raf); if (fill) fill.style.height = '0'; }
    btn.addEventListener('pointerdown', function (e) {
      e.preventDefault(); t0 = Date.now(); done = false;
      (function step() {
        var f = Math.min(1, (Date.now() - t0) / 800); if (fill) fill.style.height = f * 100 + '%';
        if (f >= 1) { done = true; stop(); hold(); return; }
        raf = requestAnimationFrame(step);
      })();
    });
    btn.addEventListener('pointerup', function () { var was = t0 && !done; stop(); t0 = 0; if (was) tap(); });
    ['pointerleave', 'pointercancel'].forEach(function (ev) { btn.addEventListener(ev, function () { stop(); t0 = 0; }); });
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    btn.addEventListener('click', function (e) { e.preventDefault(); });
    btn.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } });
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
  /* v11: short help behind a ? button (replaces the long text list under the how-to page) */
  function helpPanel() {
    var panel = el('div', { class: 'help', hidden: '' });
    panel.appendChild(el('div', { class: 'hhead' }, [el('b', { text: 'How it works' }), el('button', { type: 'button', class: 'hx', 'aria-label': 'Close the help', text: '✕', onclick: function () { show(false); } })]));
    var ul = el('ul');
    ['Tap a word to hear it.',
      'Draw with a finger or a pencil to circle or write. Two fingers scroll.',
      'With a pencil: rub with your finger to erase.',
      'Letter boxes: one letter in each box. When every box is filled, it checks by itself.',
      'Grown-ups: press and hold ✓ to mark a word right.',
      '👁 Hide covers a word. Tap the yellow note to hear the word; tap 👁 again to see it.'
    ].forEach(function (t) { ul.appendChild(el('li', { text: t })); });
    panel.appendChild(ul);
    var btn = el('button', { type: 'button', class: 'helpb', 'aria-label': 'Help', 'aria-expanded': 'false', text: '?' });
    function show(on) { panel.hidden = !on; btn.setAttribute('aria-expanded', on); btn.classList.toggle('on', on); }
    btn.addEventListener('click', function () { show(panel.hidden); });
    return { btn: btn, panel: panel };
  }
  function page(n) {
    stopAudio();
    var p = pageByN(n); if (!p) return home();
    setAcc(p.unit || 1);
    var g = groupOf(p);
    document.title = pageTitle(p) + ' · Miao Miao';
    $app.innerHTML = '';
    // v11: Back / Next float at the top (in the header) and the bottom (fixed bar), so she never scrolls to move on
    var V = VIS(), idx = V.indexOf(p), prev = idx >= 0 ? V[idx - 1] : null, next = idx >= 0 ? V[idx + 1] : null;
    function go(q) { if (q) location.hash = '#p' + q.n; }
    function navBtn(q, back, cls) {
      var b = el('button', { type: 'button', class: cls + (back ? ' back' : ' next'), 'aria-label': back ? 'Back a page' : 'Next page' },
        back ? [el('span', { text: '◀' }), el('span', { class: 'lbl', text: ' Back' })] : [el('span', { class: 'lbl', text: 'Next ' }), el('span', { text: '▶' })]);
      if (q) b.addEventListener('click', function () { go(q); }); else b.disabled = true;
      return b;
    }
    var help = helpPanel();
    $app.appendChild(el('div', { class: 'top' }, [
      el('button', { class: 'btn-home', text: '⌂ Home', onclick: function () { location.hash = ''; } }),
      el('h1', { text: p.unit ? pageTitle(p) : (DATA.packet ? 'Packet 1' : 'Workbook 1') }),
      help.btn, navBtn(prev, true, 'tnav'), navBtn(next, false, 'tnav')
    ]));
    $app.appendChild(help.panel);
    var w = el('div', { class: 'wrap haspnav' });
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
    var img = el('img', { src: 'img/p' + p.n + '.jpg?v=4', alt: 'Page ' + PN(p) });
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
    var wl = null;   // the letter boxes (WRITE / CHECK pages) hear about new ink and dots through these
    var wcfg = WR && WR.pages && WR.pages[p.n];
    inkNow = inkLayer(p, box, img, { onInk: function (st) { if (wl) wl.onInk(st); }, onStart: function () { if (wl) wl.onStart(); }, dotAt: function (x, y) { return wl ? wl.dotAt(x, y) : false; }, wantsSound: !!wcfg,
      hasZones: !!wcfg, zoneAt: wcfg ? function (x, y) { return wl ? wl.zoneAt(x, y) : true; } : null,
      inBox: wcfg ? function (x, y) { return wl ? wl.inBox(x, y) : false; } : null });
    wl = writeLayer(p, box, inkNow.api);
    window.__phWrite = wl;   // test hook
    w.appendChild(inkNow.bar);
    w.appendChild(box);
    refreshChecks();
    var HOWTO = p.type === 'HOW_TO_USE (grown-up)';
    if (!HOWTO) w.appendChild(el('p', { class: 'tip', text: p.type === 'STORY' ? 'Tap the story to listen and read it with 🎤 My turn.' : wl && wl.items.length ? (p.type === 'CHECK' ? 'Part B · Spell: tap 🔊 by a number to hear the word and a sentence. Write only the word, one letter in each box. ' : p.dict ? 'Practice test: tap 🔊 by a number to hear the word. For the sentence, leave the small gap between words. ' : '') + 'Write one letter in each box. When every box is filled, it checks by itself.' + (wl.hide.length ? ' 👁 hides the words: tap a yellow note to hear the word.' : '') + (wl.circ.some(function (c) { return /^look/.test(c.id); }) ? ' Look and circle: say the word out loud, then circle it.' : '') : wl && wl.circ.length ? 'Tap to listen, then circle the answer on the page.' : p.items.length ? 'Tap the page to hear it. Tap a word or sentence for 🎤 My turn.' : 'Tap the page to hear the instructions.' }));
    if (p.big) w.appendChild(bigBlock(p));
    // v11: the how-to page is one page like the others (its lines are tap spots on the page; tips are in the ? panel)
    if (p.dict) w.appendChild(grownBlock(p));
    $app.appendChild(w);
    $app.appendChild(el('div', { class: 'fnav' }, [el('div', { class: 'in' }, [
      navBtn(prev, true, 'bnav'),
      el('span', { class: 'pg', text: 'page ' + PN(p) + (DATA.packet ? ' of ' + V.length : '') }),
      navBtn(next, false, 'bnav')])]));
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
  function grownBlock(p) {
    var wrap = el('div');
    var fill = el('i', { class: 'fill' });
    var DN = p.type === 'CHECK' ? 'Part B · Spell (dictation)' : 'Practice test (dictation)';
    var btn = el('button', { class: 'grown', type: 'button' }, [fill, el('span', { text: '🔒 For grown-ups: ' + DN + ', press and hold' })]);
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
      panel.appendChild(el('div', { class: 'dhead' }, [el('h3', { text: DN }), el('button', { class: 'dclose', type: 'button', text: 'Close ✕', onclick: shut })]));
      // hide the answers again after 60 s without a tap, so she does not see them
      var arm = function () { clearTimeout(autoClose); autoClose = setTimeout(shut, 60000); };
      panel.addEventListener('pointerdown', arm); arm();
      panel.appendChild(el('p', { text: (p.type === 'WRITE' ? 'Play each word, then the sentence. She writes them on the practice test lines.' : 'For each number: play the word, then the sentence, then the word again. She writes only the word.') + ' She can also tap 🔊 by each number on the page and listen on her own.' }));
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
  var wrP = fetch('wr.json?v=4').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });   // letter boxes (optional)
  fetch('data.json?v=4').then(function (r) { return r.json(); }).then(function (d) {
    return wrP.then(function (w) { WR = w; return d; });
  }).then(function (d) {
    DATA = d; window.__phData = d;
    if (d.packet) d.packet.pages.forEach(function (x) { var p = pageByN(x.n); if (p) p.pn = x.pn; });
    window.addEventListener('hashchange', route);
    route();
  }).catch(function () { $app.textContent = 'Could not load the page. Check the internet and reload.'; });
})();
