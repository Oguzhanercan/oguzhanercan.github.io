import { observeLazyMount } from '@/visualizations/core/runtime';

interface FlashBenchmarksPayload {
  latency_single_request: {
    hardware: string;
    engine: string;
    ar_tok_s: number;
    flash_16k: {
      label: string;
      agg_e2e_speedup: number;
      ci95: [number, number];
      mean_prompt_speedup: number;
      throughput_ratio: number;
      tok_s: number;
      mean_accepted_per_round: number;
      clean_overlap_screened: {
        n: number;
        excluded_overlap_prompts: number;
        agg_e2e_speedup: number;
        ci95: [number, number];
      };
    };
    flash_32k: {
      label: string;
      agg_e2e_speedup: number;
      ci95: [number, number];
      tok_s: number;
      mean_accepted_per_round: number;
      k4_agg_e2e_speedup: number;
      k4_mean_accepted_per_round: number;
    };
    domains_16k: Array<{
      domain: string;
      n: number;
      speedup: number;
      ci95: [number, number];
      ar_tok_s: number;
      flash_tok_s: number;
    }>;
    context_diagnostic_16k: {
      caution: string;
      points: Array<{
        context_tokens: number;
        label: string;
        n: number;
        speedup: number;
        ci95: [number, number];
      }>;
    };
    concurrency_16k: Array<{
      concurrency: number;
      label: string;
      ar_tok_s: number;
      flash_tok_s: number;
      speedup: number;
      note: string;
    }>;
  };
  active_generation_quality: {
    hardware: string;
    total_items: number;
    caveat: string;
    rows: Array<{
      benchmark: string;
      n: number;
      ar_pct: number;
      flash_16k_pct: number;
      delta_pp: number;
      ci95_pp: [number, number];
      identical_items: number;
      note: string;
    }>;
  };
  reproducibility_modes: {
    hardware: string;
    default_bf16: {
      label: string;
      ar_tok_s: number;
      flash_tok_s: number;
      speedup: number;
      gsm8k_exact_text: string;
      prompt40_exact: string;
      note: string;
    };
    batch_invariant_single: {
      label: string;
      ar_tok_s: number;
      flash_tok_s: number;
      speedup: number;
      exact_total: string;
      exact_breakdown: string;
      note: string;
    };
    batch_invariant_batched120: {
      label: string;
      ar_tok_s: number;
      flash_tok_s: number;
      speedup: number;
      exact: string;
      note: string;
    };
  };
}

