/* Research lab: live physics demonstrations for the homepage.
   Everything here is computed in the browser. No external libraries. */
(function () {
  'use strict';

  var root = document.getElementById('rlab');
  if (!root) return;

  var REDUCE = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var COL = {
    ink: '#08060d', nave: '#110b1a', rib: '#3a2a52', bone: '#ece4d2', ash: '#a69db5',
    blood: '#ff2a4f', uv: '#a56bff', ichor: '#29f0d6'
  };
  var FONT = '"Chakra Petch", "Avenir Next", "Segoe UI", sans-serif';
  var LN2 = Math.LN2, TAU = Math.PI * 2;

  /* ---------- small helpers ---------- */
  function $(sel, el) { return (el || root).querySelector(sel); }
  function $all(sel, el) { return Array.prototype.slice.call((el || root).querySelectorAll(sel)); }
  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function rgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(hex, a) { var c = rgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function mix(h1, h2, t) {
    var a = rgb(h1), b = rgb(h2);
    return 'rgb(' + Math.round(lerp(a[0], b[0], t)) + ',' + Math.round(lerp(a[1], b[1], t)) + ',' + Math.round(lerp(a[2], b[2], t)) + ')';
  }
  function fmtDur(fs) { return fs < 1000 ? fs.toFixed(0) + ' fs' : (fs / 1000).toFixed(2) + ' ps'; }
  function fmtTimes(x) {
    if (x >= 100) return Math.round(x).toLocaleString('en-US') + '×';
    if (x >= 10) return x.toFixed(1) + '×';
    if (x >= 0.1) return x.toFixed(2) + '×';
    return x.toFixed(3) + '×';
  }
  function niceStep(range, target) {
    var raw = range / target, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
  }

  /* ---------- radix-2 FFT ---------- */
  function FFT(n) {
    this.n = n;
    var bits = Math.round(Math.log(n) / Math.LN2), i, j, r;
    this.rev = new Uint32Array(n);
    for (i = 0; i < n; i++) {
      r = 0;
      for (j = 0; j < bits; j++) if (i & (1 << j)) r |= 1 << (bits - 1 - j);
      this.rev[i] = r;
    }
    this.cos = new Float64Array(n / 2);
    this.sin = new Float64Array(n / 2);
    for (i = 0; i < n / 2; i++) { this.cos[i] = Math.cos(TAU * i / n); this.sin[i] = Math.sin(TAU * i / n); }
  }
  /* forward: X_k = sum x_n exp(-i 2 pi k n / N); inverse includes the 1/N factor */
  FFT.prototype.run = function (re, im, inverse) {
    var n = this.n, rev = this.rev, cs = this.cos, sn = this.sin, i, j, k, t, size, half, step, wr, wi, xr, xi;
    for (i = 0; i < n; i++) {
      j = rev[i];
      if (j > i) { t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (size = 2; size <= n; size <<= 1) {
      half = size >> 1; step = n / size;
      for (i = 0; i < n; i += size) {
        for (j = 0, k = 0; j < half; j++, k += step) {
          wr = cs[k]; wi = inverse ? sn[k] : -sn[k];
          xr = re[i + j + half] * wr - im[i + j + half] * wi;
          xi = re[i + j + half] * wi + im[i + j + half] * wr;
          re[i + j + half] = re[i + j] - xr; im[i + j + half] = im[i + j] - xi;
          re[i + j] += xr; im[i + j] += xi;
        }
      }
    }
    if (inverse) for (i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  };

  /* ---------- canvas helpers ---------- */
  function fit(canvas) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(10, canvas.clientWidth), h = Math.max(10, canvas.clientHeight);
    var W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  }
  function label(ctx, text, x, y, color, align, size, weight) {
    ctx.font = (weight || 400) + ' ' + (size || 11) + 'px ' + FONT;
    ctx.fillStyle = color || COL.ash;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, x, y);
  }
  function hline(ctx, x0, x1, y, color) {
    ctx.strokeStyle = color; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x0, Math.round(y) + 0.5); ctx.lineTo(x1, Math.round(y) + 0.5); ctx.stroke();
  }
  function vline(ctx, x, y0, y1, color) {
    ctx.strokeStyle = color; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, y0); ctx.lineTo(Math.round(x) + 0.5, y1); ctx.stroke();
  }
  /* corner ticks that frame each plot */
  function frame(ctx, x, y, w, h) {
    var t = 7;
    ctx.strokeStyle = COL.rib; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 0.5, y + t); ctx.lineTo(x + 0.5, y + 0.5); ctx.lineTo(x + t, y + 0.5);
    ctx.moveTo(x + w - t, y + 0.5); ctx.lineTo(x + w - 0.5, y + 0.5); ctx.lineTo(x + w - 0.5, y + t);
    ctx.moveTo(x + w - 0.5, y + h - t); ctx.lineTo(x + w - 0.5, y + h - 0.5); ctx.lineTo(x + w - t, y + h - 0.5);
    ctx.moveTo(x + t, y + h - 0.5); ctx.lineTo(x + 0.5, y + h - 0.5); ctx.lineTo(x + 0.5, y + h - t);
    ctx.stroke();
  }
  function glowLine(ctx, pts, color, width, glow) {
    if (pts.length < 4) return;
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = color; ctx.lineWidth = width;
    if (glow) { ctx.shadowColor = color; ctx.shadowBlur = glow; }
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.stroke();
    ctx.restore();
  }

  /* spectrogram colour map: ink, oxblood, crimson, rose, bone */
  var LUT = (function () {
    var stops = [[0, '#08060d'], [0.16, '#2a0a2c'], [0.38, '#8f0f3a'], [0.6, '#ff2a4f'], [0.8, '#ff8fb0'], [1, '#f6efe0']];
    var lut = new Uint8ClampedArray(256 * 3), i, s, t, a, b;
    for (i = 0; i < 256; i++) {
      t = i / 255;
      for (s = 0; s < stops.length - 2 && t > stops[s + 1][0]; s++) { /* find segment */ }
      a = rgb(stops[s][1]); b = rgb(stops[s + 1][1]);
      t = clamp((t - stops[s][0]) / (stops[s + 1][0] - stops[s][0]), 0, 1);
      lut[i * 3] = lerp(a[0], b[0], t); lut[i * 3 + 1] = lerp(a[1], b[1], t); lut[i * 3 + 2] = lerp(a[2], b[2], t);
    }
    return lut;
  })();
  function heat(ctx, data, nx, ny, x, y, w, h, smooth, scratch) {
    var c = scratch.canvas || (scratch.canvas = document.createElement('canvas'));
    if (c.width !== nx || c.height !== ny) { c.width = nx; c.height = ny; }
    var g = c.getContext('2d'), img = g.createImageData(nx, ny), d = img.data, max = 0, i, v;
    for (i = 0; i < nx * ny; i++) if (data[i] > max) max = data[i];
    if (max <= 0) max = 1;
    for (i = 0; i < nx * ny; i++) {
      v = Math.round(255 * Math.pow(data[i] / max, 0.7));
      d[i * 4] = LUT[v * 3]; d[i * 4 + 1] = LUT[v * 3 + 1]; d[i * 4 + 2] = LUT[v * 3 + 2]; d[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    ctx.save();
    ctx.imageSmoothingEnabled = !!smooth;
    if (smooth) ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(c, x, y, w, h);
    ctx.restore();
  }

  /* full width at half maximum around the main peak, in samples */
  function fwhm(arr, n) {
    var i, im = 0, m = 0, half, l, r;
    for (i = 0; i < n; i++) if (arr[i] > m) { m = arr[i]; im = i; }
    if (m <= 0) return 0;
    half = m / 2;
    for (l = im; l > 0 && arr[l] > half; l--) { /* walk left */ }
    for (r = im; r < n - 1 && arr[r] > half; r++) { /* walk right */ }
    var lf = l + (half - arr[l]) / ((arr[l + 1] - arr[l]) || 1);
    var rf = r - (half - arr[r]) / ((arr[r - 1] - arr[r]) || 1);
    return rf - lf;
  }

  /* ---------- controls ---------- */
  function bindRange(input, onInput) {
    var out = input.parentNode.querySelector('output');
    function show() { if (out && input._fmt) out.textContent = input._fmt(parseFloat(input.value)); }
    input.addEventListener('input', function () { show(); onInput(parseFloat(input.value), true); });
    input._show = show;
    return input;
  }
  function setRange(input, v) { input.value = v; if (input._show) input._show(); }

  /* ---------- scheduler: one rAF loop, panels run only while visible ---------- */
  var panels = [];
  function register(panel, el) {
    panel.visible = false; panel.dirty = true; panel.el = el;
    panels.push(panel);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        panel.visible = entries[0].isIntersecting;
        if (panel.visible) { panel.dirty = true; if (panel.onShow) panel.onShow(); }
      }, { rootMargin: '120px' }).observe(el);
    } else { panel.visible = true; }
    if ('ResizeObserver' in window) {
      new ResizeObserver(function () { panel.dirty = true; }).observe(el);
    } else { window.addEventListener('resize', function () { panel.dirty = true; }); }
  }
  var lastTs = 0;
  function loop(ts) {
    var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
    lastTs = ts;
    for (var i = 0; i < panels.length; i++) {
      var p = panels[i];
      if (!p.visible || document.hidden) continue;
      try { p.frame(ts / 1000, dt); } catch (err) { if (window.console) console.error(err); }
    }
    window.requestAnimationFrame(loop);
  }

  /* ==================================================================
     1. The cascade: seed, stretcher, amplifier, compressor, SHG crystal
     ================================================================== */
  function Cascade(el) {
    var N = 1024, T = 16000, dt = T / N, tau0 = 200, G0 = 1000;
    var fft = new FFT(N);
    var w = new Float64Array(N), S = new Float64Array(N), k, kk;
    for (k = 0; k < N; k++) {
      kk = k < N / 2 ? k : k - N;
      w[k] = TAU * kk / T;                                   /* rad per fs */
      S[k] = Math.exp(-w[k] * w[k] * tau0 * tau0 / (8 * LN2)); /* field spectrum of a 200 fs Gaussian */
    }
    var re = new Float64Array(N), im = new Float64Array(N), I1 = new Float64Array(N), I2 = new Float64Array(N);
    var sr = new Float64Array(N), si = new Float64Array(N);
    var specA = new Float64Array(N), specP = new Float64Array(N), spec2 = new Float64Array(N);
    var P = { gdd: 180000, gbw: 5, res: 0, tod: 0 };  /* fs^2, THz, fs^2, fs^3 */
    var self = this;

    /* fundamental field after continuous progress p through the chain */
    function field(p, prm) {
      var sS = clamp(p, 0, 1), sA = clamp(p - 1, 0, 1), sC = clamp(p - 2, 0, 1);
      var D = prm.gdd * sS - sC * (prm.gdd - prm.res);
      var B = sC * prm.tod;
      var sg = TAU * prm.gbw * 1e-3;
      var ga = Math.pow(G0, sA / 2), i, ww, a, ph, sgn;
      for (i = 0; i < N; i++) {
        ww = w[i];
        a = S[i] * ga * Math.exp(-sA * 2 * LN2 * ww * ww / (sg * sg));
        ph = 0.5 * D * ww * ww + B * ww * ww * ww / 6;
        specA[i] = a * a; specP[i] = ph;
        sgn = (i & 1) ? -1 : 1;
        re[i] = sgn * a * Math.cos(ph); im[i] = -sgn * a * Math.sin(ph);
      }
      fft.run(re, im, true);
    }
    this._field = field; this._re = re; this._im = im; this._N = N;

    function intensities(withSH) {
      var i, a2;
      for (i = 0; i < N; i++) { a2 = re[i] * re[i] + im[i] * im[i]; I1[i] = a2; I2[i] = a2 * a2; }
      if (withSH) {
        for (i = 0; i < N; i++) { sr[i] = re[i] * re[i] - im[i] * im[i]; si[i] = 2 * re[i] * im[i]; }
        fft.run(sr, si, false);
        for (i = 0; i < N; i++) spec2[i] = sr[i] * sr[i] + si[i] * si[i];
      }
    }

    /* seed reference values */
    field(0, P); intensities(false);
    var seedPeak = 0, seedEnergy = 0;
    for (k = 0; k < N; k++) { if (I1[k] > seedPeak) seedPeak = I1[k]; seedEnergy += I1[k]; }

    /* ----- design to target ----- */
    var M0 = N / 2 - 160, M1 = N / 2 + 160;
    function toParams(u) { return { gdd: P.gdd, res: u[0] * 20000, tod: u[1] * 1.2e7, gbw: 4.75 + u[2] * 3.25 }; }
    function profile(u, out) {
      var i, m = 0, v;
      field(4, toParams(u));
      for (i = M0; i < M1; i++) { v = re[i] * re[i] + im[i] * im[i]; v *= v; out[i - M0] = v; if (v > m) m = v; }
      for (i = 0; i < M1 - M0; i++) out[i] /= m;
      return out;
    }
    function mismatch(a, b) { var s = 0, i, d; for (i = 0; i < a.length; i++) { d = a[i] - b[i]; s += d * d; } return s / a.length; }
    this._profile = profile; this._mismatch = mismatch; this._len = M1 - M0;

    var design = null, target = new Float64Array(M1 - M0), work = new Float64Array(M1 - M0);
    function startDesign(seedRand) {
      var rnd = seedRand || Math.random, i, uT = [0, 0, 0], u = [0, 0, 0], sgn;
      for (i = 0; i < 3; i++) {
        sgn = rnd() < 0.5 ? -1 : 1;
        uT[i] = sgn * (0.3 + 0.5 * rnd());
        u[i] = clamp(uT[i] + (rnd() < 0.5 ? -1 : 1) * (0.2 + 0.2 * rnd()), -1, 1);
      }
      profile(uT, target);
      design = { u: u, m: [0, 0, 0], v: [0, 0, 0], step: 0, runs: 1, loss: mismatch(profile(u, work), target), first: 0, done: false, hist: [] };
      design.first = design.loss; design.hist.push(design.loss);
      return design;
    }
    function stepDesign(d) {
      var h = 2e-3, lr = 0.03, b1 = 0.9, b2 = 0.999, i, up, um, lp, lm, g, mh, vh, u = d.u;
      d.step++;
      for (i = 0; i < 3; i++) {
        up = u.slice(); um = u.slice(); up[i] += h; um[i] -= h;
        lp = mismatch(profile(up, work), target); lm = mismatch(profile(um, work), target);
        d.runs += 2;
        g = (lp - lm) / (2 * h);
        d.m[i] = b1 * d.m[i] + (1 - b1) * g; d.v[i] = b2 * d.v[i] + (1 - b2) * g * g;
        mh = d.m[i] / (1 - Math.pow(b1, d.step)); vh = d.v[i] / (1 - Math.pow(b2, d.step));
        u[i] = clamp(u[i] - lr * mh / (Math.sqrt(vh) + 1e-12), -1, 1);
      }
      d.loss = mismatch(profile(u, work), target); d.runs++;
      d.hist.push(d.loss);
      if (d.loss < 2e-5 || d.step >= 320) d.done = true;
      return d;
    }
    this._startDesign = startDesign; this._stepDesign = stepDesign;

    /* ----- DOM ----- */
    var canvas = $('canvas', el), chain = $('.rlab-chain', el), stageBtns = $all('.rlab-chain button', el);
    var playBtn = $('[data-act="play"]', el), designBtn = $('[data-act="design"]', el), status = $('.rlab-status', el);
    var outs = {}; $all('[data-out]', el).forEach(function (n) { outs[n.getAttribute('data-out')] = n; });
    var rGdd = $('[data-p="gdd"]', el), rGbw = $('[data-p="gbw"]', el), rRes = $('[data-p="res"]', el), rTod = $('[data-p="tod"]', el);
    rGdd._fmt = function (v) { return (v / 1e6).toFixed(2) + ' ps²'; };
    rGbw._fmt = function (v) { return v.toFixed(1) + ' THz'; };
    rRes._fmt = function (v) { return (v >= 0 ? '+' : '−') + Math.abs(v / 1000).toFixed(1) + ' × 10³ fs²'; };
    rTod._fmt = function (v) { return (v >= 0 ? '+' : '−') + Math.abs(v / 1e6).toFixed(1) + ' × 10⁶ fs³'; };
    function userChange() { if (design && !design.done) stopDesign('Stopped. The controls are yours again.'); design = null; self.dirty = true; }
    bindRange(rGdd, function (v) { P.gdd = v; userChange(); });
    bindRange(rGbw, function (v) { P.gbw = v; userChange(); });
    bindRange(rRes, function (v) { P.res = v; userChange(); });
    bindRange(rTod, function (v) { P.tod = v; userChange(); });
    [rGdd, rGbw, rRes, rTod].forEach(function (r) { r._show(); });

    var p = REDUCE ? 4 : 0, playing = !REDUCE, clock = 0, goal = null, goalFrom = 0, goalT = 0;
    var viewR = 900, viewGoal = 900;
    var MOVE = 2.4, DWELL = 1.1, HEAD = 1.2, TAIL = 2.8, LOOP = HEAD + 4 * (MOVE + DWELL) + TAIL;
    function timeline(t) {
      t = t % LOOP;
      if (t < HEAD) return 0;
      t -= HEAD;
      var kStage = Math.floor(t / (MOVE + DWELL));
      if (kStage >= 4) return 4;
      var f = t - kStage * (MOVE + DWELL);
      return kStage + (f < MOVE ? ease(f / MOVE) : 1);
    }
    function setPlaying(on) {
      playing = on;
      playBtn.textContent = on ? 'Pause' : 'Play the cascade';
      playBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    setPlaying(playing);
    playBtn.addEventListener('click', function () {
      if (design && !design.done) stopDesign('Stopped. The controls are yours again.');
      design = null;
      if (!playing) { clock = 0; p = 0; }
      setPlaying(!playing); self.dirty = true;
    });
    stageBtns.forEach(function (b, i) {
      b.addEventListener('click', function () {
        if (design && !design.done) stopDesign('Stopped. The controls are yours again.');
        design = null; setPlaying(false);
        if (REDUCE) { p = i; goal = null; } else { goal = i; goalFrom = p; goalT = 0; }
        self.dirty = true;
      });
    });
    function stopDesign(msg) { if (design) design.done = true; designBtn.textContent = 'Design to a target pulse'; status.textContent = msg || ''; }
    designBtn.addEventListener('click', function () {
      if (design && !design.done) { stopDesign('Stopped. The controls are yours again.'); design = null; self.dirty = true; return; }
      setPlaying(false); goal = null; p = 4;
      startDesign();
      designBtn.textContent = 'Stop';
      status.textContent = 'A target pulse is set. Starting from a proposal.';
      self.dirty = true;
    });

    function applyDesignToSliders(d) {
      var prm = toParams(d.u);
      P.res = prm.res; P.tod = prm.tod; P.gbw = prm.gbw;
      setRange(rRes, prm.res); setRange(rTod, prm.tod); setRange(rGbw, prm.gbw);
    }

    /* ----- drawing ----- */
    function draw() {
      var f = fit(canvas), ctx = f.ctx, W = f.w, H = f.h, i, x, y;
      var sSH = clamp(p - 3, 0, 1);
      field(p, P); intensities(sSH > 0);

      var peak = 0, energy = 0, peak2 = 0;
      for (i = 0; i < N; i++) { if (I1[i] > peak) peak = I1[i]; energy += I1[i]; if (I2[i] > peak2) peak2 = I2[i]; }
      var dur = fwhm(I1, N) * dt, dur2 = fwhm(I2, N) * dt;

      /* spectral width of the fundamental, in THz, on a shifted copy */
      var half = N / 2, sp = work2, bw;
      for (i = 0; i < N; i++) sp[i] = specA[(i + half) % N];
      bw = fwhm(sp, N) * (1000 / T);

      viewGoal = clamp(2.6 * Math.max(dur, sSH > 0.02 ? dur2 : 0, 120), 420, 7600);
      if (design) viewGoal = 900;

      var padL = 14, padR = 14, top = 30, gap = 46;
      var hT = Math.round((H - top - gap - 26) * 0.6), hS = H - top - gap - 26 - hT;
      var x0 = padL, x1 = W - padR, pw = x1 - x0, yT = top + hT, yS = top + hT + gap + hS;

      /* --- time plot --- */
      frame(ctx, x0 - 8, top - 22, pw + 16, hT + 44);
      label(ctx, 'Intensity in time', x0, top - 8, COL.ash, 'left', 12);
      if (sSH > 0.02) {
        label(ctx, 'second harmonic, 2ω₀: ' + fmtDur(dur2), x1, top - 8, COL.uv, 'right', 12);
        if (pw >= 520) label(ctx, 'fundamental, ω₀', x1 - 215, top - 8, COL.blood, 'right', 12);
      } else {
        label(ctx, pw >= 520 ? 'darker edge of the pulse = lower instantaneous frequency' : 'darker = lower frequency', x1, top - 8, COL.ash, 'right', 11);
      }
      hline(ctx, x0, x1, yT, COL.rib);
      var R = viewR, step = niceStep(2 * R, pw < 520 ? 4 : 7), tt, tx;
      for (tt = Math.ceil(-R / step) * step; tt <= R + 1e-6; tt += step) {
        tx = x0 + (tt + R) / (2 * R) * pw;
        vline(ctx, tx, yT, yT + 4, COL.rib);
        label(ctx, Math.abs(tt) < 1e-9 ? '0' : (Math.abs(step) >= 1000 ? (tt / 1000).toFixed(step % 1000 ? 1 : 0) + ' ps' : tt.toFixed(0) + ' fs'), tx, yT + 16, COL.ash, 'center', 10.5);
      }
      /* fundamental, column by column, coloured by instantaneous frequency */
      var cols = Math.round(pw), pts = [], tfs, fi, i0, fr, v, dphi, nu, cA = 1 - 0.55 * sSH;
      for (x = 0; x <= cols; x++) {
        tfs = -R + 2 * R * x / cols;
        fi = tfs / dt + N / 2; i0 = Math.floor(fi); fr = fi - i0;
        if (i0 < 1 || i0 >= N - 2) { pts.push(x0 + x, yT); continue; }
        v = lerp(I1[i0], I1[i0 + 1], fr) / peak;
        y = yT - v * (hT - 6);
        pts.push(x0 + x, y);
        if (v > 0.004) {
          dphi = Math.atan2(im[i0 + 1] * re[i0] - re[i0 + 1] * im[i0], re[i0 + 1] * re[i0] + im[i0 + 1] * im[i0]) / dt;
          nu = clamp(dphi / TAU * 1000 / 1.7, -1, 1);
          ctx.fillStyle = nu < 0 ? mix('#ff2a4f', '#5c0a20', -nu) : mix('#ff2a4f', '#ffd9c8', nu);
          ctx.globalAlpha = 0.85 * cA;
          ctx.fillRect(x0 + x, y, 1, yT - y);
        }
      }
      ctx.globalAlpha = 1;
      glowLine(ctx, pts, rgba(COL.blood, cA), 1.4, 12);
      /* second harmonic */
      if (sSH > 0.02) {
        var pts2 = [];
        ctx.beginPath(); ctx.moveTo(x0, yT);
        for (x = 0; x <= cols; x++) {
          tfs = -R + 2 * R * x / cols;
          fi = tfs / dt + N / 2; i0 = Math.floor(fi); fr = fi - i0;
          v = (i0 < 1 || i0 >= N - 2) ? 0 : lerp(I2[i0], I2[i0 + 1], fr) / peak2;
          y = yT - v * sSH * (hT - 6);
          pts2.push(x0 + x, y); ctx.lineTo(x0 + x, y);
        }
        ctx.lineTo(x1, yT); ctx.closePath();
        ctx.fillStyle = rgba(COL.uv, 0.22); ctx.fill();
        glowLine(ctx, pts2, COL.uv, 1.8, 16);
      }
      /* design target */
      if (design) {
        var ptsT = [];
        for (x = 0; x <= cols; x++) {
          tfs = -R + 2 * R * x / cols;
          fi = tfs / dt + N / 2 - M0; i0 = Math.floor(fi); fr = fi - i0;
          v = (i0 < 0 || i0 >= target.length - 1) ? 0 : lerp(target[i0], target[i0 + 1], fr);
          ptsT.push(x0 + x, yT - v * (hT - 6));
        }
        ctx.save(); ctx.setLineDash([5, 4]); glowLine(ctx, ptsT, COL.bone, 1.3, 0); ctx.restore();
        label(ctx, 'target', x0 + 4, top + 12, COL.bone, 'left', 11.5);
        /* mismatch history */
        var hw = Math.min(170, pw * 0.3), hh = 44, hx = x1 - hw, hy = top + 8, hist = design.hist, n = hist.length, lmax = Math.log10(hist[0] || 1e-2), lmin = -5.2, pp = [];
        for (i = 0; i < n; i++) pp.push(hx + hw * (n > 1 ? i / Math.max(60, n - 1) : 0), hy + hh * (1 - clamp((Math.log10(hist[i] + 1e-12) - lmin) / (lmax - lmin + 1e-9), 0, 1)));
        hline(ctx, hx, hx + hw, hy + hh, COL.rib);
        glowLine(ctx, pp, COL.ichor, 1.4, 8);
        label(ctx, 'mismatch, log scale', hx + hw, hy + hh + 13, COL.ichor, 'right', 10.5);
      }

      /* --- spectrum plot --- */
      var sTop = yT + gap;
      frame(ctx, x0 - 8, sTop - 22, pw + 16, hS + 44);
      label(ctx, 'Spectrum and spectral phase', x0, sTop - 8, COL.ash, 'left', 12);
      hline(ctx, x0, x1, yS, COL.rib);
      var F = 5.2, nuStep = 2, nn;
      for (nn = -4; nn <= 4; nn += nuStep) {
        tx = x0 + (nn + F) / (2 * F) * pw;
        vline(ctx, tx, yS, yS + 4, COL.rib);
        label(ctx, (nn > 0 ? '+' : nn < 0 ? '−' : '') + Math.abs(nn) + (nn === 0 ? '' : ' THz'), tx, yS + 16, COL.ash, 'center', 10.5);
      }
      var sMax = 0; for (i = 0; i < N; i++) if (specA[i] > sMax) sMax = specA[i];
      var dnu = 1000 / T, ptsS = [], ptsP = [], phMax = 0, ks, fk, k0, ph;
      /* phase range over the lit part of the spectrum */
      for (i = 0; i < N; i++) if (specA[i] > 0.02 * sMax && Math.abs(specP[i]) > phMax) phMax = Math.abs(specP[i]);
      ctx.beginPath(); ctx.moveTo(x0, yS);
      for (x = 0; x <= cols; x++) {
        nu = -F + 2 * F * x / cols; fk = nu / dnu; k0 = Math.floor(fk); fr = fk - k0;
        ks = ((k0 % N) + N) % N;
        v = lerp(specA[ks], specA[(ks + 1) % N], fr) / sMax;
        y = yS - v * (hS - 4); ptsS.push(x0 + x, y); ctx.lineTo(x0 + x, y);
        if (v > 0.02 && phMax > 0.05) {
          ph = lerp(specP[ks], specP[(ks + 1) % N], fr);
          ptsP.push(x0 + x, yS - (hS - 4) * (0.5 + 0.46 * ph / phMax));
        }
      }
      ctx.lineTo(x1, yS); ctx.closePath();
      ctx.fillStyle = rgba(COL.blood, 0.2 * cA + 0.04); ctx.fill();
      glowLine(ctx, ptsS, rgba(COL.blood, cA), 1.4, 10);
      if (ptsP.length > 4) {
        glowLine(ctx, ptsP, rgba(COL.bone, 0.85), 1.1, 0);
        label(ctx, 'phase, ±' + (phMax >= 10 ? phMax.toFixed(0) : phMax.toFixed(1)) + ' rad', x1, sTop + 8, COL.bone, 'right', 10.5);
      }
      if (sSH > 0.02) {
        var s2Max = 0, pts3 = [];
        for (i = 0; i < N; i++) if (spec2[i] > s2Max) s2Max = spec2[i];
        for (x = 0; x <= cols; x++) {
          nu = -F + 2 * F * x / cols; fk = nu / dnu; k0 = Math.floor(fk); fr = fk - k0;
          ks = ((k0 % N) + N) % N;
          v = lerp(spec2[ks], spec2[(ks + 1) % N], fr) / s2Max;
          pts3.push(x0 + x, yS - v * sSH * (hS - 4));
        }
        glowLine(ctx, pts3, COL.uv, 1.6, 14);
        label(ctx, 'violet: detuning from 2ω₀', x0 + 2, sTop + 8, COL.uv, 'left', 10.5);
      }

      /* --- readouts --- */
      outs.dur.textContent = fmtDur(dur);
      outs.bw.textContent = bw.toFixed(2) + ' THz';
      outs.tbp.textContent = (dur * bw / 1000).toFixed(2);
      outs.peak.textContent = fmtTimes(peak / seedPeak);
      outs.energy.textContent = fmtTimes(energy / seedEnergy);

      /* --- chain --- */
      chain.style.setProperty('--p', (p / 4).toFixed(4));
      var active = Math.min(4, Math.ceil(p - 1e-6));
      stageBtns.forEach(function (b, idx) {
        b.classList.toggle('is-done', idx < active);
        b.classList.toggle('is-active', idx === active);
        if (idx === active) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      });
    }
    var work2 = new Float64Array(N);

    this.frame = function (ts, dts) {
      var moving = false;
      if (design && !design.done) {
        stepDesign(design); if (!design.done) stepDesign(design);
        applyDesignToSliders(design);
        status.textContent = design.done
          ? (design.loss < 2e-5 ? 'Target attained in ' : 'Stopped at a mismatch of ' + design.loss.toExponential(1) + ' after ') + design.runs + ' simulator runs.'
          : 'Refining three settings by gradient descent. ' + design.runs + ' simulator runs, mismatch ' + design.loss.toExponential(1) + '.';
        if (design.done) designBtn.textContent = 'Design to another target';
        moving = true;
      } else if (goal !== null) {
        goalT += dts / 0.7;
        if (goalT >= 1) { p = goal; goal = null; } else p = lerp(goalFrom, goal, ease(goalT));
        moving = true;
      } else if (playing) {
        clock += dts; p = timeline(clock); moving = true;
      }
      if (Math.abs(viewGoal - viewR) > 0.5) { viewR = REDUCE ? viewGoal : lerp(viewR, viewGoal, 1 - Math.exp(-dts * 6)); moving = true; }
      if (moving || this.dirty) { this.dirty = false; draw(); }
    };
    this._state = function () { return { p: p, P: P, design: design }; };
    this._set = function (pp) { p = pp; playing = false; this.dirty = true; };
  }

  /* ==================================================================
     2. SHG-FROG: the pulse gated by itself
     ================================================================== */
  function Frog(el) {
    var N = 512, T = 6400, dt = T / N, tau0 = 90, RATIO = 0.75;
    var fft = new FFT(N), w = new Float64Array(N), S = new Float64Array(N), k, kk;
    for (k = 0; k < N; k++) {
      kk = k < N / 2 ? k : k - N; w[k] = TAU * kk / T;
      S[k] = Math.exp(-w[k] * w[k] * tau0 * tau0 / (8 * LN2));
    }
    var Er = new Float64Array(N), Ei = new Float64Array(N), sr = new Float64Array(N), si = new Float64Array(N);
    var ND = 96, NF = 96, full = new Float64Array(ND * NF);
    var MD = 48, MF = 64, ref = new Float64Array(MD * MF), cand = new Float64Array(MD * MF), NPHI = 48, G = new Float64Array(NPHI + 1);
    var st = { mode: 'one', gdd: 3600, tod: 500000, sep: 520, phi: 0.35 * TAU, pool: 4 };
    var self = this;

    function pulse(mode, gdd, tod, sep, phi) {
      var i, ww, a, ph, cr, ci, a1, fr, fi, t, sgn;
      for (i = 0; i < N; i++) {
        ww = w[i]; a = S[i];
        if (mode === 'two') {
          a1 = ww * sep / 2;
          cr = Math.cos(a1) + RATIO * Math.cos(phi - a1);
          ci = Math.sin(a1) + RATIO * Math.sin(phi - a1);
        } else {
          ph = 0.5 * gdd * ww * ww + tod * ww * ww * ww / 6;
          cr = Math.cos(ph); ci = -Math.sin(ph);
        }
        sgn = (i & 1) ? -1 : 1;
        Er[i] = sgn * a * cr; Ei[i] = sgn * a * ci;
      }
      fft.run(Er, Ei, true);
    }
    /* I(f, tau) = | FT_t [ E(t) E(t - tau) ] |^2 */
    function trace(nd, stepS, nf, out) {
      var j, i, i2, m, f, idx;
      for (j = 0; j < nd; j++) {
        m = (j - nd / 2) * stepS;
        for (i = 0; i < N; i++) {
          i2 = i - m;
          if (i2 < 0 || i2 >= N) { sr[i] = 0; si[i] = 0; }
          else { sr[i] = Er[i] * Er[i2] - Ei[i] * Ei[i2]; si[i] = Er[i] * Ei[i2] + Ei[i] * Er[i2]; }
        }
        fft.run(sr, si, false);
        for (f = 0; f < nf; f++) {
          idx = ((nf / 2 - 1 - f) + N) % N;       /* row 0 is the highest frequency */
          out[f * nd + j] = sr[idx] * sr[idx] + si[idx] * si[idx];
        }
      }
      return out;
    }
    /* FROG error between a candidate trace and the reference, with the best scale factor */
    function frogError(a, b) {
      var i, sab = 0, sbb = 0, saa = 0, mu, d, s = 0;
      for (i = 0; i < a.length; i++) { sab += a[i] * b[i]; sbb += b[i] * b[i]; saa += a[i] * a[i]; }
      mu = sab / (sbb || 1);
      for (i = 0; i < a.length; i++) { d = a[i] - mu * b[i]; s += d * d; }
      return Math.sqrt(s / (saa || 1));
    }
    function ambiguity() {
      var m;
      pulse('two', 0, 0, st.sep, st.phi); trace(MD, 4, MF, ref);
      for (m = 0; m <= NPHI; m++) {
        pulse('two', 0, 0, st.sep, TAU * m / NPHI); trace(MD, 4, MF, cand);
        G[m] = frogError(ref, cand);
      }
      pulse('two', 0, 0, st.sep, st.phi + Math.PI); trace(MD, 4, MF, cand);
      return frogError(ref, cand);
    }
    this._pulse = pulse; this._trace = trace; this._err = frogError; this._amb = ambiguity; this._st = st; this._G = G;

    /* ----- DOM ----- */
    var cPulse = $('[data-c="pulse"]', el), cFull = $('[data-c="full"]', el), cSparse = $('[data-c="sparse"]', el), cAmb = $('[data-c="amb"]', el);
    var modeBtns = $all('[data-mode]', el), outSparse = $('[data-out="sparse"]', el), outAmb = $('[data-out="amb"]', el);
    var rG = $('[data-p="gdd"]', el), rT = $('[data-p="tod"]', el), rS = $('[data-p="sep"]', el), rP = $('[data-p="phi"]', el), rK = $('[data-p="pool"]', el);
    var POOLS = [1, 2, 3, 4, 6, 8, 12];
    rG._fmt = function (v) { return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(0) + ' fs²'; };
    rT._fmt = function (v) { return (v >= 0 ? '+' : '−') + Math.abs(v / 1e5).toFixed(1) + ' × 10⁵ fs³'; };
    rS._fmt = function (v) { return v.toFixed(0) + ' fs'; };
    rP._fmt = function (v) { return (v / Math.PI).toFixed(2) + ' π'; };
    rK._fmt = function (v) { var kq = POOLS[v]; return Math.round(ND / kq) + ' × ' + Math.round(NF / kq) + ' samples'; };
    bindRange(rG, function (v) { st.gdd = v; self.dirty = true; });
    bindRange(rT, function (v) { st.tod = v; self.dirty = true; });
    bindRange(rS, function (v) { st.sep = v; self.dirty = true; });
    bindRange(rP, function (v) { st.phi = v; self.dirty = true; });
    bindRange(rK, function (v) { st.pool = POOLS[v]; self.dirty = true; });
    [rG, rT, rS, rP, rK].forEach(function (r) { r._show(); });
    function setMode(m) {
      st.mode = m;
      el.setAttribute('data-mode-now', m);
      modeBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-mode') === m ? 'true' : 'false'); });
      self.dirty = true;
    }
    modeBtns.forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); }); });
    setMode('one');

    var scratchA = {}, scratchB = {}, I = new Float64Array(N), ph = new Float64Array(N), keep = new Uint8Array(N);

    function draw() {
      var i, f, ctx, W, H, x, y;
      pulse(st.mode, st.gdd, st.tod, st.sep, st.phi);
      var dStep = st.mode === 'two' ? 2 : 1;   /* delay window: 1.2 ps for two sub-pulses, 0.6 ps for one */
      trace(ND, dStep, NF, full);

      /* pulse: intensity and temporal phase */
      f = fit(cPulse); ctx = f.ctx; W = f.w; H = f.h;
      var x0 = 10, x1 = W - 10, top = 28, yB = H - 24, pw = x1 - x0, ph0, peak = 0, acc = 0, prev;
      for (i = 0; i < N; i++) { I[i] = Er[i] * Er[i] + Ei[i] * Ei[i]; if (I[i] > peak) peak = I[i]; }
      prev = Math.atan2(Ei[0], Er[0]);
      for (i = 0; i < N; i++) {
        var a = Math.atan2(Ei[i], Er[i]), d = a - prev;
        while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
        acc += d; ph[i] = acc; prev = a;
      }
      /* reference the phase to the strongest point */
      var ip = 0; for (i = 0; i < N; i++) if (I[i] === peak) { ip = i; break; }
      ph0 = ph[ip];
      frame(ctx, 2, 6, W - 4, H - 10);
      label(ctx, 'Pulse: intensity and phase', x0, 22, COL.ash, 'left', 12);
      hline(ctx, x0, x1, yB, COL.rib);
      var R = 800, tt, pts = [], ptsP = [], phMax = 0, v, tfs, fi, i0, fr;
      for (tt = -600; tt <= 600; tt += 300) {
        x = x0 + (tt + R) / (2 * R) * pw; vline(ctx, x, yB, yB + 4, COL.rib);
        label(ctx, tt === 0 ? '0' : (tt > 0 ? '+' : '−') + Math.abs(tt) + ' fs', x, yB + 16, COL.ash, 'center', 10.5);
      }
      /* two sub-pulses: show their relative phase wrapped into (-pi, pi] */
      var wrapPhase = st.mode === 'two'
        ? function (q) { q = ((q + Math.PI) % TAU + TAU) % TAU - Math.PI; return q; }
        : function (q) { return q; };
      /* phase blanking: the phase is shown only where the pulse carries real intensity.
         Samples below 10% of the peak are blanked. Of the lobes that remain, one pulse keeps
         only its main lobe, and two sub-pulses keep each lobe that reaches 30% of the peak. */
      var thr = 0.1 * peak, a0, b0, lobeMax, q;
      for (i = 0; i < N; i++) keep[i] = 0;
      for (i = 0; i < N; i++) {
        if (I[i] <= thr) continue;
        a0 = i; lobeMax = 0;
        while (i < N && I[i] > thr) { if (I[i] > lobeMax) lobeMax = I[i]; i++; }
        b0 = i;
        if (st.mode === 'two' ? lobeMax >= 0.3 * peak : (ip >= a0 && ip < b0)) for (q = a0; q < b0; q++) keep[q] = 1;
      }
      for (i = 0; i < N; i++) if (keep[i] && Math.abs(wrapPhase(ph[i] - ph0)) > phMax) phMax = Math.abs(wrapPhase(ph[i] - ph0));
      phMax = Math.max(phMax, Math.PI);
      ctx.beginPath(); ctx.moveTo(x0, yB);
      for (x = 0; x <= pw; x++) {
        tfs = -R + 2 * R * x / pw; fi = tfs / dt + N / 2; i0 = Math.floor(fi); fr = fi - i0;
        v = lerp(I[i0], I[i0 + 1], fr) / peak; y = yB - v * (yB - top - 6);
        pts.push(x0 + x, y); ctx.lineTo(x0 + x, y);
      }
      ctx.lineTo(x1, yB); ctx.closePath();
      ctx.fillStyle = rgba(COL.blood, 0.22); ctx.fill();
      glowLine(ctx, pts, COL.blood, 1.5, 12);
      /* phase, drawn only where there is light */
      for (x = 0; x <= pw; x++) {
        tfs = -R + 2 * R * x / pw; fi = tfs / dt + N / 2; i0 = Math.floor(fi); fr = fi - i0;
        if (keep[i0] && keep[i0 + 1]) ptsP.push(x0 + x, top + (yB - top) * (0.5 - 0.44 * wrapPhase(lerp(ph[i0], ph[i0 + 1], fr) - ph0) / phMax));
        else if (ptsP.length) { glowLine(ctx, ptsP, rgba(COL.bone, 0.9), 1.2, 0); ptsP = []; }
      }
      if (ptsP.length) glowLine(ctx, ptsP, rgba(COL.bone, 0.9), 1.2, 0);
      label(ctx, 'phase, ±' + (phMax / Math.PI).toFixed(1) + ' π', x1, 22, COL.bone, 'right', 10.5);

      /* full trace */
      drawTrace(cFull, full, ND, NF, true, 'Full trace', scratchA, dStep);

      /* sparse trace by block averaging */
      var kq = st.pool, nd = Math.ceil(ND / kq), nf = Math.ceil(NF / kq), sp = new Float64Array(nd * nf), cnt = new Float64Array(nd * nf), jj, ff, q;
      for (ff = 0; ff < NF; ff++) for (jj = 0; jj < ND; jj++) {
        q = Math.floor(ff / kq) * nd + Math.floor(jj / kq); sp[q] += full[ff * ND + jj]; cnt[q]++;
      }
      for (q = 0; q < nd * nf; q++) sp[q] /= cnt[q] || 1;
      drawTrace(cSparse, sp, nd, nf, false, 'What the instrument returns', scratchB, dStep);
      if (outSparse) outSparse.textContent = nd + ' × ' + nf;

      /* relative-phase ambiguity */
      if (st.mode === 'two') {
        var gPi = ambiguity();
        f = fit(cAmb); ctx = f.ctx; W = f.w; H = f.h;
        var ax0 = 44, ax1 = W - 12, aT = 26, aB = H - 26, gMax = 0, m, gp = [], gx;
        for (m = 0; m <= NPHI; m++) if (G[m] > gMax) gMax = G[m];
        gMax = Math.max(gMax, 0.05);
        frame(ctx, 2, 4, W - 4, H - 8);
        label(ctx, 'Trace error against every candidate relative phase', ax0, 18, COL.ash, 'left', 12);
        hline(ctx, ax0, ax1, aB, COL.rib);
        label(ctx, '0', ax0 - 6, aB + 4, COL.ash, 'right', 10.5);
        label(ctx, gMax.toFixed(2), ax0 - 6, aT + 6, COL.ash, 'right', 10.5);
        for (m = 0; m <= 4; m++) {
          gx = ax0 + (ax1 - ax0) * m / 4; vline(ctx, gx, aB, aB + 4, COL.rib);
          label(ctx, ['0', 'π/2', 'π', '3π/2', '2π'][m], gx, aB + 16, COL.ash, 'center', 10.5);
        }
        for (m = 0; m <= NPHI; m++) gp.push(ax0 + (ax1 - ax0) * m / NPHI, aB - (aB - aT - 4) * G[m] / gMax);
        glowLine(ctx, gp, COL.ichor, 1.6, 10);
        var cur = ((st.phi % TAU) + TAU) % TAU, twin = (cur + Math.PI) % TAU;
        gx = ax0 + (ax1 - ax0) * cur / TAU; vline(ctx, gx, aT, aB, rgba(COL.bone, 0.9));
        label(ctx, 'set phase', gx + (gx > ax1 - 70 ? -5 : 5), aT + 10, COL.bone, gx > ax1 - 70 ? 'right' : 'left', 10.5);
        gx = ax0 + (ax1 - ax0) * twin / TAU;
        ctx.save(); ctx.setLineDash([4, 4]); vline(ctx, gx, aT, aB, rgba(COL.uv, 0.95)); ctx.restore();
        label(ctx, 'set phase + π', gx + (gx > ax1 - 90 ? -5 : 5), aB - 8, COL.uv, gx > ax1 - 90 ? 'right' : 'left', 10.5);
        if (outAmb) outAmb.textContent = gPi < 5e-4 ? gPi.toExponential(1) : gPi.toFixed(3);
      }
    }
    function drawTrace(canvas, data, nx, ny, smooth, title, scratch, dStep) {
      var f = fit(canvas), ctx = f.ctx, W = f.w, H = f.h, x0 = 10, top = 28, pw = W - 36, phh = H - top - 26, tt, x;
      frame(ctx, 2, 6, W - 4, H - 10);
      label(ctx, W < 210 && title.length > 12 ? 'As measured' : title, x0, 22, COL.ash, 'left', 12);
      heat(ctx, data, nx, ny, x0, top, pw, phh, smooth, scratch);
      var span = 600 * dStep, mark = dStep === 2 ? 1000 : 500;
      for (tt = -1; tt <= 1; tt += 1) {
        x = x0 + pw * (tt * mark + span) / (2 * span);
        vline(ctx, x, top + phh, top + phh + 4, COL.rib);
        label(ctx, tt === 0 ? 'delay 0' : (tt > 0 ? '+' : '−') + (mark === 1000 ? '1 ps' : '500 fs'), x, top + phh + 16, COL.ash, 'center', 10.5);
      }
      ctx.save(); ctx.translate(W - 10, top + phh / 2); ctx.rotate(-Math.PI / 2);
      label(ctx, 'frequency', 0, 0, COL.ash, 'center', 10.5); ctx.restore();
    }
    this.frame = function () { if (this.dirty) { this.dirty = false; draw(); } };
  }

  /* ==================================================================
     3. Three-wave mixing and the PHOTON race
     ================================================================== */
  function Mix(el) {
    var M = 400, f1 = new Float64Array(M + 1), f2 = new Float64Array(M + 1), f3 = new Float64Array(M + 1);
    var st = { dk: 0, g: 1.6 }, A2 = 0.8, inv = [0, 0, 0, 0], eff = 0, self = this;
    function deriv(z, a, delta, out) {
      var c = Math.cos(delta * z), s = Math.sin(delta * z), xr, xi, tr, ti;
      /* da1 = i a3 conj(a2) exp(-i delta z) */
      xr = a[4] * a[2] + a[5] * a[3]; xi = a[5] * a[2] - a[4] * a[3];
      tr = xr * c + xi * s; ti = xi * c - xr * s; out[0] = -ti; out[1] = tr;
      /* da2 = i a3 conj(a1) exp(-i delta z) */
      xr = a[4] * a[0] + a[5] * a[1]; xi = a[5] * a[0] - a[4] * a[1];
      tr = xr * c + xi * s; ti = xi * c - xr * s; out[2] = -ti; out[3] = tr;
      /* da3 = i a1 a2 exp(+i delta z) */
      xr = a[0] * a[2] - a[1] * a[3]; xi = a[0] * a[3] + a[1] * a[2];
      tr = xr * c - xi * s; ti = xi * c + xr * s; out[4] = -ti; out[5] = tr;
    }
    function solve() {
      var a = [1, 0, A2, 0, 0, 0], h = st.g / M, delta = st.dk / st.g, k1 = [], k2 = [], k3 = [], k4 = [], t = [], i, j, z, dMax1 = 0, dMax2 = 0, m1, m2;
      for (i = 0; i <= M; i++) {
        f1[i] = a[0] * a[0] + a[1] * a[1]; f2[i] = a[2] * a[2] + a[3] * a[3]; f3[i] = a[4] * a[4] + a[5] * a[5];
        m1 = f1[i] + f3[i]; m2 = f2[i] + f3[i];
        if (Math.abs(m1 - 1) > dMax1) dMax1 = Math.abs(m1 - 1);
        if (Math.abs(m2 - A2 * A2) > dMax2) dMax2 = Math.abs(m2 - A2 * A2);
        if (i === M) break;
        z = i * h;
        deriv(z, a, delta, k1);
        for (j = 0; j < 6; j++) t[j] = a[j] + 0.5 * h * k1[j];
        deriv(z + 0.5 * h, t, delta, k2);
        for (j = 0; j < 6; j++) t[j] = a[j] + 0.5 * h * k2[j];
        deriv(z + 0.5 * h, t, delta, k3);
        for (j = 0; j < 6; j++) t[j] = a[j] + h * k3[j];
        deriv(z + h, t, delta, k4);
        for (j = 0; j < 6; j++) a[j] += h / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]);
      }
      inv[0] = f1[M] + f3[M]; inv[1] = f2[M] + f3[M]; inv[2] = dMax1; inv[3] = dMax2;
      eff = f3[M] / (A2 * A2);
    }
    this._solve = solve; this._st = st; this._res = function () { return { f1: f1, f2: f2, f3: f3, inv: inv, eff: eff }; };

    var canvas = $('[data-c="mix"]', el), rD = $('[data-p="dk"]', el), rGm = $('[data-p="g"]', el);
    var oEff = $('[data-out="eff"]', el), oM1 = $('[data-out="m1"]', el), oM2 = $('[data-out="m2"]', el);
    rD._fmt = function (v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + ' rad'; };
    rGm._fmt = function (v) { return v.toFixed(2); };
    bindRange(rD, function (v) { st.dk = v; self.dirty = true; });
    bindRange(rGm, function (v) { st.g = v; self.dirty = true; });
    rD._show(); rGm._show();

    var phase = 0;
    function draw() {
      solve();
      var f = fit(canvas), ctx = f.ctx, W = f.w, H = f.h, x0 = 40, x1 = W - 14, pw = x1 - x0, i, x, y;
      var bandH = Math.min(112, H * 0.36), bTop = 30, pTop = bTop + bandH + 40, pB = H - 26;
      frame(ctx, 2, 4, W - 4, H - 8);
      label(ctx, 'Inside the crystal', x0, 20, COL.ash, 'left', 12);
      /* crystal body */
      ctx.fillStyle = rgba(COL.uv, 0.05); ctx.fillRect(x0, bTop, pw, bandH);
      ctx.strokeStyle = COL.rib; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, bTop + 0.5, pw - 1, bandH - 1);
      var rows = [
        { fl: f1, col: COL.blood, name: 'ω₁', lam: 26, max: 1 },
        { fl: f3, col: COL.uv, name: 'ω₃', lam: 0, max: 1 },
        { fl: f2, col: '#c4183c', name: 'ω₂', lam: 34, max: 1 }
      ], r, rowH = bandH / 3, cy, hw, idx;
      /* crest spacing of the sum wave follows k3 = k1 + k2 + delta k */
      rows[1].lam = TAU / (TAU / 26 + TAU / 34 + st.dk / pw);
      for (r = 0; r < 3; r++) {
        cy = bTop + rowH * (r + 0.5);
        ctx.beginPath();
        for (x = 0; x <= pw; x += 2) { idx = Math.round(x / pw * M); hw = 1 + (rowH * 0.36) * Math.sqrt(rows[r].fl[idx]); if (x === 0) ctx.moveTo(x0, cy - hw); else ctx.lineTo(x0 + x, cy - hw); }
        for (x = pw; x >= 0; x -= 2) { idx = Math.round(x / pw * M); hw = 1 + (rowH * 0.36) * Math.sqrt(rows[r].fl[idx]); ctx.lineTo(x0 + x, cy + hw); }
        ctx.closePath();
        ctx.save(); ctx.shadowColor = rows[r].col; ctx.shadowBlur = 14; ctx.fillStyle = rgba(rows[r].col, 0.5); ctx.fill(); ctx.restore();
        /* wave crests */
        ctx.save(); ctx.beginPath(); ctx.rect(x0, bTop, pw, bandH); ctx.clip();
        ctx.strokeStyle = rgba(COL.bone, 0.55); ctx.lineWidth = 1;
        var lam = Math.max(6, rows[r].lam), off = ((phase * 40) % lam + lam) % lam;
        ctx.beginPath();
        for (x = off; x <= pw; x += lam) {
          idx = Math.round(x / pw * M); hw = (rowH * 0.36) * Math.sqrt(rows[r].fl[idx]);
          if (hw > 0.8) { ctx.moveTo(x0 + x, cy - hw); ctx.lineTo(x0 + x, cy + hw); }
        }
        ctx.stroke(); ctx.restore();
        label(ctx, rows[r].name, x0 - 6, cy + 4, rows[r].col, 'right', 11);
      }
      /* flux plot */
      label(ctx, 'Photon flux along the crystal', x0, pTop - 10, COL.ash, 'left', 12);
      hline(ctx, x0, x1, pB, COL.rib); vline(ctx, x0, pTop, pB, COL.rib);
      label(ctx, '1', x0 - 6, pTop + 6, COL.ash, 'right', 10.5); label(ctx, '0', x0 - 6, pB + 4, COL.ash, 'right', 10.5);
      label(ctx, 'entrance', x0, pB + 16, COL.ash, 'left', 10.5); label(ctx, 'exit', x1, pB + 16, COL.ash, 'right', 10.5);
      var sets = [[f1, COL.blood], [f2, '#c4183c'], [f3, COL.uv]], pts;
      for (r = 0; r < 3; r++) {
        pts = [];
        for (i = 0; i <= M; i += 2) pts.push(x0 + pw * i / M, pB - (pB - pTop - 4) * sets[r][0][i]);
        glowLine(ctx, pts, sets[r][1], r === 2 ? 2 : 1.4, r === 2 ? 14 : 8);
      }
      oEff.textContent = (100 * eff).toFixed(1) + '%';
      oM1.textContent = inv[0].toFixed(6);
      oM2.textContent = inv[1].toFixed(6);
    }
    this.frame = function (ts, dts) {
      if (!REDUCE) { phase += dts; this.dirty = true; }
      if (this.dirty) { this.dirty = false; draw(); }
    };
  }

  function Race(el) {
    var canvas = $('[data-c="race"]', el), oA = $('[data-out="nphoton"]', el), oB = $('[data-out="nsim"]', el);
    var T_PHOTON = 0.59, T_SIM = 0.59 * 7.3;   /* ms per pulse; simulator is 7.3 times slower */
    var elapsed = 0, self = this;
    if (REDUCE) {
      oA.textContent = Math.round(1000 / T_PHOTON).toLocaleString('en-US') + ' per second';
      oB.textContent = Math.round(1000 / T_SIM).toLocaleString('en-US') + ' per second';
    }
    function draw() {
      var f = fit(canvas), ctx = f.ctx, W = f.w, H = f.h, x0 = 10, x1 = W - 10, lanes = [[T_PHOTON, COL.ichor, H * 0.3], [T_SIM, COL.blood, H * 0.72]], l, n, i, period, travel = 1.6, age, x, slow = 70;
      for (l = 0; l < 2; l++) {
        hline(ctx, x0, x1, lanes[l][2], COL.rib);
        if (REDUCE) continue;
        period = lanes[l][0] * slow / 1000;      /* slowed for the eye */
        n = Math.floor(elapsed / period);
        ctx.save(); ctx.shadowColor = lanes[l][1]; ctx.shadowBlur = 10; ctx.fillStyle = lanes[l][1];
        for (i = n; i >= 0 && (elapsed - i * period) < travel; i--) {
          age = (elapsed - i * period) / travel; x = x0 + (x1 - x0) * age;
          ctx.globalAlpha = 1 - 0.6 * age;
          ctx.beginPath(); ctx.moveTo(x, lanes[l][2] - 6); ctx.lineTo(x + 5, lanes[l][2]); ctx.lineTo(x, lanes[l][2] + 6); ctx.lineTo(x - 5, lanes[l][2]); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
      if (!REDUCE) {
        oA.textContent = Math.floor(elapsed * 1000 / T_PHOTON).toLocaleString('en-US');
        oB.textContent = Math.floor(elapsed * 1000 / T_SIM).toLocaleString('en-US');
      }
    }
    this.frame = function (ts, dts) {
      if (!REDUCE) { elapsed += dts; this.dirty = true; }
      if (this.dirty) { this.dirty = false; draw(); }
    };
  }

  /* ==================================================================
     4. A Kalman update in two dimensions
     ================================================================== */
  function Kalman(el) {
    var TRUTH = [0.95, 0.55], MU0 = [-1.05, -0.5], P0 = [1.15, 0.5, 0.5, 0.7];
    var NOISE = [0.35, -0.5, 0.2, 0.6, -0.3, 0.45, -0.15, 0.5, -0.55, 0.1, 0.3, -0.4];
    var st = { theta: 35, sigma: 0.25, mu: MU0.slice(), P: P0.slice(), n: 0 }, self = this;
    var anim = null;
    function update(mu, P, theta, sigma, z) {
      var th = theta * Math.PI / 180, h0 = Math.cos(th), h1 = Math.sin(th), R = sigma * sigma;
      var y = h0 * TRUTH[0] + h1 * TRUTH[1] + sigma * z;
      var ph0 = P[0] * h0 + P[1] * h1, ph1 = P[2] * h0 + P[3] * h1;       /* P H^T */
      var Sx = h0 * ph0 + h1 * ph1 + R, k0 = ph0 / Sx, k1 = ph1 / Sx;      /* Kalman gain */
      var innov = y - (h0 * mu[0] + h1 * mu[1]);
      return {
        y: y, h: [h0, h1],
        mu: [mu[0] + k0 * innov, mu[1] + k1 * innov],
        P: [P[0] - k0 * ph0, P[1] - k0 * ph1, P[2] - k1 * ph0, P[3] - k1 * ph1]
      };
    }
    this._update = update;
    var canvas = $('[data-c="kal"]', el), rTh = $('[data-p="theta"]', el), rSg = $('[data-p="sigma"]', el);
    var bApply = $('[data-act="apply"]', el), bReset = $('[data-act="reset"]', el);
    var oPrior = $('[data-out="eprior"]', el), oPost = $('[data-out="epost"]', el), oN = $('[data-out="nupd"]', el);
    rTh._fmt = function (v) { return v.toFixed(0) + '°'; };
    rSg._fmt = function (v) { return v.toFixed(2); };
    bindRange(rTh, function (v) { st.theta = v; self.dirty = true; });
    bindRange(rSg, function (v) { st.sigma = v; self.dirty = true; });
    rTh._show(); rSg._show();
    bApply.addEventListener('click', function () {
      var u = update(st.mu, st.P, st.theta, st.sigma, NOISE[st.n % NOISE.length]);
      if (REDUCE) { st.mu = u.mu; st.P = u.P; } else anim = { t: 0, mu0: st.mu, P0: st.P, mu1: u.mu, P1: u.P };
      st.n++;
      if (REDUCE) { setRange(rTh, (st.theta + 75) % 180); st.theta = parseFloat(rTh.value); }
      self.dirty = true;
    });
    bReset.addEventListener('click', function () { st.mu = MU0.slice(); st.P = P0.slice(); st.n = 0; anim = null; self.dirty = true; });

    function ellipse(ctx, mu, P, k, sx, sy, cx, cy) {
      var tr = P[0] + P[3], det = P[0] * P[3] - P[1] * P[2], disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
      var l1 = tr / 2 + disc, l2 = Math.max(1e-9, tr / 2 - disc), ang = Math.atan2(l1 - P[0], P[1] || 1e-12);
      if (Math.abs(P[1]) < 1e-12) ang = P[0] >= P[3] ? 0 : Math.PI / 2;
      ctx.beginPath();
      for (var i = 0; i <= 72; i++) {
        var t = TAU * i / 72, ex = k * Math.sqrt(l1) * Math.cos(t), ey = k * Math.sqrt(l2) * Math.sin(t);
        var px = mu[0] + ex * Math.cos(ang) - ey * Math.sin(ang), py = mu[1] + ex * Math.sin(ang) + ey * Math.cos(ang);
        if (i === 0) ctx.moveTo(cx + px * sx, cy - py * sy); else ctx.lineTo(cx + px * sx, cy - py * sy);
      }
      ctx.closePath();
    }
    function dist(mu) { return Math.sqrt(Math.pow(mu[0] - TRUTH[0], 2) + Math.pow(mu[1] - TRUTH[1], 2)); }
    function draw() {
      var f = fit(canvas), ctx = f.ctx, W = f.w, H = f.h, cx = W / 2, cy = H / 2 + 6, s = Math.min(W / 6.4, H / 4.6);
      var mu = st.mu, P = st.P;
      if (anim) {
        var e = ease(clamp(anim.t, 0, 1));
        mu = [lerp(anim.mu0[0], anim.mu1[0], e), lerp(anim.mu0[1], anim.mu1[1], e)];
        P = [0, 1, 2, 3].map(function (q) { return lerp(anim.P0[q], anim.P1[q], e); });
      }
      var u = update(mu, P, st.theta, st.sigma, NOISE[st.n % NOISE.length]);
      frame(ctx, 2, 4, W - 4, H - 8);
      /* faint lattice */
      ctx.strokeStyle = rgba(COL.rib, 0.5); ctx.lineWidth = 1; ctx.beginPath();
      for (var gx = -3; gx <= 3; gx++) { ctx.moveTo(Math.round(cx + gx * s) + 0.5, 14); ctx.lineTo(Math.round(cx + gx * s) + 0.5, H - 14); }
      for (var gy = -2; gy <= 2; gy++) { ctx.moveTo(14, Math.round(cy - gy * s) + 0.5); ctx.lineTo(W - 14, Math.round(cy - gy * s) + 0.5); }
      ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.rect(6, 8, W - 12, H - 16); ctx.clip();
      /* measurement: the set of states consistent with y, one sigma wide */
      var h = u.h, px0 = u.y * h[0], py0 = u.y * h[1], dx = -h[1], dy = h[0], L = 9, wBand = st.sigma * s;
      ctx.save();
      ctx.translate(cx + px0 * s, cy - py0 * s); ctx.rotate(-Math.atan2(dy, dx));
      ctx.fillStyle = rgba(COL.bone, 0.1); ctx.fillRect(-L * s, -wBand, 2 * L * s, 2 * wBand);
      ctx.strokeStyle = rgba(COL.bone, 0.75); ctx.lineWidth = 1.2; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(-L * s, 0); ctx.lineTo(L * s, 0); ctx.stroke();
      ctx.restore();
      /* prior */
      ellipse(ctx, mu, P, 2, s, s, cx, cy); ctx.fillStyle = rgba(COL.uv, 0.1); ctx.fill();
      ctx.strokeStyle = rgba(COL.uv, 0.45); ctx.lineWidth = 1; ctx.stroke();
      ellipse(ctx, mu, P, 1, s, s, cx, cy); ctx.fillStyle = rgba(COL.uv, 0.16); ctx.fill();
      ctx.save(); ctx.shadowColor = COL.uv; ctx.shadowBlur = 12; ctx.strokeStyle = COL.uv; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
      /* posterior */
      if (!anim) {
        ellipse(ctx, u.mu, u.P, 2, s, s, cx, cy); ctx.strokeStyle = rgba(COL.ichor, 0.45); ctx.lineWidth = 1; ctx.stroke();
        ellipse(ctx, u.mu, u.P, 1, s, s, cx, cy); ctx.fillStyle = rgba(COL.ichor, 0.14); ctx.fill();
        ctx.save(); ctx.shadowColor = COL.ichor; ctx.shadowBlur = 14; ctx.strokeStyle = COL.ichor; ctx.lineWidth = 1.8; ctx.stroke(); ctx.restore();
        /* the correction K (y - H mu) */
        ctx.strokeStyle = rgba(COL.ichor, 0.9); ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(cx + mu[0] * s, cy - mu[1] * s); ctx.lineTo(cx + u.mu[0] * s, cy - u.mu[1] * s); ctx.stroke();
        ctx.fillStyle = COL.ichor; ctx.beginPath(); ctx.arc(cx + u.mu[0] * s, cy - u.mu[1] * s, 3.4, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = COL.uv; ctx.beginPath(); ctx.arc(cx + mu[0] * s, cy - mu[1] * s, 3.4, 0, TAU); ctx.fill();
      /* truth */
      var tx = cx + TRUTH[0] * s, ty = cy - TRUTH[1] * s;
      ctx.save(); ctx.shadowColor = COL.blood; ctx.shadowBlur = 10; ctx.strokeStyle = COL.blood; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(tx - 6, ty - 6); ctx.lineTo(tx + 6, ty + 6); ctx.moveTo(tx - 6, ty + 6); ctx.lineTo(tx + 6, ty - 6); ctx.stroke(); ctx.restore();
      ctx.restore();
      label(ctx, 'true pulse', tx + 10, ty - 8, COL.blood, 'left', 11);
      label(ctx, 'frozen model (prior)', 14, 22, COL.uv, 'left', 11.5);
      label(ctx, 'after the update (posterior)', 14, 38, COL.ichor, 'left', 11.5);
      label(ctx, 'what the instrument allows, ±1σ', 14, 54, COL.bone, 'left', 11.5);
      oPrior.textContent = dist(mu).toFixed(2);
      oPost.textContent = dist(u.mu).toFixed(2);
      oN.textContent = String(st.n);
    }
    this.frame = function (ts, dts) {
      if (anim) {
        anim.t += dts / 0.55;
        if (anim.t >= 1) {
          st.mu = anim.mu1; st.P = anim.P1; anim = null;
          /* turn the instrument so the next measurement sees a new direction */
          st.theta = (st.theta + 75) % 180; setRange(rTh, st.theta);
        }
        this.dirty = true;
      }
      if (this.dirty) { this.dirty = false; draw(); }
    };
  }

  /* ---------- boot ---------- */
  var api = {};
  function boot() {
    var el;
    if ((el = $('.rlab-cascade'))) { api.cascade = new Cascade(el); register(api.cascade, el); }
    if ((el = $('.rlab-frog'))) { api.frog = new Frog(el); register(api.frog, el); }
    if ((el = $('.rlab-mix'))) { api.mix = new Mix(el); register(api.mix, el); }
    if ((el = $('.rlab-race'))) { api.race = new Race(el); register(api.race, el); }
    if ((el = $('.rlab-kalman'))) { api.kalman = new Kalman(el); register(api.kalman, el); }
    root.classList.add('is-live');
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { panels.forEach(function (p) { p.dirty = true; }); });
    window.requestAnimationFrame(loop);
  }
  root.__rlab = api;
  root.__rlabParts = { FFT: FFT, fwhm: fwhm };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
