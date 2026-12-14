import { getCappedDpr, observeLazyMount, prefersReducedMotion } from '@/visualizations/core/runtime';

export function initVisionPatchProjection(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const canvas = root.querySelector<HTMLCanvasElement>('[data-patch-canvas]');
  const gridSlider = root.querySelector<HTMLInputElement>('[data-grid-slider]');
  const gridVal = root.querySelector<HTMLElement>('[data-grid-value]');
  const progressSlider = root.querySelector<HTMLInputElement>('[data-prog-slider]');
  const progressVal = root.querySelector<HTMLElement>('[data-prog-value]');
  const playBtn = root.querySelector<HTMLButtonElement>('[data-patch-play]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-patch-reset]');
  const speedSelect = root.querySelector<HTMLSelectElement>('[data-patch-speed]');
  const statusEl = root.querySelector<HTMLElement>('[data-patch-status]');

  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let gridN = Number(root.dataset.gridSize ?? '4');
  let progress = 0.55;
  let playing = !prefersReducedMotion();
  let visible = true;
  let speed = 1;
  let hoveredIdx = 5;
  let rafId = 0;
  let lastTime = performance.now();

  const LOGICAL_W = 888;
  const LOGICAL_H = 310;

  // Deterministic synthetic patch color palette (geometric architectural shape)
  function sampleSceneColor(u: number, v: number): [number, number, number] {
    // Warm architectural circle + diagonal horizon (synthetic test scene)
    const dx = u - 0.56;
    const dy = v - 0.44;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.27) {
      return [139, 30, 36]; // Burgundy focal subject
    }
    if (v > 0.66 - u * 0.22) {
      return [29, 78, 104]; // Slate cobalt lower geometric plane
    }
    if (u < 0.28 && v < 0.55) {
      return [45, 94, 74]; // Sage vertical block
    }
    return [222, 217, 206]; // Warm neutral ground
  }

  function patchAvgColor(r: number, c: number, n: number): [number, number, number] {
    let sr = 0;
    let sg = 0;
    let sb = 0;
    const samples = 4;
    for (let i = 0; i < samples; i++) {
      for (let j = 0; j < samples; j++) {
        const u = (c + (i + 0.5) / samples) / n;
        const v = (r + (j + 0.5) / samples) / n;
        const [cr, cg, cb] = sampleSceneColor(u, v);
        sr += cr;
        sg += cg;
        sb += cb;
      }
    }
    const total = samples * samples;
    return [Math.round(sr / total), Math.round(sg / total), Math.round(sb / total)];
  }

  const draw = () => {
    const dpr = getCappedDpr(2);
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(rect.width || LOGICAL_W, 320);
    const cssH = (cssW * LOGICAL_H) / LOGICAL_W;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.height = `${cssH}px`;

    const scale = (cssW * dpr) / LOGICAL_W;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    // Clear canvas
    ctx.fillStyle = '#F8F7F3';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    const totalPatches = gridN * gridN;
    const activeIdx = Math.min(hoveredIdx, totalPatches - 1);

    // Column headers
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#4E4C46';
    ctx.fillText(`1. GÖRÜNTÜ I (${gridN}×${gridN} YAMA)`, 22, 28);
    ctx.fillText('2. DOĞRUSAL İZDÜŞÜM W_p', 240, 28);
    ctx.fillText('3. GÖRSEL TOKENLAR z_v', 474, 28);
    ctx.fillText('4. DİL UZAYI (LLM)', 694, 28);

    // 1. Image grid (176x176)
    const imgX = 22;
    const imgY = 48;
    const imgS = 176;
    const cell = imgS / gridN;

    for (let r = 0; r < gridN; r++) {
      for (let c = 0; c < gridN; c++) {
        const idx = r * gridN + c;
        const [cr, cg, cb] = patchAvgColor(r, c, gridN);
        ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
        ctx.fillRect(imgX + c * cell, imgY + r * cell, cell, cell);
        ctx.strokeStyle = idx === activeIdx ? '#161614' : 'rgba(22,22,20,0.3)';
        ctx.lineWidth = idx === activeIdx ? 2.4 : 1;
        ctx.strokeRect(imgX + c * cell, imgY + r * cell, cell, cell);
      }
    }

    // Active patch coordinates
    const ar = Math.floor(activeIdx / gridN);
    const ac = activeIdx % gridN;
    const activePatchCenterX = imgX + (ac + 0.5) * cell;
    const activePatchCenterY = imgY + (ar + 0.5) * cell;
    const [acr, acg, acb] = patchAvgColor(ar, ac, gridN);

    // 2. Patch flattening + Linear projection block
    const projX = 240;
    const projY = 72;
    const projW = 174;
    const projH = 128;

    ctx.fillStyle = '#ECE9E2';
    ctx.strokeStyle = '#161614';
    ctx.lineWidth = 1.4;
    ctx.fillRect(projX, projY, projW, projH);
    ctx.strokeRect(projX, projY, projW, projH);

    ctx.fillStyle = '#161614';
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.fillText('z_i = W_p · p_i + e_i', projX + 12, projY + 34);
    ctx.font = '400 10.5px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#4E4C46';
    ctx.fillText(`yama #${activeIdx + 1} / ${totalPatches}`, projX + 12, projY + 58);
    ctx.fillText('düzleştir: P²·3', projX + 12, projY + 78);
    ctx.fillText('gömme: d_v + pos', projX + 12, projY + 98);

    // Animated travelling packet along stage 1 -> 2
    const p1 = Math.min(1, progress * 2);
    const pkt1X = activePatchCenterX + (projX - activePatchCenterX) * p1;
    const pkt1Y = activePatchCenterY + (projY + projH / 2 - activePatchCenterY) * p1;

    ctx.beginPath();
    ctx.strokeStyle = '#8B1E24';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.moveTo(activePatchCenterX, activePatchCenterY);
    ctx.lineTo(projX, projY + projH / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = `rgb(${acr},${acg},${acb})`;
    ctx.strokeStyle = '#161614';
    ctx.lineWidth = 1.5;
    ctx.fillRect(pkt1X - 9, pkt1Y - 9, 18, 18);
    ctx.strokeRect(pkt1X - 9, pkt1Y - 9, 18, 18);

    // 3. Visual token sequence column
    const tokX = 474;
    const tokY = 48;
    const tokW = 158;
    const maxVisibleTokens = Math.min(totalPatches, 12);
    const rowH = 176 / maxVisibleTokens;

    for (let i = 0; i < maxVisibleTokens; i++) {
      const idx = Math.floor((i * totalPatches) / maxVisibleTokens);
      const rr = Math.floor(idx / gridN);
      const cc = idx % gridN;
      const [tr, tg, tb] = patchAvgColor(rr, cc, gridN);
      const y = tokY + i * rowH;
      const isActive = idx === activeIdx || (i === maxVisibleTokens - 1 && activeIdx >= idx);

      ctx.fillStyle = isActive ? 'rgba(139,30,36,0.14)' : '#F2F1ED';
      ctx.strokeStyle = isActive ? '#8B1E24' : '#D2CEC4';
      ctx.lineWidth = isActive ? 1.6 : 1;
      ctx.fillRect(tokX, y + 1, tokW, rowH - 2);
      ctx.strokeRect(tokX, y + 1, tokW, rowH - 2);

      // Tiny embedding bar representation
      ctx.fillStyle = `rgb(${tr},${tg},${tb})`;
      ctx.fillRect(tokX + 6, y + 4, 12, Math.max(4, rowH - 8));

      ctx.fillStyle = '#4E4C46';
      ctx.font = '400 9.5px "IBM Plex Mono", monospace';
      ctx.fillText(`v_${idx + 1} [${(tr / 255).toFixed(1)}, ${(tg / 255).toFixed(1)}, …]`, tokX + 24, y + rowH * 0.68);
    }

    // Arrow 2 -> 3
    ctx.strokeStyle = '#161614';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(projX + projW, projY + projH / 2);
    ctx.lineTo(tokX - 6, projY + projH / 2);
    ctx.stroke();

    // 4. Cross-modal Projector MLP + LLM Token Stream
    const llmX = 694;
    const llmY = 48;
    const llmW = 168;
    const llmH = 176;

    ctx.fillStyle = '#ECE9E2';
    ctx.strokeStyle = '#161614';
    ctx.lineWidth = 1.4;
    ctx.fillRect(llmX, llmY, llmW, llmH);
    ctx.strokeRect(llmX, llmY, llmW, llmH);

    // Visual prefix tokens + Text tokens inside LLM input buffer
    const streamItems = [
      { label: '<img_start>', kind: 'special' },
      { label: `v_1 … v_${totalPatches} (proj)`, kind: 'vision' },
      { label: '<img_end>', kind: 'special' },
      { label: '"Bu"', kind: 'text' },
      { label: '"görüntüde"', kind: 'text' },
      { label: '"ne var?"', kind: 'text' },
    ];

    streamItems.forEach((item, idx) => {
      const y = llmY + 14 + idx * 25;
      ctx.fillStyle =
        item.kind === 'vision'
          ? 'rgba(29,78,104,0.16)'
          : item.kind === 'text'
            ? 'rgba(139,30,36,0.11)'
            : '#F8F7F3';
      ctx.strokeStyle =
        item.kind === 'vision' ? '#1D4E68' : item.kind === 'text' ? '#8B1E24' : '#B9B4A9';
      ctx.lineWidth = 1;
      ctx.fillRect(llmX + 10, y, llmW - 20, 20);
      ctx.strokeRect(llmX + 10, y, llmW - 20, 20);
      ctx.fillStyle = '#161614';
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.fillText(item.label, llmX + 16, y + 13.5);
    });

    // Animated stage 3 -> 4 projector transfer pulse
    const p2 = Math.max(0, Math.min(1, (progress - 0.5) * 2));
    const bridgeY = llmY + 52;
    ctx.strokeStyle = '#1D4E68';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tokX + tokW, bridgeY);
    ctx.lineTo(llmX - 6, bridgeY);
    ctx.stroke();

    if (progress >= 0.5) {
      const dotX = tokX + tokW + (llmX - 6 - (tokX + tokW)) * p2;
      ctx.fillStyle = '#1D4E68';
      ctx.beginPath();
      ctx.arc(dotX, bridgeY, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bottom caption inside canvas
    ctx.fillStyle = '#6E6B64';
    ctx.font = '400 10.5px "IBM Plex Mono", monospace';
    ctx.fillText(
      `İpucu: Sol taraftaki görüntü yamalarının üzerine gelerek ilgili token izdüşümünü inceleyin. Toplam görsel token: N = ${totalPatches}`,
      24,
      268
    );

    if (gridVal) gridVal.textContent = `${gridN}×${gridN} (${totalPatches} token)`;
    if (progressVal) progressVal.textContent = `${Math.round(progress * 100)}%`;
    if (progressSlider && document.activeElement !== progressSlider) {
      progressSlider.value = String(Math.round(progress * 100));
    }
    if (statusEl) {
      const stageName =
        progress < 0.35
          ? 'Aşama 1: Yama Bölme & Düzleştirme'
          : progress < 0.7
            ? 'Aşama 2: Doğrusal İzdüşüm + Konumsal Gömme'
            : 'Aşama 3: Çapraz-Modal Projektör → Dil Modeli Akışı';
      statusEl.textContent = `${stageName}  |  Seçili Yama: #${activeIdx + 1}/${totalPatches}`;
    }
  };

  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    const dt = Math.min((now - lastTime) / 1000, 0.05) * speed;
    lastTime = now;
    if (!visible || !playing) return;
    progress += dt * 0.28;
    if (progress > 1) {
      progress = 0;
      hoveredIdx = (hoveredIdx + 1) % (gridN * gridN);
    }
    draw();
  };

  canvas.addEventListener('pointermove', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const lx = ((ev.clientX - rect.left) / rect.width) * LOGICAL_W;
    const ly = ((ev.clientY - rect.top) / rect.height) * LOGICAL_H;
    if (lx >= 22 && lx <= 198 && ly >= 48 && ly <= 224) {
      const c = Math.min(gridN - 1, Math.max(0, Math.floor(((lx - 22) / 176) * gridN)));
      const r = Math.min(gridN - 1, Math.max(0, Math.floor(((ly - 48) / 176) * gridN)));
      const idx = r * gridN + c;
      if (idx !== hoveredIdx) {
        hoveredIdx = idx;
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
        playBtn.textContent = playing ? 'Duraklat' : 'Oynat';
        playBtn.setAttribute('aria-pressed', String(playing));
      }
      lastTime = performance.now();
      rafId = requestAnimationFrame(loop);
    },
    onVisibilityChange(v) {
      visible = v;
      if (visible) {
        lastTime = performance.now();
        draw();
      }
    },
    onDispose() {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    },
  });

  gridSlider?.addEventListener('input', () => {
    gridN = Number(gridSlider.value);
    hoveredIdx = Math.min(hoveredIdx, gridN * gridN - 1);
    draw();
  });

  progressSlider?.addEventListener('input', () => {
    playing = false;
    if (playBtn) {
      playBtn.textContent = 'Oynat';
      playBtn.setAttribute('aria-pressed', 'false');
    }
    progress = Number(progressSlider.value) / 100;
    draw();
  });

  playBtn?.addEventListener('click', () => {
    playing = !playing;
    playBtn.textContent = playing ? 'Duraklat' : 'Oynat';
    playBtn.setAttribute('aria-pressed', String(playing));
    lastTime = performance.now();
  });

  resetBtn?.addEventListener('click', () => {
    gridN = Number(root.dataset.gridSize ?? '4');
    if (gridSlider) gridSlider.value = String(gridN);
    progress = 0.25;
    hoveredIdx = 5;
    draw();
  });

  speedSelect?.addEventListener('change', () => {
    speed = Number(speedSelect.value);
  });
}
