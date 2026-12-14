import { observeLazyMount, prefersReducedMotion } from '@/visualizations/core/runtime';

const SAMPLE_TOKENS = [
  'Bir', 'dil', 'modeli', 'her', 'adımda', 'yalnızca', 'tek', 'bir',
  'token', 'üretmek', 'zorunda', 'değildir', ';', 'küçük', 'taslak', 'model',
  'aday', 'diziyi', 'önerir', ',', 'hedef', 'model', 'ise', 'paralel',
  'olarak', 'doğrular', '.',
];

interface DraftToken {
  text: string;
  status: 'accepted' | 'rejected' | 'bonus' | 'discarded';
}

interface StepRecord {
  step: number;
  tokens: DraftToken[];
  acceptedCount: number;
}

/** Deterministic PRNG (Mulberry32) so simulations are reproducible on reset */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function expectedTokensPerStep(k: number, alpha: number): number {
  if (Math.abs(1 - alpha) < 1e-6) return k + 1;
  return (1 - Math.pow(alpha, k + 1)) / (1 - alpha);
}

export function initSpeculativeDecoding(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const kSlider = root.querySelector<HTMLInputElement>('[data-k-slider]');
  const kVal = root.querySelector<HTMLElement>('[data-k-value]');
  const alphaSlider = root.querySelector<HTMLInputElement>('[data-alpha-slider]');
  const alphaVal = root.querySelector<HTMLElement>('[data-alpha-value]');
  const playBtn = root.querySelector<HTMLButtonElement>('[data-spec-play]');
  const stepBtn = root.querySelector<HTMLButtonElement>('[data-spec-step]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-spec-reset]');
  const speedSelect = root.querySelector<HTMLSelectElement>('[data-spec-speed]');

  const traceHost = root.querySelector<HTMLElement>('[data-spec-trace]');
  const metricsHost = root.querySelector<HTMLElement>('[data-spec-metrics]');
  const chartHost = root.querySelector<HTMLElement>('[data-spec-chart]');

  let draftK = Number(root.dataset.draftLength ?? '4');
  let alpha = Number(root.dataset.acceptanceRate ?? '0.75');
  let playing = !prefersReducedMotion();
  let visible = true;
  let speed = 1;
  let timer: number | null = null;

  let rng = mulberry32(2026);
  let tokenCursor = 0;
  let history: StepRecord[] = [];

  const simulateOneStep = () => {
    if (tokenCursor >= SAMPLE_TOKENS.length) {
      tokenCursor = 0;
      history = [];
    }

    const stepTokens: DraftToken[] = [];
    let rejected = false;
    let produced = 0;

    for (let i = 0; i < draftK; i++) {
      const tok = SAMPLE_TOKENS[(tokenCursor + produced) % SAMPLE_TOKENS.length];
      if (rejected) {
        stepTokens.push({ text: tok, status: 'discarded' });
        continue;
      }
      if (rng() < alpha) {
        stepTokens.push({ text: tok, status: 'accepted' });
        produced += 1;
      } else {
        rejected = true;
        stepTokens.push({ text: tok, status: 'rejected' });
        const corrected = SAMPLE_TOKENS[(tokenCursor + produced) % SAMPLE_TOKENS.length];
        stepTokens.push({ text: corrected, status: 'bonus' });
        produced += 1;
      }
    }

    if (!rejected) {
      const bonus = SAMPLE_TOKENS[(tokenCursor + produced) % SAMPLE_TOKENS.length];
      stepTokens.push({ text: bonus, status: 'bonus' });
      produced += 1;
    }

    tokenCursor += produced;
    history.push({
      step: history.length + 1,
      tokens: stepTokens,
      acceptedCount: produced,
    });
    if (history.length > 5) history.shift();
    render();
  };

  const renderChart = () => {
    if (!chartHost) return;
    const expTok = expectedTokensPerStep(draftK, alpha);
    const draftOverheadRatio = 0.08; // Illustrative small draft model cost = 8% of target pass
    const effectiveSpeedup = expTok / (1 + draftK * draftOverheadRatio);

    const bars = [
      { label: 'Standart Otoregresif (1 token/adım)', value: 1.0, color: '#6E6B64' },
      { label: `Beklenen Token / Doğrulama (E[τ])`, value: expTok, color: '#1D4E68' },
      { label: `Efektif Hızlanma (c_draft = 0.08)`, value: effectiveSpeedup, color: '#8B1E24' },
    ];
    const maxVal = Math.max(5.5, ...bars.map((b) => b.value)) * 1.1;

    const svgRows = bars
      .map((bar, idx) => {
        const y = 16 + idx * 38;
        const w = Math.max(8, (bar.value / maxVal) * 340);
        return `
          <text x="0" y="${y + 11}" font-family="IBM Plex Mono, monospace" font-size="11" fill="#4E4C46">${bar.label}</text>
          <rect x="275" y="${y}" width="${w.toFixed(1)}" height="16" fill="${bar.color}"/>
          <text x="${(283 + w).toFixed(1)}" y="${y + 12}" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="600" fill="#161614">${bar.value.toFixed(2)}×</text>
        `;
      })
      .join('');

    chartHost.innerHTML = `
      <svg viewBox="0 0 680 132" role="img" aria-label="Spekülatif çözümleme hızlanma karşılaştırması" style="width:100%; height:auto;">
        ${svgRows}
      </svg>
    `;
  };

  const render = () => {
    if (kVal) kVal.textContent = String(draftK);
    if (alphaVal) alphaVal.textContent = `${Math.round(alpha * 100)}%`;

    const expTok = expectedTokensPerStep(draftK, alpha);
    const empAvg =
      history.length > 0
        ? history.reduce((sum, h) => sum + h.acceptedCount, 0) / history.length
        : expTok;

    if (metricsHost) {
      metricsHost.innerHTML = `
        <span>Taslak K = <strong>${draftK}</strong></span>
        <span>Kabul α = <strong>${alpha.toFixed(2)}</strong></span>
        <span>Teorik E[τ] = <strong>${expTok.toFixed(2)}</strong> token/adım</span>
        <span>Gözlenen Ort. = <strong>${empAvg.toFixed(2)}</strong> token/adım</span>
      `;
    }

    if (traceHost) {
      traceHost.innerHTML = history
        .map((rec) => {
          const pills = rec.tokens
            .map((t) => {
              let bg = '#E8E5DD';
              let fg = '#161614';
              let border = '#D2CEC4';
              let tag = '';
              if (t.status === 'accepted') {
                bg = 'rgba(45,94,74,0.13)';
                border = '#2D5E4A';
                fg = '#1C3F31';
                tag = '✓';
              } else if (t.status === 'rejected') {
                bg = 'rgba(139,30,36,0.12)';
                border = '#8B1E24';
                fg = '#8B1E24';
                tag = '✕';
              } else if (t.status === 'bonus') {
                bg = 'rgba(29,78,104,0.13)';
                border = '#1D4E68';
                fg = '#1D4E68';
                tag = '★';
              } else {
                bg = 'transparent';
                border = '#D2CEC4';
                fg = '#9A968E';
                tag = '·';
              }
              return `<span style="display:inline-flex; align-items:center; gap:4px; padding:2px 7px; border:1px solid ${border}; background:${bg}; color:${fg}; font-family:var(--font-mono); font-size:0.77rem; ${t.status === 'discarded' ? 'text-decoration:line-through;' : ''}">${t.text}<small>${tag}</small></span>`;
            })
            .join(' ');
          return `
            <div style="display:grid; grid-template-columns:72px 1fr 74px; gap:0.65rem; align-items:center; padding:0.45rem 0; border-bottom:1px solid var(--border-subtle);">
              <span style="font-family:var(--font-mono); font-size:0.74rem; color:var(--fg-subtle);">Adım ${rec.step}</span>
              <div style="display:flex; flex-wrap:wrap; gap:0.35rem;">${pills}</div>
              <span style="font-family:var(--font-mono); font-size:0.75rem; text-align:right; color:var(--fg-muted);">+${rec.acceptedCount} tok</span>
            </div>
          `;
        })
        .join('');
    }

    renderChart();
  };

  const schedule = () => {
    if (timer) window.clearInterval(timer);
    if (!playing || !visible) return;
    timer = window.setInterval(simulateOneStep, Math.round(1350 / speed));
  };

  observeLazyMount(root, {
    onMount() {
      simulateOneStep();
      simulateOneStep();
      if (playBtn) {
        playBtn.textContent = playing ? 'Duraklat' : 'Oynat';
        playBtn.setAttribute('aria-pressed', String(playing));
      }
      schedule();
    },
    onVisibilityChange(v) {
      visible = v;
      schedule();
    },
    onDispose() {
      if (timer) window.clearInterval(timer);
    },
  });

  kSlider?.addEventListener('input', () => {
    draftK = Number(kSlider.value);
    render();
  });

  alphaSlider?.addEventListener('input', () => {
    alpha = Number(alphaSlider.value) / 100;
    render();
  });

  playBtn?.addEventListener('click', () => {
    playing = !playing;
    playBtn.textContent = playing ? 'Duraklat' : 'Oynat';
    playBtn.setAttribute('aria-pressed', String(playing));
    schedule();
  });

  stepBtn?.addEventListener('click', () => {
    simulateOneStep();
  });

  resetBtn?.addEventListener('click', () => {
    rng = mulberry32(2026);
    tokenCursor = 0;
    history = [];
    simulateOneStep();
  });

  speedSelect?.addEventListener('change', () => {
    speed = Number(speedSelect.value);
    schedule();
  });
}
