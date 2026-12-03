/* Unit 5: generalist policies and VLAs. */
(function () {
  "use strict";
  const { $, tok, fit, font, fmt, range, seg, sim, quiz, hex, dot, label, drag, axes, line } = window.Course;

  /* ---------- 1. dataset scale ---------- */
  sim("sc-sim", () => {
    const cv = $("sc-cv"), out = $("sc-out");
    const DATA = [
      { n: "your demos", v: 50, s: "", d: "one task, one arm, the ACT dataset you'll record", c: "--mark" },
      { n: "SmolVLA", v: 2e4, s: "+", d: "20k+ trajectories from 450+ LeRobot community datasets", c: "--plot-b" },
      { n: "BC-Z", v: 2.5e4, s: "+", d: "25k+ demonstrations, a latent-variable policy", c: "--plot-c" },
      { n: "DROID", v: 7.5e4, s: "+", d: "75k+ demonstrations collected in the wild", c: "--plot-c" },
      { n: "RT-1", v: 1.3e5, s: "", d: "up to 130k trajectories from 13 robots over 17 months", c: "--plot-c" },
      { n: "OpenVLA", v: 9.7e5, s: "+", d: "970k+ Open X-Embodiment trajectories, Llama 2 7B backbone", c: "--plot-c" },
      { n: "Open X-Emb.", v: 1.4e6, s: "~", d: "about 1.4M trajectories pooled from 60 datasets, 22 embodiments, 21 institutions", c: "--plot-c" },
      { n: "π0", v: 1e7, s: "+", d: "10M+ trajectories, about 9.1% of them from open datasets", c: "--plot-a" },
    ];
    let pick = 0, rows = null;
    const S = range("sc-s", (v) => v + " s", draw);
    const short = (v) => (v >= 1e6 ? fmt(v / 1e6, v % 1e6 ? 1 : 0) + "M" : v >= 1e3 ? fmt(v / 1e3, 0) + "k" : String(v));
    function dur(sec) {
      const h = sec / 3600;
      if (h < 1) return fmt(sec / 60, 0) + " min";
      if (h < 48) return fmt(h, 1) + " h";
      if (h < 24 * 365) return fmt(h / 24, 0) + " days";
      return fmt(h / 24 / 365, 1) + " years";
    }
    function draw() {
      const { ctx, w, h } = fit(cv, 0.52, 290, 380);
      const narrow = w < 520, L = narrow ? 86 : 120, R = narrow ? 70 : 96;
      const box = { x: L, y: 24, w: w - L - R, h: h - 56 };
      const lo = 1, hi = 8, X = (v) => box.x + ((Math.log10(v) - lo) / (hi - lo)) * box.w;
      ctx.strokeStyle = tok("--grid"); ctx.lineWidth = 1; ctx.beginPath();
      for (let e = lo; e <= hi; e++) { ctx.moveTo(X(10 ** e), box.y); ctx.lineTo(X(10 ** e), box.y + box.h); }
      ctx.stroke();
      font(ctx, 10, true); ctx.fillStyle = tok("--muted"); ctx.textAlign = "center";
      for (let e = lo; e <= hi; e++) ctx.fillText(e < 3 ? String(10 ** e) : e < 6 ? 10 ** (e - 3) + "k" : 10 ** (e - 6) + "M", X(10 ** e), box.y + box.h + 14);
      ctx.fillText("trajectories (log scale)", box.x + box.w / 2, box.y + box.h + 28);
      label(ctx, "your time", w - 6, 10, tok("--muted"), 10, "right");
      const rh = box.h / DATA.length, sec = S.get();
      rows = { y0: box.y, rh };
      DATA.forEach((d, i) => {
        const y = box.y + i * rh, bh = Math.min(22, rh - 8), cy = y + rh / 2, on = i === pick;
        if (on) { ctx.fillStyle = tok("--mat-soft"); ctx.fillRect(0, y + 1, w, rh - 2); }
        ctx.fillStyle = tok(d.c); ctx.fillRect(box.x, cy - bh / 2, X(d.v) - box.x, bh);
        label(ctx, d.n, L - 8, cy, tok("--ink"), narrow ? 10 : 12, "right");
        label(ctx, (d.s === "~" ? "~" : "") + short(d.v) + (d.s === "+" ? "+" : ""), Math.min(X(d.v) + 6, box.x + box.w - 34), cy, tok("--ink"), 10);
        label(ctx, dur(d.v * sec), w - 6, cy, on ? tok("--ink") : tok("--muted"), narrow ? 10 : 11, "right");
      });
      const d = DATA[pick], ratio = d.v / 50;
      out.innerHTML = "<span><b>" + d.n + "</b> " + d.d + "</span>" + (pick ? "<span>" + (ratio >= 1000 ? fmt(ratio / 1000, 0) + ",000" : fmt(ratio, 0)) + " times your dataset</span>" : "") + "<span>recording it yourself, nonstop <b>" + dur(d.v * sec) + "</b></span>";
    }
    drag(cv, (x, y, first) => {
      if (!first || !rows) return;
      const i = Math.floor((y - rows.y0) / rows.rh);
      if (i >= 0 && i < DATA.length && i !== pick) { pick = i; draw(); }
    });
    draw();
    return draw;
  });

  /* ---------- 2. action tokens ---------- */
  sim("tk-sim", () => {
    const cv = $("tk-cv"), out = $("tk-out");
    const RANGE = 195, LO = -97.5, REACH_MM = 300;
    const B = range("tk-b", (v) => v + " (" + 2 ** v + " bins)", draw), Hc = range("tk-h", (v) => String(v), draw);
    const traj = (t) => 38 * Math.sin(2 * Math.PI * 0.35 * t - 0.6) + 14 * Math.sin(2 * Math.PI * 0.9 * t + 1.1) + 6;
    function quant(v, n) {
      const wdt = RANGE / n, k = Math.min(n - 1, Math.max(0, Math.floor((v - LO) / wdt)));
      return LO + (k + 0.5) * wdt;
    }
    function draw() {
      const { ctx, w, h } = fit(cv, 0.42, 240, 330);
      const bits = B.get(), n = 2 ** bits, H = Hc.get();
      const box = { x: 46, y: 10, w: w - 58, h: h - 46 };
      const { X, Y } = axes(ctx, box, [0, 2], [-70, 70], { xt: [0, 0.5, 1, 1.5, 2], yt: [-60, -30, 0, 30, 60], fx: (t) => t + " s", fy: (v) => v + "°", xl: "time", yl: "shoulder pan" });
      if (n <= 64) {
        ctx.strokeStyle = tok("--grid"); ctx.setLineDash([2, 3]); ctx.beginPath();
        for (let k = 0; k <= n; k++) { const e = LO + (k * RANGE) / n; if (e > -70 && e < 70) { ctx.moveTo(box.x, Y(e)); ctx.lineTo(box.x + box.w, Y(e)); } }
        ctx.stroke(); ctx.setLineDash([]);
      }
      const tr = [], qt = [];
      let maxErr = 0;
      for (let i = 0; i <= 400; i++) {
        const t = (2 * i) / 400, v = traj(t), q = quant(v, n);
        maxErr = Math.max(maxErr, Math.abs(v - q));
        tr.push([X(t), Y(v)]); qt.push([X(t), Y(q)]);
      }
      line(ctx, tr, tok("--muted"), 1.5, [5, 4]);
      line(ctx, qt, tok("--plot-b"), 2.5);
      label(ctx, "true (dashed)", box.x + 8, box.y + 12, tok("--muted"), 11);
      label(ctx, "as tokens", box.x + 8, box.y + 28, tok("--plot-b"), 11);
      const mm = REACH_MM * maxErr * Math.PI / 180;
      out.innerHTML = "<span>bin width <b>" + fmt(RANGE / n, RANGE / n < 2 ? 2 : 1) + "°</b></span><span>worst error here <b>" + fmt(maxErr, 2) + "°</b> = <b>" + fmt(mm, 1) + " mm</b> at 30 cm</span>" +
        "<span>sequential passes per chunk: tokens <b>" + 6 * H + "</b>, flow matching <b>10</b></span>";
    }
    draw();
    return draw;
  });

  /* ---------- 3. token strip ---------- */
  sim("vl-sim", () => {
    const strip = $("vl-strip"), out = $("vl-out");
    const INFO = {
      img: "image token: one patch of a camera frame after the vision encoder",
      txt: "text token: a word or word-piece of the prompt",
      state: "state token: the six joint angles, projected to one vector",
      act: "action token: one step of the noisy action chunk, refined over 10 flow-matching passes",
      out: "output token: the VLM writes these one at a time, each needing its own pass",
    };
    const SEQ = {
      vlm: [["img", 10, "img"], ["gap"], ["txt", 0, "What", "colour", "is", "the", "block?"], ["gap"], ["out", 0, "red", "<end>"]],
      vla: [["img", 6, "front"], ["img", 6, "wrist"], ["gap"], ["txt", 0, "put", "the", "block", "in", "the", "bin"], ["gap"], ["state", 0, "q"], ["gap"], ["act", 0, "a1", "a2", "a3", "a4", "a5", "…", "a50"]],
    };
    const SUM = {
      vlm: "reads the image and the question, then writes the answer one token at a time",
      vla: "reads two cameras, the instruction and the joint state, then produces a whole 50-step chunk in 10 passes of the action expert",
    };
    let kind = "vlm";
    const get = seg("vl-kind", (v) => { kind = v; draw(); });
    kind = get();
    function draw() {
      strip.innerHTML = "";
      SEQ[kind].forEach((g) => {
        if (g[0] === "gap") { const s = document.createElement("span"); s.className = "gap"; strip.appendChild(s); return; }
        const words = g[1] ? Array.from({ length: g[1] }, (_, i) => g[2] + " " + (i + 1)) : g.slice(2);
        words.forEach((wd) => {
          const b = document.createElement("button");
          b.type = "button"; b.className = "tk"; b.dataset.k = g[0];
          b.textContent = g[1] ? (wd.startsWith("img") ? "▦" : wd.split(" ")[0][0] + wd.split(" ")[1]) : wd;
          b.title = INFO[g[0]];
          const show = () => { strip.querySelectorAll(".tk.on").forEach((x) => x.classList.remove("on")); b.classList.add("on"); out.innerHTML = "<span><b>" + b.textContent + "</b> " + INFO[g[0]] + "</span>"; };
          b.addEventListener("mouseenter", show); b.addEventListener("focus", show); b.addEventListener("click", show);
          strip.appendChild(b);
        });
      });
      out.innerHTML = "<span>" + (kind === "vlm" ? "The VLM " : "The VLA ") + SUM[kind] + "</span>";
    }
    draw();
    return () => {};
  });

  /* ---------- 4. pi0 attention mask ---------- */
  sim("pm-sim", () => {
    const cv = $("pm-cv"), out = $("pm-out");
    const TOK = [].concat(
      Array.from({ length: 5 }, (_, i) => ({ b: 0, n: "img" + (i + 1) })),
      ["put", "block", "bin"].map((n) => ({ b: 0, n })),
      [{ b: 1, n: "state" }],
      Array.from({ length: 5 }, (_, i) => ({ b: 2, n: "a" + (i + 1) })),
    );
    const N = TOK.length, COL = ["--plot-c", "--mark", "--plot-b"], BN = ["prefix", "state", "actions"];
    const sees = (r, c) => TOK[c].b <= TOK[r].b;
    let row = N - 2, geo = null;
    function draw() {
      const { ctx, w, h } = fit(cv, 0.7, 300, 470);
      const lab = w < 480 ? 46 : 58, cs = Math.min((w - lab - 16) / N, (h - lab - 10) / N, 30);
      const ox = lab + (w - lab - 16 - cs * N) / 2, oy = lab;
      geo = { ox, oy, cs };
      const fs = cs < 22 ? 9 : 10;
      TOK.forEach((t, i) => {
        ctx.fillStyle = tok(COL[t.b]);
        ctx.fillRect(ox + i * cs + 1, oy - 8, cs - 2, 5);
        ctx.fillRect(ox - 8, oy + i * cs + 1, 5, cs - 2);
        label(ctx, t.n, ox - 11, oy + i * cs + cs / 2, i === row ? tok("--ink") : tok("--muted"), fs, "right");
        ctx.save(); ctx.translate(ox + i * cs + cs / 2, oy - 12); ctx.rotate(-Math.PI / 2);
        label(ctx, t.n, 0, 0, tok("--muted"), fs, "left"); ctx.restore();
      });
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const on = sees(r, c), x = ox + c * cs, y = oy + r * cs;
        if (on) {
          ctx.fillStyle = tok(COL[TOK[c].b]); ctx.globalAlpha = r === row ? 1 : 0.35;
          ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2); ctx.globalAlpha = 1;
        } else {
          ctx.strokeStyle = tok("--grid"); ctx.lineWidth = 1; ctx.strokeRect(x + 1.5, y + 1.5, cs - 3, cs - 3);
        }
      }
      ctx.strokeStyle = tok("--ink"); ctx.lineWidth = 2; ctx.strokeRect(ox, oy + row * cs, cs * N, cs);
      [8, 9].forEach((k) => { ctx.strokeStyle = tok("--rule"); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(ox + k * cs, oy - 2); ctx.lineTo(ox + k * cs, oy + N * cs); ctx.moveTo(ox - 2, oy + k * cs); ctx.lineTo(ox + N * cs, oy + k * cs); ctx.stroke(); });
      const t = TOK[row], n = TOK.filter((_, c) => sees(row, c)).length;
      const why = [
        "It sees the prefix only, so it never changes between denoising steps. Computed once per chunk, then cached.",
        "It sees the prefix and itself. Rerun with the actions each step: one token, cheap.",
        "It sees everything: the scene, the instruction, the state and every other action in the chunk. Rerun on each of the 10 steps.",
      ][t.b];
      out.innerHTML = "<span><b>" + t.n + "</b> (" + BN[t.b] + ") attends to <b>" + n + " of " + N + "</b> tokens</span><span>" + why + "</span>";
    }
    drag(cv, (x, y, first) => {
      if (!first || !geo) return;
      const r = Math.floor((y - geo.oy) / geo.cs);
      if (r >= 0 && r < N && r !== row) { row = r; draw(); }
    });
    draw();
    return draw;
  });

  /* ---------- 5. pixel shuffle ---------- */
  sim("ps-sim", () => {
    const cv = $("ps-cv"), out = $("ps-out");
    const G = 32, TXT = 48;
    let r = 4;
    const getR = seg("ps-r", (v) => { r = Number(v); draw(); });
    r = Number(getR());
    const C = range("ps-c", (v) => String(v), draw);
    /* a toy camera frame: table, a bin and a block, as one colour per patch */
    function patch(i, j, P) {
      const x = (j + 0.5) / G, y = (i + 0.5) / G;
      if (x > 0.62 && x < 0.9 && y > 0.18 && y < 0.5) return P.bin;
      if (Math.hypot(x - 0.3, y - 0.62) < 0.09) return P.block;
      if (y < 0.12) return P.wall;
      const t = 0.7 + 0.3 * y;
      return P.table.map((v, k) => v * t + P.tint[k] * (1 - t));
    }
    const rgb = (a) => "rgb(" + a.map((v) => Math.round(v)).join(",") + ")";
    function draw() {
      const { ctx, w, h } = fit(cv, 0.45, 220, 330);
      const gap = Math.max(36, w * 0.07), side = Math.min(h - 30, (w - gap - 16) / 2);
      const x0 = (w - 2 * side - gap) / 2, y0 = 6, cs = side / G, cells = [];
      const P = { bin: hex(tok("--ink")), block: hex(tok("--plot-a")), wall: hex(tok("--rule")), table: hex(tok("--surface")), tint: hex(tok("--mat")) };
      for (let i = 0; i < G; i++) { cells.push([]); for (let j = 0; j < G; j++) cells[i].push(patch(i, j, P)); }
      for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) { ctx.fillStyle = rgb(cells[i][j]); ctx.fillRect(x0 + j * cs, y0 + i * cs, cs + 0.5, cs + 0.5); }
      ctx.strokeStyle = tok("--paper"); ctx.lineWidth = r === 1 ? 0.5 : 1.5; ctx.beginPath();
      for (let k = 0; k <= G; k += r) { ctx.moveTo(x0 + k * cs, y0); ctx.lineTo(x0 + k * cs, y0 + side); ctx.moveTo(x0, y0 + k * cs); ctx.lineTo(x0 + side, y0 + k * cs); }
      ctx.stroke();
      label(ctx, "1,024 patches", x0 + side / 2, y0 + side + 14, tok("--muted"), 11, "center");
      const ax = x0 + side + 8, bx = x0 + side + gap - 8;
      window.Course.arrow(ctx, ax, y0 + side / 2, bx, y0 + side / 2, tok("--muted"), 2);
      const g = G / r, ts = side / g, x1 = x0 + side + gap;
      for (let i = 0; i < g; i++) for (let j = 0; j < g; j++) {
        const acc = [0, 0, 0];
        for (let a = 0; a < r; a++) for (let b = 0; b < r; b++) cells[i * r + a][j * r + b].forEach((v, k) => { acc[k] += v / (r * r); });
        ctx.fillStyle = rgb(acc); ctx.fillRect(x1 + j * ts + 1, y0 + i * ts + 1, ts - 2, ts - 2);
      }
      label(ctx, g * g + " tokens, " + r * r + "× the channels each", x1 + side / 2, y0 + side + 14, tok("--muted"), 11, "center");
      const cams = C.get(), per = g * g, total = cams * per + TXT + 1, base = cams * G * G + TXT + 1;
      out.innerHTML = "<span>tokens per frame <b>" + per + "</b></span><span>sequence: " + cams + " × " + per + " + " + TXT + " text + 1 state = <b>" + total.toLocaleString("en-GB") + "</b></span><span>attention cost vs r = 1 <b>1/" + fmt((base / total) ** 2, 0) + "</b></span>";
    }
    draw();
    return draw;
  });

  /* ---------- quiz ---------- */
  quiz($("u5-quiz"), [
    {
      q: "Your shoulder pan covers 195°. With 256 bins per joint, how wide is one bin?",
      opts: ["0.38°", "0.76°", "1.5°", "7.6°"],
      ok: 1,
      why: "\\(195/256 = 0.76^\\circ\\). The worst rounding error is half that, 0.38°, about 2 mm at the gripper.",
      miss: { 0: "That's the worst-case error, half a bin." },
    },
    {
      q: "A model that writes actions as tokens, one per joint per step, outputs a 50-step chunk for six joints. How many sequential forward passes?",
      opts: ["1", "10", "50", "300"],
      ok: 3,
      why: "\\(6 \\times 50 = 300\\), one token at a time. π0 and SmolVLA produce the whole chunk in about 10 flow-matching passes.",
    },
    {
      q: "Roughly what share of π0's 10M+ training trajectories comes from open datasets?",
      opts: ["About 9%", "About 50%", "About 90%", "All of it"],
      ok: 0,
      why: "About 9.1%, from Open X-Embodiment and DROID. The rest is Physical Intelligence's own data.",
    },
    {
      q: "In π0's attention mask, which tokens can an action token attend to?",
      opts: ["Only earlier action tokens", "Only the image tokens", "The prefix, the state and all the action tokens", "Only the state"],
      ok: 2,
      why: "The actions block's row is all ones. That's how every step of the chunk is planned with the full scene and the rest of the chunk in view.",
    },
    {
      q: "Why can π0 compute the image and instruction tokens once per chunk instead of once per denoising step?",
      opts: ["They're small", "The prefix doesn't attend to the state or actions, the only tokens that change between steps", "The action expert ignores them", "The images are the same in every episode"],
      ok: 1,
      why: "Nothing the prefix reads changes during denoising, so its keys and values are cached and reused for all 10 steps.",
    },
    {
      q: "Along \\(\\tau a + (1-\\tau)\\epsilon\\) with \\(a = 20^\\circ\\), \\(\\epsilon = -10^\\circ\\): you're at \\(\\tau = 0.5\\). Where does one Euler step of 0.1 with the correct velocity take you?",
      opts: ["2°", "5°", "8°", "20°"],
      ok: 2,
      why: "At \\(\\tau = 0.5\\) you're at 5°. The velocity is \\(a - \\epsilon = 30^\\circ\\), so 0.1 of it adds 3°: 8°.",
      miss: { 0: "That uses \\(\\epsilon - a\\), the sign the tutorial writes. It walks away from the target." },
    },
    {
      q: "A 512 × 512 frame is cut into 16 × 16 patches, then pixel-shuffled with \\(r = 4\\). How many tokens per frame?",
      opts: ["1,024", "256", "64", "16"],
      ok: 2,
      why: "\\((512/16)^2 = 1{,}024\\) patches, and each 4 × 4 group becomes one token: \\(1{,}024/16 = 64\\).",
    },
    {
      q: "What does knowledge insulation do?",
      opts: ["Freezes the action expert", "Stops the flow-matching gradients from updating the VLM, so it keeps what it learned from web data", "Hides the instruction from the actions", "Trains on simulated data only"],
      ok: 1,
      why: "Driess et al. (2025) found that letting the action loss reach the VLM degrades it. Blocking those gradients works better.",
    },
    {
      q: "Pooling datasets from many robots sometimes makes a policy worse on each robot. The tutorial calls this",
      opts: ["Covariate shift", "Mode collapse", "Negative transfer", "Over-regularisation"],
      ok: 2,
      why: "Different cameras, rates and action spaces can pull the model in conflicting directions. Careful mixing and standardisation (as SmolVLA does with camera names) reduce it.",
    },
  ]);
})();
