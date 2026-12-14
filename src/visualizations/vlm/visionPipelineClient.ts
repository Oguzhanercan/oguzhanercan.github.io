import { getCappedDpr, observeLazyMount, prefersReducedMotion } from '@/visualizations/core/runtime';

const STAGE_NOTES = [
  'Stage 1/5 — Input image: RGB photograph resized to 256×256 pixels before vision encoding.',
  'Stage 2/5 — Frozen SigLIP 2 Base/16: partitions 256×256 into a 16×16 grid of 16×16-pixel patches, producing 256 contextual 768-d features.',
  'Stage 3/5 — Adaptive average pooling: compresses each 2×2 patch neighborhood from 16×16 down to an 8×8 spatial grid (64×768), lowering GPU memory.',
  'Stage 4/5 — Position embeddings + 2-layer GELU MLP projector + native-scale LayerNorm: adds learned row/column embeddings and maps 64×768 → 64×4,096.',
  'Stage 5/5 — Multimodal sequence: prepends the 64 normalized visual tokens to text prompt embeddings inside Bilge-9B-base adapted with all-linear QLoRA.',
];

export function initVisionPipeline(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const canvas = root.querySelector<HTMLCanvasElement>('[data-vp-canvas]');
  const statusEl = root.querySelector<HTMLElement>('[data-vp-status]');
  const stageBtns = root.querySelectorAll<HTMLButtonElement>('[data-vp-stage]');
  const nextBtn = root.querySelector<HTMLButtonElement>('[data-vp-next]');
  const playBtn = root.querySelector<HTMLButtonElement>('[data-vp-play]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-vp-reset]');
  const imgSrc = root.dataset.imageSrc || '/mavera/sample-scene-256.png';

  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const LOGICAL_W = 900;
  const LOGICAL_H = 296;

  let activeStage = 2; // Start on 8x8 pooling so the full compression story is immediately legible
  let pooledRow = 3;
  let pooledCol = 2;
  let playing = false;
  let visible = true;
  let timer: number | null = null;

  const img = new Image();
  let imgReady = false;
  img.onload = () => {
    imgReady = true;
    draw();
  };
  img.src = imgSrc;

  const drawFallbackScene = (x: number, y: number, s: number) => {
    ctx.fillStyle = '#E6E4DE';
    ctx.fillRect(x, y, s, s * 0.64);
    ctx.fillStyle = '#CEC8BC';
    ctx.fillRect(x, y + s * 0.64, s, s * 0.36);
    ctx.fillStyle = '#8B1E24';
    ctx.fillRect(x + s * 0.11, y + s * 0.45, s * 0.35, s * 0.24);
    ctx.fillStyle = '#1A4F6E';
    ctx.fillRect(x + s * 0.56, y + s * 0.21, s * 0.32, s * 0.49);
    ctx.fillStyle = '#2A5C45';
    ctx.beginPath();
    ctx.arc(x + s * 0.52, y + s * 0.68, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
  };

  const draw = () => {
    const dpr = getCappedDpr(2);
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(rect.width || LOGICAL_W, 300);
    const cssH = (cssW * LOGICAL_H) / LOGICAL_W;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.height = `${cssH}px`;

    const scale = (cssW * dpr) / LOGICAL_W;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    ctx.fillStyle = '#F8F7F3';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    const tokenIdx = pooledRow * 8 + pooledCol + 1;

    // 1. Image + 16x16 / 8x8 overlay
    const imgX = 18;
    const imgY = 44;
    const imgS = 176;

    ctx.font = '600 9.8px "IBM Plex Mono", monospace';
    ctx.fillStyle = activeStage <= 1 ? '#8B1E24' : '#4E4C46';
    ctx.fillText(activeStage === 0 ? '1. INPUT (256×256 RGB)' : '1–2. 16×16 PATCHES (256)', imgX, 26);

    if (imgReady) {
      ctx.drawImage(img, imgX, imgY, imgS, imgS);
    } else {
      drawFallbackScene(imgX, imgY, imgS);
    }
    ctx.strokeStyle = activeStage === 0 ? '#8B1E24' : '#161614';
    ctx.lineWidth = activeStage === 0 ? 2.2 : 1.3;
    ctx.strokeRect(imgX, imgY, imgS, imgS);

    // Draw 16x16 patch grid lines when stage >= 1
    if (activeStage >= 1) {
      const p16 = imgS / 16;
      ctx.strokeStyle = 'rgba(22,22,20,0.22)';
      ctx.lineWidth = 0.6;
      for (let i = 1; i < 16; i++) {
        ctx.beginPath();
        ctx.moveTo(imgX + i * p16, imgY);
        ctx.lineTo(imgX + i * p16, imgY + imgS);
        ctx.moveTo(imgX, imgY + i * p16);
        ctx.lineTo(imgX + imgS, imgY + i * p16);
        ctx.stroke();
      }
      // Highlight the 2x2 SigLIP patches that pool into the selected 8x8 cell
      const p8 = imgS / 8;
      ctx.fillStyle = 'rgba(139,30,36,0.22)';
      ctx.fillRect(imgX + pooledCol * p8, imgY + pooledRow * p8, p8, p8);
      ctx.strokeStyle = '#8B1E24';
      ctx.lineWidth = 2;
      ctx.strokeRect(imgX + pooledCol * p8, imgY + pooledRow * p8, p8, p8);
    }

    // Arrow 1 -> 2
    ctx.strokeStyle = '#161614';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(imgX + imgS + 2, imgY + imgS / 2);
    ctx.lineTo(222, imgY + imgS / 2);
    ctx.stroke();

    // 2. Frozen SigLIP 2 + 8x8 Adaptive Pool box
    const poolX = 224;
    const poolY = 44;
    const poolW = 196;
    const poolH = 176;
    ctx.fillStyle = activeStage === 2 ? '#FBF5F5' : '#ECE9E2';
    ctx.strokeStyle = activeStage === 1 || activeStage === 2 ? '#8B1E24' : '#161614';
    ctx.lineWidth = activeStage === 1 || activeStage === 2 ? 2.2 : 1.3;
    ctx.fillRect(poolX, poolY, poolW, poolH);
    ctx.strokeRect(poolX, poolY, poolW, poolH);

    ctx.font = '600 9.8px "IBM Plex Mono", monospace';
    ctx.fillStyle = activeStage === 2 ? '#8B1E24' : '#4E4C46';
    ctx.fillText('3. FROZEN SIGLIP 2 → 8×8 POOL', poolX, 26);

    ctx.fillStyle = '#161614';
    ctx.font = '600 10px "IBM Plex Mono", monospace';
    ctx.fillText('SigLIP 2 Base/16 (frozen)', poolX + 12, poolY + 22);
    ctx.font = '400 9.2px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#4E4C46';
    ctx.fillText('256×768 → avg pool → 64×768', poolX + 12, poolY + 39);

    // Mini 8x8 pooled grid inside box
    const gX = poolX + 46;
    const gY = poolY + 52;
    const gS = 104;
    const c8 = gS / 8;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sel = r === pooledRow && c === pooledCol;
        ctx.fillStyle = sel ? '#8B1E24' : (r + c) % 2 === 0 ? '#E2DFD7' : '#D9D5CB';
        ctx.fillRect(gX + c * c8, gY + r * c8, c8 - 1, c8 - 1);
      }
    }
    ctx.strokeStyle = '#161614';
    ctx.lineWidth = 1;
    ctx.strokeRect(gX - 1, gY - 1, gS + 1, gS + 1);
    ctx.fillStyle = '#1D4E68';
    ctx.font = '500 9px "IBM Plex Mono", monospace';
    ctx.fillText(`cell (${pooledRow + 1},${pooledCol + 1}) = token #${tokenIdx}/64`, poolX + 18, poolY + 170);

    // Arrow 2 -> 3
    ctx.strokeStyle = '#161614';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(poolX + poolW, poolY + poolH / 2);
    ctx.lineTo(448, poolY + poolH / 2);
    ctx.stroke();

    // 3. Learned 2D Pos + 2-layer GELU MLP Projector + Native-Scale Norm
    const projX = 450;
    const projY = 44;
    const projW = 204;
    const projH = 176;
    ctx.fillStyle = activeStage === 3 ? '#FBF5F5' : '#F2F1ED';
    ctx.strokeStyle = activeStage === 3 ? '#8B1E24' : '#161614';
    ctx.lineWidth = activeStage === 3 ? 2.2 : 1.3;
    ctx.fillRect(projX, projY, projW, projH);
    ctx.strokeRect(projX, projY, projW, projH);

    ctx.font = '600 9.8px "IBM Plex Mono", monospace';
    ctx.fillStyle = activeStage === 3 ? '#8B1E24' : '#4E4C46';
    ctx.fillText('4. POS + PROJECTOR + NORM', projX, 26);

    const blocks = [
      { t: '+ Learned Row/Col Pos Emb', sub: 'preserves 8×8 2D coordinates', col: '#1D4E68' },
      { t: '2-Layer GELU MLP Projector', sub: '64 × 768 → 64 × 4,096', col: '#8B1E24' },
      { t: 'Fixed Native-Scale LayerNorm', sub: 'matches Bilge embedding scale', col: '#2D5E4A' },
    ];
    blocks.forEach((b, i) => {
      const by = projY + 14 + i * 52;
      ctx.fillStyle = '#F8F7F3';
      ctx.strokeStyle = b.col;
      ctx.lineWidth = 1.2;
      ctx.fillRect(projX + 10, by, projW - 20, 42);
      ctx.strokeRect(projX + 10, by, projW - 20, 42);
      ctx.fillStyle = b.col;
      ctx.font = '600 9.5px "IBM Plex Mono", monospace';
      ctx.fillText(b.t, projX + 17, by + 17);
      ctx.fillStyle = '#4E4C46';
      ctx.font = '400 8.8px "IBM Plex Mono", monospace';
      ctx.fillText(b.sub, projX + 17, by + 33);
    });

    // Arrow 3 -> 4
    ctx.strokeStyle = '#161614';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(projX + projW, projY + projH / 2);
    ctx.lineTo(682, projY + projH / 2);
    ctx.stroke();

    // 4. Bilge-9B-base + QLoRA Multimodal Sequence
    const decX = 684;
    const decY = 44;
    const decW = 198;
    const decH = 176;
    ctx.fillStyle = activeStage === 4 ? '#FBF5F5' : '#ECE9E2';
    ctx.strokeStyle = activeStage === 4 ? '#8B1E24' : '#161614';
    ctx.lineWidth = activeStage === 4 ? 2.2 : 1.3;
    ctx.fillRect(decX, decY, decW, decH);
    ctx.strokeRect(decX, decY, decW, decH);

    ctx.font = '600 9.8px "IBM Plex Mono", monospace';
    ctx.fillStyle = activeStage === 4 ? '#8B1E24' : '#4E4C46';
    ctx.fillText('5. BILGE-9B-BASE + QLORA', decX, 26);

    const seqRows = [
      { txt: '64 Visual Tokens P (64×4096)', bg: 'rgba(29,78,104,0.14)', stroke: '#1D4E68' },
      { txt: `  slot #${tokenIdx} ← row ${pooledRow + 1}, col ${pooledCol + 1}`, bg: 'rgba(139,30,36,0.14)', stroke: '#8B1E24' },
      { txt: 'Text Prompt Embeddings E(q)', bg: '#F8F7F3', stroke: '#B9B4A9' },
      { txt: 'Bilge-9B-base + QLoRA (all-lin)', bg: '#F2F1ED', stroke: '#161614' },
      { txt: 'Autoregressive Turkish Output', bg: 'rgba(45,94,74,0.12)', stroke: '#2D5E4A' },
    ];
    seqRows.forEach((r, i) => {
      const sy = decY + 12 + i * 31;
      ctx.fillStyle = r.bg;
      ctx.strokeStyle = r.stroke;
      ctx.lineWidth = 1;
      ctx.fillRect(decX + 10, sy, decW - 20, 24);
      ctx.strokeRect(decX + 10, sy, decW - 20, 24);
      ctx.fillStyle = '#161614';
      ctx.font = '500 9.1px "IBM Plex Mono", monospace';
      ctx.fillText(r.txt, decX + 15, sy + 15);
    });

    // Bottom progress rail
    const railY = 248;
    ctx.strokeStyle = '#D2CEC4';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(20, railY);
    ctx.lineTo(880, railY);
    ctx.stroke();

    const stops = [106, 260, 322, 552, 783];
    stops.forEach((sx, idx) => {
      ctx.beginPath();
      ctx.arc(sx, railY, idx === activeStage ? 6 : 4, 0, Math.PI * 2);
      ctx.fillStyle = idx <= activeStage ? '#8B1E24' : '#ECE9E2';
      ctx.fill();
      ctx.strokeStyle = '#8B1E24';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });

    ctx.fillStyle = '#6E6B64';
    ctx.font = '400 9.6px "IBM Plex Mono", monospace';
    ctx.fillText(
      `Selected 8×8 cell (${pooledRow + 1},${pooledCol + 1}) aggregates 4 SigLIP patches [(${pooledRow * 2 + 1}..${pooledRow * 2 + 2}), (${pooledCol * 2 + 1}..${pooledCol * 2 + 2})] → visual token #${tokenIdx} of 64.`,
      18,
      278
    );

    if (statusEl) {
      statusEl.textContent = STAGE_NOTES[activeStage];
    }

    stageBtns.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.vpStage) === activeStage));
    });
  };

  const schedule = () => {
    if (timer) window.clearInterval(timer);
    if (!playing || !visible) return;
    timer = window.setInterval(() => {
      activeStage = (activeStage + 1) % 5;
      draw();
    }, 1800);
  };

  const pickCell = (ev: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    const lx = ((ev.clientX - rect.left) / rect.width) * LOGICAL_W;
    const ly = ((ev.clientY - rect.top) / rect.height) * LOGICAL_H;
    if (lx >= 18 && lx <= 194 && ly >= 44 && ly <= 220) {
      const c = Math.min(7, Math.max(0, Math.floor(((lx - 18) / 176) * 8)));
      const r = Math.min(7, Math.max(0, Math.floor(((ly - 44) / 176) * 8)));
      if (r !== pooledRow || c !== pooledCol) {
        pooledRow = r;
        pooledCol = c;
        if (activeStage === 0) activeStage = 2;
        draw();
      }
    }
  };

  canvas.addEventListener('pointermove', pickCell);
  canvas.addEventListener('click', pickCell);

  const ro = new ResizeObserver(draw);

  observeLazyMount(root, {
    onMount() {
      playing = !prefersReducedMotion();
      if (playBtn) {
        playBtn.textContent = playing ? 'Pause' : 'Play';
        playBtn.setAttribute('aria-pressed', String(playing));
      }
      ro.observe(canvas);
      draw();
      schedule();
    },
    onVisibilityChange(v) {
      visible = v;
      schedule();
      if (v) draw();
    },
    onDispose() {
      if (timer) window.clearInterval(timer);
      ro.disconnect();
    },
  });

  const stopPlay = () => {
    playing = false;
    if (playBtn) {
      playBtn.textContent = 'Play';
      playBtn.setAttribute('aria-pressed', 'false');
    }
    schedule();
  };

  stageBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      stopPlay();
      activeStage = Number(btn.dataset.vpStage) || 0;
      draw();
    });
  });

  nextBtn?.addEventListener('click', () => {
    stopPlay();
    activeStage = (activeStage + 1) % 5;
    draw();
  });

  playBtn?.addEventListener('click', () => {
    playing = !playing;
    playBtn.textContent = playing ? 'Pause' : 'Play';
    playBtn.setAttribute('aria-pressed', String(playing));
    schedule();
  });

  resetBtn?.addEventListener('click', () => {
    stopPlay();
    activeStage = 2;
    pooledRow = 3;
    pooledCol = 2;
    draw();
  });
}
