import { observeLazyMount } from '@/visualizations/core/runtime';

const STEP_NOTES = [
  'Step 1/4 — Uninitialized source distribution: visual features sit off-center with different principal axes and spread from target text embeddings.',
  'Step 2/4 — Centering & PCA (PORTAL): subtract source mean and extract principal axes (u₁, u₂) alongside target language axes (v₁, v₂).',
  'Step 3/4 — Orthogonal rotation: align source principal directions onto target principal directions while preserving internal source geometry.',
  'Step 4/4 — Standard-deviation scaling (PORTAL): match per-axis spreads σᵢ to target embeddings. Geometry matches, yet semantic pairing ("cat" patch vs. word "cat") still requires training.',
];

export function initPortalNormLab(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const portalHost = root.querySelector<HTMLElement>('[data-pnl-portal]');
  const normHost = root.querySelector<HTMLElement>('[data-pnl-norm]');
  const stepBtns = root.querySelectorAll<HTMLButtonElement>('[data-pnl-step]');
  const nextBtn = root.querySelector<HTMLButtonElement>('[data-pnl-next]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-pnl-reset]');
  const normSlider = root.querySelector<HTMLInputElement>('[data-pnl-norm-slider]');
  const normVal = root.querySelector<HTMLElement>('[data-pnl-norm-val]');
  const readoutEl = root.querySelector<HTMLElement>('[data-pnl-readout]');

  let step = 3; // 0: raw, 1: centered+PCA, 2: rotated, 3: scaled (full PORTAL)
  let scaleRatio = 1.0;

  const renderPortal = () => {
    if (!portalHost) return;
    const cx = 175;
    const cy = 114;
    const tgtRx = 92;
    const tgtRy = 40;
    const tgtRot = -12;

    const srcCx = step === 0 ? cx - 44 : cx;
    const srcCy = step === 0 ? cy + 26 : cy;
    const srcRot = step >= 2 ? tgtRot : 48;
    const srcRx = step >= 3 ? tgtRx : 42;
    const srcRy = step >= 3 ? tgtRy : 64;

    const catWord = { x: cx + 54, y: cy - 16 };
    const catVis =
      step === 0
        ? { x: srcCx - 14, y: srcCy + 14 }
        : step === 1
          ? { x: cx - 18, y: cy + 24 }
          : step === 2
            ? { x: cx - 28, y: cy + 16 }
            : { x: cx - 54, y: cy + 14 };

    const showAxes = step >= 1;

    portalHost.innerHTML = `
      <svg viewBox="0 0 350 230" role="img" aria-label="PORTAL step-through projector initialization diagram" style="width:100%; height:auto; display:block; background:#F8F7F3; border:1px solid var(--border);">
        <text x="12" y="20" font-family="IBM Plex Mono, monospace" font-size="9.8" font-weight="600" fill="#161614">A. PORTAL INITIALIZATION (GRÖGER ET AL.)</text>
        <line x1="22" y1="${cy}" x2="328" y2="${cy}" stroke="#DDD8CE"/>
        <line x1="${cx}" y1="30" x2="${cx}" y2="196" stroke="#DDD8CE"/>

        <!-- Target distribution -->
        <g transform="translate(${cx},${cy}) rotate(${tgtRot})">
          <ellipse cx="0" cy="0" rx="${tgtRx}" ry="${tgtRy}" fill="rgba(139,30,36,0.08)" stroke="#8B1E24" stroke-width="1.6" stroke-dasharray="4 3"/>
          ${
            showAxes
              ? `<line x1="${-tgtRx}" y1="0" x2="${tgtRx}" y2="0" stroke="#8B1E24" stroke-opacity="0.45" stroke-width="1"/>
                 <line x1="0" y1="${-tgtRy}" x2="0" y2="${tgtRy}" stroke="#8B1E24" stroke-opacity="0.45" stroke-width="1"/>`
              : ''
          }
        </g>

        <!-- Source distribution -->
        <g transform="translate(${srcCx},${srcCy}) rotate(${srcRot})">
          <ellipse cx="0" cy="0" rx="${srcRx}" ry="${srcRy}" fill="rgba(29,78,104,0.12)" stroke="#1D4E68" stroke-width="1.8"/>
          ${
            showAxes
              ? `<line x1="${-srcRx}" y1="0" x2="${srcRx}" y2="0" stroke="#1D4E68" stroke-width="1.4"/>
                 <line x1="0" y1="${-srcRy}" x2="0" y2="${srcRy}" stroke="#1D4E68" stroke-dasharray="2 2" stroke-width="1.2"/>`
              : ''
          }
        </g>

        <!-- Unpaired semantic point reminder -->
        <line x1="${catVis.x}" y1="${catVis.y}" x2="${catWord.x}" y2="${catWord.y}" stroke="#6E6B64" stroke-dasharray="3 2"/>
        <circle cx="${catVis.x}" cy="${catVis.y}" r="4.8" fill="#1D4E68"/>
        <text x="${catVis.x + 8}" y="${catVis.y + 17}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="8.8" fill="#1D4E68">visual "cat"</text>

        <circle cx="${catWord.x}" cy="${catWord.y}" r="4.8" fill="#8B1E24"/>
        <text x="${catWord.x + 6}" y="${catWord.y - 8}" font-family="IBM Plex Mono, monospace" font-size="8.8" fill="#8B1E24">word "cat"</text>

        <text x="12" y="216" font-family="IBM Plex Mono, monospace" font-size="8.8" fill="#6E6B64">Dashed: target text · Solid: projected visual</text>
      </svg>
    `;
  };

  const renderNorm = () => {
    if (!normHost) return;
    const ox = 46;
    const oy = 166;
    const baseLen = 68;
    const hLen = Math.min(220, baseLen * scaleRatio);
    const updLen = 46;

    const hx = ox + hLen;
    const ny = oy - updLen;
    const relChange = (updLen / hLen) * 100;
    const angleDeg = (Math.atan2(updLen, hLen) * 180) / Math.PI;
    const isLarge = scaleRatio > 1.6;

    normHost.innerHTML = `
      <svg viewBox="0 0 350 230" role="img" aria-label="Conceptual pre-norm residual scale illustration" style="width:100%; height:auto; display:block; background:#F8F7F3; border:1px solid var(--border);">
        <text x="12" y="20" font-family="IBM Plex Mono, monospace" font-size="9.8" font-weight="600" fill="#161614">B. PRE-NORM RESIDUAL SCALE (LI ET AL.)</text>
        <text x="12" y="36" font-family="IBM Plex Mono, monospace" font-size="9" fill="#6E6B64">h_(l+1) = h_l + F_l(Norm(h_l)) — synthetic vector intuition</text>

        <line x1="${ox}" y1="${oy}" x2="${hx.toFixed(1)}" y2="${oy}" stroke="${isLarge ? '#8B1E24' : '#1D4E68'}" stroke-width="2.5"/>
        <circle cx="${ox}" cy="${oy}" r="3.5" fill="#161614"/>
        <text x="${((ox + hx) / 2).toFixed(1)}" y="${oy + 16}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.2" fill="${isLarge ? '#8B1E24' : '#1D4E68'}">‖h_l‖ = ${scaleRatio.toFixed(1)}× native</text>

        <line x1="${hx.toFixed(1)}" y1="${oy}" x2="${hx.toFixed(1)}" y2="${ny}" stroke="#2D5E4A" stroke-width="2.2"/>
        <text x="${Math.min(338, hx + 8).toFixed(1)}" y="${(oy - updLen / 2 + 4).toFixed(1)}" text-anchor="${hx > 245 ? 'end' : 'start'}" font-family="IBM Plex Mono, monospace" font-size="8.8" fill="#2D5E4A">F_l(Norm)</text>

        <line x1="${ox}" y1="${oy}" x2="${hx.toFixed(1)}" y2="${ny}" stroke="#161614" stroke-width="1.6" stroke-dasharray="4 2"/>
        <circle cx="${hx.toFixed(1)}" cy="${ny}" r="4" fill="#161614"/>

        <rect x="14" y="50" width="212" height="44" fill="#F2F1ED" stroke="#D2CEC4"/>
        <text x="22" y="68" font-family="IBM Plex Mono, monospace" font-size="9.3" fill="#161614">Relative update: ${relChange.toFixed(1)}%</text>
        <text x="22" y="84" font-family="IBM Plex Mono, monospace" font-size="9.3" fill="${isLarge ? '#8B1E24' : '#2D5E4A'}">Direction shift Δθ: ${angleDeg.toFixed(1)}°</text>

        <text x="12" y="216" font-family="IBM Plex Mono, monospace" font-size="8.8" fill="#6E6B64">${isLarge ? 'Larger residual norm shrinks relative angular shift per layer.' : 'Matching native text scale preserves balanced residual updates.'}</text>
      </svg>
    `;
  };

  const render = () => {
    if (normVal) normVal.textContent = `${scaleRatio.toFixed(1)}×`;
    if (readoutEl) readoutEl.textContent = STEP_NOTES[step];
    stepBtns.forEach((b) => {
      b.setAttribute('aria-pressed', String(Number(b.dataset.pnlStep) === step));
    });
    renderPortal();
    renderNorm();
  };

  observeLazyMount(root, { onMount: render });

  stepBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      step = Number(btn.dataset.pnlStep) || 0;
      render();
    });
  });

  nextBtn?.addEventListener('click', () => {
    step = (step + 1) % 4;
    render();
  });

  resetBtn?.addEventListener('click', () => {
    step = 3;
    scaleRatio = 1.0;
    if (normSlider) normSlider.value = '1.0';
    render();
  });

  normSlider?.addEventListener('input', () => {
    scaleRatio = Number(normSlider.value);
    render();
  });
}
