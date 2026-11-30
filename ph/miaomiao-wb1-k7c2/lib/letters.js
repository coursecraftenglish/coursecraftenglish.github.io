/* On-device letter checker (Nov 30, 2026). Works offline: plain JavaScript, no cloud, no WebAssembly.
   A small CNN (3 conv + 2 dense, ~243k weights, float16, lib/letters.bin ~475 KB) trained on EMNIST letters
   (case-merged, 26 classes) plus handwriting-style fonts, all re-drawn as thin pen strokes.
   The ink of one box is drawn the same way as in training (letters/common.py):
   bbox -> longer side 80 px in a 112 x 112 grid -> mark every point (strokes interpolated every 0.5 px) ->
   stamp an integer disc of radius 5 -> average 4 x 4 blocks -> 28 x 28. */
(function () {
  'use strict';
  var CLS = 'abcdefghijklmnopqrstuvwxyz', G = 112, FIT = 80, R = 5;
  var SH = { c1: [32, 1, 3, 3], b1: [32], c2: [64, 32, 3, 3], b2: [64], c3: [128, 64, 3, 3], b3: [128], d1: [128, 1152], e1: [128], d2: [26, 128], e2: [26] };
  var ORDER = ['c1', 'b1', 'c2', 'b2', 'c3', 'b3', 'd1', 'e1', 'd2', 'e2'];
  var W = null, loading = null;
  function h2f(h) {   // float16 -> float32
    var s = (h & 0x8000) ? -1 : 1, e = (h >> 10) & 0x1f, f = h & 0x3ff;
    if (e === 0) return s * Math.pow(2, -14) * (f / 1024);
    if (e === 31) return f ? NaN : s * Infinity;
    return s * Math.pow(2, e - 15) * (1 + f / 1024);
  }
  function load(url) {
    if (W) return Promise.resolve();
    if (loading) return loading;
    loading = fetch(url).then(function (r) { if (!r.ok) throw new Error('letters ' + r.status); return r.arrayBuffer(); }).then(function (ab) {
      var u = new Uint16Array(ab), o = 0, w = {};
      ORDER.forEach(function (k) {
        var n = SH[k].reduce(function (a, b) { return a * b; }, 1), a = new Float32Array(n);
        for (var i = 0; i < n; i++) a[i] = h2f(u[o + i]);
        w[k] = a; o += n;
      });
      if (o !== u.length) throw new Error('letters size');
      W = w;
    });
    loading.catch(function () { loading = null; });
    return loading;
  }
  var DISC = (function () { var d = []; for (var y = -R; y <= R; y++) for (var x = -R; x <= R; x++) if (x * x + y * y <= R * R) d.push([x, y]); return d; })();
  /* strokes: [[x,y,x,y,...], ...] in any units -> Float32Array(784) */
  function raster(strokes) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    strokes.forEach(function (q) { for (var i = 0; i < q.length; i += 2) { x0 = Math.min(x0, q[i]); x1 = Math.max(x1, q[i]); y0 = Math.min(y0, q[i + 1]); y1 = Math.max(y1, q[i + 1]); } });
    var s = FIT / Math.max(x1 - x0, y1 - y0, 1e-6), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    var m = new Uint8Array(G * G);
    function mark(x, y) { var ix = Math.min(G - 1, Math.max(0, Math.floor(x))), iy = Math.min(G - 1, Math.max(0, Math.floor(y))); m[iy * G + ix] = 1; }
    strokes.forEach(function (q) {
      var px = (q[0] - cx) * s + G / 2, py = (q[1] - cy) * s + G / 2; mark(px, py);
      for (var i = 2; i < q.length; i += 2) {
        var nx = (q[i] - cx) * s + G / 2, ny = (q[i + 1] - cy) * s + G / 2, d = Math.hypot(nx - px, ny - py), n = Math.ceil(d / 0.5);
        for (var j = 1; j <= n; j++) mark(px + (nx - px) * j / n, py + (ny - py) * j / n);
        px = nx; py = ny;
      }
    });
    var ink = new Uint8Array(G * G);
    for (var y = 0; y < G; y++) for (var x = 0; x < G; x++) if (m[y * G + x]) DISC.forEach(function (o) { var X = x + o[0], Y = y + o[1]; if (X >= 0 && Y >= 0 && X < G && Y < G) ink[Y * G + X] = 1; });
    var out = new Float32Array(784);
    for (var Y2 = 0; Y2 < 28; Y2++) for (var X2 = 0; X2 < 28; X2++) {
      var t = 0; for (var dy = 0; dy < 4; dy++) for (var dx = 0; dx < 4; dx++) t += ink[(Y2 * 4 + dy) * G + X2 * 4 + dx];
      out[Y2 * 28 + X2] = t / 16;
    }
    return out;
  }
  function conv(x, C, H, Wd, w, b, O) {   // 3x3, SAME, ReLU; x [C][H][W]
    var y = new Float32Array(O * H * Wd);
    for (var o = 0; o < O; o++) for (var i = 0; i < H; i++) for (var j = 0; j < Wd; j++) {
      var s = b[o];
      for (var c = 0; c < C; c++) {
        var wb = ((o * C + c) * 9), xb = c * H * Wd;
        for (var ki = 0; ki < 3; ki++) { var ii = i + ki - 1; if (ii < 0 || ii >= H) continue;
          for (var kj = 0; kj < 3; kj++) { var jj = j + kj - 1; if (jj < 0 || jj >= Wd) continue; s += w[wb + ki * 3 + kj] * x[xb + ii * Wd + jj]; } }
      }
      y[(o * H + i) * Wd + j] = s > 0 ? s : 0;
    }
    return y;
  }
  function pool(x, C, H, Wd) {
    var h = H >> 1, w = Wd >> 1, y = new Float32Array(C * h * w);
    for (var c = 0; c < C; c++) for (var i = 0; i < h; i++) for (var j = 0; j < w; j++) {
      var b = c * H * Wd, a = x[b + 2 * i * Wd + 2 * j];
      a = Math.max(a, x[b + 2 * i * Wd + 2 * j + 1], x[b + (2 * i + 1) * Wd + 2 * j], x[b + (2 * i + 1) * Wd + 2 * j + 1]);
      y[(c * h + i) * w + j] = a;
    }
    return y;
  }
  function probs(x784) {
    var x = pool(conv(x784, 1, 28, 28, W.c1, W.b1, 32), 32, 28, 28);
    x = pool(conv(x, 32, 14, 14, W.c2, W.b2, 64), 64, 14, 14);
    x = pool(conv(x, 64, 7, 7, W.c3, W.b3, 128), 128, 7, 7);   // 128 x 3 x 3
    var f = new Float32Array(1152);   // NHWC flatten order (y, x, c), as in training
    for (var c = 0; c < 128; c++) for (var k = 0; k < 9; k++) f[k * 128 + c] = x[c * 9 + k];
    var h = new Float32Array(128);
    for (var o = 0; o < 128; o++) { var s = W.e1[o], r = o * 1152; for (var i = 0; i < 1152; i++) s += W.d1[r + i] * f[i]; h[o] = s > 0 ? s : 0; }
    var lg = new Float32Array(26), mx = -1e9;
    for (var o2 = 0; o2 < 26; o2++) { var s2 = W.e2[o2], r2 = o2 * 128; for (var i2 = 0; i2 < 128; i2++) s2 += W.d2[r2 + i2] * h[i2]; lg[o2] = s2; mx = Math.max(mx, s2); }
    var z = 0; for (var q = 0; q < 26; q++) { lg[q] = Math.exp(lg[q] - mx); z += lg[q]; }
    for (q = 0; q < 26; q++) lg[q] /= z;
    return lg;
  }
  function rank(p) { var idx = []; for (var i = 0; i < 26; i++) idx.push(i); idx.sort(function (a, b) { return p[b] - p[a]; }); return idx; }
  /* accept rule (case-insensitive): the target is the top letter, or the 2nd with at least MIN2 probability */
  var MIN2 = 0.02;
  function judge(p, target) {
    var t = CLS.indexOf(String(target).toLowerCase()), r = rank(p);
    return { ok: r[0] === t || (r[1] === t && p[t] >= MIN2), top: [CLS[r[0]], CLS[r[1]]], p: p[t] };
  }
  window.LETTERS = {
    load: load, ready: function () { return !!W; }, raster: raster,
    probs: function (x) { return probs(x); },
    classify: function (strokes) { return probs(raster(strokes)); },
    judge: judge, CLS: CLS, setMin2: function (v) { MIN2 = v; }
  };
})();
