/* Unit 3: reinforcement learning. */
(function () {
  "use strict";
  const { $, tok, fit, fmt, range, seg, sim, quiz, hex, dot, label, drag, axes, line } = window.Course;

  /* ---------- 2. discounting ---------- */
  sim("gm-sim", () => {
    const cv = $("gm-cv"), out = $("gm-out");
    const gam = (v) => 1 - Math.pow(10, -v / 40);
    const G = range("gm-g", (v) => fmt(gam(v), 3), draw), K = range("gm-k", (v) => v + " (" + fmt(v / 30, 1) + " s)", draw);
    const C = range("gm-c", (v) => fmt(v / 1000, 3), draw);
    function ret(g, k, c) { return Math.pow(g, k) - (c * (1 - Math.pow(g, k))) / (1 - g); }
    function draw() {
      const { ctx, w, h } = fit(cv, 0.4, 240, 330);
      const g = gam(G.get()), k = K.get(), c = C.get() / 1000;
      const box = { x: 44, y: 10, w: w - 56, h: h - 48 };
      const { X, Y } = axes(ctx, box, [0, 600], [0, 1], { xt: [0, 150, 300, 450, 600], yt: [0, 0.5, 1], fx: (t) => t / 30 + " s", xl: "step in the episode", yl: "weight γᵗ" });
      const pts = [];
      for (let t = 0; t <= 600; t += 2) pts.push([X(t), Y(Math.pow(g, t))]);
      ctx.fillStyle = tok("--plot-c"); ctx.globalAlpha = 0.15; ctx.beginPath(); ctx.moveTo(X(0), Y(0)); pts.forEach((p) => ctx.lineTo(p[0], p[1])); ctx.lineTo(X(600), Y(0)); ctx.fill(); ctx.globalAlpha = 1;
      line(ctx, pts, tok("--plot-c"), 2);
      const hgt = Math.pow(g, k);
      ctx.fillStyle = tok("--mat"); ctx.fillRect(X(k) - 3, Y(hgt), 6, Y(0) - Y(hgt));
      dot(ctx, X(k), Y(hgt), 4, tok("--mat"));
      label(ctx, "+1 here is worth " + fmt(hgt, 3), Math.min(X(k) + 8, w - 170), Math.max(Y(hgt) - 10, 20), tok("--mat"), 11);
      label(ctx, "horizon 1/(1−γ) = " + fmt(1 / (1 - g), 0) + " steps", box.x + 8, box.y + 12, tok("--plot-c"), 11);
      const fast = ret(g, k, c), slow = ret(g, Math.min(2 * k, 600), c);
      out.innerHTML = "<span>return of this episode <b>" + fmt(fast, 3) + "</b></span><span>same success at step " + Math.min(2 * k, 600) + " <b>" + fmt(slow, 3) + "</b></span>" + (Math.pow(g, k) < 0.01 ? '<span class="bad">the success barely registers</span>' : "");
    }
    draw();
    return draw;
  });

  /* ---------- 3. value iteration gridworld ---------- */
  sim("gw-sim", () => {
    const cv = $("gw-cv"), out = $("gw-out");
    const W = 7, H = 5, GOAL = [6, 0], START = [0, 4];
    const MOVES = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    let cups = new Set(["3,1", "3,2"]), V = null, sweeps = 0, delta = 0, timer = 0, geo = null;
    const G = range("gw-g", (v) => fmt(v / 100, 2), () => { reset(); }), Sl = range("gw-s", (v) => fmt(v / 100, 2), () => { reset(); });
    const key = (x, y) => x + "," + y;
    const isGoal = (x, y) => x === GOAL[0] && y === GOAL[1];
    const terminal = (x, y) => isGoal(x, y) || cups.has(key(x, y));
    function reset() { stop(); V = Array.from({ length: H }, () => new Array(W).fill(0)); sweeps = 0; delta = 0; draw(); }
    function q(x, y, a) {
      const g = G.get() / 100, p = Sl.get() / 100;
      const outcomes = [[a, 1 - p], [(a + 1) % 4, p / 2], [(a + 3) % 4, p / 2]];
      let s = 0;
      outcomes.forEach(([m, pr]) => {
        if (!pr) return;
        let nx = x + MOVES[m][0], ny = y + MOVES[m][1];
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) { nx = x; ny = y; }
        const r = isGoal(nx, ny) ? 1 : cups.has(key(nx, ny)) ? -1 : 0;
        s += pr * (r + (terminal(nx, ny) ? 0 : g * V[ny][nx]));
      });
      return s;
    }
    function sweep() {
      const nv = V.map((row) => row.slice());
      delta = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (terminal(x, y)) continue;
        nv[y][x] = Math.max(...[0, 1, 2, 3].map((a) => q(x, y, a)));
        delta = Math.max(delta, Math.abs(nv[y][x] - V[y][x]));
      }
      V = nv; sweeps++;
    }
    function stop() { if (timer) clearInterval(timer); timer = 0; }
    function mixc(a, b, t) { return "rgb(" + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",") + ")"; }
    function draw() {
      if (!V) { V = Array.from({ length: H }, () => new Array(W).fill(0)); }
      const { ctx, w, h } = fit(cv, 0.62, 260, 460);
      const cs = Math.min((w - 16) / W, (h - 16) / H), ox = (w - cs * W) / 2, oy = (h - cs * H) / 2;
      geo = { cs, ox, oy };
      const base = hex(tok("--surface")), pos = hex(tok("--mat")), neg = hex(tok("--signal"));
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const px = ox + x * cs, py = oy + y * cs;
        let fill;
        if (isGoal(x, y)) fill = tok("--mark");
        else if (cups.has(key(x, y))) fill = tok("--signal");
        else { const v = V[y][x]; fill = v >= 0 ? mixc(base, pos, Math.min(1, v) * 0.85) : mixc(base, neg, Math.min(1, -v) * 0.85); }
        ctx.fillStyle = fill; ctx.fillRect(px + 1, py + 1, cs - 2, cs - 2);
        ctx.strokeStyle = tok("--rule"); ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, cs - 1, cs - 1);
        const small = cs < 60;
        if (isGoal(x, y)) { label(ctx, "block +1", px + cs / 2, py + cs / 2, tok("--paper"), small ? 9 : 11, "center"); continue; }
        if (cups.has(key(x, y))) { label(ctx, "cup −1", px + cs / 2, py + cs / 2, tok("--paper"), small ? 9 : 11, "center"); continue; }
        const v = V[y][x], dark = Math.abs(v) > 0.55;
        label(ctx, fmt(v, 2), px + cs / 2, py + cs - (small ? 9 : 12), dark ? tok("--paper") : tok("--ink"), small ? 9 : 11, "center");
        const qs = [0, 1, 2, 3].map((a) => q(x, y, a)), best = Math.max(...qs);
        if (best - Math.min(...qs) > 1e-6) {
          const a = qs.indexOf(best), cx = px + cs / 2, cy = py + cs / 2 - (small ? 5 : 8), L = cs * 0.22;
          const dx = MOVES[a][0] * L, dy = MOVES[a][1] * L;
          window.Course.arrow(ctx, cx - dx, cy - dy, cx + dx, cy + dy, dark ? tok("--paper") : tok("--ink"), 2);
        }
        if (x === START[0] && y === START[1]) { ctx.strokeStyle = tok("--ink"); ctx.lineWidth = 2; ctx.strokeRect(px + 4, py + 4, cs - 8, cs - 8); }
      }
      out.innerHTML = "<span>sweeps <b>" + sweeps + "</b></span><span>biggest change last sweep <b>" + fmt(delta, 4) + "</b></span><span>value at the start (boxed) <b>" + fmt(V[START[1]][START[0]], 3) + "</b></span>" + (sweeps && delta < 1e-4 ? '<span class="ok">converged</span>' : "");
    }
    $("gw-step").addEventListener("click", () => { stop(); sweep(); draw(); });
    $("gw-run").addEventListener("click", () => {
      stop();
      timer = setInterval(() => { sweep(); draw(); if (delta < 1e-4 || sweeps > 300 || !window.Course.visible(cv)) stop(); }, 90);
    });
    $("gw-reset").addEventListener("click", reset);
    drag(cv, (x, y, first) => {
      if (!first || !geo) return;
      const cx = Math.floor((x - geo.ox) / geo.cs), cy = Math.floor((y - geo.oy) / geo.cs);
      if (cx < 0 || cy < 0 || cx >= W || cy >= H || isGoal(cx, cy) || (cx === START[0] && cy === START[1])) return;
      const k = key(cx, cy);
      if (cups.has(k)) cups.delete(k); else cups.add(k);
      reset();
    });
    reset();
    return draw;
  });

  /* ---------- 4. SAC's softmax policy ---------- */
  sim("sac-sim", () => {
    const cv = $("sac-cv"), out = $("sac-out");
    const alpha = (v) => Math.pow(10, -2 + (3 * v) / 100);
    const A = range("sac-a", (v) => fmt(alpha(v), alpha(v) < 0.1 ? 3 : 2), draw);
    const Q = (a) => 1.0 * Math.exp(-((a + 0.5) ** 2) / (2 * 0.12 * 0.12)) + 0.85 * Math.exp(-((a - 0.45) ** 2) / (2 * 0.2 * 0.2));
    function draw() {
      const { ctx, w, h } = fit(cv, 0.42, 250, 340);
      const al = alpha(A.get()), n = 400, da = 2 / n, xs = [], qs = [];
      for (let i = 0; i <= n; i++) { const a = -1 + i * da; xs.push(a); qs.push(Q(a)); }
      const qm = Math.max(...qs), un = qs.map((q) => Math.exp((q - qm) / al));
      const Z = un.reduce((s, v) => s + v, 0) * da, pi = un.map((v) => v / Z);
      const pmax = Math.max(...pi);
      const box = { x: 44, y: 14, w: w - 56, h: h - 50 };
      const { X, Y } = axes(ctx, box, [-1, 1], [0, 1.15], { xt: [-1, -0.5, 0, 0.5, 1], yt: [0, 0.5, 1], xl: "action: where along the block to grasp", yl: "Q(s, a)" });
      const scale = 1.05 / pmax;
      ctx.fillStyle = tok("--plot-b"); ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.moveTo(X(-1), Y(0));
      xs.forEach((a, i) => ctx.lineTo(X(a), Y(pi[i] * scale))); ctx.lineTo(X(1), Y(0)); ctx.fill(); ctx.globalAlpha = 1;
      line(ctx, xs.map((a, i) => [X(a), Y(pi[i] * scale)]), tok("--plot-b"), 2);
      line(ctx, xs.map((a, i) => [X(a), Y(qs[i])]), tok("--ink"), 2, [5, 4]);
      label(ctx, "Q (dashed)", X(-0.95), Y(1.1), tok("--ink"), 11);
      label(ctx, "π ∝ exp(Q/α), rescaled", X(0.2), Y(1.1), tok("--plot-b"), 11);
      let left = 0, m1 = 0, m2 = 0;
      pi.forEach((p, i) => { if (xs[i] < 0) left += p * da; m1 += p * xs[i] * da; m2 += p * xs[i] * xs[i] * da; });
      const sd = Math.sqrt(Math.max(0, m2 - m1 * m1)) * 5;
      out.innerHTML = "<span>P(left grasp) <b>" + fmt(left, 2) + "</b></span><span>P(right grasp) <b>" + fmt(1 - left, 2) + "</b></span><span>spread of grasps on a 10 cm block <b>± " + fmt(sd, 1) + " cm</b></span>";
    }
    draw();
    return draw;
  });

  /* ---------- 5. domain randomisation toy ---------- */
  sim("dr-sim", () => {
    const cv = $("dr-cv"), out = $("dr-out");
    const D = 30, MU0 = 0.4;
    const Wd = range("dr-w", (v) => fmt(v / 100, 2), draw), M = range("dr-m", (v) => fmt(v / 100, 2), draw);
    const kind = seg("dr-kind", draw);
    /* stop distance at friction m: blind policies push with a fixed k, the tapping one infers mu but only inside its training range */
    function stop(k, m, wd) {
      if (kind() === "blind") return k / m;
      const est = Math.min(MU0 + wd, Math.max(MU0 - wd, m));
      return (D * est) / m;
    }
    function kRand(wd) {
      if (wd < 1e-6) return D * MU0;
      const a = MU0 - wd, b = MU0 + wd;
      return (D * a * b * Math.log(b / a)) / (b - a);
    }
    function draw() {
      const { ctx, w, h } = fit(cv, 0.45, 260, 360);
      const wd = Wd.get() / 100, mr = M.get() / 100, k1 = D * MU0, k2 = kRand(wd);
      const box = { x: 44, y: 10, w: w - 56, h: h - 48 };
      const { X, Y } = axes(ctx, box, [0.1, 0.8], [0, 60], { xt: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8], yt: [0, 15, 30, 45, 60], fx: (v) => v.toFixed(1), xl: "real friction μ", yl: "where it stops (cm)" });
      if (wd > 0) { ctx.fillStyle = tok("--rule"); ctx.globalAlpha = 0.5; ctx.fillRect(X(MU0 - wd), box.y, X(MU0 + wd) - X(MU0 - wd), box.h); ctx.globalAlpha = 1; label(ctx, "trained on", X(MU0 - wd) + 4, box.y + 12, tok("--muted"), 10); }
      line(ctx, [[X(0.1), Y(D)], [X(0.8), Y(D)]], tok("--mark"), 1.5, [5, 4]);
      label(ctx, "the mark, 30 cm", X(0.8) - 4, Y(D) - 9, tok("--mark"), 11, "right");
      ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
      const c1 = [], c2 = [];
      for (let i = 0; i <= 140; i++) { const m = 0.1 + (0.7 * i) / 140; c1.push([X(m), Y(stop(k1, m, 0))]); c2.push([X(m), Y(stop(k2, m, wd))]); }
      line(ctx, c1, tok("--plot-a"), 2.5);
      line(ctx, c2, tok("--plot-b"), 2.5);
      ctx.restore();
      ctx.strokeStyle = tok("--ink"); ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X(mr), box.y); ctx.lineTo(X(mr), box.y + box.h); ctx.stroke(); ctx.setLineDash([]);
      const s1 = stop(k1, mr, 0), s2 = stop(k2, mr, wd);
      dot(ctx, X(mr), Y(Math.min(60, s1)), 5, tok("--plot-a"));
      dot(ctx, X(mr), Y(Math.min(60, s2)), 5, tok("--plot-b"));
      label(ctx, "trained on μ = 0.40 only", box.x + box.w - 8, box.y + 12, tok("--plot-a"), 11, "right");
      label(ctx, "trained on a range", box.x + box.w - 8, box.y + 28, tok("--plot-b"), 11, "right");
      let e1 = 0, e2 = 0;
      for (let i = 0; i <= 40; i++) { const m = 0.2 + (0.4 * i) / 40; e1 += Math.abs(stop(k1, m, 0) - D); e2 += Math.abs(stop(k2, m, wd) - D); }
      out.innerHTML = "<span>at μ = " + fmt(mr, 2) + ": single <b>" + fmt(s1, 1) + " cm</b>, randomised <b>" + fmt(s2, 1) + " cm</b></span><span>mean miss over μ 0.2–0.6: single <b>" + fmt(e1 / 41, 1) + " cm</b>, randomised <b>" + fmt(e2 / 41, 1) + " cm</b></span>";
    }
    draw();
    return draw;
  });

  /* ---------- quiz ---------- */
  quiz($("u3-quiz"), [
    {
      q: "With \\(\\gamma = 0.99\\) at 30 Hz, roughly how far ahead does the agent care?",
      opts: ["3 frames", "100 steps, about 3.3 s", "1,000 steps, about 33 s", "The whole episode equally"],
      ok: 1,
      why: "The effective horizon is \\(1/(1-\\gamma) = 100\\) steps. Rewards much further out are discounted towards zero.",
    },
    {
      q: "\\(\\gamma = 0.99\\). A reward of +1 arrives at step 60. What is it worth at step 0?",
      opts: ["0.99", "0.55", "0.06", "0.40"],
      ok: 1,
      why: "\\(0.99^{60} = e^{60\\ln 0.99} \\approx e^{-0.60} = 0.55\\).",
    },
    {
      q: "Which is true of \\(V_\\pi\\) and \\(Q_\\pi\\)?",
      opts: ["\\(V\\) is \\(Q\\) averaged over the policy's own actions", "\\(Q\\) is \\(V\\) averaged over all states", "They're equal for every action", "\\(V\\) only exists for deterministic policies"],
      ok: 0,
      why: "\\(V_\\pi(s) = \\mathbb{E}_{a\\sim\\pi}[Q_\\pi(s, a)]\\). For the optimal policy the average becomes a max.",
    },
    {
      q: "Why can't plain DQN drive the SO-101's joints directly?",
      opts: ["It can't use images", "Its target needs \\(\\max_{a'} Q(s', a')\\), which is intractable over six continuous joint targets", "It needs a simulator", "It only works with \\(\\gamma = 0\\)"],
      ok: 1,
      why: "The max is easy over a handful of discrete actions. DDPG and SAC replace it with a learned actor.",
    },
    {
      q: "In SAC, what happens to the policy as the temperature \\(\\alpha \\to 0\\)?",
      opts: ["It becomes uniform", "It puts all its probability on the best action", "It stops learning", "It ignores \\(Q\\)"],
      ok: 1,
      why: "\\(\\pi \\propto \\exp(Q/\\alpha)\\) sharpens onto the argmax as \\(\\alpha\\) shrinks, and flattens towards uniform as it grows.",
    },
    {
      q: "Domain randomisation with a very wide range of friction values tends to give a policy that is",
      opts: ["Perfect on every robot", "Mediocre everywhere, the over-regularisation the tutorial warns about", "Identical to no randomisation", "Unable to train"],
      ok: 1,
      why: "It has to hedge across all the simulators it sees, so it's good for none of them in particular. AutoDR and DORAEMON adapt the range instead.",
    },
    {
      q: "How does RLPD build each training batch?",
      opts: ["Only from the robot's own experience", "Only from demos", "Half from the demo buffer, half from the online buffer", "From whichever buffer is bigger"],
      ok: 2,
      why: "Symmetric sampling keeps the demos influential early, when the online buffer is mostly failures.",
    },
    {
      q: "Where does SERL's reward come from?",
      opts: ["A hand-written function of joint angles", "A classifier trained on images labelled success or not, \\(r(s) = \\log c(e^+\\mid s)\\)", "The human presses a button every step", "The simulator"],
      ok: 1,
      why: "A few hundred labelled frames replace reward engineering. Someone still decides what success looks like.",
    },
  ]);
})();
