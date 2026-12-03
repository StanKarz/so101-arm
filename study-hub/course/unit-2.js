/* Unit 2: the two-link arm from tutorial §2.3, with l = 12 cm. */
(function () {
  "use strict";
  const { $, tok, fit, arrow, font, fmt, deg, rad, range, seg, sim, quiz, hex, dot, label, drag, visible } = window.Course;
  const L = 12;
  const TAU = 2 * Math.PI;

  /* ---------- kinematics ---------- */
  function fk(t1, t2) {
    const e = [L * Math.cos(t1), L * Math.sin(t1)];
    const a = t1 + t2;
    return { e, p: [e[0] + L * Math.cos(a), e[1] + L * Math.sin(a)] };
  }
  function jac(t1, t2) {
    const s1 = Math.sin(t1), c1 = Math.cos(t1), s12 = Math.sin(t1 + t2), c12 = Math.cos(t1 + t2);
    return [[-L * s1 - L * s12, -L * s12], [L * c1 + L * c12, L * c12]];
  }
  /* damped least squares; lam = 0 is the plain inverse */
  function solve(J, v, lam) {
    const l2 = (lam || 0) * (lam || 0);
    const a = J[0][0] * J[0][0] + J[0][1] * J[0][1] + l2;
    const b = J[0][0] * J[1][0] + J[0][1] * J[1][1];
    const d = J[1][0] * J[1][0] + J[1][1] * J[1][1] + l2;
    const det = a * d - b * b;
    if (Math.abs(det) < 1e-12) return [0, 0];
    const y = [(d * v[0] - b * v[1]) / det, (-b * v[0] + a * v[1]) / det];
    return [J[0][0] * y[0] + J[1][0] * y[1], J[0][1] * y[0] + J[1][1] * y[1]];
  }
  function ik(x, y) {
    const c2 = Math.max(-1, Math.min(1, (x * x + y * y - 2 * L * L) / (2 * L * L)));
    const b = Math.acos(c2);
    return [Math.atan2(y, x) - Math.atan2(L * Math.sin(b), L + L * Math.cos(b)), b];
  }
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));

  /* ---------- drawing ---------- */
  function view(w, h, half, ox, oy) {
    const s = Math.min(w, h) / (2 * half);
    const cx = ox === undefined ? w / 2 : ox, cy = oy === undefined ? h / 2 : oy;
    return { s, X: (x) => cx + x * s, Y: (y) => cy - y * s, inv: (px, py) => [(px - cx) / s, (cy - py) / s] };
  }
  function grid(ctx, v, w, h, o) {
    o = o || {};
    const [x0, y1] = v.inv(0, 0), [x1, y0] = v.inv(w, h);
    const step = o.step || 5;
    ctx.strokeStyle = tok("--grid");
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step) { ctx.moveTo(v.X(x), 0); ctx.lineTo(v.X(x), h); }
    for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) { ctx.moveTo(0, v.Y(y)); ctx.lineTo(w, v.Y(y)); }
    ctx.stroke();
    ctx.strokeStyle = tok("--rule");
    ctx.beginPath();
    ctx.moveTo(0, v.Y(0)); ctx.lineTo(w, v.Y(0));
    ctx.moveTo(v.X(0), 0); ctx.lineTo(v.X(0), h);
    ctx.stroke();
    if (o.reach) {
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = tok("--muted");
      ctx.beginPath(); ctx.arc(v.X(0), v.Y(0), o.reach * v.s, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (o.table) {
      const ty = v.Y(0);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, ty, w, h - ty); ctx.clip();
      ctx.fillStyle = tok("--rule"); ctx.globalAlpha = 0.5; ctx.fillRect(0, ty, w, h - ty); ctx.globalAlpha = 1;
      ctx.strokeStyle = tok("--muted"); ctx.lineWidth = 1; ctx.beginPath();
      for (let x = -h; x < w; x += 12) { ctx.moveTo(x, h); ctx.lineTo(x + (h - ty), ty); }
      ctx.stroke(); ctx.restore();
      font(ctx, 11, true); ctx.fillStyle = tok("--muted"); ctx.fillText("table", 8, ty - 6);
    }
    if (o.label !== false) {
      font(ctx, 11, true); ctx.fillStyle = tok("--muted");
      ctx.fillText(step + " cm grid", 8, 16);
    }
  }
  function drawArm(ctx, v, pts, col, width, dashed) {
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    if (dashed) ctx.setLineDash([6, 6]);
    ctx.strokeStyle = col; ctx.lineWidth = width || 7;
    ctx.beginPath(); ctx.moveTo(v.X(pts[0][0]), v.Y(pts[0][1]));
    for (let i = 1; i < pts.length; i++) ctx.lineTo(v.X(pts[i][0]), v.Y(pts[i][1]));
    ctx.stroke();
    ctx.setLineDash([]);
    if (dashed) return;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(v.X(0) - 14, v.Y(0) + 9); ctx.lineTo(v.X(0) + 14, v.Y(0) + 9); ctx.lineTo(v.X(0) + 8, v.Y(0) + 2); ctx.lineTo(v.X(0) - 8, v.Y(0) + 2);
    ctx.closePath(); ctx.fill();
    pts.forEach((p, i) => {
      ctx.fillStyle = tok("--surface"); ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(v.X(p[0]), v.Y(p[1]), i === pts.length - 1 ? 4 : 5.5, 0, TAU); ctx.fill(); ctx.stroke();
    });
  }
  function angleArc(ctx, cx, cy, r, a0, a1, col, text) {
    if (Math.abs(a1 - a0) < 1e-3) return;
    ctx.strokeStyle = col; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, r, -a0, -a1, a1 > a0); ctx.stroke();
    const m = (a0 + a1) / 2;
    font(ctx, 14, false, 600); ctx.fillStyle = col; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(text, cx + (r + 13) * Math.cos(m), cy - (r + 13) * Math.sin(m));
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  }
  const sg = (x, d) => (x >= 0 ? "+" : "−") + Math.abs(x).toFixed(d === undefined ? 2 : d);
  const pair = (p, d) => "(" + fmt(p[0], d) + ", " + fmt(p[1], d) + ")";

  /* ---------- 1. forward kinematics ---------- */
  sim("fk-sim", () => {
    const cv = $("fk-cv"), hops = $("fk-hops"), table = $("fk-table"), out = $("fk-out");
    const t1 = range("fk-t1", (x) => x + "°", draw), t2 = range("fk-t2", (x) => x + "°", draw);
    hops.addEventListener("change", draw);
    table.addEventListener("change", draw);
    function draw() {
      const { ctx, w, h } = fit(cv, 0.6, 290, 440);
      const v = view(w, h, 27);
      grid(ctx, v, w, h, { reach: 2 * L, table: table.checked });
      const a = rad(t1.get()), b = rad(t2.get());
      const { e, p } = fk(a, b);
      const hit = table.checked && (e[1] < -1e-6 || p[1] < -1e-6);
      if (hops.checked) {
        ctx.setLineDash([3, 4]); ctx.strokeStyle = tok("--muted"); ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(v.X(e[0]), v.Y(e[1])); ctx.lineTo(v.X(e[0] + 7 * Math.cos(a)), v.Y(e[1] + 7 * Math.sin(a)));
        ctx.moveTo(v.X(0), v.Y(0)); ctx.lineTo(v.X(9), v.Y(0));
        ctx.stroke(); ctx.setLineDash([]);
        drawArm(ctx, v, [[0, 0], e, p], hit ? tok("--signal") : tok("--rule"), 10);
        arrow(ctx, v.X(0), v.Y(0), v.X(e[0]), v.Y(e[1]), tok("--plot-a"), 2.5);
        arrow(ctx, v.X(e[0]), v.Y(e[1]), v.X(p[0]), v.Y(p[1]), tok("--plot-b"), 2.5);
        angleArc(ctx, v.X(0), v.Y(0), 26, 0, a, tok("--plot-a"), "θ1");
        angleArc(ctx, v.X(e[0]), v.Y(e[1]), 22, a, a + b, tok("--plot-b"), "θ2");
      } else {
        drawArm(ctx, v, [[0, 0], e, p], hit ? tok("--signal") : tok("--ink"));
      }
      dot(ctx, v.X(p[0]), v.Y(p[1]), 9, tok("--mat"), true);
      label(ctx, "hand " + pair(p, 1), v.X(p[0]) + 14, v.Y(p[1]) - 12, tok("--ink"), 12);
      let tail = "";
      if (table.checked) tail = hit ? '<span class="bad">arm goes through the table</span>' : '<span class="ok">clear of the table</span>';
      out.innerHTML = "<span>elbow <b>" + pair(e) + "</b></span><span>hand <b>" + pair(p) + " cm</b></span><span>distance from shoulder <b>" + fmt(Math.hypot(p[0], p[1]), 1) + " of 24 cm</b></span>" + tail;
    }
    draw();
    return draw;
  });

  /* ---------- 2. IK as a search over joint space ---------- */
  sim("ik-sim", () => {
    const arm = $("ik-arm"), map = $("ik-map"), out = $("ik-out"), table = $("ik-table");
    const N = 120;
    let q = [rad(30), rad(60)], tgt = [14, 8], trail = [q.slice()], hand = [], raf = 0, note = "", img = null, imgKey = "";
    let av = null, mv = null;
    const dist = (a, b) => { const p = fk(a, b).p; return Math.hypot(p[0] - tgt[0], p[1] - tgt[1]); };
    const blocked = (a, b) => { const { e, p } = fk(a, b); return e[1] < -1e-6 || p[1] < -1e-6; };

    function heat() {
      const key = tgt.join() + table.checked + tok("--mat") + tok("--surface") + tok("--rule");
      if (key === imgKey) return img;
      const c = document.createElement("canvas");
      c.width = N; c.height = N;
      const g = c.getContext("2d"), id = g.createImageData(N, N);
      const lo = hex(tok("--mat")), hi = hex(tok("--surface")), wash = hex(tok("--rule")), hatch = hex(tok("--muted"));
      for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
          const a = -Math.PI + ((i + 0.5) * TAU) / N, b = Math.PI - ((j + 0.5) * TAU) / N;
          const t = Math.exp(-dist(a, b) / 5);
          let rgb = [0, 1, 2].map((k) => hi[k] + (lo[k] - hi[k]) * t);
          if (table.checked && blocked(a, b)) rgb = (i + j) % 6 === 0 ? hatch : rgb.map((x, k) => x + (wash[k] - x) * 0.7);
          const o = 4 * (j * N + i);
          id.data[o] = rgb[0]; id.data[o + 1] = rgb[1]; id.data[o + 2] = rgb[2]; id.data[o + 3] = 255;
        }
      }
      g.putImageData(id, 0, 0);
      img = c; imgKey = key;
      return c;
    }
    function box(w, h) {
      const S = Math.min(w - 44, h - 36);
      return { x0: 36, y0: 8, S };
    }
    function draw() {
      /* workspace */
      let r = fit(arm, 1, 260, 380);
      let ctx = r.ctx;
      av = view(r.w, r.h, 27);
      grid(ctx, av, r.w, r.h, { reach: 2 * L, table: table.checked });
      if (hand.length > 1) {
        ctx.strokeStyle = tok("--plot-a"); ctx.lineWidth = 1.5; ctx.beginPath();
        hand.forEach((p, i) => (i ? ctx.lineTo(av.X(p[0]), av.Y(p[1])) : ctx.moveTo(av.X(p[0]), av.Y(p[1]))));
        ctx.stroke();
      }
      const { e, p } = fk(q[0], q[1]);
      drawArm(ctx, av, [[0, 0], e, p], table.checked && blocked(q[0], q[1]) ? tok("--signal") : tok("--ink"));
      const tx = av.X(tgt[0]), ty = av.Y(tgt[1]);
      ctx.strokeStyle = tok("--signal"); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(tx - 8, ty); ctx.lineTo(tx + 8, ty); ctx.moveTo(tx, ty - 8); ctx.lineTo(tx, ty + 8); ctx.stroke();
      dot(ctx, tx, ty, 11, tok("--signal"), true);
      label(ctx, "p*", tx + 14, ty - 12, tok("--signal"), 12);

      /* joint space */
      r = fit(map, 1, 260, 380);
      ctx = r.ctx;
      const { x0, y0, S } = box(r.w, r.h);
      mv = { x0, y0, S };
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(heat(), x0, y0, S, S);
      ctx.strokeStyle = tok("--rule"); ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, S - 1, S - 1);
      font(ctx, 11, true); ctx.fillStyle = tok("--muted");
      [-180, -90, 0, 90, 180].forEach((d) => {
        const f = (d + 180) / 360;
        ctx.textAlign = "center"; ctx.fillText(String(d), x0 + f * S, y0 + S + 14);
        ctx.textAlign = "right"; ctx.fillText(String(d), x0 - 4, y0 + (1 - f) * S + 4);
      });
      ctx.textAlign = "center"; ctx.fillText("θ1 (shoulder_lift) →", x0 + S / 2, y0 + S + 28);
      ctx.save(); ctx.translate(10, y0 + S / 2); ctx.rotate(-Math.PI / 2); ctx.fillText("θ2 (elbow_flex) →", 0, 0); ctx.restore();
      ctx.textAlign = "left";
      const MX = (a) => x0 + ((a + Math.PI) / TAU) * S, MY = (b) => y0 + ((Math.PI - b) / TAU) * S;
      if (trail.length > 1) {
        ctx.strokeStyle = tok("--ink"); ctx.lineWidth = 1.5; ctx.beginPath();
        trail.forEach((t, i) => {
          const jump = i && (Math.abs(t[0] - trail[i - 1][0]) > Math.PI || Math.abs(t[1] - trail[i - 1][1]) > Math.PI);
          if (!i || jump) ctx.moveTo(MX(t[0]), MY(t[1])); else ctx.lineTo(MX(t[0]), MY(t[1]));
        });
        ctx.stroke();
        dot(ctx, MX(trail[0][0]), MY(trail[0][1]), 3, tok("--ink"));
      }
      dot(ctx, MX(q[0]), MY(q[1]), 7, tok("--ink"), true);
      dot(ctx, MX(q[0]), MY(q[1]), 2.5, tok("--ink"));

      const d = dist(q[0], q[1]);
      out.innerHTML = "<span>target <b>" + pair(tgt, 1) + " cm</b></span><span>pose <b>(" + fmt(deg(q[0]), 0) + "°, " + fmt(deg(q[1]), 0) + "°)</b></span><span>hand to target <b>" + fmt(d, 2) + " cm</b></span>" + (Math.hypot(tgt[0], tgt[1]) > 2 * L ? '<span class="bad">target out of reach</span>' : "") + (note ? "<span>" + note + "</span>" : "");
    }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
    function roll() {
      stop();
      note = "";
      trail = [q.slice()];
      hand = [fk(q[0], q[1]).p];
      let n = 0;
      const tick = () => {
        let g = 1;
        for (let k = 0; k < 3 && g > 0.02; k++, n++) {
          const p = fk(q[0], q[1]).p, J = jac(q[0], q[1]);
          const r = [p[0] - tgt[0], p[1] - tgt[1]];
          const gr = [2 * (J[0][0] * r[0] + J[1][0] * r[1]), 2 * (J[0][1] * r[0] + J[1][1] * r[1])];
          g = Math.hypot(gr[0], gr[1]);
          q = [wrap(q[0] - 0.0012 * gr[0]), wrap(q[1] - 0.0012 * gr[1])];
        }
        trail.push(q.slice());
        hand.push(fk(q[0], q[1]).p);
        const done = g <= 0.02 || n > 900 || !visible(arm);
        if (done) {
          raf = 0;
          const d = dist(q[0], q[1]);
          if (table.checked && blocked(q[0], q[1])) note = '<b class="bad">this answer puts the arm through the table</b>';
          else if (d > 0.1) note = "<b>stuck " + fmt(d, 1) + " cm short: as close as the arm gets</b>";
          else note = '<b class="ok">reached in ' + n + " steps, elbow " + (q[1] > 0 ? "down" : "up") + "</b>";
        } else raf = requestAnimationFrame(tick);
        draw();
      };
      raf = requestAnimationFrame(tick);
    }
    drag(arm, (x, y) => {
      stop();
      const p = av.inv(x, y);
      tgt = [Math.max(-27, Math.min(27, p[0])), Math.max(-27, Math.min(27, p[1]))];
      trail = [q.slice()]; hand = []; note = "";
      draw();
    });
    drag(map, (x, y) => {
      if (!mv) return;
      stop();
      const fx = Math.max(0, Math.min(1, (x - mv.x0) / mv.S)), fy = Math.max(0, Math.min(1, (y - mv.y0) / mv.S));
      q = [-Math.PI + fx * TAU, Math.PI - fy * TAU];
      trail = [q.slice()]; hand = []; note = "";
      draw();
    });
    $("ik-go").addEventListener("click", roll);
    $("ik-rand").addEventListener("click", () => { q = [(Math.random() - 0.5) * TAU, (Math.random() - 0.5) * TAU]; roll(); });
    table.addEventListener("change", () => { note = ""; draw(); });
    draw();
    return draw;
  });

  /* ---------- 3. Jacobian columns ---------- */
  sim("jac-sim", () => {
    const cv = $("jac-cv"), out = $("jac-out"), why = $("jac-why");
    const reset = () => { run = null; if (raf) cancelAnimationFrame(raf); raf = 0; draw(); };
    const t1 = range("jac-t1", (x) => x + "°", reset), t2 = range("jac-t2", (x) => x + "°", reset);
    const d1 = range("jac-d1", (x) => x + "°/s", reset), d2 = range("jac-d2", (x) => x + "°/s", reset);
    let run = null, raf = 0;
    why.addEventListener("change", draw);
    function draw() {
      const { ctx, w, h } = fit(cv, 0.6, 300, 440);
      const v = view(w, h, 26);
      grid(ctx, v, w, h, { reach: 2 * L });
      const a = rad(t1.get()), b = rad(t2.get());
      const w1 = rad(d1.get()), w2 = rad(d2.get());
      const { e, p } = fk(a, b), J = jac(a, b);
      const c1 = [J[0][0], J[1][0]], c2 = [J[0][1], J[1][1]];
      const v1 = [c1[0] * w1, c1[1] * w1], v2 = [c2[0] * w2, c2[1] * w2], vs = [v1[0] + v2[0], v1[1] + v2[1]];
      if (why.checked) {
        ctx.setLineDash([3, 4]); ctx.lineWidth = 1.2;
        [[[0, 0], tok("--plot-a"), c1], [e, tok("--plot-b"), c2]].forEach(([j, col, c]) => {
          ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(v.X(j[0]), v.Y(j[1])); ctx.lineTo(v.X(p[0]), v.Y(p[1])); ctx.stroke();
          const len = Math.hypot(c[0], c[1]);
          if (len < 1e-6) return;
          const u = [(p[0] - j[0]) / len, (p[1] - j[1]) / len], n = [c[0] / len, c[1] / len], k = 9 / v.s;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(v.X(p[0] - k * u[0]), v.Y(p[1] - k * u[1]));
          ctx.lineTo(v.X(p[0] - k * u[0] + k * n[0]), v.Y(p[1] - k * u[1] + k * n[1]));
          ctx.lineTo(v.X(p[0] + k * n[0]), v.Y(p[1] + k * n[1]));
          ctx.stroke();
          ctx.setLineDash([3, 4]);
        });
        ctx.setLineDash([]);
      }
      drawArm(ctx, v, [[0, 0], e, p], tok("--ink"));
      if (run) {
        const end = run.path[run.path.length - 1];
        const qe = fk(a + w1 * run.t, b + w2 * run.t);
        drawArm(ctx, v, [[0, 0], qe.e, qe.p], tok("--muted"), 2, true);
        ctx.strokeStyle = tok("--signal"); ctx.lineWidth = 2; ctx.beginPath();
        run.path.forEach((pt, i) => (i ? ctx.lineTo(v.X(pt[0]), v.Y(pt[1])) : ctx.moveTo(v.X(pt[0]), v.Y(pt[1]))));
        ctx.stroke();
        dot(ctx, v.X(end[0]), v.Y(end[1]), 4, tok("--signal"));
      }
      const P = (x) => [v.X(p[0] + x[0]), v.Y(p[1] + x[1])];
      const A = P(v1), B = P(vs);
      arrow(ctx, v.X(p[0]), v.Y(p[1]), A[0], A[1], tok("--plot-a"), 2.5);
      arrow(ctx, A[0], A[1], B[0], B[1], tok("--plot-b"), 2.5);
      arrow(ctx, v.X(p[0]), v.Y(p[1]), B[0], B[1], tok("--ink"), 3);
      if (Math.abs(w1) > 1e-6) label(ctx, "θ̇1 × col 1", A[0] + 8, A[1] - 10, tok("--plot-a"), 11);
      if (Math.abs(w2) > 1e-6) label(ctx, "θ̇2 × col 2", B[0] + 8, B[1] + 12, tok("--plot-b"), 11);
      const det = J[0][0] * J[1][1] - J[0][1] * J[1][0];
      let tail = "";
      if (run && run.done) {
        const end = run.path[run.path.length - 1], guess = [p[0] + vs[0], p[1] + vs[1]];
        tail = "<span>after 1 s: straight-line guess <b>" + pair(guess, 1) + "</b>, actual <b>" + pair(end, 1) + "</b>, gap <b>" + fmt(10 * Math.hypot(end[0] - guess[0], end[1] - guess[1]), 1) + " mm</b></span>";
      }
      out.innerHTML = "<span>J <b>[" + fmt(J[0][0]) + "  " + fmt(J[0][1]) + " ; " + fmt(J[1][0]) + "  " + fmt(J[1][1]) + "]</b> cm/rad</span><span>det J <b>" + fmt(det, 1) + "</b>" + (Math.abs(det) < 8 ? ' <b class="bad">near singular</b>' : "") + "</span><span>hand velocity <b>" + pair(vs) + " cm/s</b></span>" + tail;
    }
    $("jac-run").addEventListener("click", () => {
      if (raf) cancelAnimationFrame(raf);
      const a = rad(t1.get()), b = rad(t2.get()), w1 = rad(d1.get()), w2 = rad(d2.get());
      run = { t: 0, path: [fk(a, b).p], done: false };
      const t0 = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - t0) / 1500);
        run.t = t;
        run.path.push(fk(a + w1 * t, b + w2 * t).p);
        if (t >= 1 || !visible(cv)) { run.done = true; run.t = 1; raf = 0; } else raf = requestAnimationFrame(tick);
        draw();
      };
      raf = requestAnimationFrame(tick);
    });
    draw();
    return draw;
  });

  /* ---------- 4. inverse: joint speeds for a hand speed ---------- */
  sim("inv-sim", () => {
    const cv = $("inv-cv"), pl = $("inv-plot"), out = $("inv-out");
    let q = null, path = [], line = null, status = "", raf = 0, devMax = 0;
    const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
    const fresh = () => { stop(); q = null; path = []; line = null; status = ""; draw(); };
    const t1 = range("inv-t1", (x) => x + "°", fresh), t2 = range("inv-t2", (x) => x + "°", fresh);
    const dir = range("inv-dir", (x) => x + "°", () => { if (!raf) { path = []; line = null; status = ""; } draw(); });
    const pose = () => q || [rad(t1.get()), rad(t2.get())];
    function need(a, b, ang) {
      const J = jac(a, b), det = J[0][0] * J[1][1] - J[0][1] * J[1][0];
      if (Math.abs(det) < 1e-9) return null;
      const u = [Math.cos(ang), Math.sin(ang)];
      return [(J[1][1] * u[0] - J[0][1] * u[1]) / det, (-J[1][0] * u[0] + J[0][0] * u[1]) / det];
    }
    function draw() {
      const [a, b] = pose(), ang = rad(dir.get());
      let r = fit(cv, 1, 260, 380), ctx = r.ctx;
      const v = view(r.w, r.h, 27);
      grid(ctx, v, r.w, r.h, { reach: 2 * L });
      if (line) {
        ctx.setLineDash([4, 4]); ctx.strokeStyle = tok("--muted"); ctx.lineWidth = 1; ctx.beginPath();
        ctx.moveTo(v.X(line[0][0]), v.Y(line[0][1])); ctx.lineTo(v.X(line[0][0] + 30 * line[1][0]), v.Y(line[0][1] + 30 * line[1][1])); ctx.stroke(); ctx.setLineDash([]);
      }
      if (path.length > 1) {
        ctx.strokeStyle = tok("--plot-a"); ctx.lineWidth = 2; ctx.beginPath();
        path.forEach((pt, i) => (i ? ctx.lineTo(v.X(pt[0]), v.Y(pt[1])) : ctx.moveTo(v.X(pt[0]), v.Y(pt[1]))));
        ctx.stroke();
      }
      const { e, p } = fk(a, b);
      drawArm(ctx, v, [[0, 0], e, p], tok("--ink"));
      arrow(ctx, v.X(p[0]), v.Y(p[1]), v.X(p[0] + 6 * Math.cos(ang)), v.Y(p[1] + 6 * Math.sin(ang)), tok("--signal"), 3);
      label(ctx, "ṗ* = 1 cm/s", v.X(p[0] + 6 * Math.cos(ang)) + 8, v.Y(p[1] + 6 * Math.sin(ang)) - 10, tok("--signal"), 11);

      /* required joint speed against elbow angle */
      r = fit(pl, 1, 260, 380); ctx = r.ctx;
      const x0 = 44, y0 = 10, W = r.w - x0 - 10, H = r.h - y0 - 40;
      const PX = (d) => x0 + ((d + 180) / 360) * W, PY = (lg) => y0 + (1 - lg / 3) * H;
      ctx.strokeStyle = tok("--grid"); ctx.lineWidth = 1; ctx.beginPath();
      [0, 1, 2, 3].forEach((k) => { ctx.moveTo(x0, PY(k)); ctx.lineTo(x0 + W, PY(k)); });
      [-180, -90, 0, 90, 180].forEach((d) => { ctx.moveTo(PX(d), y0); ctx.lineTo(PX(d), y0 + H); });
      ctx.stroke();
      font(ctx, 11, true); ctx.fillStyle = tok("--muted");
      ctx.textAlign = "right";
      ["1", "10", "100", "1000"].forEach((t, k) => ctx.fillText(t, x0 - 6, PY(k) + 4));
      ctx.textAlign = "center";
      [-180, -90, 0, 90, 180].forEach((d) => ctx.fillText(d + "°", PX(d), y0 + H + 14));
      ctx.fillText("elbow angle θ2", x0 + W / 2, y0 + H + 30);
      ctx.save(); ctx.translate(11, y0 + H / 2); ctx.rotate(-Math.PI / 2); ctx.fillText("°/s needed (log)", 0, 0); ctx.restore();
      ctx.textAlign = "left";
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, W, H); ctx.clip();
      ctx.strokeStyle = tok("--plot-c"); ctx.lineWidth = 2; ctx.beginPath();
      let pen = false;
      for (let i = 0; i <= 720; i++) {
        const d = -180 + i / 2, n = need(a, rad(d), ang);
        if (!n) { pen = false; continue; }
        const lg = Math.log10(Math.max(1e-3, deg(Math.hypot(n[0], n[1]))));
        if (!pen) ctx.moveTo(PX(d), PY(lg)); else ctx.lineTo(PX(d), PY(lg));
        pen = true;
      }
      ctx.stroke(); ctx.restore();
      const n = need(a, b, ang);
      const nn = n ? deg(Math.hypot(n[0], n[1])) : Infinity;
      const bd = deg(wrap(b));
      ctx.strokeStyle = tok("--ink"); ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(PX(bd), y0); ctx.lineTo(PX(bd), y0 + H); ctx.stroke(); ctx.setLineDash([]);
      if (isFinite(nn)) dot(ctx, PX(bd), PY(Math.max(0, Math.min(3, Math.log10(nn)))), 5, tok("--ink"));

      const J = jac(a, b), det = J[0][0] * J[1][1] - J[0][1] * J[1][0];
      out.innerHTML = "<span>det J <b>" + fmt(det, 1) + " cm²</b></span>" + (n ? "<span>for 1 cm/s: q̇ = <b>(" + fmt(deg(n[0]), 2) + ", " + fmt(deg(n[1]), 2) + ") °/s</b></span>" : '<span class="bad">singular: no exact answer</span>') + (status ? "<span>" + status + "</span>" : "");
    }
    $("inv-run").addEventListener("click", () => {
      stop();
      q = pose().slice();
      const ang = rad(dir.get()), u = [Math.cos(ang), Math.sin(ang)], dt = 1 / 30, speed = 3, cap = rad(180);
      const p0 = fk(q[0], q[1]).p;
      line = [p0, u];
      path = [p0];
      devMax = 0;
      status = "";
      let k = 0, capped = false;
      const tick = () => {
        const s0 = Math.sign(Math.sin(q[1]));
        let n = need(q[0], q[1], ang);
        if (!n) { status = '<b class="bad">stopped: singular</b>'; raf = 0; draw(); return; }
        n = [n[0] * speed, n[1] * speed];
        const m = Math.max(Math.abs(n[0]), Math.abs(n[1]));
        if (m > cap) { n = [(n[0] * cap) / m, (n[1] * cap) / m]; capped = true; }
        q = [q[0] + dt * n[0], q[1] + dt * n[1]];
        const p = fk(q[0], q[1]).p;
        path.push(p);
        const rel = [p[0] - p0[0], p[1] - p0[1]];
        devMax = Math.max(devMax, Math.abs(rel[0] * u[1] - rel[1] * u[0]));
        k++;
        const along = rel[0] * u[0] + rel[1] * u[1];
        let end = "";
        if (Math.sign(Math.sin(q[1])) !== s0 && s0 !== 0) end = '<b class="bad">stopped: the elbow passed straight (θ2 = 0), a singularity</b>';
        else if (k >= 150) end = "<b>4 s up</b>";
        else if (along > 20) end = "<b>travelled 20 cm</b>";
        status = (capped ? '<b class="bad">joint speed hit the 180°/s cap</b> · ' : "") + "travelled " + fmt(along, 1) + " cm, max " + fmt(10 * devMax, 1) + " mm off the line" + (end ? " · " + end : "");
        if (end || !visible(cv)) raf = 0;
        else raf = requestAnimationFrame(tick);
        draw();
      };
      raf = requestAnimationFrame(tick);
    });
    $("inv-reset").addEventListener("click", () => { t1.set(30); t2.set(60); fresh(); });
    draw();
    return draw;
  });

  /* ---------- 5a. the shortest solution of ax + by = c ---------- */
  sim("pl-sim", () => {
    const cv = $("pl-cv"), out = $("pl-out");
    let s = 1.2, v = null;
    const A = range("pl-a", (x) => String(x), draw), B = range("pl-b", (x) => String(x), draw), Cc = range("pl-c", (x) => String(x), draw);
    function draw() {
      const { ctx, w, h } = fit(cv, 0.6, 300, 420);
      v = view(w, h, 4.6);
      grid(ctx, v, w, h, { step: 1, label: false });
      const a = A.get(), b = B.get(), c = Cc.get(), n2 = a * a + b * b;
      font(ctx, 11, true); ctx.fillStyle = tok("--muted");
      ctx.fillText("x →", w - 30, v.Y(0) - 6); ctx.fillText("y ↑", v.X(0) + 6, 14);
      if (n2 === 0) {
        out.innerHTML = '<span class="bad">a = b = 0: neither unknown appears.' + (c === 0 ? " Every (x, y) works; the pseudoinverse picks (0, 0)." : " No (x, y) works; the pseudoinverse still returns (0, 0).") + "</span>";
        dot(ctx, v.X(0), v.Y(0), 5, tok("--mat"));
        return;
      }
      const qp = [(c * a) / n2, (c * b) / n2], len = Math.hypot(qp[0], qp[1]), nl = Math.sqrt(n2);
      const d = [-b / nl, a / nl];
      ctx.strokeStyle = tok("--plot-c"); ctx.lineWidth = 2; ctx.beginPath();
      ctx.moveTo(v.X(qp[0] - 20 * d[0]), v.Y(qp[1] - 20 * d[1])); ctx.lineTo(v.X(qp[0] + 20 * d[0]), v.Y(qp[1] + 20 * d[1])); ctx.stroke();
      ctx.setLineDash([5, 5]); ctx.strokeStyle = tok("--mat"); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(v.X(0), v.Y(0), len * v.s, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      arrow(ctx, v.X(0), v.Y(0), v.X((1.4 * a) / nl), v.Y((1.4 * b) / nl), tok("--plot-a"), 2);
      label(ctx, "row (a, b)", v.X((1.4 * a) / nl) + 6, v.Y((1.4 * b) / nl) - 10, tok("--plot-a"), 11);
      const pt = [qp[0] + s * d[0], qp[1] + s * d[1]];
      ctx.strokeStyle = tok("--muted"); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(v.X(0), v.Y(0)); ctx.lineTo(v.X(pt[0]), v.Y(pt[1])); ctx.stroke();
      ctx.strokeStyle = tok("--mat"); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(v.X(0), v.Y(0)); ctx.lineTo(v.X(qp[0]), v.Y(qp[1])); ctx.stroke();
      dot(ctx, v.X(qp[0]), v.Y(qp[1]), 6, tok("--mat"));
      label(ctx, "J⁺c " + pair(qp), v.X(qp[0]) + 10, v.Y(qp[1]) + 14, tok("--mat"), 12);
      dot(ctx, v.X(pt[0]), v.Y(pt[1]), 7, tok("--ink"), true);
      label(ctx, "drag me", v.X(pt[0]) + 10, v.Y(pt[1]) - 12, tok("--muted"), 11);
      out.innerHTML = "<span>line <b>" + a + "x " + (b < 0 ? "− " + -b : "+ " + b) + "y = " + c + "</b></span><span>shortest <b>" + pair(qp) + "</b>, length <b>" + fmt(len) + "</b></span><span>your point <b>" + pair(pt) + "</b>, length <b>" + fmt(Math.hypot(pt[0], pt[1])) + "</b></span>";
    }
    drag(cv, (x, y) => {
      if (!v) return;
      const a = A.get(), b = B.get(), c = Cc.get(), n2 = a * a + b * b;
      if (!n2) return;
      const nl = Math.sqrt(n2), qp = [(c * a) / n2, (c * b) / n2], d = [-b / nl, a / nl], p = v.inv(x, y);
      s = (p[0] - qp[0]) * d[0] + (p[1] - qp[1]) * d[1];
      draw();
    });
    draw();
    return draw;
  });

  /* ---------- 5b. three joints, a 2-D hand: the null space ---------- */
  sim("pa-sim", () => {
    const cv = $("pa-cv"), out = $("pa-out");
    const LL = [12, 12, 8];
    let q = [rad(30), rad(80), rad(-70)], raf = 0, trail = [], drift = null, animQd = null;
    const K = range("pa-k", (x) => x + "°/s", draw), D = range("pa-dir", (x) => x + "°", draw);
    function chain(q) {
      let x = 0, y = 0, a = 0;
      const pts = [[0, 0]];
      for (let i = 0; i < 3; i++) { a += q[i]; x += LL[i] * Math.cos(a); y += LL[i] * Math.sin(a); pts.push([x, y]); }
      return pts;
    }
    function J3(q) {
      const pts = chain(q), p = pts[3];
      return [0, 1, 2].map((i) => [-(p[1] - pts[i][1]), p[0] - pts[i][0]]); /* columns */
    }
    function pinv(cols, v) {
      let a = 0, b = 0, d = 0;
      cols.forEach((c) => { a += c[0] * c[0]; b += c[0] * c[1]; d += c[1] * c[1]; });
      const det = a * d - b * b, y = [(d * v[0] - b * v[1]) / det, (-b * v[0] + a * v[1]) / det];
      return cols.map((c) => c[0] * y[0] + c[1] * y[1]);
    }
    let lastN = null;
    function nullv(cols) {
      const r1 = cols.map((c) => c[0]), r2 = cols.map((c) => c[1]);
      let n = [r1[1] * r2[2] - r1[2] * r2[1], r1[2] * r2[0] - r1[0] * r2[2], r1[0] * r2[1] - r1[1] * r2[0]];
      const m = Math.hypot(n[0], n[1], n[2]);
      n = n.map((x) => x / m);
      if (lastN && n[0] * lastN[0] + n[1] * lastN[1] + n[2] * lastN[2] < 0) n = n.map((x) => -x);
      if (!lastN && n[1] < 0) n = n.map((x) => -x);
      lastN = n;
      return n;
    }
    function draw() {
      const { ctx, w, h } = fit(cv, 0.6, 300, 420);
      const v = view(w, h, 20, w * 0.32, h * 0.88);
      grid(ctx, v, w, h, {});
      const cols = J3(q), ang = rad(D.get()), vel = [3 * Math.cos(ang), 3 * Math.sin(ang)];
      const qp = pinv(cols, vel), n = nullv(cols), k = rad(K.get());
      const qd = raf ? [0, 0, 0] : qp.map((x, i) => x + k * n[i]);
      const pts = chain(q), p = pts[3];
      if (!raf) {
        const ghost = chain(q.map((x, i) => x + qd[i]));
        drawArm(ctx, v, ghost, tok("--muted"), 2, true);
        label(ctx, "pose after 1 s", v.X(ghost[2][0]) - 4, v.Y(ghost[2][1]) - 14, tok("--muted"), 11, "right");
      }
      if (trail.length > 1) {
        ctx.strokeStyle = tok("--signal"); ctx.lineWidth = 2; ctx.beginPath();
        trail.forEach((t, i) => (i ? ctx.lineTo(v.X(t[0]), v.Y(t[1])) : ctx.moveTo(v.X(t[0]), v.Y(t[1])))); ctx.stroke();
      }
      drawArm(ctx, v, pts, tok("--ink"));
      if (!raf) {
        const hv = [0, 1].map((r) => cols.reduce((s, c, i) => s + c[r] * qd[i], 0));
        arrow(ctx, v.X(p[0]), v.Y(p[1]), v.X(p[0] + 2 * hv[0]), v.Y(p[1] + 2 * hv[1]), tok("--signal"), 3);
      }
      /* joint-speed bars */
      const bx = w - 200, by = 16;
      font(ctx, 11, true); ctx.fillStyle = tok("--muted"); ctx.fillText("joint speeds (°/s)", bx, by + 4);
      const names = ["shoulder", "elbow", "wrist"], show = raf ? animQd || [0, 0, 0] : qd;
      names.forEach((nm, i) => {
        const y = by + 20 + i * 22, val = deg(show[i]), mid = bx + 62 + 44;
        ctx.fillStyle = tok("--muted"); ctx.fillText(nm, bx, y + 4);
        ctx.fillStyle = tok("--grid"); ctx.fillRect(bx + 62, y - 6, 88, 12);
        ctx.fillStyle = i === 1 ? tok("--plot-b") : i === 0 ? tok("--plot-a") : tok("--plot-c");
        const len = Math.max(-44, Math.min(44, (val / 60) * 44));
        ctx.fillRect(Math.min(mid, mid + len), y - 6, Math.abs(len), 12);
        ctx.fillStyle = tok("--ink"); ctx.fillText(fmt(val, 1), bx + 156, y + 4);
      });
      const tot = deg(Math.hypot(qd[0], qd[1], qd[2])), best = deg(Math.hypot(qp[0], qp[1], qp[2]));
      out.innerHTML = raf
        ? "<span>moving only in the null space · hand drift so far <b>" + fmt(10 * (drift || 0), 2) + " mm</b></span>"
        : "<span>hand velocity <b>3 cm/s at " + D.get() + "°</b> (same for any null-space amount)</span><span>total joint speed <b>" + fmt(tot, 1) + " °/s</b></span><span>pseudoinverse minimum <b>" + fmt(best, 1) + " °/s</b></span>" + (drift !== null ? "<span>last null-space run: hand moved <b>" + fmt(10 * drift, 2) + " mm</b></span>" : "");
    }
    $("pa-play").addEventListener("click", () => {
      if (raf) return;
      const q0 = q.slice(), p0 = chain(q)[3], t0 = performance.now();
      trail = [p0];
      drift = 0;
      let last = t0;
      const tick = (now) => {
        const t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const cols = J3(q), n = nullv(cols), p = chain(q)[3];
        const fix = pinv(cols, [5 * (p0[0] - p[0]), 5 * (p0[1] - p[1])]);
        const amp = rad(50) * Math.sin((TAU * t) / 2);
        q = q.map((x, i) => x + dt * (amp * n[i] + fix[i]));
        animQd = n.map((x) => amp * x);
        const pn = chain(q)[3];
        trail.push(pn);
        drift = Math.max(drift, Math.hypot(pn[0] - p0[0], pn[1] - p0[1]));
        if (t < 4 && visible(cv)) raf = requestAnimationFrame(tick);
        else { raf = 0; q = q0; trail = []; }
        draw();
      };
      raf = requestAnimationFrame(tick);
      draw();
    });
    draw();
    return draw;
  });

  /* ---------- 6. closing the loop ---------- */
  sim("lp-sim", () => {
    const cv = $("lp-cv"), pl = $("lp-plot"), out = $("lp-out");
    const DT = 1 / 30, C0 = [12, 12], R = 5, W = TAU / 4;
    let t = 0, qt = null, qe = null, hist = [], hand = [], raf = 0, last = 0, acc = 0;
    const mode = seg("lp-mode", reset), tg = seg("lp-tgt", reset);
    const kp = range("lp-kp", (x) => x + " /s"), er = range("lp-err", (x) => 100 + x + "% of the command");
    const target = (tt) => (tg() === "move" ? [C0[0] + R * Math.cos(W * tt), C0[1] + R * Math.sin(W * tt)] : [C0[0] + R, C0[1]]);
    const tvel = (tt) => (tg() === "move" ? [-R * W * Math.sin(W * tt), R * W * Math.cos(W * tt)] : [0, 0]);
    function reset() {
      const p = target(t);
      qt = ik(p[0] - (tg() === "still" ? 3 : 0), p[1] - (tg() === "still" ? 3 : 0));
      qe = qt.slice();
      hist = []; hand = [];
      kick();
    }
    function step() {
      const ps = target(t), vs = tvel(t);
      let cmd;
      if (mode() === "fb") {
        const p = fk(qt[0], qt[1]).p;
        cmd = solve(jac(qt[0], qt[1]), [vs[0] + kp.get() * (ps[0] - p[0]), vs[1] + kp.get() * (ps[1] - p[1])], 0.5);
      } else {
        cmd = solve(jac(qe[0], qe[1]), vs, 0.5);
        qe = [qe[0] + DT * cmd[0], qe[1] + DT * cmd[1]];
      }
      cmd = cmd.map((c) => Math.max(-6, Math.min(6, c)));
      const g = 1 + er.get() / 100;
      qt = [qt[0] + DT * g * cmd[0], qt[1] + DT * g * cmd[1]];
      t += DT;
      const p = fk(qt[0], qt[1]).p, pt = target(t);
      hist.push([t, Math.hypot(pt[0] - p[0], pt[1] - p[1])]);
      while (hist.length && hist[0][0] < t - 6) hist.shift();
      hand.push(p);
      if (hand.length > 60) hand.shift();
    }
    function draw() {
      if (!qt) reset();
      let r = fit(cv, 1, 260, 380), ctx = r.ctx;
      const v = view(r.w, r.h, 13, r.w * 0.2, r.h * 0.85);
      grid(ctx, v, r.w, r.h, {});
      ctx.setLineDash([4, 4]); ctx.strokeStyle = tok("--muted"); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(v.X(C0[0]), v.Y(C0[1]), R * v.s, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      if (hand.length > 1) {
        ctx.strokeStyle = tok("--plot-a"); ctx.lineWidth = 2; ctx.beginPath();
        hand.forEach((p, i) => (i ? ctx.lineTo(v.X(p[0]), v.Y(p[1])) : ctx.moveTo(v.X(p[0]), v.Y(p[1])))); ctx.stroke();
      }
      if (mode() === "open") { const g = fk(qe[0], qe[1]); drawArm(ctx, v, [[0, 0], g.e, g.p], tok("--muted"), 2, true); }
      const f = fk(qt[0], qt[1]);
      drawArm(ctx, v, [[0, 0], f.e, f.p], tok("--ink"));
      const pt = target(t);
      dot(ctx, v.X(pt[0]), v.Y(pt[1]), 6, tok("--signal"));

      r = fit(pl, 1, 260, 380); ctx = r.ctx;
      const x0 = 36, y0 = 10, PW = r.w - x0 - 10, PH = r.h - y0 - 30;
      const top = Math.max(2, Math.min(15, Math.ceil(Math.max(0, ...hist.map((x) => x[1])) * 1.15)));
      ctx.strokeStyle = tok("--grid"); ctx.lineWidth = 1; ctx.beginPath();
      for (let k = 0; k <= top; k += top > 6 ? 2 : 1) { const y = y0 + PH * (1 - k / top); ctx.moveTo(x0, y); ctx.lineTo(x0 + PW, y); }
      ctx.stroke();
      font(ctx, 11, true); ctx.fillStyle = tok("--muted"); ctx.textAlign = "right";
      for (let k = 0; k <= top; k += top > 6 ? 2 : 1) ctx.fillText(String(k), x0 - 6, y0 + PH * (1 - k / top) + 4);
      ctx.textAlign = "center"; ctx.fillText("−6 s", x0 + 10, y0 + PH + 16); ctx.fillText("now", x0 + PW - 10, y0 + PH + 16); ctx.textAlign = "left";
      if (hist.length > 1) {
        ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, PW, PH); ctx.clip();
        ctx.strokeStyle = tok("--signal"); ctx.lineWidth = 2; ctx.beginPath();
        hist.forEach(([tt, e], i) => { const x = x0 + PW * (1 - (t - tt) / 6), y = y0 + PH * (1 - e / top); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
        ctx.stroke(); ctx.restore();
      }
      const e = hist.length ? hist[hist.length - 1][1] : 0, kd = kp.get() * DT * (1 + er.get() / 100), fac = 1 - kd;
      let st;
      if (mode() === "open") st = '<span class="bad">open loop: never looks at the hand</span>';
      else if (kp.get() === 0) st = '<span class="bad">k_p = 0: feedback switched off</span>';
      else if (fac >= 0) st = '<span class="ok">error × ' + fmt(fac) + " per tick: smooth</span>";
      else if (fac > -1) st = "<span>error × " + fmt(fac) + " per tick: overshoots, then settles</span>";
      else st = '<span class="bad">error × ' + fmt(fac) + " per tick: unstable</span>";
      out.innerHTML = "<span>error now <b>" + fmt(10 * e, 1) + " mm</b></span><span>k_p·Δt <b>" + fmt(kp.get() * DT) + "</b></span>" + st;
    }
    function loop(now) {
      if (!visible(cv)) { raf = 0; return; }
      acc += Math.min(0.1, (now - last) / 1000);
      last = now;
      while (acc >= DT) { step(); acc -= DT; }
      draw();
      raf = requestAnimationFrame(loop);
    }
    function kick() { if (!raf) { last = performance.now(); acc = 0; raf = requestAnimationFrame(loop); } }
    $("lp-bump").addEventListener("click", () => { qt = [qt[0] + rad(12), qt[1] - rad(15)]; kick(); });
    reset();
    draw();
    return () => { draw(); kick(); };
  });

  /* ---------- quiz ---------- */
  quiz($("u2-quiz"), [
    {
      q: "With \\(l = 12\\) cm, where is the hand at \\(\\theta_1 = 90°\\), \\(\\theta_2 = -90°\\)?",
      opts: ["(12, 12) cm", "(0, 24) cm", "(24, 0) cm", "(−12, 12) cm"],
      ok: 0,
      why: "The elbow is straight up at (0, 12). The forearm points at \\(90° - 90° = 0°\\), so it adds (12, 0).",
      miss: { 1: "That's \\(\\theta_2 = 0\\), the arm straight up.", 3: "Check the sign: the forearm angle is \\(\\theta_1 + \\theta_2 = 0°\\), along +x." },
    },
    {
      q: "What does the second column of \\(J\\) tell you?",
      opts: ["Where the elbow is", "How fast the hand moves, and which way, per rad/s of elbow speed with the shoulder held still", "The elbow's torque", "The y-coordinate of the hand"],
      ok: 1,
      why: "Columns are joints, rows are hand coordinates. Column 2 is \\(\\partial p / \\partial \\theta_2\\): the hand's velocity per unit elbow speed.",
    },
    {
      q: "Arm straight out, \\(\\theta_1 = \\theta_2 = 0\\). Then \\(J = \\begin{pmatrix} 0 & 0 \\\\ 24 & 12 \\end{pmatrix}\\). Which hand motion can't the joints produce?",
      opts: ["Up", "Down", "Along x, in or out along the arm", "None: two joints can always move a 2-D hand anywhere"],
      ok: 2,
      why: "Both columns point along y, and every hand velocity is a mix of the columns. No mix has an x part. That's a singularity, \\(\\det J = 0\\).",
    },
    {
      q: "At (30°, 60°), raising the hand at 1 cm/s takes \\(\\dot q = (5.51, -8.27)\\) °/s. What does 2 cm/s take?",
      opts: ["(5.51, −8.27) °/s, the same", "(11.02, −16.54) °/s", "(7.79, −11.70) °/s", "It depends on the gain"],
      ok: 1,
      why: "\\(\\dot q = J^{-1}\\dot p^*\\) is linear in \\(\\dot p^*\\) at a fixed pose. Double the request, double the joint speeds.",
    },
    {
      q: "What does the pseudoinverse return for \\(x + 2y = 5\\)?",
      opts: ["(5, 0)", "(0, 2.5)", "(1, 2)", "(1.67, 1.67)"],
      ok: 2,
      why: "\\(JJ^\\top = 1 + 4 = 5\\), so \\(J^+ = \\tfrac15(1, 2)^\\top\\) and \\(J^+ \\cdot 5 = (1, 2)\\), length 2.24. It points along the row (1, 2). All four options solve the equation; (1, 2) is the shortest.",
    },
    {
      q: "Two equations, one unknown: \\(q = 1\\) and \\(q = 3\\). The pseudoinverse answers 2. Where have you used the same formula before?",
      opts: ["Gradient boosting", "Ordinary least squares, \\(\\hat\\beta = (X^\\top X)^{-1}X^\\top y\\)", "Softmax", "PCA whitening"],
      ok: 1,
      why: "For a tall \\(J\\), \\(J^+ = (J^\\top J)^{-1}J^\\top\\), the least-squares solution. Linear regression is a pseudoinverse.",
    },
    {
      q: "With wrist_flex unlocked, three joints move a 2-D hand. What is the null space?",
      opts: ["Poses the arm can't reach", "Joint motions that leave the hand where it is", "The joints that are locked", "Hand directions the arm can't move in"],
      ok: 1,
      why: "\\(J\\nu = 0\\) for those motions. The pseudoinverse adds none of them, which is why it gives the smallest total joint speed for a given hand velocity.",
      miss: { 3: "That's what a singularity removes. The null space lives in joint space, not hand space." },
    },
    {
      q: "Still target, 30 Hz loop, \\(\\Delta p_{t+1} \\approx (1 - k_p\\Delta t)\\Delta p_t\\). Which gain overshoots every tick but still settles?",
      opts: ["\\(k_p = 10\\)", "\\(k_p = 20\\)", "\\(k_p = 45\\)", "\\(k_p = 70\\)"],
      ok: 2,
      why: "\\(1 - 45/30 = -0.5\\): the error flips sign each tick and halves. At 10 and 20 the factor is 0.67 and 0.33, a smooth approach. At 70 it's \\(-1.33\\), and the error grows.",
    },
    {
      q: "Damped least squares, \\(J^\\top(JJ^\\top + \\lambda^2 I)^{-1}\\), replaces \\(J^+\\) near singularities. What does it trade?",
      opts: ["Speed of computation for accuracy", "A little tracking error for bounded joint speeds", "Smoothness for a faster loop", "Nothing: it's exact when \\(\\lambda > 0\\)"],
      ok: 1,
      why: "The \\(\\lambda^2\\) keeps the matrix inside the inverse away from zero, so joint speeds stay finite. The price is that \\(J\\dot q\\) no longer exactly equals \\(\\dot p^*\\).",
    },
  ]);
})();
