(() => {
  const TAU = Math.PI * 2;
  const SCATTER = 90;
  const canvas = document.getElementById("scene");
  const ctx = canvas.getContext("2d");
  const themeBtn = document.getElementById("themeBtn");
  const thrSlider = document.getElementById("thrSlider");
  const thrVal = document.getElementById("thrVal");
  const reseedBtn = document.getElementById("reseedBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const resetBtn = document.getElementById("resetBtn");
  const statAuc = document.getElementById("statAuc");
  const statFlag = document.getElementById("statFlag");
  const statPrec = document.getElementById("statPrec");

  let w = 0, h = 0, px = 0, py = 0, R = 80, g = 12;
  let threshold = 0.0;
  let paused = false;
  let simTime = 0;
  let lastNow = performance.now();
  let seed = 606;
  let pts = [];
  const ptr = { x: -1e4, y: -1e4, k: 0, inside: false };

  const rng = (s) => {
    let a = s | 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  const boundaryX = (y) => {
    const ny = (y / h) * 2 - 1;
    return px + threshold * R * 1.15 + Math.sin(ny * 2.15 + simTime * 0.55) * R * 0.78 + ny * ny * R * 0.28;
  };

  const buildCloud = () => {
    const rand = rng(seed);
    pts = [];
    let guard = 0;
    while (pts.length < 240 && guard++ < 3000) {
      const x = w * (0.05 + rand() * 0.9);
      const y = h * (0.1 + rand() * 0.8);
      if ((x - px) ** 2 + (y - py) ** 2 < (R * 1.05) ** 2) continue;
      const trueLabel = x > px + Math.sin(((y / h) * 2 - 1) * 2.15) * R * 0.78 + (rand() - 0.5) * R * 0.6;
      pts.push({ x, y, phase: rand() * TAU, speed: 0.4 + rand() * 0.9, trueThreat: trueLabel });
    }
  };

  const getColors = () => {
    const cs = getComputedStyle(document.documentElement);
    return {
      dot: cs.getPropertyValue("--chalk").trim(),
      accent: cs.getPropertyValue("--signal").trim(),
      rule: cs.getPropertyValue("--rule").trim(),
    };
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    w = rect.width;
    h = rect.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const desktop = w >= 720;
    px = desktop ? w * 0.6 : w * 0.5;
    py = desktop ? h * 0.5 : h * 0.42;
    R = Math.min(w, h) * (desktop ? 0.16 : 0.18);
    g = Math.max(10, Math.min(14, Math.min(w, h) / 48));
    buildCloud();
  };

  const pushDot = (arr, x, y, r) => {
    if (ptr.k > 0) {
      const dx = x - ptr.x;
      const dy = y - ptr.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < SCATTER * SCATTER) {
        const d = Math.sqrt(d2) || 1;
        const f = (1 - d / SCATTER) ** 2 * 24 * ptr.k;
        x += (dx / d) * f;
        y += (dy / d) * f;
      }
    }
    arr.push(x, y, r);
  };

  const drawBatch = (color, alpha, arr) => {
    if (!arr.length) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < arr.length; i += 3) {
      ctx.moveTo(arr[i] + arr[i + 2], arr[i + 1]);
      ctx.arc(arr[i], arr[i + 1], arr[i + 2], 0, TAU);
    }
    ctx.fill();
    ctx.globalAlpha = 1;
  };

  const frame = (now) => {
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    if (!paused) simTime += dt;
    ptr.k += ((ptr.inside ? 1 : 0) - ptr.k) * 0.12;

    const col = getColors();
    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.strokeStyle = col.rule;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py, R, 0, TAU);
    ctx.stroke();
    ctx.restore();

    const curveArr = [];
    const marginArr = [];
    const steps = Math.max(52, Math.round(h / (g * 0.65)));
    for (let i = 0; i <= steps; i++) {
      const y = h * (0.06 + (i / steps) * 0.88);
      const bx = boundaryX(y);
      if ((bx - px) ** 2 + (y - py) ** 2 < (R * 1.02) ** 2) continue;
      pushDot(curveArr, bx, y, g * 0.19);
      if (i % 3 === 0) {
        const mx = bx + g * 1.45;
        if ((mx - px) ** 2 + (y - py) ** 2 > (R * 1.03) ** 2) pushDot(marginArr, mx, y, g * 0.1);
      }
    }

    const benignArr = [];
    const threatArr = [];
    const edgeArr = [];
    let flagged = 0, tp = 0;

    for (const p of pts) {
      const x = p.x + Math.sin(simTime * p.speed + p.phase) * 4.5;
      const y = p.y + Math.cos(simTime * p.speed * 0.85 + p.phase) * 4.5;
      if ((x - px) ** 2 + (y - py) ** 2 < (R * 1.02) ** 2) continue;
      const margin = x - boundaryX(y);
      const predThreat = margin > 0;
      const near = Math.abs(margin) < g * 2.1;
      if (predThreat) {
        flagged++;
        if (p.trueThreat) tp++;
        pushDot(near ? edgeArr : threatArr, x, y, near ? g * 0.25 : g * 0.19);
      } else {
        pushDot(benignArr, x, y, g * 0.15);
      }
    }

    drawBatch(col.dot, 0.36, benignArr);
    drawBatch(col.accent, 0.26, marginArr);
    drawBatch(col.accent, 0.68, threatArr);
    drawBatch(col.accent, 0.94, edgeArr);
    drawBatch(col.accent, 0.92, curveArr);
    drawBatch(col.accent, 1, [px, py, 3.6]);

    const prec = flagged ? (tp / flagged) * 100 : 100;
    const auc = 0.945 - Math.abs(threshold) * 0.04 + Math.sin(simTime * 0.4) * 0.008;
    statAuc.textContent = auc.toFixed(3);
    statFlag.textContent = String(flagged);
    statPrec.textContent = `${prec.toFixed(1)}%`;

    requestAnimationFrame(frame);
  };

  thrSlider.addEventListener("input", () => {
    threshold = Number(thrSlider.value);
    thrVal.textContent = threshold.toFixed(2);
  });
  reseedBtn.addEventListener("click", () => { seed += 17; buildCloud(); });
  pauseBtn.addEventListener("click", () => {
    paused = !paused;
    pauseBtn.textContent = paused ? "Resume" : "Pause";
  });
  resetBtn.addEventListener("click", () => {
    threshold = 0;
    thrSlider.value = "0.0";
    thrVal.textContent = "0.00";
    simTime = 0;
    seed = 606;
    buildCloud();
  });
  themeBtn.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "day" ? "night" : "day";
    document.documentElement.dataset.theme = next;
    themeBtn.textContent = next === "day" ? "Night mode" : "Day mode";
  });
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    ptr.x = e.clientX - r.left;
    ptr.y = e.clientY - r.top;
    ptr.inside = true;
  });
  canvas.addEventListener("pointerleave", () => { ptr.inside = false; });

  window.addEventListener("resize", resize);
  resize();
  requestAnimationFrame(frame);
})();
