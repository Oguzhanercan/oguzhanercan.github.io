import { loadVisualizationData } from '@/visualizations/core/dataLoader';
import { observeLazyMount } from '@/visualizations/core/runtime';

interface SpeedMetric {
  tps: number;
  paired_e2e: number;
  ci: [number, number];
}

interface SpeedRow {
  domain: string;
  n: number;
  ar_tps: number;
  flash16: SpeedMetric;
  flash32: SpeedMetric;
}

interface FlashBenchmarkData {
  checkpoint: string;
  speed_protocol: {
    gpu: string;
    precision: string;
    vllm: string;
    concurrency: number;
    output_tokens: number;
    n: number;
  };
  speed_rows: SpeedRow[];
  scaling: {
    n: number;
    rows: Array<[number, number, number, number]>;
  };
  active_generation: {
    gpu: string;
    total_items: number;
    rows: Array<[string, number, number, number, [number, number]]>;
  };
  batch_invariant: {
    gpu: string;
    exact: number;
    n: number;
    breakdown: string;
    ar_tps: number;
    flash_tps: number;
    speedup: number;
  };
}

export function initFlashBenchmarks(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const panelHost = root.querySelector<HTMLElement>('[data-fb-panel]');
  const tabBtns = root.querySelectorAll<HTMLButtonElement>('[data-fb-tab]');
  const variantBar = root.querySelector<HTMLElement>('[data-fb-variant-bar]');
  const variantBtns = root.querySelectorAll<HTMLButtonElement>('[data-fb-variant]');
  const dataUrl = root.dataset.dataUrl || '/visualization-data/flash-benchmarks.json';

  let data: FlashBenchmarkData | null = null;
  let activeTab = 'speed';
  let activeVariant: 'flash16' | 'flash32' = 'flash16';

  const renderSpeed = (d: FlashBenchmarkData) => {
    const W = 740;
    const rowH = 34;
    const top = 28;
    const H = top + d.speed_rows.length * rowH + 26;
    const labelX = 148;
    const chartW = 420;
    const maxS = 2.95;
    const sx = (v: number) => labelX + (v / maxS) * chartW;

    const bars = d.speed_rows
      .map((row, idx) => {
        const y = top + idx * rowH;
        const m = row[activeVariant];
        const isOverall = row.domain === 'Overall';
        const barW = Math.max(4, sx(m.paired_e2e) - sx(0));
        const ciX1 = sx(m.ci[0]);
        const ciX2 = sx(m.ci[1]);
        const color = isOverall ? '#8B1E24' : '#1D4E68';
        return `
          ${isOverall ? `<line x1="0" x2="${W}" y1="${y - 6}" y2="${y - 6}" stroke="#161614" stroke-width="1"/>` : ''}
          <text x="${labelX - 10}" y="${y + 15}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="${isOverall ? '700' : '400'}" fill="#161614">${row.domain} (n=${row.n})</text>
          <rect x="${labelX}" y="${y + 3}" width="${barW.toFixed(1)}" height="16" fill="${color}" fill-opacity="${isOverall ? '0.92' : '0.82'}"/>
          <line x1="${ciX1.toFixed(1)}" x2="${ciX2.toFixed(1)}" y1="${y + 11}" y2="${y + 11}" stroke="#161614" stroke-width="1.6"/>
          <line x1="${ciX1.toFixed(1)}" x2="${ciX1.toFixed(1)}" y1="${y + 7}" y2="${y + 15}" stroke="#161614" stroke-width="1.4"/>
          <line x1="${ciX2.toFixed(1)}" x2="${ciX2.toFixed(1)}" y1="${y + 7}" y2="${y + 15}" stroke="#161614" stroke-width="1.4"/>
          <text x="${labelX + chartW + 10}" y="${y + 15}" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="${isOverall ? '700' : '500'}" fill="#161614">${m.paired_e2e.toFixed(3)}× [${m.ci[0].toFixed(2)}, ${m.ci[1].toFixed(2)}]</text>
        `;
      })
      .join('');

    const ticks = [0, 1, 1.5, 2, 2.5]
      .map((t) => {
        const x = sx(t);
        return `
          <line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${top - 6}" y2="${H - 22}" stroke="${t === 1 ? '#8B1E24' : '#DDD8CE'}" stroke-dasharray="${t === 1 ? '4 2' : ''}" stroke-opacity="${t === 1 ? '0.6' : '1'}"/>
          <text x="${x.toFixed(1)}" y="${H - 6}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" fill="#6E6B64">${t.toFixed(1)}×</text>
        `;
      })
      .join('');

    return `
      <div style="font-family:var(--font-mono); font-size:0.74rem; color:var(--fg-muted); margin-bottom:0.65rem;">
        ${d.speed_protocol.gpu} · ${d.speed_protocol.precision} · vLLM ${d.speed_protocol.vllm} · concurrency=${d.speed_protocol.concurrency} · out=${d.speed_protocol.output_tokens} tok · paired 95% bootstrap CI · <strong>${activeVariant === 'flash16' ? 'FLASH 16K (Default)' : 'FLASH 32K (Alt)'}</strong>
      </div>
      <div style="overflow-x:auto;">
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Paired end-to-end speedup with 95 percent confidence intervals across 7 domains and overall" style="width:100%; min-width:540px; height:auto; display:block;">
          ${ticks}
          ${bars}
        </svg>
      </div>
    `;
  };

  const renderScaling = (d: FlashBenchmarkData) => {
    const W = 720;
    const H = 250;
    const pad = { top: 26, right: 32, bottom: 42, left: 54 };
    const iw = W - pad.left - pad.right;
    const ih = H - pad.top - pad.bottom;
    const minX = 1.0;
    const maxX = 5.0;
    const minY = 20;
    const maxY = 56;
    const sx = (tok: number) => pad.left + ((tok / 1e6 - minX) / (maxX - minX)) * iw;
    const sy = (pct: number) => pad.top + ih - ((pct - minY) / (maxY - minY)) * ih;

    const horizons = [
      { label: 'Horizon 1 (k1)', idx: 1, color: '#8B1E24' },
      { label: 'Horizon 2 (k2)', idx: 2, color: '#1D4E68' },
      { label: 'Horizon 3 (k3)', idx: 3, color: '#2D5E4A' },
    ];

    const grid = [25, 35, 45, 55]
      .map(
        (v) => `
          <line x1="${pad.left}" x2="${W - pad.right}" y1="${sy(v).toFixed(1)}" y2="${sy(v).toFixed(1)}" stroke="#DDD8CE"/>
          <text x="${pad.left - 8}" y="${(sy(v) + 4).toFixed(1)}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10" fill="#6E6B64">${v}%</text>
        `
      )
      .join('');

    const seriesSvg = horizons
      .map((h, hIdx) => {
        const path = d.scaling.rows
          .map((r, i) => `${i === 0 ? 'M' : 'L'} ${sx(r[0]).toFixed(1)} ${sy(r[h.idx]).toFixed(1)}`)
          .join(' ');
        const pts = d.scaling.rows
          .map(
            (r) => `
              <circle cx="${sx(r[0]).toFixed(1)}" cy="${sy(r[h.idx]).toFixed(1)}" r="4.5" fill="#F8F7F3" stroke="${h.color}" stroke-width="2.2"/>
              <text x="${sx(r[0]).toFixed(1)}" y="${(sy(r[h.idx]) - 9).toFixed(1)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="${h.color}">${r[h.idx].toFixed(2)}%</text>
            `
          )
          .join('');
        const lx = pad.left + hIdx * 155;
        return `
          <path d="${path}" fill="none" stroke="${h.color}" stroke-width="2.2"/>
          ${pts}
          <rect x="${lx}" y="6" width="12" height="3" fill="${h.color}"/>
          <text x="${lx + 17}" y="11" font-family="IBM Plex Mono, monospace" font-size="10" fill="#161614">${h.label}</text>
        `;
      })
      .join('');

    const xLabels = d.scaling.rows
      .map(
        (r, idx) =>
          `<text x="${sx(r[0]).toFixed(1)}" y="${H - 12}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" fill="#4E4C46">M${idx} (${(r[0] / 1e6).toFixed(2)}M)</text>`
      )
      .join('');

    return `
      <div style="font-family:var(--font-mono); font-size:0.74rem; color:var(--fg-muted); margin-bottom:0.65rem;">
        Independent validation agreement across training milestones (n=${d.scaling.n} prompts) — gains taper from M1 (2.93M) to M2 (4.65M).
      </div>
      <div style="overflow-x:auto;">
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Validation agreement scaling curve across M0, M1, and M2 milestones" style="width:100%; min-width:500px; height:auto; display:block;">
          ${grid}
          <line x1="${pad.left}" x2="${W - pad.right}" y1="${H - pad.bottom}" y2="${H - pad.bottom}" stroke="#161614" stroke-width="1.2"/>
          ${seriesSvg}
          ${xLabels}
        </svg>
      </div>
    `;
  };

  const renderActiveGen = (d: FlashBenchmarkData) => {
    const W = 740;
    const rowH = 34;
    const top = 28;
    const H = top + d.active_generation.rows.length * rowH + 28;
    const labelX = 158;
    const chartW = 370;
    const minD = -5;
    const maxD = 12.5;
    const sx = (v: number) => labelX + ((v - minD) / (maxD - minD)) * chartW;

    const rowsSvg = d.active_generation.rows
      .map(([task, n, ar, fl, [lo, hi]], idx) => {
        const y = top + idx * rowH;
        const delta = fl - ar;
        const xVal = sx(delta);
        const xLo = sx(lo);
        const xHi = sx(hi);
        const color = delta >= 0 ? '#2D5E4A' : '#8B1E24';
        return `
          <text x="${labelX - 10}" y="${y + 14}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#161614">${task} (${n})</text>
          <line x1="${xLo.toFixed(1)}" x2="${xHi.toFixed(1)}" y1="${y + 10}" y2="${y + 10}" stroke="#4E4C46" stroke-width="2"/>
          <line x1="${xLo.toFixed(1)}" x2="${xLo.toFixed(1)}" y1="${y + 6}" y2="${y + 14}" stroke="#4E4C46" stroke-width="1.4"/>
          <line x1="${xHi.toFixed(1)}" x2="${xHi.toFixed(1)}" y1="${y + 6}" y2="${y + 14}" stroke="#4E4C46" stroke-width="1.4"/>
          <circle cx="${xVal.toFixed(1)}" cy="${y + 10}" r="4.5" fill="${color}"/>
          <text x="${labelX + chartW + 12}" y="${y + 14}" font-family="IBM Plex Mono, monospace" font-size="10" fill="#161614">${delta >= 0 ? '+' : ''}${delta.toFixed(2)} pp [${lo.toFixed(2)}, ${hi.toFixed(2)}]</text>
        `;
      })
      .join('');

    return `
      <div style="font-family:var(--font-mono); font-size:0.74rem; color:var(--fg-muted); margin-bottom:0.65rem;">
        Active speculative generation (${d.active_generation.total_items.toLocaleString()} items, ${d.active_generation.gpu}): paired delta (FLASH 16K − Bilge AR) with 95% CI. Dashed line marks −2.0 pp GSM8K-TR non-inferiority margin.
      </div>
      <div style="overflow-x:auto;">
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Paired accuracy delta in percentage points between FLASH 16K and Bilge AR across 6,607 active generation items" style="width:100%; min-width:540px; height:auto; display:block;">
          <line x1="${sx(-2).toFixed(1)}" x2="${sx(-2).toFixed(1)}" y1="${top - 6}" y2="${H - 22}" stroke="#8B1E24" stroke-dasharray="4 3" stroke-opacity="0.7"/>
          <line x1="${sx(0).toFixed(1)}" x2="${sx(0).toFixed(1)}" y1="${top - 6}" y2="${H - 22}" stroke="#161614" stroke-width="1.2"/>
          <text x="${sx(-2).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#8B1E24">−2 pp</text>
          <text x="${sx(0).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#161614">0 pp</text>
          <text x="${sx(5).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#6E6B64">+5 pp</text>
          <text x="${sx(10).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#6E6B64">+10 pp</text>
          ${rowsSvg}
        </svg>
      </div>
    `;
  };

  const renderModes = (d: FlashBenchmarkData) => {
    const overall16 = d.speed_rows.find((r) => r.domain === 'Overall')!;
    const bi = d.batch_invariant;
    return `
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:1rem;">
        <div style="border:1px solid var(--border); background:var(--bg); padding:0.95rem 1rem;">
          <div style="font-family:var(--font-mono); font-size:0.72rem; text-transform:uppercase; color:#1D4E68; letter-spacing:0.06em; margin-bottom:0.45rem;">Default Fast BF16 (VLLM_BATCH_INVARIANT=0)</div>
          <div style="font-family:var(--font-display); font-size:1.55rem; font-weight:700; color:var(--fg);">${overall16.flash16.paired_e2e.toFixed(3)}× <span style="font-size:0.85rem; font-weight:400; color:var(--fg-muted);">paired E2E</span></div>
          <p style="font-family:var(--font-mono); font-size:0.76rem; color:var(--fg-muted); margin:0.45rem 0;">
            ${overall16.ar_tps.toFixed(2)} → ${overall16.flash16.tps.toFixed(2)} tok/s (${d.speed_protocol.gpu}, c=1, n=42)
          </p>
          <p style="font-size:0.84rem; color:var(--fg-muted); margin:0; line-height:1.5;">
            Highest throughput; BF16 GEMV vs. GEMM reduction differences can flip nearly tied logits, so greedy strings are not bit-identical to AR.
          </p>
        </div>

        <div style="border:1px solid var(--border); border-left:3px solid var(--accent); background:var(--bg); padding:0.95rem 1rem;">
          <div style="font-family:var(--font-mono); font-size:0.72rem; text-transform:uppercase; color:var(--accent); letter-spacing:0.06em; margin-bottom:0.45rem;">Batch-Invariant Mode (VLLM_BATCH_INVARIANT=1)</div>
          <div style="font-family:var(--font-display); font-size:1.55rem; font-weight:700; color:var(--fg);">${bi.exact}/${bi.n} <span style="font-size:0.85rem; font-weight:400; color:var(--fg-muted);">bit-identical (1.644× vs BI-AR)</span></div>
          <p style="font-family:var(--font-mono); font-size:0.76rem; color:var(--fg-muted); margin:0.45rem 0;">
            ${bi.ar_tps.toFixed(2)} → ${bi.flash_tps.toFixed(2)} tok/s (${bi.gpu}, batch_size=1) · ${bi.breakdown}
          </p>
          <p style="font-size:0.84rem; color:var(--fg-muted); margin:0; line-height:1.5;">
            Zero token divergences against batch-invariant AR across all 360 tested greedy prompts, at lower absolute throughput than default fast BF16.
          </p>
        </div>
      </div>
    `;
  };

  const render = () => {
    if (!data || !panelHost) return;
    tabBtns.forEach((b) => {
      const sel = b.dataset.fbTab === activeTab;
      b.setAttribute('aria-selected', String(sel));
      b.setAttribute('aria-pressed', String(sel));
    });
    if (variantBar) {
      variantBar.style.display = activeTab === 'speed' ? 'inline-flex' : 'none';
    }
    variantBtns.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.fbVariant === activeVariant));
    });

    if (activeTab === 'speed') panelHost.innerHTML = renderSpeed(data);
    else if (activeTab === 'scaling') panelHost.innerHTML = renderScaling(data);
    else if (activeTab === 'active') panelHost.innerHTML = renderActiveGen(data);
    else panelHost.innerHTML = renderModes(data);
  };

  observeLazyMount(root, {
    async onMount() {
      try {
        data = await loadVisualizationData<FlashBenchmarkData>(dataUrl);
        render();
      } catch {
        if (panelHost) {
          panelHost.innerHTML = '<div class="viz-fallback">Could not load reported benchmark JSON.</div>';
        }
      }
    },
  });

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.fbTab || 'speed';
      render();
    });
  });

  variantBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeVariant = (btn.dataset.fbVariant as 'flash16' | 'flash32') || 'flash16';
      render();
    });
  });
}