export function initFlashBenchmarks(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const panelHost = root.querySelector<HTMLElement>('[data-fb-panel]');
  const tabBtns = root.querySelectorAll<HTMLButtonElement>('[data-fb-tab]');
  const jsonEl = root.querySelector<HTMLScriptElement>('[data-fb-json]');

  let data: FlashBenchmarksPayload | null = null;
  if (jsonEl?.textContent) {
    try {
      data = JSON.parse(jsonEl.textContent) as FlashBenchmarksPayload;
    } catch {
      data = null;
    }
  }

  let activeTab = 'speed';

  const renderSpeed = (d: FlashBenchmarksPayload) => {
    const lat = d.latency_single_request;
    const f16 = lat.flash_16k;
    const f32 = lat.flash_32k;
    const rows = [
      ...lat.domains_16k,
      {
        domain: 'Overall (42 prompts)',
        n: 42,
        speedup: f16.agg_e2e_speedup,
        ci95: f16.ci95,
        ar_tok_s: lat.ar_tok_s,
        flash_tok_s: f16.tok_s,
      },
      {
        domain: 'Overlap-screened (38)',
        n: f16.clean_overlap_screened.n,
        speedup: f16.clean_overlap_screened.agg_e2e_speedup,
        ci95: f16.clean_overlap_screened.ci95,
        ar_tok_s: lat.ar_tok_s,
        flash_tok_s: f16.tok_s,
      },
    ];

    const W = 760;
    const rowH = 33;
    const top = 26;
    const H = top + rows.length * rowH + 28;
    const labelX = 176;
    const chartW = 395;
    const maxS = 2.95;
    const sx = (v: number) => labelX + (v / maxS) * chartW;

    const bars = rows
      .map((row, idx) => {
        const y = top + idx * rowH;
        const isSummary = idx >= lat.domains_16k.length;
        const isHeadline = idx === lat.domains_16k.length;
        const barW = Math.max(4, sx(row.speedup) - sx(0));
        const ciX1 = sx(row.ci95[0]);
        const ciX2 = sx(row.ci95[1]);
        const color = isHeadline ? '#8B1E24' : isSummary ? '#2D5E4A' : '#1D4E68';
        return `
          ${isHeadline ? `<line x1="0" x2="${W}" y1="${y - 6}" y2="${y - 6}" stroke="#161614" stroke-width="1"/>` : ''}
          <text x="${labelX - 10}" y="${y + 15}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="${isSummary ? '700' : '400'}" fill="#161614">${row.domain}</text>
          <rect x="${labelX}" y="${y + 3}" width="${barW.toFixed(1)}" height="16" fill="${color}" fill-opacity="${isSummary ? '0.92' : '0.82'}"/>
          <line x1="${ciX1.toFixed(1)}" x2="${ciX2.toFixed(1)}" y1="${y + 11}" y2="${y + 11}" stroke="#161614" stroke-width="1.5"/>
          <line x1="${ciX1.toFixed(1)}" x2="${ciX1.toFixed(1)}" y1="${y + 7}" y2="${y + 15}" stroke="#161614" stroke-width="1.3"/>
          <line x1="${ciX2.toFixed(1)}" x2="${ciX2.toFixed(1)}" y1="${y + 7}" y2="${y + 15}" stroke="#161614" stroke-width="1.3"/>
          <text x="${labelX + chartW + 10}" y="${y + 15}" font-family="IBM Plex Mono, monospace" font-size="10.2" font-weight="${isSummary ? '700' : '500'}" fill="#161614">${row.speedup.toFixed(3)}× [${row.ci95[0].toFixed(2)}, ${row.ci95[1].toFixed(2)}]</text>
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
      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(200px, 1fr));gap:0.65rem;margin-bottom:0.85rem;">
        <div style="border:1px solid var(--border);background:var(--bg);padding:0.65rem 0.8rem;">
          <div style="font-family:var(--font-mono);font-size:0.68rem;text-transform:uppercase;color:var(--fg-subtle);">Standard AR (Bilge-9B-base)</div>
          <div style="font-family:var(--font-display);font-size:1.35rem;font-weight:700;color:var(--fg);">${lat.ar_tok_s.toFixed(2)} <span style="font-size:0.78rem;font-weight:400;color:var(--fg-muted);">tok/s</span></div>
        </div>
        <div style="border:1px solid var(--border);border-left:3px solid var(--accent);background:var(--bg);padding:0.65rem 0.8rem;">
          <div style="font-family:var(--font-mono);font-size:0.68rem;text-transform:uppercase;color:var(--accent);">Mavera-FLASH-9B (16K, default)</div>
          <div style="font-family:var(--font-display);font-size:1.35rem;font-weight:700;color:var(--fg);">${f16.tok_s.toFixed(2)} <span style="font-size:0.78rem;font-weight:400;color:var(--fg-muted);">tok/s · ${f16.agg_e2e_speedup.toFixed(3)}×</span></div>
        </div>
        <div style="border:1px solid var(--border);background:var(--bg);padding:0.65rem 0.8rem;">
          <div style="font-family:var(--font-mono);font-size:0.68rem;text-transform:uppercase;color:#1D4E68;">Mavera-FLASH-9B (32K, alt)</div>
          <div style="font-family:var(--font-display);font-size:1.35rem;font-weight:700;color:var(--fg);">${f32.tok_s.toFixed(2)} <span style="font-size:0.78rem;font-weight:400;color:var(--fg-muted);">tok/s · ${f32.agg_e2e_speedup.toFixed(3)}×</span></div>
        </div>
      </div>
      <div style="font-family:var(--font-mono);font-size:0.73rem;color:var(--fg-muted);margin-bottom:0.6rem;">
        Ratio of summed end-to-end latencies (Σ AR ÷ Σ FLASH, including prefill) · ${lat.hardware} · ${lat.engine} · 95% paired bootstrap CI. Excluding 4 overlapping prompts (n=38) yields <strong>${f16.clean_overlap_screened.agg_e2e_speedup.toFixed(3)}×</strong>.
      </div>
      <div style="overflow-x:auto;">
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Ratio of summed end-to-end latencies across seven domains, full 42 prompts, and 38 overlap-screened prompts" style="width:100%; min-width:540px; height:auto; display:block;">
          ${ticks}
          ${bars}
        </svg>
      </div>
    `;
  };

  const renderLimits = (d: FlashBenchmarksPayload) => {
    const ctx = d.latency_single_request.context_diagnostic_16k;
    const conc = d.latency_single_request.concurrency_16k;

    const renderMiniBars = (
      items: Array<{ label: string; value: number; sub: string; color: string; ci?: [number, number] }>
    ) => {
      const W = 350;
      const rowH = 38;
      const top = 16;
      const H = top + items.length * rowH + 22;
      const labelX = 64;
      const chartW = 178;
      const maxS = 2.0;
      const sx = (v: number) => labelX + (v / maxS) * chartW;
      const refX = sx(1.0);

      return `
        <svg viewBox="0 0 ${W} ${H}" style="width:100%; height:auto; display:block;">
          <line x1="${refX.toFixed(1)}" x2="${refX.toFixed(1)}" y1="8" y2="${H - 18}" stroke="#8B1E24" stroke-dasharray="3 3" stroke-opacity="0.6"/>
          <text x="${refX.toFixed(1)}" y="${H - 4}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#8B1E24">1.0× (parity)</text>
          ${items
            .map((it, idx) => {
              const y = top + idx * rowH;
              const bw = Math.max(4, sx(it.value) - sx(0));
              const ciSvg = it.ci
                ? `<line x1="${sx(it.ci[0]).toFixed(1)}" x2="${sx(it.ci[1]).toFixed(1)}" y1="${y + 11}" y2="${y + 11}" stroke="#161614" stroke-width="1.4"/>`
                : '';
              return `
                <text x="${labelX - 8}" y="${y + 15}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#161614">${it.label}</text>
                <rect x="${labelX}" y="${y + 3}" width="${bw.toFixed(1)}" height="16" fill="${it.color}" fill-opacity="0.86"/>
                ${ciSvg}
                <text x="${labelX + chartW + 8}" y="${y + 12}" font-family="IBM Plex Mono, monospace" font-size="10.2" font-weight="600" fill="#161614">${it.value.toFixed(2)}×</text>
                <text x="${labelX + chartW + 8}" y="${y + 24}" font-family="IBM Plex Mono, monospace" font-size="8.6" fill="#6E6B64">${it.sub}</text>
              `;
            })
            .join('')}
        </svg>
      `;
    };

    return `
      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(290px, 1fr));gap:1rem;">
        <div style="border:1px solid var(--border);background:var(--bg);padding:0.85rem 0.95rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.45rem;">
            <span style="font-family:var(--font-mono);font-size:0.74rem;font-weight:600;text-transform:uppercase;color:var(--fg);">Context Length (16K)</span>
            <span style="font-family:var(--font-mono);font-size:0.65rem;text-transform:uppercase;color:var(--accent);border:1px solid var(--accent-border);padding:1px 5px;background:var(--accent-soft);">In-Distribution Diagnostic</span>
          </div>
          ${renderMiniBars(
            ctx.points.map((p) => ({
              label: p.label,
              value: p.speedup,
              sub: `n=${p.n} prompts`,
              color: p.context_tokens >= 4096 ? '#8B1E24' : '#1D4E68',
              ci: p.ci95,
            }))
          )}
          <p style="margin:0.5rem 0 0;font-size:0.8rem;line-height:1.48;color:var(--fg-muted);">
            ${ctx.caution} Discrete measured points only — no unmeasured interpolation.
          </p>
        </div>

        <div style="border:1px solid var(--border);background:var(--bg);padding:0.85rem 0.95rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.45rem;">
            <span style="font-family:var(--font-mono);font-size:0.74rem;font-weight:600;text-transform:uppercase;color:var(--fg);">Concurrent Serving (16K)</span>
            <span style="font-family:var(--font-mono);font-size:0.65rem;text-transform:uppercase;color:#1D4E68;">Aggregate Throughput</span>
          </div>
          ${renderMiniBars(
            conc.map((c) => ({
              label: c.label,
              value: c.speedup,
              sub: `${c.ar_tok_s.toFixed(0)}→${c.flash_tok_s.toFixed(0)} tok/s`,
              color: c.concurrency === 1 ? '#8B1E24' : '#2D5E4A',
            }))
          )}
          <p style="margin:0.5rem 0 0;font-size:0.8rem;line-height:1.48;color:var(--fg-muted);">
            As batch concurrency rises, weight reads are amortized across requests and speculative decoding's memory-bandwidth advantage narrows (+15.8% at c=16).
          </p>
        </div>
      </div>
    `;
  };

  const renderActiveGen = (d: FlashBenchmarksPayload) => {
    const aq = d.active_generation_quality;
    const W = 760;
    const rowH = 34;
    const top = 28;
    const H = top + aq.rows.length * rowH + 28;
    const labelX = 188;
    const chartW = 340;
    const minD = -5;
    const maxD = 12.5;
    const sx = (v: number) => labelX + ((v - minD) / (maxD - minD)) * chartW;

    const rowsSvg = aq.rows
      .map((r, idx) => {
        const y = top + idx * rowH;
        const color = r.delta_pp >= 0 ? '#2D5E4A' : '#8B1E24';
        return `
          <text x="${labelX - 10}" y="${y + 14}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10" fill="#161614">${r.benchmark} (${r.n})</text>
          <line x1="${sx(r.ci95_pp[0]).toFixed(1)}" x2="${sx(r.ci95_pp[1]).toFixed(1)}" y1="${y + 10}" y2="${y + 10}" stroke="#4E4C46" stroke-width="2"/>
          <line x1="${sx(r.ci95_pp[0]).toFixed(1)}" x2="${sx(r.ci95_pp[0]).toFixed(1)}" y1="${y + 6}" y2="${y + 14}" stroke="#4E4C46" stroke-width="1.3"/>
          <line x1="${sx(r.ci95_pp[1]).toFixed(1)}" x2="${sx(r.ci95_pp[1]).toFixed(1)}" y1="${y + 6}" y2="${y + 14}" stroke="#4E4C46" stroke-width="1.3"/>
          <circle cx="${sx(r.delta_pp).toFixed(1)}" cy="${y + 10}" r="4.5" fill="${color}"/>
          <text x="${labelX + chartW + 12}" y="${y + 14}" font-family="IBM Plex Mono, monospace" font-size="9.8" fill="#161614">${r.delta_pp >= 0 ? '+' : ''}${r.delta_pp.toFixed(2)} pp [${r.ci95_pp[0].toFixed(2)}, ${r.ci95_pp[1].toFixed(2)}]</text>
        `;
      })
      .join('');

    return `
      <div style="font-family:var(--font-mono);font-size:0.73rem;color:var(--fg-muted);margin-bottom:0.65rem;">
        Active speculative generation (${aq.total_items.toLocaleString()} items, ${aq.hardware}): Mavera-FLASH-9B (16K) − Bilge AR with 95% paired bootstrap CI. Dashed line marks −2.0 pp GSM8K-TR margin.
      </div>
      <div style="overflow-x:auto;">
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Paired accuracy deltas across 6,607 active speculative generation items" style="width:100%; min-width:560px; height:auto; display:block;">
          <line x1="${sx(-2).toFixed(1)}" x2="${sx(-2).toFixed(1)}" y1="${top - 6}" y2="${H - 22}" stroke="#8B1E24" stroke-dasharray="4 3" stroke-opacity="0.7"/>
          <line x1="${sx(0).toFixed(1)}" x2="${sx(0).toFixed(1)}" y1="${top - 6}" y2="${H - 22}" stroke="#161614" stroke-width="1.2"/>
          <text x="${sx(-2).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#8B1E24">−2 pp</text>
          <text x="${sx(0).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#161614">0 pp</text>
          <text x="${sx(5).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#6E6B64">+5 pp</text>
          <text x="${sx(10).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#6E6B64">+10 pp</text>
          ${rowsSvg}
        </svg>
      </div>
      <p style="margin:0.6rem 0 0;font-size:0.81rem;line-height:1.5;color:var(--fg-muted);">
        ${aq.caveat}
      </p>
    `;
  };

  const renderModes = (d: FlashBenchmarksPayload) => {
    const m = d.reproducibility_modes;
    return `
      <div style="font-family:var(--font-mono);font-size:0.73rem;color:var(--fg-muted);margin-bottom:0.7rem;">
        Numerical reproducibility comparison (${m.hardware}, BF16, greedy decoding): latency-oriented single-request serving vs. throughput-oriented batched serving.
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:0.85rem;">
        <div style="border:1px solid var(--border);background:var(--bg);padding:0.85rem 0.95rem;">
          <div style="font-family:var(--font-mono);font-size:0.7rem;text-transform:uppercase;color:#1D4E68;letter-spacing:0.04em;margin-bottom:0.4rem;">Default BF16 (c=1)</div>
          <div style="font-family:var(--font-display);font-size:1.45rem;font-weight:700;color:var(--fg);">${m.default_bf16.gsm8k_exact_text} <span style="font-size:0.8rem;font-weight:400;color:var(--fg-muted);">GSM8K exact</span></div>
          <p style="font-family:var(--font-mono);font-size:0.74rem;color:var(--fg-muted);margin:0.4rem 0;">
            ${m.default_bf16.ar_tok_s.toFixed(2)} → ${m.default_bf16.flash_tok_s.toFixed(2)} tok/s (${m.default_bf16.speedup.toFixed(3)}× on A100-40GB; 1.729× on A100-80GB)
          </p>
          <p style="font-size:0.81rem;color:var(--fg-muted);margin:0;line-height:1.48;">${m.default_bf16.note}</p>
        </div>

        <div style="border:1px solid var(--border);border-left:3px solid #2D5E4A;background:var(--bg);padding:0.85rem 0.95rem;">
          <div style="font-family:var(--font-mono);font-size:0.7rem;text-transform:uppercase;color:#2D5E4A;letter-spacing:0.04em;margin-bottom:0.4rem;">Batch-Invariant (c=1)</div>
          <div style="font-family:var(--font-display);font-size:1.45rem;font-weight:700;color:var(--fg);">${m.batch_invariant_single.exact_total} <span style="font-size:0.8rem;font-weight:400;color:var(--fg-muted);">exact (${m.batch_invariant_single.speedup.toFixed(3)}×)</span></div>
          <p style="font-family:var(--font-mono);font-size:0.74rem;color:var(--fg-muted);margin:0.4rem 0;">
            ${m.batch_invariant_single.ar_tok_s.toFixed(2)} → ${m.batch_invariant_single.flash_tok_s.toFixed(2)} tok/s (~2.5× slower than default)
          </p>
          <p style="font-size:0.81rem;color:var(--fg-muted);margin:0;line-height:1.48;">${m.batch_invariant_single.exact_breakdown}.</p>
        </div>

        <div style="border:1px solid var(--border);border-left:3px solid var(--accent);background:var(--bg);padding:0.85rem 0.95rem;">
          <div style="font-family:var(--font-mono);font-size:0.7rem;text-transform:uppercase;color:var(--accent);letter-spacing:0.04em;margin-bottom:0.4rem;">Batch-Invariant (120 Batched)</div>
          <div style="font-family:var(--font-display);font-size:1.45rem;font-weight:700;color:var(--accent);">${m.batch_invariant_batched120.speedup.toFixed(2)}× <span style="font-size:0.8rem;font-weight:400;color:var(--fg-muted);">slower (${m.batch_invariant_batched120.exact} exact)</span></div>
          <p style="font-family:var(--font-mono);font-size:0.74rem;color:var(--fg-muted);margin:0.4rem 0;">
            ${m.batch_invariant_batched120.ar_tok_s.toFixed(0)} → ${m.batch_invariant_batched120.flash_tok_s.toFixed(0)} tok/s
          </p>
          <p style="font-size:0.81rem;color:var(--fg-muted);margin:0;line-height:1.48;">${m.batch_invariant_batched120.note}</p>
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

    if (activeTab === 'speed') panelHost.innerHTML = renderSpeed(data);
    else if (activeTab === 'limits') panelHost.innerHTML = renderLimits(data);
    else if (activeTab === 'active') panelHost.innerHTML = renderActiveGen(data);
    else panelHost.innerHTML = renderModes(data);
  };

  observeLazyMount(root, { onMount: render });

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.fbTab || 'speed';
      render();
    });
  });
}
