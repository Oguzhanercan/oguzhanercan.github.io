import { observeLazyMount } from '@/visualizations/core/runtime';

export function initPortalNormLab(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const portalHost = root.querySelector<HTMLElement>('[data-pnl-portal]');
  const normHost = root.querySelector<HTMLElement>('[data-pnl-norm]');
  const portalSlider = root.querySelector<HTMLInputElement>('[data-pnl-portal-slider]');
  const portalVal = root.querySelector<HTMLElement>('[data-pnl-portal-val]');
  const normSlider = root.querySelector<HTMLInputElement>('[data-pnl-norm-slider]');
  const normVal = root.querySelector<HTMLElement>('[data-pnl-norm-val]');
  const presetNativeBtn = root.querySelector<HTMLButtonElement>('[data-pnl-native]');
  const presetInflatedBtn = root.querySelector<HTMLButtonElement>('[data-pnl-inflated]');
  const readoutEl = root.querySelector<HTMLElement>('[data-pnl-readout]');

  let portalT = 0.85; // 0 = random init mismatch, 1 = PORTAL PCA+std geometry match
  let normRatio = 1.0; // ||h_v|| / ||h_text|| (1.0 = native scale, 3.5 = inflated)

  const renderPortal = () => {
    if (!portalHost) return;
    const cx = 175, cy = 112;
    // Target text embedding ellipse (horizontal major axis)
    const tgtRx = 92, tgtRy = 40, tgtRot = -12;
    // Source vision ellipse interpolates from narrow/tilted/off-scale to matching target PCA geometry
    const srcRx = 44 + (tgtRx - 44) * portalT;
    const srcRy = 68 + (tgtRy - 68) * portalT;
    const srcRot = 46 + (tgtRot - 46) * portalT;

    // Notice semantic pair "cat (visual)" vs "cat (word)" remain separated even at portalT=1!
    const catWord = { x: cx + 52, y: cy - 16 };
    const catVisX = cx - 42 + (-14) * portalT;
    const catVisY = cy + 22 + (-10) * portalT;

    portalHost.innerHTML = `
      <svg viewBox="0 0 350 225" role="img" aria-label="PORTAL principal component geometry alignment without semantic correspondence" style="width:100%; height:auto; display:block; background:#F8F7F3; border:1px solid var(--border);">
        <text x="12" y="20" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600" fill="#161614">A. PORTAL GEOMETRY INIT (PCA + STD)</text>
        <line x1="25" y1="${cy}" x2="325" y2="${cy}" stroke="#DDD8CE"/>
        <line x1="${cx}" y1="32" x2="${cx}" y2="196" stroke="#DDD8CE"/>

        <g transform="translate(${cx},${cy}) rotate(${tgtRot})">
          <ellipse cx="0" cy="0" rx="${tgtRx}" ry="${tgtRy}" fill="rgba(139,30,36,0.08)" stroke="#8B1E24" stroke-width="1.6" stroke-dasharray="4 3"/>
        </g>
        <g transform="translate(${cx},${cy}) rotate(${srcRot.toFixed(1)})">
          <ellipse cx="0" cy="0" rx="${srcRx.toFixed(1)}" ry="${srcRy.toFixed(1)}" fill="rgba(29,78,104,0.12)" stroke="#1D4E68" stroke-width="1.8"/>
          <line x1="${(-srcRx).toFixed(1)}" y1="0" x2="${srcRx.toFixed(1)}" y2="0" stroke="#1D4E68" stroke-opacity="0.45" stroke-width="1"/>
        </g>

        <line x1="${catVisX.toFixed(1)}" y1="${catVisY.toFixed(1)}" x2="${catWord.x}" y2="${catWord.y}" stroke="#6E6B64" stroke-dasharray="3 2"/>
        <circle cx="${catVisX.toFixed(1)}" cy="${catVisY.toFixed(1)}" r="5" fill="#1D4E68"/>
        <text x="${(catVisX - 6).toFixed(1)}" y="${(catVisY + 16).toFixed(1)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.2" fill="#1D4E68">visual "cat"</text>

        <circle cx="${catWord.x}" cy="${catWord.y}" r="5" fill="#8B1E24"/>
        <text x="${catWord.x + 8}" y="${catWord.y - 8}" font-family="IBM Plex Mono, monospace" font-size="9.2" fill="#8B1E24">word "cat"</text>

        <text x="12" y="213" font-family="IBM Plex Mono, monospace" font-size="9" fill="#6E6B64">Matches spread & axes; semantic pairing still needs training.</text>
      </svg>
    `;
  };

  const renderNorm = () => {
    if (!normHost) return;
    // Pre-norm block: h_{l+1} = h_l + F_l(Norm(h_l))
    // Fixed update delta magnitude = 38px (orthogonal direction to show angular/relative change clearly)
    const ox = 48, oy = 162;
    const baseLen = 58;
    const hLen = Math.min(220, baseLen * normRatio);
    const updLen = 46; // fixed update magnitude after Norm(h_l)

    const hx = ox + hLen;
    const hy = oy;
    const nx = hx;
    const ny = oy - updLen;

    const relChange = (updLen / hLen) * 100;
    const angleDeg = (Math.atan2(updLen, hLen) * 180) / Math.PI;
    const isInflated = normRatio > 1.8;

    normHost.innerHTML = `
      <svg viewBox="0 0 350 225" role="img" aria-label="Pre-norm residual update vector showing shrinking relative change when visual token norm is inflated" style="width:100%; height:auto; display:block; background:#F8F7F3; border:1px solid var(--border);">
        <text x="12" y="20" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600" fill="#161614">B. PRE-NORM RESIDUAL UPDATE SCALE</text>
        <text x="12" y="36" font-family="IBM Plex Mono, monospace" font-size="9.2" fill="#6E6B64">h_(l+1) = h_l + F_l(Norm(h_l))</text>

        <!-- Residual vector h_l -->
        <line x1="${ox}" y1="${oy}" x2="${hx.toFixed(1)}" y2="${hy}" stroke="${isInflated ? '#8B1E24' : '#1D4E68'}" stroke-width="2.6"/>
        <circle cx="${ox}" cy="${oy}" r="3.5" fill="#161614"/>
        <text x="${((ox + hx) / 2).toFixed(1)}" y="${oy + 16}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="${isInflated ? '#8B1E24' : '#1D4E68'}">‖h_l‖ = ${normRatio.toFixed(1)}× native</text>

        <!-- Fixed-magnitude update F_l(Norm(h_l)) -->
        <line x1="${hx.toFixed(1)}" y1="${hy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="#2D5E4A" stroke-width="2.2"/>
        <text x="${Math.min(338, hx + 8).toFixed(1)}" y="${(oy - updLen / 2 + 4).toFixed(1)}" text-anchor="${hx > 245 ? 'end' : 'start'}" font-family="IBM Plex Mono, monospace" font-size="9" fill="#2D5E4A">F_l(Norm)</text>

        <!-- Resulting h_{l+1} -->
        <line x1="${ox}" y1="${oy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="#161614" stroke-width="1.7" stroke-dasharray="4 2"/>
        <circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="4" fill="#161614"/>

        <!-- Stats readout box -->
        <rect x="14" y="50" width="206" height="44" fill="#F2F1ED" stroke="#D2CEC4"/>
        <text x="22" y="68" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#161614">Relative update: ${relChange.toFixed(1)}%</text>
        <text x="22" y="84" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="${isInflated ? '#8B1E24' : '#2D5E4A'}">Direction shift Δθ: ${angleDeg.toFixed(1)}°</text>

        <text x="12" y="213" font-family="IBM Plex Mono, monospace" font-size="9" fill="#6E6B64">${isInflated ? 'Inflated norm dampens relative update per block.' : 'Calibrated native scale preserves effective residual updates.'}</text>
      </svg>
    `;

    if (readoutEl) {
      readoutEl.textContent = `Illustrative residual shift: at ${normRatio.toFixed(1)}× native norm, a fixed pre-norm block update changes h_l by ${relChange.toFixed(1)}% (Δθ = ${angleDeg.toFixed(1)}°).`;
    }
  };

  const render = () => {
    if (portalVal) portalVal.textContent = `${Math.round(portalT * 100)}%`;
    if (normVal) normVal.textContent = `${normRatio.toFixed(1)}×`;
    renderPortal();
    renderNorm();
  };

  observeLazyMount(root, { onMount: render });

  portalSlider?.addEventListener('input', () => {
    portalT = Number(portalSlider.value) / 100;
    render();
  });

  normSlider?.addEventListener('input', () => {
    normRatio = Number(normSlider.value);
    render();
  });

  presetNativeBtn?.addEventListener('click', () => {
    normRatio = 1.0;
    if (normSlider) normSlider.value = '1.0';
    render();
  });

  presetInflatedBtn?.addEventListener('click', () => {
    normRatio = 3.5;
    if (normSlider) normSlider.value = '3.5';
    render();
  });
}
