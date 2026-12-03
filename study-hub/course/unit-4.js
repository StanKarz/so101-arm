/* Unit 4: imitation learning. The generative sims use exact formulas for a 1-D mixture of Gaussians,
   so they show what a perfectly trained network would do. */
(function () {
  "use strict";
  const { $, tok, fit, font, fmt, range, seg, sim, quiz, dot, label, visible, axes, line, rng } = window.Course;

  /* ---------- shared: the two-mode "action" ---------- */
  const MODES = [-2, 2], S = 0.35;
  const gauss = (z, m, v) => Math.exp(-((z - m) * (z - m)) / (2 * v)) / Math.sqrt(2 * Math.PI * v);
  const mix = (z, pl) => pl * gauss(z, MODES[0], S * S) + (1 - pl) * gauss(z, MODES[1], S * S);
  function drawMarginal(ctx, box, Y, pl, samples, col) {
    /* histogram of samples on the right edge, with the true density as a line */
    const bins = 40, lo = -4, hi = 4, h = new Array(bins).fill(0);
    samples.forEach((z) => { const b = Math.floor(((z - lo) / (hi - lo)) * bins); if (b >= 0 && b < bins) h[b]++; });
    const peak = Math.max(...h, 1), bw = box.h / bins;
    ctx.fillStyle = col; ctx.globalAlpha = 0.55;
    h.forEach((c, i) => { const len = (c / peak) * box.w * 0.9; ctx.fillRect(box.x, box.y + box.h - (i + 1) * bw + 0.5, len, bw - 1); });
    ctx.globalAlpha = 1;
    if (pl === null) return;
    const dmax = Math.max(mix(MODES[0], pl), mix(MODES[1], pl));
    const pts = [];
    for (let i = 0; i <= 160; i++) { const z = lo + ((hi - lo) * i) / 160; pts.push([box.x + (mix(z, pl) / dmax) * box.w * 0.9, Y(z)]); }
    line(ctx, pts, tok("--ink"), 1.5);
  }

  /* ---------- 1. one episode as data ---------- */
  sim("bc-sim", () => {
    const cv = $("bc-cv"), out = $("bc-out");
    const keys = [[0, 0], [60, 0], [180, 45], [240, 32], [310, 32], [370, 50], [480, 40], [560, 0], [599, 0]];
    const r = rng(7);
    let n = 0;
    const a = [];
    for (let t = 0; t < 600; t++) {
      let k = 0;
      while (k < keys.length - 2 && t > keys[k + 1][0]) k++;
      const [t0, v0] = keys[k], [t1, v1] = keys[k + 1], f = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
      n = 0.9 * n + 0.1 * r.n();
      a.push(v0 + (v1 - v0) * (0.5 - 0.5 * Math.cos(Math.PI * f)) + 0.8 * n);
    }
    const o = [a[0]];
    for (let t = 1; t < 600; t++) o.push(o[t - 1] + 0.25 * (a[t - 1] - o[t - 1]));
    const T = range("bc-t", (x) => x + " (" + fmt(x / 30, 1) + " s)", draw);
    function draw() {
      const { ctx, w, h } = fit(cv, 0.42, 240, 340);
      const box = { x: 44, y: 12, w: w - 60, h: h - 52 };
      const { X, Y } = axes(ctx, box, [0, 600], [-10, 60], { xt: [0, 150, 300, 450, 600], yt: [0, 20, 40, 60], fx: (t) => t / 30 + " s", fy: (v) => v + "°", xl: "time", yl: "shoulder_lift" });
      line(ctx, a.map((v, t) => [X(t), Y(v)]), tok("--plot-a"), 2);
      line(ctx, o.map((v, t) => [X(t), Y(v)]), tok("--plot-b"), 2);
      const t = T.get();
      ctx.strokeStyle = tok("--muted"); ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X(t), box.y); ctx.lineTo(X(t), box.y + box.h); ctx.stroke(); ctx.setLineDash([]);
      dot(ctx, X(t), Y(a[t]), 5, tok("--plot-a"));
      dot(ctx, X(t), Y(o[t]), 5, tok("--plot-b"));
      label(ctx, "a = leader (what you commanded)", box.x + 8, box.y + 12, tok("--plot-a"), 11);
      label(ctx, "o = follower (what the robot did)", box.x + 8, box.y + 28, tok("--plot-b"), 11);
      let lead = 0, best = Infinity;
      for (let k = 0; k <= 20 && t + k < 600; k++) { const d = Math.abs(o[t + k] - a[t]); if (d < best) { best = d; lead = k; } }
      const nb = t < 599 ? Math.abs(o[t + 1] - o[t]) : 0;
      out.innerHTML = "<span>o<sub>t</sub> <b>" + fmt(o[t], 1) + "°</b></span><span>a<sub>t</sub> <b>" + fmt(a[t], 1) + "°</b></span><span>the follower reaches a<sub>t</sub> about <b>" + lead + " frames</b> later</span><span>next frame differs by <b>" + fmt(nb, 2) + "°</b></span>";
    }
    draw();
    return draw;
  });

  /* ---------- 2a. compounding errors ---------- */
  sim("ce-sim", () => {
    const cv = $("ce-cv"), out = $("ce-out");
    let seed = 3;
    const data = seg("ce-data", draw);
    const E = range("ce-eps", (x) => fmt(x / 100, 2) + " cm", draw), N = range("ce-noise", (x) => fmt(x / 40, 2) + " cm", draw);
    const T = 100;
    function draw() {
      const { ctx, w, h } = fit(cv, 0.45, 250, 360);
      const box = { x: 44, y: 10, w: w - 56, h: h - 48 };
      const { X, Y } = axes(ctx, box, [0, T], [-6, 6], { xt: [0, 25, 50, 75, 100], yt: [-6, -3, 0, 3, 6], xl: "step", yl: "off the line (cm)" });
      const rec = data() === "rec", band = rec ? 2.5 : 0.3, eps = E.get() / 100, sd = N.get() / 40;
      ctx.fillStyle = tok("--rule"); ctx.globalAlpha = 0.5; ctx.fillRect(box.x, Y(band), box.w, Y(-band) - Y(band)); ctx.globalAlpha = 1;
      line(ctx, [[X(0), Y(0)], [X(T), Y(0)]], tok("--mat"), 2, [6, 4]);
      const r = rng(seed);
      let endSum = 0, costSum = 0;
      for (let k = 0; k < 12; k++) {
        let y = 0, cost = 0;
        const pts = [[X(0), Y(0)]];
        for (let t = 1; t <= T; t++) {
          const steer = rec && Math.abs(y) < band ? -0.25 * y : 0;
          y = y + steer + eps + sd * r.n();
          cost += Math.abs(y);
          pts.push([X(t), Y(Math.max(-6.5, Math.min(6.5, y)))]);
        }
        endSum += Math.abs(y); costSum += cost;
        ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
        line(ctx, pts, tok("--signal"), 1.3); ctx.restore();
      }
      const theory = rec ? "" : "<span>½εT² = <b>" + fmt(0.5 * eps * T * T, 0) + " cm·steps</b></span>";
      out.innerHTML = "<span>mean final drift <b>" + fmt(endSum / 12, 2) + " cm</b></span><span>mean summed error <b>" + fmt(costSum / 12, 0) + " cm·steps</b></span>" + theory;
    }
    $("ce-new").addEventListener("click", () => { seed++; draw(); });
    draw();
    return draw;
  });

  /* ---------- 2b. multimodal demos ---------- */
  sim("mm-sim", () => {
    const cv = $("mm-cv"), out = $("mm-out");
    const kind = seg("mm-kind", draw), P = range("mm-p", (x) => x + "%", draw);
    const A = 2.4, CUP = 1.1, GRIP = 0.45;
    const bump = (s) => Math.sin((Math.PI * s) / 10);
    function draw() {
      const { ctx, w, h } = fit(cv, 0.55, 280, 400);
      const sc = Math.min(w / 12, (h - 30) / 11.5), cx = w / 2, by = h - 18;
      const X = (x) => cx + x * sc, Y = (s) => by - s * sc;
      const p = P.get() / 100, r = rng(11);
      /* demos */
      const nl = Math.round(p * 10);
      for (let i = 0; i < 10; i++) {
        const side = i < nl ? -1 : 1, amp = A * (0.9 + 0.2 * r.u());
        const pts = [];
        for (let s = 0; s <= 10.001; s += 0.25) pts.push([X(side * amp * bump(s)), Y(s)]);
        line(ctx, pts, side < 0 ? tok("--plot-a") : tok("--plot-b"), 1, [3, 3]);
      }
      /* cup, block, gripper start */
      ctx.fillStyle = tok("--rule"); ctx.strokeStyle = tok("--muted"); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(X(0), Y(5), CUP * sc, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
      label(ctx, "cup", X(0), Y(5), tok("--muted"), 11, "center");
      ctx.fillStyle = tok("--mark"); ctx.fillRect(X(-0.5), Y(10.5), sc, sc);
      label(ctx, "block", X(0.8), Y(10), tok("--muted"), 11);
      dot(ctx, X(0), Y(0), 5, tok("--ink"));
      label(ctx, "gripper starts here", X(0.4), Y(0), tok("--muted"), 11);
      /* policy */
      const k = kind();
      let offs = [], note = "";
      if (k === "l2") { offs = [A * (1 - 2 * p)]; note = "predicts the mean offset, " + fmt(A * (1 - 2 * p), 2) + " cm at the cup"; }
      else if (k === "l1") {
        const m = p > 0.5 ? -A : p < 0.5 ? A : 0;
        offs = [m];
        note = p === 0.5 ? "50/50: every offset between the paths is a median; this one splits the difference" : "the median is the majority path";
      } else {
        const g = rng(5);
        for (let i = 0; i < 8; i++) offs.push((g.u() < p ? -1 : 1) * A * (0.95 + 0.1 * g.u()));
        note = "each run samples one path";
      }
      let hits = 0;
      offs.forEach((o) => {
        const pts = [];
        for (let s = 0; s <= 10.001; s += 0.2) pts.push([X(o * bump(s)), Y(s)]);
        const hit = Math.abs(o) < CUP + GRIP;
        if (hit) hits++;
        line(ctx, pts, hit ? tok("--signal") : tok("--mat"), k === "gen" ? 2 : 3.5);
      });
      const verdict = hits ? '<span class="bad">' + (offs.length > 1 ? hits + " of " + offs.length + " runs hit" : "hits") + " the cup</span>" : '<span class="ok">clears the cup</span>';
      out.innerHTML = "<span>" + note + "</span>" + verdict;
    }
    draw();
    return draw;
  });

  /* ---------- 3. KL between two Gaussians ---------- */
  sim("kl-sim", () => {
    const cv = $("kl-cv"), out = $("kl-out");
    const M = range("kl-mu", (x) => fmt(x / 10, 1), draw), Sg = range("kl-s", (x) => fmt(x / 10, 1), draw);
    function draw() {
      const { ctx, w, h } = fit(cv, 0.42, 240, 340);
      const mu = M.get() / 10, s = Sg.get() / 10;
      const peak = Math.max(0.42, 1 / (s * Math.sqrt(2 * Math.PI))) * 1.1;
      const box = { x: 44, y: 10, w: w - 56, h: h - 46 };
      const { X, Y } = axes(ctx, box, [-4, 4], [0, peak], { xt: [-4, -2, 0, 2, 4], yt: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].filter((v) => v <= peak), xl: "z", yl: "density" });
      const curve = (m, v) => { const pts = []; for (let i = 0; i <= 240; i++) { const z = -4 + (8 * i) / 240; pts.push([X(z), Y(gauss(z, m, v))]); } return pts; };
      const pr = curve(0, 1);
      ctx.fillStyle = tok("--rule"); ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(X(-4), Y(0)); pr.forEach((p) => ctx.lineTo(p[0], p[1])); ctx.lineTo(X(4), Y(0)); ctx.fill(); ctx.globalAlpha = 1;
      line(ctx, pr, tok("--muted"), 1.5);
      ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
      line(ctx, curve(mu, s * s), tok("--plot-b"), 2.5); ctx.restore();
      label(ctx, "prior N(0, 1)", X(-3.9), Y(0.36), tok("--muted"), 11);
      label(ctx, "encoder N(μ, σ²)", Math.min(X(mu) + 10, w - 130), box.y + 12, tok("--plot-b"), 11);
      const t1 = 0.5 * mu * mu, t2 = 0.5 * (s * s - 1 - Math.log(s * s));
      out.innerHTML = "<span>½μ² <b>" + fmt(t1, 3) + "</b></span><span>½(σ² − 1 − ln σ²) <b>" + fmt(t2, 3) + "</b></span><span>KL <b>" + fmt(t1 + t2, 3) + " nats</b></span><span>× kl_weight 10 = <b>" + fmt(10 * (t1 + t2), 2) + "</b> in ACT's loss</span>";
    }
    draw();
    return draw;
  });

  /* ---------- 4. diffusion on the two-mode action ---------- */
  const TT = 100;
  const ab = (() => {
    const f = (t) => Math.cos((((t / TT) + 0.008) / 1.008) * (Math.PI / 2)) ** 2;
    const out = [];
    for (let t = 0; t <= TT; t++) out.push(Math.max(f(t) / f(0), 1e-9));
    return out;
  })();
  const betas = ab.map((a, t) => (t === 0 ? 0 : Math.min(1 - a / ab[t - 1], 0.999)));
  /* exact posterior quantities for the mixture */
  function post(z, a, pl) {
    const pis = [pl, 1 - pl], sa = Math.sqrt(a);
    let wsum = 0, x0 = 0;
    const ws = MODES.map((m, k) => { const c = a * S * S + 1 - a; const wk = pis[k] * gauss(z, sa * m, c); wsum += wk; return [wk, c]; });
    MODES.forEach((m, k) => { const [wk, c] = ws[k]; x0 += (wk / wsum) * (m + ((sa * S * S) / c) * (z - sa * m)); });
    return x0;
  }
  sim("df-sim", () => {
    const cv = $("df-cv"), out = $("df-out"), cap = $("df-cap");
    let seed = 1, raf = 0, shown = 1;
    const mode = seg("df-mode", replay), P = range("df-p", (x) => x + "%", replay), K = range("df-k", String, () => { if (mode() === "ddim") replay(); });
    function paths() {
      const r = rng(seed), pl = P.get() / 100, n = 80, res = [];
      for (let i = 0; i < n; i++) {
        const pts = [];
        if (mode() === "fwd") {
          let z = (r.u() < pl ? MODES[0] : MODES[1]) + S * r.n();
          pts.push([0, z]);
          for (let t = 1; t <= TT; t++) { z = Math.sqrt(1 - betas[t]) * z + Math.sqrt(betas[t]) * r.n(); pts.push([t, z]); }
        } else if (mode() === "ddpm") {
          let z = r.n();
          pts.push([TT, z]);
          for (let t = TT; t >= 1; t--) {
            const x0 = post(z, ab[t], pl), a1 = ab[t - 1];
            const mean = ((Math.sqrt(a1) * betas[t]) / (1 - ab[t])) * x0 + ((Math.sqrt(1 - betas[t]) * (1 - a1)) / (1 - ab[t])) * z;
            const v = t > 1 ? ((1 - a1) / (1 - ab[t])) * betas[t] : 0;
            z = mean + Math.sqrt(v) * r.n();
            pts.push([t - 1, z]);
          }
        } else {
          const k = K.get();
          let z = r.n();
          pts.push([TT, z]);
          for (let j = 0; j < k; j++) {
            const t = Math.round(TT - (TT * j) / k), t2 = Math.round(TT - (TT * (j + 1)) / k);
            const x0 = post(z, ab[t], pl), eps = (z - Math.sqrt(ab[t]) * x0) / Math.sqrt(1 - ab[t]);
            z = Math.sqrt(ab[t2]) * x0 + Math.sqrt(1 - ab[t2]) * eps;
            pts.push([t2, z]);
          }
        }
        res.push(pts);
      }
      return res;
    }
    let cache = null;
    function replay() {
      cache = paths();
      if (raf) cancelAnimationFrame(raf);
      const t0 = performance.now();
      const tick = (now) => {
        shown = Math.min(1, (now - t0) / 1400);
        draw();
        raf = shown < 1 && visible(cv) ? requestAnimationFrame(tick) : 0;
        if (!raf) { shown = 1; draw(); }
      };
      raf = requestAnimationFrame(tick);
    }
    function draw() {
      if (!cache) cache = paths();
      const { ctx, w, h } = fit(cv, 0.5, 280, 400);
      const fwd = mode() === "fwd", histW = Math.min(110, w * 0.2);
      const box = { x: 44, y: 10, w: w - 60 - histW, h: h - 48 };
      const tx = (t) => (fwd ? t : TT - t);
      const { X, Y } = axes(ctx, box, [0, TT], [-4, 4], { xt: [0, 25, 50, 75, 100], yt: [-4, -2, 0, 2, 4], fx: (v) => "t=" + (fwd ? v : TT - v), xl: fwd ? "adding noise →" : "removing noise →", yl: "action" });
      ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
      const pl = P.get() / 100, finals = [];
      cache.forEach((pts) => {
        const upto = Math.max(1, Math.round(shown * (pts.length - 1)));
        const vis = pts.slice(0, upto + 1).map(([t, z]) => [X(tx(t)), Y(z)]);
        const end = pts[pts.length - 1][1];
        line(ctx, vis, fwd ? tok("--plot-c") : end < 0 ? tok("--plot-a") : tok("--plot-b"), 1, null);
        if (shown >= 1) finals.push(end);
      });
      ctx.restore();
      ctx.globalAlpha = 1;
      const hb = { x: box.x + box.w + 8, y: box.y, w: histW - 8, h: box.h };
      if (shown >= 1) drawMarginal(ctx, hb, Y, fwd ? null : pl, finals, tok("--plot-c"));
      if (shown >= 1 && fwd) {
        const pts = []; for (let i = 0; i <= 160; i++) { const z = -4 + (8 * i) / 160; pts.push([hb.x + (gauss(z, 0, 1) / gauss(0, 0, 1)) * hb.w * 0.9, Y(z)]); }
        line(ctx, pts, tok("--ink"), 1.5);
      }
      label(ctx, fwd ? "end vs N(0,1)" : "end vs data", hb.x, h - 8, tok("--muted"), 10);
      cap.textContent = fwd ? "80 real actions dissolving into noise over 100 steps (cosine schedule)" : mode() === "ddpm" ? "80 samples, each starting from noise, 100 DDPM steps" : "80 samples, deterministic DDIM with " + K.get() + " steps";
      if (shown < 1) return;
      const left = finals.filter((z) => z < -1).length, right = finals.filter((z) => z > 1).length, mid = finals.length - left - right;
      out.innerHTML = fwd
        ? "<span>at t = 100: mean <b>" + fmt(finals.reduce((s, z) => s + z, 0) / finals.length) + "</b>, ᾱ = <b>" + ab[TT].toExponential(0) + "</b>: nothing of the data is left</span>"
        : "<span>ended left <b>" + left + "</b></span><span>right <b>" + right + "</b></span><span>between the modes <b>" + mid + "</b></span><span>ᾱ at t = 50: <b>" + fmt(ab[50]) + "</b></span>";
    }
    $("df-new").addEventListener("click", () => { seed++; replay(); });
    replay();
    return () => { if (!raf) draw(); };
  });

  /* ---------- 5. flow matching ---------- */
  function vel(z, t, pl) {
    const pis = [pl, 1 - pl];
    let wsum = 0, v = 0;
    const parts = MODES.map((m, k) => {
      const varz = (1 - t) * (1 - t) + t * t * S * S;
      const wk = pis[k] * gauss(z, t * m, varz);
      wsum += wk;
      return [wk, m + ((t * S * S - (1 - t)) / varz) * (z - t * m)];
    });
    parts.forEach(([wk, u]) => { v += (wk / wsum) * u; });
    return v;
  }
  sim("fm-sim", () => {
    const cv = $("fm-cv"), out = $("fm-out"), pairs = $("fm-pairs");
    let seed = 4;
    const N = range("fm-n", String, draw), P = range("fm-p", (x) => x + "%", draw);
    pairs.addEventListener("change", draw);
    function draw() {
      const { ctx, w, h } = fit(cv, 0.5, 280, 400);
      const histW = Math.min(110, w * 0.2);
      const box = { x: 44, y: 10, w: w - 60 - histW, h: h - 48 };
      const { X, Y } = axes(ctx, box, [0, 1], [-4, 4], { xt: [0, 0.25, 0.5, 0.75, 1], yt: [-4, -2, 0, 2, 4], fx: (v) => "t=" + v, xl: "noise → data", yl: "action" });
      const pl = P.get() / 100, n = N.get(), r = rng(seed);
      ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
      /* the velocity field as short ticks */
      ctx.strokeStyle = tok("--grid"); ctx.lineWidth = 1.5;
      for (let i = 0; i <= 12; i++) {
        for (let j = 0; j <= 16; j++) {
          const t = Math.min(0.98, i / 12), z = -4 + j / 2, v = vel(z, t, pl), dt = 0.035;
          ctx.beginPath(); ctx.moveTo(X(t), Y(z)); ctx.lineTo(X(t + dt), Y(z + v * dt)); ctx.stroke();
        }
      }
      const finals = [];
      if (pairs.checked) {
        for (let i = 0; i < 40; i++) {
          const z0 = r.n(), z1 = (r.u() < pl ? MODES[0] : MODES[1]) + S * r.n();
          line(ctx, [[X(0), Y(z0)], [X(1), Y(z1)]], tok("--plot-c"), 1);
          finals.push(z1);
        }
      } else {
        for (let i = 0; i < 70; i++) {
          let z = r.n();
          const pts = [[X(0), Y(z)]];
          for (let k = 0; k < n; k++) { const t = k / n; z += (1 / n) * vel(z, t, pl); pts.push([X((k + 1) / n), Y(z)]); }
          line(ctx, pts, z < 0 ? tok("--plot-a") : tok("--plot-b"), 1);
          finals.push(z);
        }
      }
      ctx.restore();
      const hb = { x: box.x + box.w + 8, y: box.y, w: histW - 8, h: box.h };
      drawMarginal(ctx, hb, Y, pl, finals, tok("--plot-c"));
      label(ctx, "end vs data", hb.x, h - 8, tok("--muted"), 10);
      const on = finals.filter((z) => Math.min(Math.abs(z - MODES[0]), Math.abs(z - MODES[1])) < 3 * S).length;
      const mean = finals.reduce((s, z) => s + z, 0) / finals.length;
      out.innerHTML = pairs.checked
        ? "<span>40 training pairs: straight lines that cross. The network learns their average direction at each point</span>"
        : "<span>landed on a mode <b>" + Math.round((100 * on) / finals.length) + "%</b></span><span>sample mean <b>" + fmt(mean) + "</b></span><span>network calls <b>" + n + "</b></span>";
    }
    $("fm-new").addEventListener("click", () => { seed++; draw(); });
    draw();
    return draw;
  });

  /* ---------- 6. temporal ensembling ---------- */
  sim("te-sim", () => {
    const cv = $("te-cv"), out = $("te-out");
    const F = 180;
    const mode = seg("te-mode", draw), K = range("te-k", String, draw), M = range("te-m", (x) => fmt(x / 100, 2), draw);
    const goal = (t) => 20 * Math.sin((2 * Math.PI * t) / 120) + 8 * Math.sin((2 * Math.PI * t) / 47);
    const r = rng(21), off = [], drift = [];
    for (let s = 0; s < F; s++) { off.push(2 * r.n()); drift.push(3 * r.n()); }
    const pred = (s, t) => goal(t) + off[s] + (drift[s] * (t - s)) / 30;
    function draw() {
      const { ctx, w, h } = fit(cv, 0.42, 250, 350);
      const box = { x: 44, y: 10, w: w - 56, h: h - 46 };
      const { X, Y } = axes(ctx, box, [0, F], [-40, 40], { xt: [0, 30, 60, 90, 120, 150, 180], yt: [-40, -20, 0, 20, 40], fx: (t) => t / 30 + " s", yl: "joint (°)" });
      const k = K.get(), m = M.get() / 100, ens = mode() === "ens";
      ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
      const starts = [];
      if (ens) for (let s = 0; s < F; s += 6) starts.push(s);
      else for (let s = 0; s < F; s += k) starts.push(s);
      starts.forEach((s) => {
        const pts = [];
        for (let t = s; t < Math.min(F, s + k); t++) pts.push([X(t), Y(pred(s, t))]);
        ctx.globalAlpha = ens ? 0.35 : 0.6;
        line(ctx, pts, tok("--plot-c"), 1);
        ctx.globalAlpha = 1;
      });
      line(ctx, Array.from({ length: F }, (_, t) => [X(t), Y(goal(t))]), tok("--muted"), 1.5, [5, 4]);
      const exec = [];
      for (let t = 0; t < F; t++) {
        if (!ens) { exec.push(pred(t - (t % k), t)); continue; }
        let sw = 0, sv = 0;
        const first = Math.max(0, t - k + 1);
        for (let s = first; s <= t; s++) { const wgt = Math.exp(-m * (s - first)); sw += wgt; sv += wgt * pred(s, t); }
        exec.push(sv / sw);
      }
      line(ctx, exec.map((v, t) => [X(t), Y(v)]), tok("--signal"), 2.5);
      ctx.restore();
      let jump = 0, err = 0;
      for (let t = 1; t < F; t++) jump = Math.max(jump, Math.abs(exec[t] - exec[t - 1]) - Math.abs(goal(t) - goal(t - 1)));
      for (let t = 0; t < F; t++) err += (exec[t] - goal(t)) ** 2;
      out.innerHTML = "<span>biggest jump between frames <b>" + fmt(Math.max(0, jump), 1) + "°</b></span><span>RMS error vs the dashed target <b>" + fmt(Math.sqrt(err / F), 1) + "°</b></span><span>forward passes per second <b>" + (ens ? 30 : fmt(30 / k, 1)) + "</b></span>";
    }
    draw();
    return draw;
  });

  /* ---------- 7. Diffusion Policy windows ---------- */
  sim("dpw-sim", () => {
    const cv = $("dpw-cv"), out = $("dpw-out");
    const O = range("dpw-obs", String, draw), H = range("dpw-h", String, draw), Na = range("dpw-n", String, draw);
    const St = range("dpw-steps", String, draw), Ms = range("dpw-ms", (x) => x + " ms", draw);
    function draw() {
      const { ctx, w, h } = fit(cv, 0.26, 170, 230);
      const no = O.get(), hz = H.get(), na = Na.get();
      const lo = -no - 2, hi = Math.max(hz - no + 4, na + 4);
      const x0 = 96, cw = (w - x0 - 12) / (hi - lo), X = (f) => x0 + (f - lo) * cw;
      const rows = [["sees", tok("--plot-a"), -no + 1, 0], ["denoises", tok("--plot-c"), -no + 1, -no + hz], ["executes", tok("--signal"), 0, na - 1]];
      rows.forEach(([name, col, a, b], i) => {
        const y = 18 + i * 34;
        label(ctx, name, 8, y + 9, tok("--muted"), 12);
        for (let f = a; f <= b; f++) {
          ctx.fillStyle = col; ctx.globalAlpha = name === "denoises" && f >= 0 && f < na ? 0.95 : name === "denoises" ? 0.45 : 0.95;
          ctx.fillRect(X(f) + 0.5, y, Math.max(1, cw - 1), 18);
        }
        ctx.globalAlpha = 1;
      });
      ctx.strokeStyle = tok("--ink"); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X(0), 10); ctx.lineTo(X(0), 112); ctx.stroke();
      label(ctx, "now", X(0) + 3, 122, tok("--ink"), 11);
      label(ctx, "1 cell = 1 frame = 33 ms", w - 12, h - 10, tok("--muted"), 11, "right");
      const plan = St.get() * Ms.get(), buys = na * (1000 / 30);
      const over = na > hz - no + 1;
      out.innerHTML = (over ? '<span class="bad">n_action_steps runs past the predicted horizon</span>' : "") + "<span>one plan <b>" + fmt(plan, 0) + " ms</b></span><span>buys <b>" + fmt(buys, 0) + " ms</b> of motion</span><span>run synchronously, the arm is idle <b>" + fmt((100 * plan) / (plan + buys), 0) + "%</b> of the time</span>";
    }
    draw();
    return draw;
  });

  /* ---------- 8. async inference queue ---------- */
  sim("aq-sim", () => {
    const cv = $("aq-cv"), out = $("aq-out");
    const G = range("aq-g", (x) => fmt(x / 100, 2), draw), Lt = range("aq-l", (x) => x + " ms", draw);
    const Hh = range("aq-h", String, draw), J = range("aq-j", (x) => "±" + x + "%", draw);
    const DT = 1000 / 30, TICKS = 300;
    function run() {
      const g = G.get() / 100, H = Hh.get(), lat = Lt.get(), jit = J.get() / 100, r = rng(9);
      let q = H, pending = null, sent = 0, idle = 0;
      const qs = [], idles = [], sends = [];
      for (let t = 0; t < TICKS; t++) {
        if (pending && t >= pending.arrive) { q = Math.max(0, H - pending.moved); pending = null; }
        if (!pending && (q === 0 || q / H < g)) {
          const l = Math.max(DT, lat * (1 + jit * r.n()));
          pending = { arrive: t + Math.ceil(l / DT), moved: 0 };
          sent++; sends.push(t);
        }
        if (q > 0) { q--; if (pending) pending.moved++; idles.push(false); } else { idle++; idles.push(true); }
        qs.push(q);
      }
      return { qs, idles, sends, idle, sent, H };
    }
    function draw() {
      const { ctx, w, h } = fit(cv, 0.4, 240, 340);
      const res = run();
      const box = { x: 44, y: 10, w: w - 56, h: h - 48 };
      const { X, Y } = axes(ctx, box, [0, TICKS], [0, res.H], { xt: [0, 60, 120, 180, 240, 300], yt: [0, Math.round(res.H / 2), res.H], fx: (t) => t / 30 + " s", xl: "time", yl: "actions queued" });
      ctx.fillStyle = tok("--signal"); ctx.globalAlpha = 0.18;
      res.idles.forEach((b, t) => { if (b) ctx.fillRect(X(t), box.y, X(t + 1) - X(t) + 0.5, box.h); });
      ctx.globalAlpha = 1;
      const g = G.get() / 100;
      if (g > 0) { line(ctx, [[X(0), Y(g * res.H)], [X(TICKS), Y(g * res.H)]], tok("--mark"), 1.5, [5, 4]); label(ctx, "g·H", X(TICKS) - 4, Y(g * res.H) - 8, tok("--mark"), 11, "right"); }
      line(ctx, res.qs.map((q, t) => [X(t), Y(q)]), tok("--mat"), 2);
      ctx.strokeStyle = tok("--ink"); ctx.lineWidth = 1;
      res.sends.forEach((t) => { ctx.beginPath(); ctx.moveTo(X(t), box.y + box.h); ctx.lineTo(X(t), box.y + box.h - 6); ctx.stroke(); });
      const gmin = Lt.get() / DT / res.H;
      out.innerHTML = "<span>arm idle <b>" + fmt((100 * res.idle) / TICKS, 0) + "%</b></span><span>observations sent <b>" + res.sent + "</b> in 10 s</span><span>minimum g = (" + Lt.get() + "/33)/" + res.H + " = <b>" + fmt(gmin) + "</b></span>";
    }
    draw();
    return draw;
  });

  /* ---------- quiz ---------- */
  quiz($("u4-quiz"), [
    {
      q: "You record 50 episodes of 20 s at 30 fps. How many \\((o_t, a_t)\\) pairs is that?",
      opts: ["1,000", "3,000", "30,000", "50"],
      ok: 2,
      why: "\\(50 \\times 20 \\times 30 = 30{,}000\\). Lots of rows, but far fewer independent samples than that.",
    },
    {
      q: "Why split validation data by episode rather than by frame?",
      opts: ["Episodes have different lengths", "Neighbouring frames are almost identical, so a frame split leaks near-copies of training rows into validation", "LeRobot can't load single frames", "Frames are stored as video"],
      ok: 1,
      why: "Consecutive frames differ by a fraction of a degree. Validation loss on a frame split measures memory, not generalisation.",
    },
    {
      q: "Demos stay exactly on the line, and the policy has a bias of \\(\\varepsilon\\) per step. Over an episode of \\(T\\) steps, the summed error grows like",
      opts: ["\\(\\varepsilon\\)", "\\(\\varepsilon T\\)", "\\(\\varepsilon T^2\\)", "\\(\\varepsilon\\sqrt{T}\\)"],
      ok: 2,
      why: "Nothing in the data pulls it back, so the drift at step \\(t\\) is \\(\\varepsilon t\\), and the sum is about \\(\\tfrac12\\varepsilon T^2\\). Recovery demos are what break this.",
      miss: { 1: "That's the drift at the last step. The question asks for the sum over all steps." },
    },
    {
      q: "Half the demos pass the cup on the left, half on the right. Where does a squared-error policy go?",
      opts: ["Left", "Right", "Straight through the cup", "It refuses to move"],
      ok: 2,
      why: "Squared error is minimised by the mean, and the mean of ±2.4 cm is 0.",
    },
    {
      q: "ACT's encoder outputs \\(\\mu = 2\\), \\(\\sigma = 1\\) for one latent dimension. What's the KL to \\(\\mathcal{N}(0, 1)\\) for that dimension?",
      opts: ["0", "1", "2", "4"],
      ok: 2,
      why: "\\(\\tfrac12\\mu^2 + \\tfrac12(\\sigma^2 - 1 - \\ln\\sigma^2) = 2 + 0 = 2\\) nats. With kl_weight 10 it adds 20 to the loss.",
    },
    {
      q: "In diffusion training, what is the network asked to predict?",
      opts: ["The clean action directly", "The noise that was added", "The time step", "The next observation"],
      ok: 1,
      why: "The loss compares \\(\\epsilon\\) with \\(\\epsilon_\\theta(z_t, t)\\). Knowing the noise and the noisy sample gives you the clean one.",
    },
    {
      q: "Flow matching with a single Euler step. Where do all samples land?",
      opts: ["Spread across both modes", "On the mean of the data", "On the left mode", "Where they started"],
      ok: 1,
      why: "At \\(t = 0\\) the best velocity is \\(\\mathbb{E}[z_1] - z_0\\), and one full step adds exactly that. It's the regression-to-the-mean failure again.",
    },
    {
      q: "Which input does ACT's encoder not see?",
      opts: ["Joint positions", "The demo's action chunk", "Camera images", "A learned [CLS] token"],
      ok: 2,
      why: "The encoder only needs to describe the style of this demo. Images go to the decoder, and the encoder is dropped at test time with \\(z = 0\\).",
    },
    {
      q: "Temporal ensembling with \\(m = 0.01\\), \\(w_i = e^{-m i}\\), \\(i = 0\\) the oldest. Which prediction for the current step weighs most?",
      opts: ["The newest", "The oldest", "All equal", "The one from exactly half a chunk ago"],
      ok: 1,
      why: "\\(w_0 = 1\\) for the oldest, falling to \\(e^{-0.99} = 0.37\\) for the newest of 100. Positive \\(m\\) favours older predictions; \\(m = 0\\) is a plain average.",
    },
    {
      q: "Async inference: the server takes 300 ms, the robot runs at 30 fps, chunks are 50 actions. What's the smallest \\(g\\) that never runs the queue dry?",
      opts: ["0.06", "0.18", "0.50", "0.90"],
      ok: 1,
      why: "300 ms is 9 ticks of 33 ms, and \\(9 / 50 = 0.18\\). In practice add a margin for jitter.",
    },
  ]);
})();
