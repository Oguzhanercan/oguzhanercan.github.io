import { observeLazyMount } from '@/visualizations/core/runtime';

function expectedAccepted(k: number, p: number): number {
  if (Math.abs(1 - p) < 1e-6) return k;
  return (p * (1 - Math.pow(p, k))) / (1 - p);
}

function modelSpeedup(k: number, p: number, cDraft: number, cVerifySlope: number, cSched: number): number {
  const eA = expectedAccepted(k, p);
  const numerator = 1 + eA;
  const denom = k * cDraft + (1 + k * cVerifySlope) + cSched;
  return numerator / denom;
}

export function initFlashSpeedPlayground(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const chartHost = root.querySelector<HTMLElement>('[data-fsp-chart]');
  const readoutHost = root.querySelector<HTMLElement>('[data-fsp-readout]');
  const kSlider = root.querySelector<HTMLInputElement>('[data-fsp-k]');
  const pSlider = root.querySelector<HTMLInputElement>('[data-fsp-p]');
  const cdSlider = root.querySelector<HTMLInputElement>('[data-fsp-cd]');
  const cvSlider = root.querySelector<HTMLInputElement>('[data-fsp-cv]');
  const csSlider = root.querySelector<HTMLInputElement>('[data-fsp-cs]');
  const presetBtn = root.querySelector<HTMLButtonElement>('[data-fsp-preset]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-fsp-reset]');

  const valMap = {
    k: root.querySelector<HTMLElement>('[data-fsp-k-val]'),
    p: root.querySelector<HTMLElement>('[data-fsp-p-val]'),
    cd: root.querySelector<HTMLElement>('[data-fsp-cd-val]'),
    cv: root.querySelector<HTMLElement>('[data-fsp-cv-val]'),
    cs: root.querySelector<HTMLElement>('[data-fsp-cs-val]'),
  };

  let state = { k: 3, p: 0.62, cd: 0.08, cv: 0.04, cs: 0.06 };

  const render = () => {
    if (valMap.k) valMap.k.textContent = String(state.k);
    if (valMap.p) valMap.p.textContent = state.p.toFixed(2);
    if (valMap.cd) valMap.cd.textContent = state.cd.toFixed(2);
    if (valMap.cv) valMap.cv.textContent = state.cv.toFixed(2);
    if (valMap.cs) valMap.cs.textContent = state.cs.toFixed(2);

    const ks = [1, 2, 3, 4, 5, 6];
    const rows = ks.map((kVal) => {
      const eA = expectedAccepted(kVal, state.p);
      const emitted = 1 + eA;
      const speedup = modelSpeedup(kVal, state.p, state.cd, state.cv, state.cs);
      return { k: kVal, eA, emitted, speedup };
    });

    const best = rows.reduce((a, b) => (b.speedup > a.speedup ? b : a), rows[0]);
    const current = rows.find((r) => r.k === state.k) || rows[2];

    const W = 720;
    const H = 248;
    const pad = { top: 26, right: 26, bottom: 38, left: 52 };
    const iw = W - pad.left - pad.right;
    const ih = H - pad.top - pad.bottom;

    const maxY = Math.max(3.5, ...rows.map((r) => Math.max(r.emitted, r.speedup))) * 1.12;
    const sx = (kVal: number) => pad.left + ((kVal - 1) / 5) * iw;
    const sy = (v: number) => pad.top + ih - (v / maxY) * ih;

    const emittedPath = rows.map((r, i) => `${i === 0 ? 'M' : 'L'} ${sx(r.k).toFixed(1)} ${sy(r.emitted).toFixed(1)}`).join(' ');
    const speedPath = rows.map((r, i) => `${i === 0 ? 'M' : 'L'} ${sx(r.k).toFixed(1)} ${sy(r.speedup).toFixed(1)}`).join(' ');

    const gridLines = [0, 1, 2, 3, 4]
      .filter((v) => v <= maxY)
      .map((v) => {
        const y = sy(v);
        return `
          <line x1="${pad.left}" x2="${W - pad.right}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${v === 1 ? '#8B1E24' : '#DDD8CE'}" stroke-dasharray="${v === 1 ? '4 3' : ''}" stroke-opacity="${v === 1 ? '0.45' : '1'}"/>
          <text x="${pad.left - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10" fill="#6E6B64">${v.toFixed(1)}</text>
        `;
      })
      .join('');

    const xTicks = rows
      .map(
        (r) => `
          <text x="${sx(r.k).toFixed(1)}" y="${H - 12}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="${r.k === state.k ? '700' : '400'}" fill="${r.k === state.k ? '#8B1E24' : '#4E4C46'}">K=${r.k}</text>
        `
      )
      .join('');

    const dots = rows
      .map(
        (r) => `
          <circle cx="${sx(r.k).toFixed(1)}" cy="${sy(r.emitted).toFixed(1)}" r="${r.k === state.k ? 5.5 : 3.5}" fill="#F8F7F3" stroke="#1D4E68" stroke-width="2"/>
          <circle cx="${sx(r.k).toFixed(1)}" cy="${sy(r.speedup).toFixed(1)}" r="${r.k === state.k ? 6 : 4}" fill="${r.k === best.k ? '#8B1E24' : '#F8F7F3'}" stroke="#8B1E24" stroke-width="2"/>
        `
      )
      .join('');

    if (chartHost) {
      chartHost.innerHTML = `
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Expected emitted tokens versus illustrative speedup across proposal lengths K=1 to K=6" style="width:100%; height:auto; display:block;">
          ${gridLines}
          <line x1="${sx(state.k).toFixed(1)}" x2="${sx(state.k).toFixed(1)}" y1="${pad.top}" y2="${H - pad.bottom}" stroke="#161614" stroke-opacity="0.18" stroke-dasharray="3 3"/>
          <path d="${emittedPath}" fill="none" stroke="#1D4E68" stroke-width="2.2"/>
          <path d="${speedPath}" fill="none" stroke="#8B1E24" stroke-width="2.5"/>
          ${dots}
          <line x1="${pad.left}" x2="${W - pad.right}" y1="${H - pad.bottom}" y2="${H - pad.bottom}" stroke="#161614" stroke-width="1.2"/>
          ${xTicks}
          <rect x="${pad.left}" y="6" width="14" height="3" fill="#1D4E68"/>
          <text x="${pad.left + 20}" y="11" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#1D4E68">Expected tokens/round: 1 + E[A]</text>
          <rect x="${pad.left + 265}" y="6" width="14" height="3" fill="#8B1E24"/>
          <text x="${pad.left + 285}" y="11" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#8B1E24">Illustrative net speedup S(K)</text>
        </svg>
      `;
    }

    if (readoutHost) {
      readoutHost.innerHTML = `
        <span>Selected <strong>K=${current.k}</strong>: 1+E[A] = <strong>${current.emitted.toFixed(2)}</strong> tok/round, S = <strong>${current.speedup.toFixed(2)}×</strong></span>
        <span>Optimal latency depth in this model: <strong style="color:var(--accent);">K*=${best.k} (${best.speedup.toFixed(2)}×)</strong></span>
      `;
    }
  };

  observeLazyMount(root, { onMount: render });

  const bind = (el: HTMLInputElement | null, key: keyof typeof state) => {
    el?.addEventListener('input', () => {
      state[key] = Number(el.value);
      render();
    });
  };
  bind(kSlider, 'k');
  bind(pSlider, 'p');
  bind(cdSlider, 'cd');
  bind(cvSlider, 'cv');
  bind(csSlider, 'cs');

  const applyValues = (next: typeof state) => {
    state = { ...next };
    if (kSlider) kSlider.value = String(state.k);
    if (pSlider) pSlider.value = String(state.p);
    if (cdSlider) cdSlider.value = String(state.cd);
    if (cvSlider) cvSlider.value = String(state.cv);
    if (csSlider) csSlider.value = String(state.cs);
    render();
  };

  presetBtn?.addEventListener('click', () =>
    applyValues({ k: 3, p: 0.62, cd: 0.09, cv: 0.05, cs: 0.06 })
  );
  resetBtn?.addEventListener('click', () =>
    applyValues({ k: 3, p: 0.62, cd: 0.08, cv: 0.04, cs: 0.06 })
  );
}
