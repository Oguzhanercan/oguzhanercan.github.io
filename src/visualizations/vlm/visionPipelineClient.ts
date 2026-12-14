import { getCappedDpr, observeLazyMount, prefersReducedMotion } from '@/visualizations/core/runtime';

export function initVisionPipeline(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const canvas = root.querySelector<HTMLCanvasElement>('[data-vp-canvas]');
  const gridSelect = root.querySelector<HTMLSelectElement>('[data-vp-grid]');
  const playBtn = root.querySelector<HTMLButtonElement>('[data-vp-play]');
  const stepBtn = root.querySelector<HTMLButtonElement>('[data-vp-step]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-vp-reset]');
  const statusEl = root.querySelector<HTMLElement>('[data-vp-status]');

  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let gridN = 8; // 8x8 = 64 spatial visual tokens (matching V3.1 architecture)
  let selectedPatch = 27;
  let stageProgress = 0.72;
  let playing = !prefersReducedMotion();
  let visible = true;
  let rafId = 0;
  let lastTime = performance.now();

  const LOGICAL_W = 880;
  const LOGICAL_H = 296;

  function sampleColor(u: number, v: number): [number, number, number] {
    // Synthetic illustrative two-object spatial scene (circle left-center, block right-lower)
    const dCircle = Math.hypot(u - 0.34, v - 0.46);
    if (dCircle < 0.21) return [139, 30, 36]; // Burgundy focal object
    if (u > 0.58 && u < 0.88 && v > 0.36 && v < 0.78) return [29, 78, 104]; // Cobalt geometric block
    if (v > 0.78) return [45, 94, 74]; // Ground plane
    return [226, 222, 212]; // Warm backdrop
  }

  function avgPatch(r: number, c: number, n: number): [number, number, number] {
    let sr = 0, sg = 0, sb = 0;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const [cr, cg, cb] = sampleColor((c + (i + 0.5) / 3) / n, (r + (j + 0.5) / 3) / n);
        sr += cr; sg += cg; sb += cb;
      }
    }
    return [Math.round(sr / 9), Math.round(sg / 9), Math.round(sb / 9)];
  }

  const draw = () => {
    const dpr = getCappedDpr(2);
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(rect.width || LOGICAL_W, 300);
    const cssH = (cssW * LOGICAL_H) / LOGICAL_W;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.height = `${cssH}px`;

    const s = (cssW * dpr) / LOGICAL_W;
    ctx.setTransform(s, 0, 0, s, 0, 0);

    ctx.fillStyle = '#F8F7F3';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    const total = gridN * gridN;
    const active = Math.min(selectedPatch, total - 1);
    const ar = Math.floor(active / gridN);
    const ac = active % gridN;

    ctx.font = '600 10.5px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#4E4C46';
    ctx.fillText(`1. IMAGE I (${gridN}×${gridN} PATCHES)`, 20, 26);
    ctx.fillText('2. VIT ENCODER Z = f_v(I)', 234, 26);
    ctx.fillText('3. PROJECTOR P = f_p(Z)', 462, 26);
    ctx.fillText('4. BILGE DECODER INPUT', 684, 26);

    // 1. Image Patch Grid
    const imgX = 20, imgY = 44, imgS = 176;
    const cell = imgS / gridN;
    for (let r = 0; r < gridN; r++) {
      for (let c = 0; c < gridN; c++) {
        const idx = r * gridN + c;
        const [cr, cg, cb] = avgPatch(r, c, gridN);
        ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
        ctx.fillRect(imgX + c * cell, imgY + r * cell, cell, cell);
        ctx.strokeStyle = idx === active ? '#161614' : 'rgba(22,22,20,0.25)';
        ctx.lineWidth = idx === active ? 2.2 : 0.8;
        ctx.strokeRect(imgX + c * cell, imgY + r * cell, cell, cell);
      }
    }

    // Contextual attention arcs inside image showing ViT mixes global context
    const ax = imgX + (ac + 0.5) * cell;
    const ay = imgY + (ar + 0.5) * cell;
    const contextPeers = [
      [Math.floor(gridN * 0.45), Math.floor(gridN * 0.35)],
      [Math.floor(gridN * 0.55), Math.floor(gridN * 0.72)],
      [Math.floor(gridN * 0.85), Math.floor(gridN * 0.5)],
    ];
    contextPeers.forEach(([pr, pc]) => {
      const px = imgX + (pc + 0.5) * cell;
      const py = imgY + (pr + 0.5) * cell;
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(22,22,20,0.5)';
      ctx.setLineDash([2, 2]);
      ctx.lineWidth = 1;
      ctx.moveTo(ax, ay);
      ctx.lineTo(px, py);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // 2. Frozen ViT Encoder box
    const vitX = 234, vitY = 58, vitW = 180, vitH = 148;
    ctx.fillStyle = '#ECE9E2';
    ctx.strokeStyle = '#161614';
    ctx.lineWidth = 1.4;
    ctx.fillRect(vitX, vitY, vitW, vitH);
    ctx.strokeRect(vitX, vitY, vitW, vitH);

    ctx.fillStyle = '#161614';
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.fillText('Frozen Vision Encoder', vitX + 12, vitY + 28);
    ctx.font = '400 10px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#4E4C46';
    ctx.fillText(`N_v = ${total} spatial tokens`, vitX + 12, vitY + 52);
    ctx.fillText('Self-attention aggregates', vitX + 12, vitY + 72);
    ctx.fillText('neighbor + global context', vitX + 12, vitY + 88);
    ctx.fillStyle = '#1D4E68';
    ctx.fillText(`Selected z_${active + 1} ∈ R^(d_v)`, vitX + 12, vitY + 116);
    ctx.fillStyle = '#6E6B64';
    ctx.fillText('Native space ≠ LLM space', vitX + 12, vitY + 134);

    // Arrow 1 -> 2
    ctx.strokeStyle = '#8B1E24';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(imgX + imgS, imgY + imgS / 2);
    ctx.lineTo(vitX - 4, vitY + vitH / 2);
    ctx.stroke();

    // 3. Learnable Projector + Native Scale Norm
    const projX = 462, projY = 58, projW = 176, projH = 148;
    ctx.fillStyle = '#F2F1ED';
    ctx.strokeStyle = '#8B1E24';
    ctx.lineWidth = 1.6;
    ctx.fillRect(projX, projY, projW, projH);
    ctx.strokeRect(projX, projY, projW, projH);

    ctx.fillStyle = '#8B1E24';
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.fillText('Projector + Scale Norm', projX + 12, projY + 28);
    ctx.font = '400 10px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#161614';
    ctx.fillText('P = f_p(Z) ∈ R^(N_v × d)', projX + 12, projY + 54);
    ctx.fillStyle = '#4E4C46';
    ctx.fillText('Maps d_v → d_LLM (4,096)', projX + 12, projY + 76);
    ctx.fillText('Calibrates prefix norm to', projX + 12, projY + 96);
    ctx.fillText('match text embedding scale', projX + 12, projY + 112);
    ctx.fillStyle = '#2D5E4A';
    ctx.fillText(`Token p_${active + 1} ready`, projX + 12, projY + 134);

    // Arrow 2 -> 3
    ctx.strokeStyle = '#161614';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(vitX + vitW, vitY + vitH / 2);
    ctx.lineTo(projX - 4, projY + projH / 2);
    ctx.stroke();

    // 4. Bilge Decoder Sequence
    const decX = 684, decY = 44, decW = 176, decH = 176;
    ctx.fillStyle = '#ECE9E2';
    ctx.strokeStyle = '#161614';
    ctx.lineWidth = 1.4;
    ctx.fillRect(decX, decY, decW, decH);
    ctx.strokeRect(decX, decY, decW, decH);

    const rows = [
      { txt: `Visual prefix P (1..${total})`, kind: 'vision' },
      { txt: `  → highlighted p_${active + 1}`, kind: 'hi' },
      { txt: 'Text query E(q)', kind: 'text' },
      { txt: 'Decoder p_θ(y_t | P, E(q))', kind: 'dec' },
      { txt: 'Autoregressive answer y', kind: 'out' },
    ];
    rows.forEach((r, idx) => {
      const y = decY + 14 + idx * 30;
      ctx.fillStyle =
        r.kind === 'vision'
          ? 'rgba(29,78,104,0.16)'
          : r.kind === 'hi'
            ? 'rgba(139,30,36,0.16)'
            : r.kind === 'text'
              ? '#F8F7F3'
              : '#F2F1ED';
      ctx.strokeStyle =
        r.kind === 'hi' ? '#8B1E24' : r.kind === 'vision' ? '#1D4E68' : '#B9B4A9';
      ctx.lineWidth = 1;
      ctx.fillRect(decX + 10, y, decW - 20, 22);
      ctx.strokeRect(decX + 10, y, decW - 20, 22);
      ctx.fillStyle = '#161614';
      ctx.font = '500 9.5px "IBM Plex Mono", monospace';
      ctx.fillText(r.txt, decX + 15, y + 14.5);
    });

    // Arrow 3 -> 4 + traveling packet dot
    ctx.strokeStyle = '#1D4E68';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(projX + projW, projY + projH / 2);
    ctx.lineTo(decX - 4, decY + 55);
    ctx.stroke();

    const pulseX = imgX + imgS + (decX - (imgX + imgS)) * stageProgress;
    ctx.fillStyle = '#8B1E24';
    ctx.beginPath();
    ctx.arc(pulseX, 244, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#D2CEC4';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(20, 244);
    ctx.lineTo(860, 244);
    ctx.stroke();

    ctx.fillStyle = '#6E6B64';
    ctx.font = '400 10px "IBM Plex Mono", monospace';
    ctx.fillText(
      `Hover or tap any patch on the left to inspect its projected token slot (illustrative synthetic scene; N_v = ${total} tokens).`,
      20,
      274
    );

    if (statusEl) {
      statusEl.textContent = `Patch (${ar + 1}, ${ac + 1}) → Visual token #${active + 1} of ${total}  |  Encoder Z ∈ R^(${total}×d_v) → Projector P ∈ R^(${total}×4096)`;
    }
  };

  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    if (!visible || !playing) return;
    stageProgress += dt * 0.25;
    if (stageProgress > 1) {
      stageProgress = 0;
      selectedPatch = (selectedPatch + 1) % (gridN * gridN);
    }
    draw();
  };

  canvas.addEventListener('pointermove', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const lx = ((ev.clientX - rect.left) / rect.width) * LOGICAL_W;
    const ly = ((ev.clientY - rect.top) / rect.height) * LOGICAL_H;
    if (lx >= 20 && lx <= 196 && ly >= 44 && ly <= 220) {
      const c = Math.min(gridN - 1, Math.max(0, Math.floor(((lx - 20) / 176) * gridN)));
      const r = Math.min(gridN - 1, Math.max(0, Math.floor(((ly - 44) / 176) * gridN)));
      const idx = r * gridN + c;
      if (idx !== selectedPatch) {
        selectedPatch = idx;
        draw();
      }
    }
  });

  const ro = new ResizeObserver(draw);

  observeLazyMount(root, {
    onMount() {
      ro.observe(canvas);
      draw();
      if (playBtn) {
        playBtn.textContent = playing ? 'Pause' : 'Play';
        playBtn.setAttribute('aria-pressed', String(playing));
      }
      lastTime = performance.now();
      rafId = requestAnimationFrame(loop);
    },
    onVisibilityChange(v) {
      visible = v;
      if (v) {
        lastTime = performance.now();
        draw();
      }
    },
    onDispose() {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    },
  });

  gridSelect?.addEventListener('change', () => {
    gridN = Number(gridSelect.value);
    selectedPatch = Math.min(selectedPatch, gridN * gridN - 1);
    draw();
  });

  playBtn?.addEventListener('click', () => {
    playing = !playing;
    playBtn.textContent = playing ? 'Pause' : 'Play';
    playBtn.setAttribute('aria-pressed', String(playing));
    lastTime = performance.now();
  });

  stepBtn?.addEventListener('click', () => {
    playing = false;
    if (playBtn) {
      playBtn.textContent = 'Play';
      playBtn.setAttribute('aria-pressed', 'false');
    }
    selectedPatch = (selectedPatch + 1) % (gridN * gridN);
    stageProgress = 0.72;
    draw();
  });

  resetBtn?.addEventListener('click', () => {
    gridN = 8;
    if (gridSelect) gridSelect.value = '8';
    selectedPatch = 27;
    stageProgress = 0.72;
    draw();
  });
}
