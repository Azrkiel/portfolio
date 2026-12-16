/* Kevin Jiang · The Museum of Mirum
   No framework. Every exhibit is drawn from the same math Mirum uses, in a few hundred lines. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;
  const glider = window.GliderModel;
  let wingSpec = { ...glider.defaults };

  const css = (name, fallback) => getComputedStyle(root).getPropertyValue(name).trim() || fallback;
  const hexA = (hex, a) => {
    const h = hex.replace("#", "");
    return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
  };

  /* Runs `draw(now)` every frame while the canvas is on screen; once when motion is reduced. */
  function animateWhileVisible(canvas, draw) {
    let raf = 0, visible = false;
    const loop = (now) => { draw(now); raf = requestAnimationFrame(loop); };
    const start = () => { if (!raf && visible && !document.hidden && !reduceMotion) raf = requestAnimationFrame(loop); };
    const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(canvas);
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
    return { redraw: () => draw(performance.now()) };
  }

  function fitCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(1, rect.width), H = Math.max(1, rect.height);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, W, H };
  }

  /* ───────────────── hero: B-rep topology, checked live ───────────────── */
  const topology = (() => {
    const canvas = $("#topology");
    if (!canvas) return null;
    let ctx, W, H;
    const ink = css("--ink", "#9db7ff");
    const ok = css("--ok", "#5fd39a");

    // A 2.4 × 1.6 × 0.8 block, and the same block with a square through-hole.
    const a = 1.2, b = 0.8, c = 0.4, h = 0.36;
    const box = (sx, sy, sz) => [
      [-sx, -sy, -sz], [sx, -sy, -sz], [sx, sy, -sz], [-sx, sy, -sz],
      [-sx, -sy, sz], [sx, -sy, sz], [sx, sy, sz], [-sx, sy, sz],
    ];
    const boxEdges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
    const outer = box(a, b, c);
    const inner = box(h, h, c);
    const solids = [
      { name: "Box", V: 8, E: 12, F: 6, R: 0, S: 1, G: 0 },
      { name: "Box with a through-hole", V: 16, E: 24, F: 10, R: 2, S: 1, G: 1 },
    ];
    let which = 0, morph = 0, lastSwitch = performance.now();
    let yaw = -0.6, pitch = 0.62, dragging = false, lastX = 0;

    const nameEl = $("#eulerName"), checkEl = $("#eulerCheck");
    const label = () => {
      const s = solids[which];
      nameEl.textContent = s.name;
      checkEl.textContent = `${s.V} − ${s.E} + ${s.F} − ${s.R} = 2(${s.S} − ${s.G}) ✓`;
    };

    const project = ([x, y, z], scale) => {
      const x1 = x * Math.cos(yaw) - y * Math.sin(yaw);
      const y1 = x * Math.sin(yaw) + y * Math.cos(yaw);
      const d = y1 * Math.cos(pitch) - z * Math.sin(pitch);
      const zz = y1 * Math.sin(pitch) + z * Math.cos(pitch);
      const k = 6 / (6 + d);
      return [W / 2 + x1 * scale * k, H * 0.44 - zz * scale * k, d];
    };

    const resize = () => { ({ ctx, W, H } = fitCanvas(canvas)); draw(performance.now()); };

    const line = (p, q, alpha, width) => {
      ctx.strokeStyle = hexA(ink, alpha);
      ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    };

    function draw(now) {
      if (!ctx) return;
      if (!reduceMotion && !dragging) yaw += 0.0035;
      if (!reduceMotion && now - lastSwitch > 4200) { which = 1 - which; lastSwitch = now; label(); }
      const target = which;
      morph += (target - morph) * (reduceMotion ? 1 : 0.06);

      ctx.clearRect(0, 0, W, H);
      // blueprint grid
      ctx.strokeStyle = "rgba(148,163,196,0.07)";
      ctx.lineWidth = 1;
      for (let x = 0.5; x < W; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0.5; y < H; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

      const scale = Math.min(W, H) * 0.3;
      const P = (p) => project(p, scale);
      const po = outer.map(P);
      const pi = inner.map(P);
      const depthAlpha = (p, q) => 0.35 + 0.6 * (1 - Math.min(1, Math.max(0, ((p[2] + q[2]) / 2 + 1.4) / 2.8)));

      ctx.lineCap = "round";
      // faint face fill on top face
      ctx.fillStyle = hexA(ink, 0.05);
      ctx.beginPath(); [4, 5, 6, 7].forEach((i, n) => (n ? ctx.lineTo(po[i][0], po[i][1]) : ctx.moveTo(po[i][0], po[i][1]))); ctx.closePath(); ctx.fill();

      boxEdges.forEach(([i, j]) => line(po[i], po[j], depthAlpha(po[i], po[j]), 1.4));
      if (morph > 0.01) {
        // inner loops on top and bottom faces (R = 2), highlighted
        boxEdges.forEach(([i, j], n) => {
          const isLoop = n < 8;
          ctx.strokeStyle = isLoop ? hexA(ok, 0.9 * morph) : hexA(ink, depthAlpha(pi[i], pi[j]) * morph);
          ctx.lineWidth = isLoop ? 1.6 : 1.1;
          ctx.beginPath(); ctx.moveTo(pi[i][0], pi[i][1]); ctx.lineTo(pi[j][0], pi[j][1]); ctx.stroke();
        });
      }
      // vertices
      const dots = morph > 0.5 ? po.concat(pi) : po;
      ctx.fillStyle = ink;
      dots.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill(); });

      // corner registration marks
      ctx.strokeStyle = hexA(ink, 0.4);
      ctx.lineWidth = 1;
      const m = 12, L = 14;
      [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([x, y, sx, sy]) => {
        ctx.beginPath(); ctx.moveTo(x, y + sy * L); ctx.lineTo(x, y); ctx.lineTo(x + sx * L, y); ctx.stroke();
      });
    }

    canvas.addEventListener("pointerdown", (e) => { dragging = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      yaw += (e.clientX - lastX) * 0.01; lastX = e.clientX;
      if (reduceMotion) draw(performance.now());
    });
    const end = () => { dragging = false; };
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
    canvas.addEventListener("dblclick", () => { which = 1 - which; lastSwitch = performance.now(); label(); draw(performance.now()); });

    new ResizeObserver(resize).observe(canvas);
    animateWhileVisible(canvas, draw);
    label();
    return { toggle() { which = 1 - which; lastSwitch = performance.now(); label(); draw(performance.now()); } };
  })();

  /* ───────────────── gallery 01: NACA 4-digit explorer ───────────────── */
  const naca = (() => {
    const field = $("#nacaCode"), svg = $("#nacaSvg"), readout = $("#nacaReadout");
    if (!field || !svg) return null;
    const NS = "http://www.w3.org/2000/svg";
    const el = (name, attrs) => { const n = document.createElementNS(NS, name); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };

    const profile = (m, p, t, n = 90) => {
      const up = [], lo = [], cam = [];
      for (let i = 0; i <= n; i++) {
        const x = 0.5 * (1 - Math.cos((Math.PI * i) / n));
        const yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
        let yc = 0, dy = 0;
        if (m > 0) {
          if (x < p) { yc = (m / (p * p)) * (2 * p * x - x * x); dy = (2 * m / (p * p)) * (p - x); }
          else { yc = (m / ((1 - p) ** 2)) * (1 - 2 * p + 2 * p * x - x * x); dy = (2 * m / ((1 - p) ** 2)) * (p - x); }
        }
        const th = Math.atan(dy);
        up.push([x - yt * Math.sin(th), yc + yt * Math.cos(th)]);
        lo.push([x + yt * Math.sin(th), yc - yt * Math.cos(th)]);
        cam.push([x, yc]);
      }
      return { up, lo, cam };
    };

    const render = (code) => {
      const m = Number(code[0]) / 100, p = Number(code[1]) / 10, t = Number(code.slice(2)) / 100;
      const { up, lo, cam } = profile(m, p, t);
      const ys = up.concat(lo).map((q) => q[1]);
      const top = Math.max(...ys), bot = Math.min(...ys);
      const s = Math.min(860, 200 / Math.max(0.05, top - bot));
      const x0 = 500 - s / 2, mid = 120 + ((top + bot) / 2) * s;
      const X = (x) => (x0 + x * s).toFixed(1), Y = (y) => (mid - y * s).toFixed(1);
      const path = up.slice().reverse().concat(lo.slice(1)).map(([x, y], i) => `${i ? "L" : "M"}${X(x)} ${Y(y)}`).join("") + "Z";

      const g = el("g", {});
      g.append(el("line", { class: "af-chord", x1: X(0), y1: Y(0), x2: X(1), y2: Y(0) }));
      for (let i = 1; i < 10; i++) {
        const k = Math.round((i / 10) ** 1.6 * 90);
        g.append(el("line", { class: "af-rib", x1: X(up[k][0]), y1: Y(up[k][1]), x2: X(lo[k][0]), y2: Y(lo[k][1]) }));
      }
      g.append(el("path", { class: "af-fill", d: path }));
      g.append(el("path", { class: "af-camber", d: cam.map(([x, y], i) => `${i ? "L" : "M"}${X(x)} ${Y(y)}`).join("") }));
      if (m > 0) g.append(el("circle", { class: "af-dot", cx: X(p), cy: Y(m), r: 4 }));
      const le = el("text", { class: "af-text", x: X(0) - 6, y: Y(0) + 22, "text-anchor": "middle" }); le.textContent = "LE";
      const te = el("text", { class: "af-text", x: X(1) + 6, y: Y(0) + 22, "text-anchor": "middle" }); te.textContent = "TE";
      g.append(le, te);
      const desc = svg.querySelector("desc");
      svg.replaceChildren(desc, g);
      readout.textContent = m > 0
        ? `NACA ${code} · max camber ${Math.round(m * 100)}% at ${Math.round(p * 100)}% chord · thickness ${Math.round(t * 100)}%`
        : `NACA ${code} · symmetric · thickness ${Math.round(t * 100)}%`;
    };

    const check = () => {
      const code = field.value.replace(/\D/g, "").slice(0, 4);
      if (field.value !== code) field.value = code;
      const valid = /^\d{4}$/.test(code) && Number(code.slice(2)) >= 1 && Number(code.slice(2)) <= 40 && !(code[0] !== "0" && code[1] === "0");
      field.setAttribute("aria-invalid", String(!valid && code.length === 4));
      if (valid) render(code);
      else if (code.length === 4) readout.textContent = "Try a code like 0012, 2412 or 4415: camber, its position, then thickness 01–40.";
      return valid;
    };
    field.addEventListener("input", check);
    check();
    return { set(code) { field.value = code; return check(); } };
  })();

  /* ───────────────── console (defined early; the flight lab prints to it) ───────────────── */
  const con = $("#console"), out = $("#consoleOut"), input = $("#consoleInput");
  let lastOpener = null, greeted = false;
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const print = (html, cls) => {
    const line = document.createElement("div");
    if (cls) line.className = cls;
    line.innerHTML = html;
    out.append(line);
    out.scrollTop = out.scrollHeight;
  };
  function openConsole() {
    if (!con.hidden) { input.focus(); return; }
    lastOpener = document.activeElement;
    con.hidden = false;
    if (!greeted) {
      greeted = true;
      print("<b>mirum@kevin</b>. Type <i>help</i> for commands, or <i>tour</i> to walk the museum.");
    }
    input.focus();
  }
  function closeConsole() {
    con.hidden = true;
    if (lastOpener && document.contains(lastOpener)) lastOpener.focus();
  }

  /* ───────────────── the sigil: wireframe polyhedral wing ───────────────── */
  const sigil = (() => {
    const canvas = $("#sigil");
    if (!canvas) return null;
    const ctx = canvas.getContext("2d");
    let W = 0, H = 0, DPR = 1;
    let ink = "#f2f2ff";
    let bgLayer = null;


    // ── geometry ──
    // NACA 2412-ish airfoil, cosine-spaced, closed loop (upper TE→LE→lower TE)
    const airfoil = (() => {
      const m = 0.02, p = 0.4, t = 0.12, n = 12;
      const up = [], lo = [];
      for (let i = 0; i <= n; i++) {
        const x = 0.5 * (1 - Math.cos((Math.PI * i) / n));
        const yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1015 * x ** 4);
        const yc = x < p ? (m / (p * p)) * (2 * p * x - x * x) : (m / ((1 - p) ** 2)) * (1 - 2 * p + 2 * p * x - x * x);
        up.push([x, yc + yt]);
        lo.push([x, yc - yt]);
      }
      return up.reverse().concat(lo.slice(1));
    })();

    const BREAK = 0.55;         // Mirum's polyhedral break
    const STATIONS = 10;
    const geometryScale = 5.2 / glider.defaults.span_m;

    const wingStation = (s, side) => {
      const station = glider.wingStation(wingSpec, s);
      const chord = station.chord * geometryScale;
      const sweep = station.x * geometryScale;
      const z = station.z * geometryScale;
      const twist = -station.twist;
      return airfoil.map(([x, y]) => {
        const xr = x * chord;
        const yr = y * chord;
        const xt = xr * Math.cos(twist) - yr * Math.sin(twist);
        const zt = xr * Math.sin(twist) + yr * Math.cos(twist);
        return [xt + sweep - 0.25 * glider.defaults.root_chord_m * geometryScale - 0.1, side * station.y * geometryScale, z + zt];
      });
    };

    let ribs = [], breakRibs = [];
    const rebuildWing = () => {
      ribs = [];
      for (const side of [1, -1]) {
        for (let i = 0; i < STATIONS; i++) {
          const s = i / (STATIONS - 1);
          ribs.push({ side, s, pts: wingStation(s, side) });
        }
      }
      breakRibs = [1, -1].map((side) => ({ side, s: BREAK, pts: wingStation(BREAK, side), brk: true }));
    };
    rebuildWing();

    // fuselage pod: rings along X
    const fuselage = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const x = -1.15 + u * 3.6;
      const r = 0.16 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.7 + 0.015;
      const ring = [];
      for (let k = 0; k <= 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        ring.push([x, Math.cos(a) * r, Math.sin(a) * r - 0.06]);
      }
      fuselage.push(ring);
    }
    // tail: H-stab and fin
    const tailX = 2.25;
    const hstab = [[tailX, -0.62, 0.0], [tailX + 0.32, -0.62, 0.0], [tailX + 0.4, 0, 0.0], [tailX + 0.32, 0.62, 0.0], [tailX, 0.62, 0.0], [tailX - 0.12, 0, 0.0]];
    const fin = [[tailX - 0.05, 0, 0.02], [tailX + 0.22, 0, 0.5], [tailX + 0.4, 0, 0.5], [tailX + 0.42, 0, 0.0]];

    // ── view state ──
    let yaw = -0.7, pitch = 0.42, roll = 0;
    let vyaw = reduceMotion ? 0 : 0.0028;
    let dragging = false, lastX = 0, lastY = 0, pointerX = 0, pointerY = 0;
    let t0 = performance.now();
    let running = false, visible = true, raf = 0;
    let flightProgress = null;

    const project = (p, cx, cy, scale, bob) => {
      let [x, y, z] = p;
      z += bob;
      // yaw (around Z — vertical)
      let x1 = x * Math.cos(yaw) - y * Math.sin(yaw);
      let y1 = x * Math.sin(yaw) + y * Math.cos(yaw);
      // roll (around X)
      let y2 = y1 * Math.cos(roll) - z * Math.sin(roll);
      let z2 = y1 * Math.sin(roll) + z * Math.cos(roll);
      // pitch (around screen-horizontal axis): tilt so we look slightly from above
      let x3 = x1;
      let d = x3 * Math.cos(pitch) + z2 * Math.sin(pitch); // depth
      let zz = -x3 * Math.sin(pitch) + z2 * Math.cos(pitch);
      const f = 7.5;
      const k = f / (f + d);
      return [cx + y2 * scale * k, cy - zz * scale * k, d];
    };

    const readInk = () => {
      ink = getComputedStyle(root).getPropertyValue("--ink").trim() || "#f2f2ff";
    };

    const withAlpha = (a) => {
      // ink is hex (#rrggbb)
      const h = ink.replace("#", "");
      const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
      return `rgba(${r},${g},${b},${a})`;
    };

    // static layer: corner registration marks
    const buildBackground = () => {
      bgLayer = document.createElement("canvas");
      bgLayer.width = W * DPR;
      bgLayer.height = H * DPR;
      const b = bgLayer.getContext("2d");
      b.scale(DPR, DPR);
      // corner registration marks
      b.strokeStyle = withAlpha(0.4);
      b.lineWidth = 1;
      const m = 10, L = 14;
      [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([x, y, sx, sy]) => {
        b.beginPath();
        b.moveTo(x, y + sy * L); b.lineTo(x, y); b.lineTo(x + sx * L, y);
        b.stroke();
      });
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      W = Math.max(1, rect.width);
      H = Math.max(1, rect.height);
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      readInk();
      buildBackground();
      draw(performance.now());
    };

    const poly = (pts, close) => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      if (close) ctx.closePath();
      ctx.stroke();
    };

    const draw = (now) => {
      const t = (now - t0) / 1000;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (bgLayer) ctx.drawImage(bgLayer, 0, 0, W, H);

      const flying = flightProgress !== null;
      const progress = flightProgress || 0;
      const cx = flying ? W * (0.30 + 0.42 * progress) : W / 2;
      const cy = flying ? H * (0.5 - 0.16 * Math.sin(progress * Math.PI) + 0.12 * progress ** 2) : H / 2;
      const scale = Math.min(W, H) * 0.135 * (flying ? 0.76 - 0.15 * progress : 1);
      const bob = reduceMotion ? 0 : Math.sin(t * 0.9) * 0.06;
      roll = reduceMotion ? 0 : flying ? Math.sin(progress * Math.PI * 2) * 0.15 : Math.sin(t * 0.6) * 0.06 + pointerX * 0.08;
      const pitchNow = pitch + pointerY * 0.1;
      const savedPitch = pitch;
      pitch = pitchNow;

      // project everything
      const P = (p) => project(p, cx, cy, scale, bob);
      const pr = ribs.map((r) => ({ ...r, q: r.pts.map(P) }));
      const pb = breakRibs.map((r) => ({ ...r, q: r.pts.map(P) }));

      if (flying) {
        ctx.strokeStyle = withAlpha(0.35);
        ctx.lineWidth = 0.8;
        ctx.setLineDash([3, 7]);
        ctx.beginPath(); ctx.moveTo(W * 0.12, H * 0.78); ctx.lineTo(W * 0.88, H * 0.78); ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < 9; i++) {
          const x = W * (((i / 9 - progress * 0.5) % 1 + 1) % 1);
          const y = H * (0.3 + (i % 4) * 0.1);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - W * 0.05, y); ctx.stroke();
        }
      }

      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      // fuselage rings + stringers
      const fq = fuselage.map((ring) => ring.map(P));
      ctx.lineWidth = 0.7;
      fq.forEach((ring) => { ctx.strokeStyle = withAlpha(0.35); poly(ring, true); });
      for (let k = 0; k < 16; k += 2) {
        ctx.strokeStyle = withAlpha(0.28);
        poly(fq.map((ring) => ring[k]));
      }
      // tail
      ctx.strokeStyle = withAlpha(0.7);
      ctx.lineWidth = 0.9;
      poly(hstab.map(P), true);
      poly(fin.map(P), true);

      // spanwise stringers (connect same airfoil index across ribs)
      [1, -1].forEach((side) => {
        const sideRibs = pr.filter((r) => r.side === side).sort((a, b) => a.s - b.s);
        const n = sideRibs[0].q.length;
        for (let j = 0; j < n; j++) {
          const isEdge = j === 0 || j === Math.floor(n / 2);
          ctx.strokeStyle = withAlpha(isEdge ? 0.95 : 0.32);
          ctx.lineWidth = isEdge ? 1.2 : 0.6;
          poly(sideRibs.map((r) => r.q[j]));
        }
      });

      // ribs
      pr.forEach((r) => {
        const tip = r.s === 1 || r.s === 0;
        ctx.strokeStyle = withAlpha(tip ? 0.95 : 0.6);
        ctx.lineWidth = tip ? 1.2 : 0.8;
        poly(r.q, true);
      });
      // polyhedral break, dashed
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = withAlpha(0.9);
      ctx.lineWidth = 1;
      pb.forEach((r) => poly(r.q, true));
      ctx.setLineDash([]);

      // annotation: dihedral callout at the right break
      const brk = pb[0].q[0];
      ctx.fillStyle = withAlpha(0.85);
      ctx.strokeStyle = withAlpha(0.6);
      ctx.lineWidth = 0.7;
      const lx = brk[0] + 40, ly = brk[1] - 46;
      ctx.beginPath(); ctx.moveTo(brk[0], brk[1]); ctx.lineTo(lx, ly); ctx.lineTo(lx + 64, ly); ctx.stroke();
      ctx.beginPath(); ctx.arc(brk[0], brk[1], 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.font = `10px "IBM Plex Mono", monospace`;
      ctx.fillText(`Γ ${wingSpec.dihedral_deg}°`, lx + 2, ly - 5);

      pitch = savedPitch;
    };

    const loop = (now) => {
      if (!dragging) yaw += vyaw;
      draw(now);
      raf = running ? requestAnimationFrame(loop) : 0;
    };
    const start = () => {
      if (running || reduceMotion || !visible || flightProgress !== null || document.hidden) return;
      running = true;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    // interaction
    canvas.addEventListener("pointerdown", (e) => {
      if (flightProgress !== null) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      const rect = canvas.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      if (!dragging) return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      yaw += dx * 0.008;
      pitch = Math.max(-0.2, Math.min(1.2, pitch + dy * 0.005));
      vyaw = Math.sign(dx || 1) * Math.min(0.02, Math.abs(dx) * 0.0006 + 0.0022);
      lastX = e.clientX;
      lastY = e.clientY;
      if (!running) draw(performance.now());
    });
    const endDrag = () => { dragging = false; };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("pointerleave", () => { pointerX = 0; pointerY = 0; });

    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      visible ? start() : stop();
    }).observe(canvas);
    new ResizeObserver(resize).observe(canvas);
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));

    // fonts change label metrics; redraw once loaded
    document.fonts && document.fonts.ready.then(() => draw(performance.now()));

    resize();
    start();

    return {
      repaint() {
        readInk();
        buildBackground();
        draw(performance.now());
      },
      update() { rebuildWing(); draw(performance.now()); },
      async fly(onProgress) {
        if (reduceMotion) { onProgress(1); return; }
        stop();
        dragging = false;
        const savedYaw = yaw, savedPitch = pitch;
        yaw = -1.05; pitch = 0.35;
        flightProgress = 0;
        const began = performance.now();
        await new Promise((resolve) => {
          const tick = (now) => {
            flightProgress = Math.min(1, (now - began) / 4000);
            draw(now); onProgress(flightProgress);
            if (flightProgress < 1) requestAnimationFrame(tick);
            else resolve();
          };
          requestAnimationFrame(tick);
        });
        flightProgress = null;
        yaw = savedYaw; pitch = savedPitch;
        draw(performance.now()); start();
      },
    };
  })();



  /* ───────────────── compact Mirum flight lab ───────────────── */
  const wingInputs = $$("[data-wing]");
  const launchButton = $("#launchGlider");
  const pilotInput = $("#pilotName");
  const flightStatus = $("#flightStatus");
  const telemetry = $("#flightTelemetry");
  const flightBoard = $("#flightBoard");
  let flightBusy = false, boardBusy = false;
  try { pilotInput.value = localStorage.getItem("kj-pilot") || ""; } catch (e) { /* optional storage */ }

  function updateWing() {
    const labels = {
      span_m: ["#spanValue", `${wingSpec.span_m.toFixed(2)} m`],
      root_chord_m: ["#chordValue", `${wingSpec.root_chord_m.toFixed(3).replace(/0$/, "")} m`],
      taper: ["#taperValue", wingSpec.taper.toFixed(2)],
      dihedral_deg: ["#dihedralValue", `${wingSpec.dihedral_deg}°`],
    };
    for (const field of wingInputs) {
      const [selector, value] = labels[field.dataset.wing];
      $(selector).textContent = value;
      field.setAttribute("aria-valuetext", value);
    }
    sigil?.update();
    try {
      const estimate = glider.evaluate(wingSpec);
      $("#flightEstimate").textContent = `~${estimate.distance_m.toFixed(1)} m range · L/D ${estimate.glide_ratio.toFixed(1)} · ${estimate.mass_g} g`;
      launchButton.disabled = flightBusy;
      flightStatus.textContent = "Ready for takeoff.";
    } catch (error) {
      $("#flightEstimate").textContent = "Adjust the wing to fly.";
      flightStatus.textContent = error.message;
      launchButton.disabled = true;
    }
  }
  wingInputs.forEach((field) => field.addEventListener("input", () => {
    if (flightBusy) return;
    wingSpec[field.dataset.wing] = Number(field.value);
    updateWing();
  }));
  $("#resetGlider").addEventListener("click", () => {
    if (flightBusy) return;
    wingSpec = { ...glider.defaults };
    wingInputs.forEach((field) => { field.value = wingSpec[field.dataset.wing]; });
    updateWing();
  });
  updateWing();

  async function deskRequest(path, data) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const response = await fetch(path, { signal: controller.signal, cache: "no-store",
        ...(data ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) } : {}) });
      if (!response.ok) {
        const body = response.headers.get("content-type")?.includes("application/json") ? await response.json() : {};
        const error = new Error(body.error || "Flight log unavailable.");
        error.offline = [404, 405, 500, 501, 502, 503, 504].includes(response.status);
        error.confirmedOffline = [404, 405, 501].includes(response.status);
        throw error;
      }
      if (!response.headers.get("content-type")?.includes("application/json")) {
        const error = new Error("Flight log unavailable."); error.offline = true; error.confirmedOffline = true; throw error;
      }
      return await response.json();
    } catch (error) {
      if (error.name === "AbortError" || error instanceof TypeError) error.offline = true;
      throw error;
    } finally { clearTimeout(timeout); }
  }

  async function loadLeaderboard() {
    if (boardBusy) return;
    boardBusy = true;
    const refresh = $("#refreshBoard"), status = $("#boardStatus"), rows = $("#leaderboardRows");
    refresh.disabled = true;
    status.textContent = "Loading flight log…";
    try {
      const reply = await deskRequest("/api/leaderboard");
      if (reply.model !== glider.version || !Array.isArray(reply.entries)) throw new Error("Unsupported flight log.");
      const fragment = document.createDocumentFragment();
      for (const [i, entry] of reply.entries.entries()) {
        const spec = glider.validate(entry.spec);
        if (typeof entry.pilot !== "string" || !Number.isFinite(entry.distance_m)) throw new Error("Invalid flight log.");
        const row = document.createElement("tr");
        const rank = document.createElement("td"), pilot = document.createElement("td"), distance = document.createElement("td");
        rank.textContent = String(i + 1);
        const name = document.createElement("strong"), specs = document.createElement("small");
        name.textContent = entry.pilot;
        specs.textContent = `${spec.span_m.toFixed(2)} m span · ${Number(spec.root_chord_m.toFixed(3))} m chord · ${spec.taper.toFixed(2)} taper · ${spec.dihedral_deg}°`;
        pilot.append(name, specs);
        distance.textContent = `${entry.distance_m.toFixed(1)} m`;
        row.append(rank, pilot, distance); fragment.append(row);
      }
      rows.replaceChildren(fragment);
      $(".flight-table").hidden = !reply.entries.length;
      status.textContent = reply.entries.length ? "Furthest estimated flights · 10 m launch" : "No flights yet. Put your wing on the board.";
    } catch (error) {
      rows.replaceChildren();
      $(".flight-table").hidden = true;
      status.textContent = "Shared flight log offline. Practice flights are still available.";
    } finally { boardBusy = false; refresh.disabled = false; }
  }
  flightBoard.addEventListener("toggle", () => { if (flightBoard.open) loadLeaderboard(); });
  $("#refreshBoard").addEventListener("click", loadLeaderboard);
  $("#flyCommand").addEventListener("click", () => { openConsole(); input.value = "fly"; });

  async function launchFlight() {
    if (flightBusy) { print("A flight is already in progress."); return; }
    let result;
    const frozenSpec = { ...wingSpec };
    try { result = glider.evaluate(frozenSpec); }
    catch (error) { flightStatus.textContent = error.message; print(escapeHtml(error.message)); return; }
    const pilot = (pilotInput.value.trim() || "Anonymous").normalize("NFKC");
    if (!/^[\p{L}\p{N} _.'-]{1,24}$/u.test(pilot)) {
      flightStatus.textContent = "Use 1–24 letters, numbers, spaces, or . _ ' - for your alias.";
      print(escapeHtml(flightStatus.textContent));
      pilotInput.focus(); return;
    }
    flightBusy = true;
    $("#wingControls").disabled = true;
    launchButton.disabled = pilotInput.disabled = $("#resetGlider").disabled = true;
    launchButton.textContent = "Preparing…";
    flightStatus.textContent = "Checking in at the flight desk…";
    if (!con.hidden) closeConsole();
    $(".glider-fig").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    let saved = false, practiceNote = "";
    try {
      try {
        const reply = await deskRequest("/api/flights", { pilot, spec: frozenSpec });
        if (reply.result?.model !== glider.version || !Number.isFinite(reply.result.distance_m)) throw new Error("Unsupported flight result. Refresh and try again.");
        result = reply.result; saved = true;
        try { localStorage.setItem("kj-pilot", pilot); } catch (e) { /* optional storage */ }
      } catch (error) {
        if (!error.offline) throw error;
        practiceNote = error.confirmedOffline ? "Practice only — flight log offline; no score saved." : "Practice flight — connection unavailable; leaderboard save unconfirmed.";
      }
      launchButton.textContent = "In flight…";
      telemetry.hidden = false;
      flightStatus.textContent = saved ? "In flight. Design logged to the shared leaderboard." : practiceNote;
      await sigil.fly((progress) => {
        telemetry.textContent = `FLIGHT ${String(Math.round(progress * 100)).padStart(3, "0")}% / ${(result.distance_m * progress).toFixed(1)} m`;
      });
      const summary = `${result.distance_m.toFixed(1)} m · L/D ${result.glide_ratio.toFixed(1)} · ${result.mass_g} g · estimated`;
      flightStatus.textContent = saved ? `Touchdown. ${summary}. Logged as ${pilot}.` : `Touchdown. ${summary}. ${practiceNote}`;
      flightStatus.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
      print(`${escapeHtml(pilot)} → ${escapeHtml(summary)}\n${saved ? "Design saved. Type <i>leaderboard</i> to view the flight log." : escapeHtml(practiceNote)}`);
      if (saved && flightBoard.open) await loadLeaderboard();
    } catch (error) {
      flightStatus.textContent = error.message;
      print(escapeHtml(error.message));
    } finally {
      telemetry.hidden = true;
      flightBusy = false;
      $("#wingControls").disabled = false;
      launchButton.disabled = pilotInput.disabled = $("#resetGlider").disabled = false;
      launchButton.textContent = "Fly glider ↗";
    }
  }
  $("#flightForm").addEventListener("submit", (event) => { event.preventDefault(); launchFlight(); });

  /* ───────────────── gallery 03: regen nozzle with helical channels ───────────────── */
  const nozzle = (() => {
    const canvas = $("#nozzle"), slider = $("#channelCount"), outEl = $("#channelOut");
    if (!canvas) return null;
    let ctx, W, H, channels = Number(slider.value);
    const ink = css("--ink", "#9db7ff"), accent = css("--accent", "#7aa2ff");
    // wall radius along the axis: chamber → throat → bell (normalized length 0..1)
    const radius = (u) => {
      const Rc = 0.42, Rt = 0.17, Re = 0.5;
      if (u < 0.22) return Rc;
      if (u < 0.4) { const k = (u - 0.22) / 0.18; return Rt + (Rc - Rt) * (0.5 + 0.5 * Math.cos(Math.PI * k)); }
      const k = (u - 0.4) / 0.6;
      return Rt + (Re - Rt) * Math.sin((Math.PI / 2) * k) ** 1.15;
    };
    const resize = () => { ({ ctx, W, H } = fitCanvas(canvas)); draw(performance.now()); };

    function draw(now) {
      if (!ctx) return;
      const t = reduceMotion ? 0 : now / 1000;
      ctx.clearRect(0, 0, W, H);
      const x0 = W * 0.08, x1 = W * 0.86, cy = H * 0.5, R = Math.min(H * 0.82, (x1 - x0) * 0.62);
      const X = (u) => x0 + u * (x1 - x0);
      const steps = 90;

      // axis
      ctx.setLineDash([6, 6]); ctx.strokeStyle = "rgba(148,163,196,0.25)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0 - 16, cy); ctx.lineTo(W - 12, cy); ctx.stroke(); ctx.setLineDash([]);

      // helical channels: back half dim, front half bright
      const twist = Math.PI * 2.2;
      for (const front of [false, true]) {
        for (let k = 0; k < channels; k++) {
          const phase = (2 * Math.PI * k) / channels + t * 0.35;
          ctx.beginPath();
          let pen = false;
          for (let i = 0; i <= steps; i++) {
            const u = i / steps, phi = phase + twist * u;
            const isFront = Math.cos(phi) > 0;
            if (isFront !== front) { pen = false; continue; }
            const x = X(u), y = cy - radius(u) * R * Math.sin(phi);
            pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            pen = true;
          }
          ctx.strokeStyle = hexA(ink, front ? Math.min(0.75, 10 / channels + 0.2) : 0.1);
          ctx.lineWidth = front ? 1.1 : 0.8;
          ctx.stroke();
        }
      }

      // wall contour
      ctx.strokeStyle = ink; ctx.lineWidth = 2;
      for (const s of [1, -1]) {
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) { const u = i / steps; const y = cy - s * radius(u) * R; i ? ctx.lineTo(X(u), y) : ctx.moveTo(X(u), y); }
        ctx.stroke();
      }
      // injector face
      ctx.beginPath(); ctx.moveTo(X(0), cy - radius(0) * R); ctx.lineTo(X(0), cy + radius(0) * R); ctx.stroke();

      // exhaust
      if (!reduceMotion) {
        for (let i = 0; i < 14; i++) {
          const p = ((t * 0.9 + i / 14) % 1);
          const x = X(1) + p * (W - X(1) - 8);
          const y = cy + Math.sin(i * 2.4) * radius(1) * R * 0.7 * (1 + p * 0.3);
          ctx.strokeStyle = hexA(accent, 0.55 * (1 - p));
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 14, y); ctx.stroke();
        }
      }

      // callouts
      ctx.font = `12px "IBM Plex Mono", monospace`;
      ctx.fillStyle = "rgba(164,172,189,0.9)";
      ctx.strokeStyle = "rgba(148,163,196,0.4)"; ctx.lineWidth = 1;
      const callout = (u, text) => {
        const x = X(u), y = cy + radius(u) * R;
        ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x, H - 26); ctx.stroke();
        ctx.textAlign = "center"; ctx.fillText(text, x, H - 10);
      };
      callout(0.1, "chamber");
      callout(0.4, "throat");
      callout(0.97, "exit");
      ctx.textAlign = "left";
    }

    slider.addEventListener("input", () => {
      channels = Number(slider.value);
      outEl.textContent = String(channels);
      draw(performance.now());
    });
    new ResizeObserver(resize).observe(canvas);
    animateWhileVisible(canvas, draw);
    return {
      set(n) {
        const v = Math.max(12, Math.min(120, Math.round(n / 4) * 4));
        slider.value = v; slider.dispatchEvent(new Event("input"));
        return v;
      },
    };
  })();

  /* ───────────────── gallery 04: dragster tabs ───────────────── */
  const tabs = $$('[role="tab"]');
  const selectTab = (tab, focus) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      $("#" + t.getAttribute("aria-controls")).hidden = !on;
    });
    if (focus) tab.focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => selectTab(tab));
    tab.addEventListener("keydown", (e) => {
      const n = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (n) { e.preventDefault(); selectTab(tabs[(i + n + tabs.length) % tabs.length], true); }
      if (e.key === "Home") { e.preventDefault(); selectTab(tabs[0], true); }
      if (e.key === "End") { e.preventDefault(); selectTab(tabs[tabs.length - 1], true); }
    });
  });

  /* ───────────────── wayfinding: floorplan + nav scroll-spy ───────────────── */
  const watch = (sections, links) => {
    const byId = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => a.removeAttribute("aria-current"));
        byId.get(e.target.id)?.setAttribute("aria-current", "true");
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach((s) => s && io.observe(s));
  };
  watch($$(".gallery"), $$(".floorplan a"));
  watch([$("#museum"), $("#work"), $("#contact")], $$(".nav-links a"));

  /* ───────────────── reveals: exhibits, bars, pipeline ───────────────── */
  const reveal = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in-view"); reveal.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -12% 0px" });
  $$(".gallery .exhibit, .bars").forEach((n) => reveal.observe(n));

  const pipeline = $$(".pipeline li");
  if (pipeline.length && !reduceMotion) {
    let step = -1, timer = 0;
    new IntersectionObserver(([e]) => {
      clearInterval(timer);
      if (!e.isIntersecting) return;
      timer = setInterval(() => {
        pipeline.forEach((li) => li.classList.remove("is-lit"));
        step = (step + 1) % pipeline.length;
        pipeline[step].classList.add("is-lit");
      }, 900);
    }).observe($(".pipeline"));
  } else pipeline.forEach((li) => li.classList.add("is-lit"));

  /* ───────────────── console commands ───────────────── */
  const go = (sel) => { const n = $(sel); if (n) n.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" }); };
  const galleries = [
    ["Airfoils", "April. Deterministic NACA helpers, XFOIL, lifting-line, a glider search."],
    ["Geometries", "April–May. Seven domains, a fine-tuned critic, a six-check geometry certificate."],
    ["Rocket nozzles", "May–Nov. Regen-cooled chambers with up to 120 helical channels."],
    ["Dragsters", "November. Wedge, teardrop and narrow-waist bodies, 200/200 in range."],
    ["The kernel", "Nov–now. A Rust B-rep kernel, gated stage by stage against OpenCASCADE."],
  ];
  const commands = {
    help: () => print([
      "<b>tour</b>            walk the five galleries",
      "<b>gallery</b> 1–5     go to a gallery",
      "<b>kernel</b>          stage-gate status",
      "<b>naca</b> 2412       draw an airfoil",
      "<b>channels</b> 96     re-cut the nozzle",
      "<b>fly</b>             launch your glider",
      "<b>leaderboard</b>     open the flight log",
      "<b>whoami</b>  <b>ls</b>  <b>contact</b>  <b>resume</b>  <b>clear</b>  <b>exit</b>",
    ].join("\n")),
    tour: () => {
      print(galleries.map(([n, d], i) => `<i>0${i + 1}</i> <b>${n}</b>  ${d}`).join("\n"));
      go("#g1");
    },
    gallery: (arg) => {
      const n = Number(arg);
      if (!(n >= 1 && n <= 5)) return print("usage: gallery 1–5");
      print(`→ Gallery 0${n} · ${galleries[n - 1][0]}`);
      go(`#g${n}`);
    },
    kernel: () => {
      print($$(".stages li").map((li) => `<i>${li.querySelector(".st-id").textContent}</i> ${escapeHtml(li.querySelector("b").textContent).padEnd(30)} ${escapeHtml(li.querySelector(".st-state").textContent)}`).join("\n"));
    },
    naca: (arg) => {
      if (!naca) return;
      if (!arg) return print("usage: naca 2412");
      print(naca.set(arg) ? `drew NACA ${escapeHtml(arg)}` : "Try 0012, 2412 or 4415.");
      if (naca) go("#g1");
    },
    channels: (arg) => {
      if (!nozzle) return;
      const n = Number(arg);
      if (!Number.isFinite(n)) return print("usage: channels 12–120");
      print(`nozzle re-cut with ${nozzle.set(n)} channels`);
      go("#g3");
    },
    whoami: () => print("Kevin Jiang. Mechanical engineering at UVA. Building Mirum, text-to-CAD with its own kernel."),
    ls: (arg) => print(arg === "-a" || arg === "-la" ? "museum/  work/  contact/  resume.pdf  <i>.offclock</i>" : "museum/  work/  contact/  resume.pdf"),
    cat: (arg) => {
      if (arg === ".offclock") {
        const staff = $("#staff"); staff.open = true;
        print("Unlocked the staff room.");
        staff.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "end" });
      } else if (arg === "resume.pdf") commands.resume();
      else print(`cat: ${escapeHtml(arg || "")}: no such file`);
    },
    cd: (arg) => {
      const map = { "museum": "#museum", "museum/": "#museum", "work": "#work", "work/": "#work", "contact": "#contact", "contact/": "#contact", "~": "#top", "..": "#top" };
      if (map[arg]) { go(map[arg]); print(`→ ${escapeHtml(arg)}`); } else print(`cd: ${escapeHtml(arg || "")}: no such directory`);
    },
    fly: () => launchFlight(),
    leaderboard: () => {
      const board = $("#flightBoard");
      board.open = true;
      board.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      print("Opened the flight log.");
    },
    contact: () => print('<a href="mailto:fac3cq@virginia.edu">fac3cq@virginia.edu</a> · <a href="https://github.com/Azrkiel" target="_blank" rel="noopener">github.com/Azrkiel</a>'),
    resume: () => { window.open("assets/Kevin-Jiang-Resume.pdf", "_blank", "noopener"); print("Opened resume.pdf"); },
    sudo: (arg, rest) => {
      if (`${arg} ${rest}`.trim() === "hire kevin") print('Permission granted. <a href="mailto:fac3cq@virginia.edu">fac3cq@virginia.edu</a>');
      else print("Nice try.");
    },
    clear: () => out.replaceChildren(),
    exit: () => closeConsole(),
  };

  const history = [];
  let cursor = 0;
  $("#consoleForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = input.value.trim();
    input.value = "";
    if (!raw) return;
    history.push(raw); cursor = history.length;
    print(escapeHtml(raw), "l-in");
    const [cmd, arg = "", ...rest] = raw.split(/\s+/);
    const fn = commands[cmd.toLowerCase()];
    fn ? fn(arg, rest.join(" ")) : print(`command not found: ${escapeHtml(cmd)}. Try <i>help</i>.`);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" && cursor > 0) { e.preventDefault(); input.value = history[--cursor]; }
    if (e.key === "ArrowDown") { e.preventDefault(); cursor = Math.min(history.length, cursor + 1); input.value = history[cursor] || ""; }
  });
  $$("[data-open-console]").forEach((b) => b.addEventListener("click", openConsole));
  $$("[data-close-console]").forEach((b) => b.addEventListener("click", closeConsole));
  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "") || document.activeElement?.isContentEditable;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); con.hidden ? openConsole() : closeConsole(); return; }
    if (e.key === "Escape" && !con.hidden) { closeConsole(); return; }
    if (!typing && (e.key === "~" || e.key === "`")) { e.preventDefault(); openConsole(); }
  });
})();
