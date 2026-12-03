/* Shared runtime for the course units: one lesson at a time, ticks, quizzes and canvas helpers. */
(function () {
  "use strict";
  const root = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const unit = document.body.dataset.unit;
  const KEY = "so101-course-v1";
  const UNITS = [
    { id: "u2", file: "unit-2.html", name: "2 Classical" },
    { id: "u3", file: "unit-3.html", name: "3 RL" },
    { id: "u4", file: "unit-4.html", name: "4 Imitation" },
    { id: "u5", file: "unit-5.html", name: "5 VLAs" },
  ];

  let store = {};
  try { store = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { store = {}; }
  const mine = (store[unit] = store[unit] || {});
  mine.done = mine.done || {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* storage blocked: progress lasts this visit */ } };

  /* ---------- drawing helpers ---------- */
  const tok = (n) => getComputedStyle(root).getPropertyValue(n).trim();
  function fit(cv, aspect, minH, maxH) {
    const w = Math.max(200, cv.clientWidth || (cv.parentElement && cv.parentElement.clientWidth) || 600);
    let h = Math.round(w * aspect);
    if (minH) h = Math.max(h, minH);
    if (maxH) h = Math.min(h, maxH);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    cv.style.height = h + "px";
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }
  function arrow(ctx, x0, y0, x1, y1, color, width) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
    if (L < 1) return;
    const ux = dx / L, uy = dy / L, hl = Math.min(10, L * 0.45);
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width || 2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - ux * hl * 0.8, y1 - uy * hl * 0.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - ux * hl - uy * hl * 0.45, y1 - uy * hl + ux * hl * 0.45);
    ctx.lineTo(x1 - ux * hl + uy * hl * 0.45, y1 - uy * hl - ux * hl * 0.45);
    ctx.closePath(); ctx.fill();
  }
  function font(ctx, size, mono, weight) {
    ctx.font = (weight || 400) + " " + size + "px " + (mono ? tok("--f-mono") : tok("--f-body"));
  }
  const fmt = (x, d) => { const n = d === undefined ? 2 : d; return (Math.abs(x) < 0.5 * Math.pow(10, -n) ? 0 : x).toFixed(n); };
  const deg = (r) => (r * 180) / Math.PI;
  const rad = (d) => (d * Math.PI) / 180;

  function hex(c) {
    c = c.replace("#", "");
    if (c.length === 3) c = c.split("").map((x) => x + x).join("");
    const n = parseInt(c, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function dot(ctx, x, y, r, col, ring) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI);
    if (ring) { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); } else { ctx.fillStyle = col; ctx.fill(); }
  }
  function label(ctx, text, x, y, col, size, align) {
    font(ctx, size || 12, true); ctx.fillStyle = col; ctx.textAlign = align || "left"; ctx.textBaseline = "middle";
    ctx.fillText(text, x, y);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  }
  /* pointer drag on a canvas; cb gets CSS-pixel coordinates */
  function drag(cv, cb, end) {
    let on = false;
    const at = (e) => { const r = cv.getBoundingClientRect(); cb(e.clientX - r.left, e.clientY - r.top, e.type === "pointerdown"); };
    cv.addEventListener("pointerdown", (e) => { on = true; try { cv.setPointerCapture(e.pointerId); } catch (_) { /* older browsers */ } at(e); });
    cv.addEventListener("pointermove", (e) => { if (on) at(e); });
    const stop = () => { if (on && end) end(); on = false; };
    cv.addEventListener("pointerup", stop);
    cv.addEventListener("pointercancel", stop);
  }
  const visible = (el) => { const l = el.closest(".lesson"); return !l || !l.hidden; };
  /* x-y axes inside box {x, y, w, h}; returns data-to-pixel maps */
  function axes(ctx, box, xr, yr, o) {
    o = o || {};
    const X = (v) => box.x + ((v - xr[0]) / (xr[1] - xr[0])) * box.w;
    const Y = (v) => box.y + box.h - ((v - yr[0]) / (yr[1] - yr[0])) * box.h;
    ctx.strokeStyle = tok("--grid"); ctx.lineWidth = 1; ctx.beginPath();
    (o.xt || []).forEach((t) => { ctx.moveTo(X(t), box.y); ctx.lineTo(X(t), box.y + box.h); });
    (o.yt || []).forEach((t) => { ctx.moveTo(box.x, Y(t)); ctx.lineTo(box.x + box.w, Y(t)); });
    ctx.stroke();
    ctx.strokeStyle = tok("--rule"); ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
    font(ctx, 11, true); ctx.fillStyle = tok("--muted");
    ctx.textAlign = "center";
    (o.xt || []).forEach((t) => ctx.fillText(o.fx ? o.fx(t) : String(t), X(t), box.y + box.h + 14));
    if (o.xl) ctx.fillText(o.xl, box.x + box.w / 2, box.y + box.h + 29);
    ctx.textAlign = "right";
    (o.yt || []).forEach((t) => ctx.fillText(o.fy ? o.fy(t) : String(t), box.x - 5, Y(t) + 4));
    if (o.yl) { ctx.save(); ctx.translate(11, box.y + box.h / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.fillText(o.yl, 0, 0); ctx.restore(); }
    ctx.textAlign = "left";
    return { X, Y };
  }
  function line(ctx, pts, col, width, dash) {
    if (pts.length < 2) return;
    ctx.strokeStyle = col; ctx.lineWidth = width || 2; if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
    ctx.setLineDash([]);
  }
  /* seeded random numbers so sims replay the same way */
  function rng(seed) {
    let a = seed >>> 0;
    const u = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const n = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
    return { u, n };
  }

  /* range sliders with a live label in <b id="{id}-v"> */
  function range(id, show, cb) {
    const r = $(id), out = $(id + "-v");
    const label = () => { if (out) out.textContent = show(Number(r.value)); };
    r.addEventListener("input", () => { label(); if (cb) cb(Number(r.value)); });
    label();
    return { get: () => Number(r.value), set: (v) => { r.value = v; label(); }, el: r };
  }
  /* segmented buttons inside #id, each with data-v */
  function seg(id, cb) {
    const box = $(id);
    let val = (box.querySelector('[aria-pressed="true"]') || box.querySelector("button")).dataset.v;
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      val = b.dataset.v;
      box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      if (cb) cb(val);
    });
    return () => val;
  }

  /* ---------- sims start when their lesson is first shown ---------- */
  const sims = {};
  let current = null;
  function sim(elId, init) {
    const el = $(elId);
    if (!el) return;
    const lesson = el.closest(".lesson");
    const lid = lesson ? lesson.dataset.key : "_";
    (sims[lid] = sims[lid] || []).push({ el, init, draw: null, started: false });
  }
  function start(lid) {
    (sims[lid] || []).forEach((s) => {
      if (!s.started) {
        s.started = true;
        try { s.draw = s.init(s.el) || null; } catch (e) { console.error("sim " + s.el.id, e); }
      } else if (s.draw) {
        s.draw();
      }
    });
  }
  const redraw = () => (sims[current] || []).forEach((s) => { if (s.draw) s.draw(); });
  let rt = 0;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(redraw, 80); });
  new MutationObserver(redraw).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  if (mq.addEventListener) mq.addEventListener("change", redraw);

  /* ---------- MathJax for content rendered later ---------- */
  function typeset(el) {
    const mj = window.MathJax;
    if (mj && mj.startup && mj.startup.promise && mj.typesetPromise) mj.startup.promise.then(() => mj.typesetPromise([el])).catch(() => {});
  }

  /* ---------- quiz ---------- */
  function quiz(el, qs) {
    let picks = [];
    function render() {
      picks = qs.map(() => null);
      el.innerHTML = "";
      el.className = "quiz";
      qs.forEach((q, i) => {
        const box = document.createElement("div");
        box.className = "q";
        box.innerHTML = '<p class="q-text"><span class="qn">' + (i + 1) + "/" + qs.length + "</span>" + q.q + '</p><div class="opts"></div><p class="why" hidden></p>';
        const opts = box.querySelector(".opts"), why = box.querySelector(".why");
        q.opts.forEach((t, j) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "opt";
          b.innerHTML = '<span class="mk">' + "abcde"[j] + "</span><span>" + t + "</span>";
          b.addEventListener("click", () => {
            if (picks[i] !== null) return;
            picks[i] = j;
            const ok = j === q.ok;
            b.classList.add(ok ? "right" : "wrong");
            if (!ok) opts.children[q.ok].classList.add("right");
            opts.querySelectorAll("button").forEach((x) => { x.disabled = true; x.style.opacity = "1"; });
            const hint = !ok && q.miss && q.miss[j] ? q.miss[j] + " " : "";
            why.innerHTML = (ok ? "Right. " : "Not quite. ") + hint + q.why;
            why.className = "why " + (ok ? "ok" : "no");
            why.hidden = false;
            typeset(why);
            tally();
          });
          opts.appendChild(b);
        });
        el.appendChild(box);
      });
      const sc = document.createElement("div");
      sc.className = "score";
      sc.id = el.id + "-score";
      el.appendChild(sc);
      tally();
      typeset(el);
    }
    function tally() {
      const sc = $(el.id + "-score");
      const n = picks.filter((p) => p !== null).length;
      const right = picks.filter((p, i) => p === qs[i].ok).length;
      if (n < qs.length) {
        sc.innerHTML = "<span>" + n + " of " + qs.length + " answered · " + right + " right so far</span>";
        return;
      }
      const best = Math.max(right, mine.quiz || 0);
      mine.quiz = best;
      mine.quizOf = qs.length;
      save();
      meter();
      sc.innerHTML = "<span><b>" + right + " / " + qs.length + "</b>" + (right === qs.length ? " · all right" : " · best " + best + " / " + qs.length) + '</span><button type="button" class="primary">Try again</button>';
      sc.querySelector("button").addEventListener("click", () => { render(); el.scrollIntoView({ block: "start" }); });
    }
    render();
  }

  /* ---------- lessons ---------- */
  const lessons = Array.from(document.querySelectorAll(".lesson"));
  /* ids move to data-key so the hash never triggers the browser's own jump-to-anchor */
  lessons.forEach((l) => { l.dataset.key = l.id; l.removeAttribute("id"); });
  const hubHref = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === "file:" ? "../so101-study.html#course" : "../index.html#course";

  function meter() {
    const content = lessons.filter((l) => l.dataset.key !== "quiz");
    const n = content.filter((l) => mine.done[l.dataset.key]).length;
    const fill = $("u-fill"), txt = $("u-text");
    if (fill) fill.style.width = (100 * n) / content.length + "%";
    if (txt) txt.textContent = n + " of " + content.length + " lessons" + (mine.quiz != null ? " · quiz " + mine.quiz + "/" + (mine.quizOf || "?") : "");
    document.querySelectorAll(".side a").forEach((a) => {
      const id = a.getAttribute("href").slice(1);
      const d = !!mine.done[id] || (id === "quiz" && mine.quiz != null);
      a.classList.toggle("done", d);
      const n2 = a.querySelector(".n");
      if (n2) n2.textContent = d ? "✓" : n2.dataset.n;
    });
  }

  function build() {
    const back = $("hub-link");
    if (back) back.href = hubHref;
    const nav = $("unit-nav");
    if (nav) nav.innerHTML = UNITS.map((u) => '<a href="' + u.file + '"' + (u.id === unit ? ' aria-current="page"' : "") + ">" + u.name + "</a>").join("");
    const list = $("lesson-list");
    lessons.forEach((l, i) => {
      const last = i === lessons.length - 1;
      const num = l.dataset.key === "quiz" ? "Q" : String(i + 1);
      if (list) {
        const li = document.createElement("li");
        li.innerHTML = '<a href="#' + l.dataset.key + '"><span class="n" data-n="' + num + '">' + num + '</span><span class="t">' + l.dataset.title + "</span></a>";
        list.appendChild(li);
      }
      const h2 = l.querySelector("h2");
      const eb = document.createElement("div");
      eb.className = "eyebrow";
      const ref = l.dataset.ref ? ' · <a href="https://arxiv.org/html/2510.12403v1#' + l.dataset.ref + '" target="_blank" rel="noopener">tutorial §' + l.dataset.sec + "</a>" : "";
      eb.innerHTML = (l.dataset.key === "quiz" ? "Quiz" : "Lesson " + (i + 1) + " of " + (lessons.length - 1)) + (l.dataset.min ? " · about " + l.dataset.min + " min" : "") + ref;
      if (h2) h2.before(eb);
      const foot = document.createElement("div");
      foot.className = "lesson-nav";
      const prev = i > 0 ? '<a href="#' + lessons[i - 1].dataset.key + '">← ' + lessons[i - 1].dataset.title + "</a>" : '<a href="' + hubHref + '">← Study hub</a>';
      let next;
      if (!last) next = '<button type="button" class="primary" data-next="' + lessons[i + 1].dataset.key + '">Done · next: ' + lessons[i + 1].dataset.title + " →</button>";
      else {
        const k = UNITS.findIndex((u) => u.id === unit);
        next = k < UNITS.length - 1 ? '<a href="' + UNITS[k + 1].file + '">Next unit: ' + UNITS[k + 1].name.replace(/^\d /, "") + " →</a>" : '<a href="' + hubHref + '">Back to the study hub →</a>';
      }
      foot.innerHTML = prev + next;
      l.appendChild(foot);
      const btn = foot.querySelector("button[data-next]");
      if (btn) btn.addEventListener("click", () => { mine.done[l.dataset.key] = true; save(); meter(); location.hash = btn.dataset.next; });
    });
  }

  function show(id) {
    const l = lessons.find((x) => x.dataset.key === id) || lessons[0];
    lessons.forEach((x) => { x.hidden = x !== l; });
    current = l.dataset.key;
    document.querySelectorAll(".side a").forEach((a) => {
      if (a.getAttribute("href") === "#" + l.dataset.key) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    const cur = document.querySelector('.side a[aria-current="page"]');
    if (cur && cur.scrollIntoView && window.innerWidth < 860) cur.scrollIntoView({ block: "nearest", inline: "center" });
    start(l.dataset.key);
  }

  function boot() {
    build();
    meter();
    show(location.hash.slice(1));
    window.addEventListener("hashchange", () => {
      show(location.hash.slice(1));
      window.scrollTo(0, 0);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else setTimeout(boot, 0);

  window.Course = { $, tok, fit, arrow, font, fmt, deg, rad, range, seg, sim, quiz, typeset, hex, dot, label, drag, visible, axes, line, rng };
})();
