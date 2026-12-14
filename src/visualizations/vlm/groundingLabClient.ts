import { loadVisualizationData } from '@/visualizations/core/dataLoader';
import { observeLazyMount } from '@/visualizations/core/runtime';

interface VlmBenchmarksData {
  status: string;
  checkpoint: string;
  same_photo_audit: {
    n: number;
    grounding: [number, number];
    main100_grounding_ci: [number, number];
    useful: [number, number];
    material_error: [number, number];
    utility_p: number;
    qwen_matched_useful: number;
    qwen_native_useful?: number;
    method: string;
  };
  caption_audit_100?: {
    n: number;
    useful: number;
    material_error: number;
  };
  matched_fixed_subsets: {
    rows: Array<[string, number, string, number, number]>;
  };
  full_release: Record<
    string,
    {
      n: number;
      main100_pct: number | null;
      qwen_pct?: number | null;
      status: string;
    }
  >;
}

export function initGroundingLab(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const panelHost = root.querySelector<HTMLElement>('[data-gl-panel]');
  const tabBtns = root.querySelectorAll<HTMLButtonElement>('[data-gl-tab]');
  const dataUrl = root.dataset.dataUrl || '/visualization-data/vlm-benchmarks.json';

  let data: VlmBenchmarksData | null = null;
  let activeTab = 'audit';

  const renderAudit = (d: VlmBenchmarksData) => {
    const a = d.same_photo_audit;
    const gV3 = a.grounding[0];
    const gV31 = a.grounding[1];
    const [ciLo, ciHi] = a.main100_grounding_ci;

    return `
      <div style="font-family:var(--font-mono); font-size:0.74rem; color:var(--fg-muted); margin-bottom:0.85rem;">
        Same ${a.n} held-out XM3600 photographs · ${a.method} · paired utility exact p = ${a.utility_p} (not significant)
      </div>

      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:1rem;">
        <!-- Panel 1: Teacher-forced grounding gap -->
        <div style="border:1px solid var(--border); background:var(--bg); padding:0.9rem 1rem;">
          <div style="font-family:var(--font-mono); font-size:0.71rem; text-transform:uppercase; letter-spacing:0.06em; color:#1D4E68; margin-bottom:0.55rem;">
            1. Teacher-Forced Grounding Gap G (nats/token)
          </div>
          <svg viewBox="0 0 320 132" role="img" aria-label="Teacher-forced grounding gap rose from 1.209 to 1.851 nats per token" style="width:100%; height:auto; display:block;">
            <text x="0" y="28" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#4E4C46">V3 Main-75</text>
            <rect x="92" y="16" width="${((gV3 / 2.6) * 168).toFixed(1)}" height="16" fill="#6E6B64"/>
            <text x="${(98 + (gV3 / 2.6) * 168).toFixed(1)}" y="28" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="600" fill="#161614">+${gV3.toFixed(3)}</text>

            <text x="0" y="70" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="600" fill="#161614">V3.1 Main-100</text>
            <rect x="92" y="58" width="${((gV31 / 2.6) * 168).toFixed(1)}" height="16" fill="#1D4E68"/>
            <line x1="${(92 + (ciLo / 2.6) * 168).toFixed(1)}" x2="${(92 + (ciHi / 2.6) * 168).toFixed(1)}" y1="66" y2="66" stroke="#161614" stroke-width="1.8"/>
            <text x="${(98 + (ciHi / 2.6) * 168).toFixed(1)}" y="70" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="#1D4E68">+${gV31.toFixed(3)}</text>
            <text x="92" y="92" font-family="IBM Plex Mono, monospace" font-size="9.2" fill="#6E6B64">95% cluster CI: [${ciLo.toFixed(3)}, ${ciHi.toFixed(3)}]</text>

            <text x="0" y="120" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#1D4E68">↑ +0.642 nats/token stronger visual conditioning</text>
          </svg>
        </div>

        <!-- Panel 2: Free-running caption outcomes -->
        <div style="border:1px solid var(--border); border-left:3px solid var(--accent); background:var(--bg); padding:0.9rem 1rem;">
          <div style="font-family:var(--font-mono); font-size:0.71rem; text-transform:uppercase; letter-spacing:0.06em; color:var(--accent); margin-bottom:0.55rem;">
            2. Free-Running Caption Audit (n=${a.n} photos)
          </div>
          <svg viewBox="0 0 320 132" role="img" aria-label="Free-running useful captions moved from 8 to 10 out of 40 while material errors stayed at 25 out of 40" style="width:100%; height:auto; display:block;">
            <text x="0" y="22" font-family="IBM Plex Mono, monospace" font-size="10" fill="#4E4C46">V3 Useful</text>
            <rect x="108" y="11" width="${((a.useful[0] / a.n) * 155).toFixed(1)}" height="14" fill="#2D5E4A" fill-opacity="0.65"/>
            <text x="${(114 + (a.useful[0] / a.n) * 155).toFixed(1)}" y="22" font-family="IBM Plex Mono, monospace" font-size="10" fill="#161614">${a.useful[0]}/${a.n}</text>

            <text x="0" y="46" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600" fill="#161614">V3.1 Useful</text>
            <rect x="108" y="35" width="${((a.useful[1] / a.n) * 155).toFixed(1)}" height="14" fill="#2D5E4A"/>
            <text x="${(114 + (a.useful[1] / a.n) * 155).toFixed(1)}" y="46" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="#2D5E4A">${a.useful[1]}/${a.n} (p=${a.utility_p})</text>

            <text x="0" y="72" font-family="IBM Plex Mono, monospace" font-size="10" fill="#4E4C46">Qwen Matched</text>
            <rect x="108" y="61" width="${((a.qwen_matched_useful / a.n) * 155).toFixed(1)}" height="14" fill="#6E6B64"/>
            <text x="${(114 + (a.qwen_matched_useful / a.n) * 155).toFixed(1)}" y="72" font-family="IBM Plex Mono, monospace" font-size="10" fill="#161614">${a.qwen_matched_useful}/${a.n}</text>

            <text x="0" y="98" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600" fill="#8B1E24">Material Errors</text>
            <rect x="108" y="87" width="${((a.material_error[1] / a.n) * 155).toFixed(1)}" height="14" fill="#8B1E24"/>
            <text x="${(114 + (a.material_error[1] / a.n) * 155).toFixed(1)}" y="98" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="#8B1E24">${a.material_error[0]}→${a.material_error[1]}/${a.n} (flat)</text>

            <text x="0" y="122" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#8B1E24">Grounding ↑ did not eliminate factual errors.</text>
          </svg>
        </div>
      </div>
    `;
  };

  const renderSubsets = (d: VlmBenchmarksData) => {
    const W = 740;
    const rowH = 44;
    const top = 30;
    const H = top + d.matched_fixed_subsets.rows.length * rowH + 22;
    const labelX = 232;
    const chartW = 390;
    const sx = (pct: number) => labelX + (pct / 100) * chartW;

    const bars = d.matched_fixed_subsets.rows
      .map(([task, n, unit, mainPct, qwenPct], idx) => {
        const y = top + idx * rowH;
        const w1 = (mainPct / 100) * chartW;
        const w2 = (qwenPct / 100) * chartW;
        return `
          <text x="${labelX - 10}" y="${y + 14}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.2" fill="#161614">${task}</text>
          <text x="${labelX - 10}" y="${y + 27}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="9" fill="#6E6B64">${n} ${unit}</text>
          <rect x="${labelX}" y="${y + 3}" width="${w1.toFixed(1)}" height="12" fill="#8B1E24"/>
          <text x="${(labelX + w1 + 6).toFixed(1)}" y="${y + 13}" font-family="IBM Plex Mono, monospace" font-size="9.8" font-weight="600" fill="#8B1E24">${mainPct.toFixed(1)}%</text>
          <rect x="${labelX}" y="${y + 18}" width="${w2.toFixed(1)}" height="12" fill="#6E6B64" fill-opacity="0.72"/>
          <text x="${(labelX + w2 + 6).toFixed(1)}" y="${y + 28}" font-family="IBM Plex Mono, monospace" font-size="9.8" fill="#4E4C46">${qwenPct.toFixed(1)}%</text>
        `;
      })
      .join('');

    return `
      <div style="font-family:var(--font-mono); font-size:0.74rem; color:var(--fg-muted); margin-bottom:0.65rem;">
        Fixed matched subsets (V3.1 Main-100 vs. Qwen3.5-9B matched) — <strong>not full official leaderboards</strong>.
      </div>
      <div style="overflow-x:auto;">
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Matched fixed subset comparison between Bilge VLM V3.1 Main-100 and Qwen3.5-9B" style="width:100%; min-width:540px; height:auto; display:block;">
          <rect x="${labelX}" y="6" width="12" height="8" fill="#8B1E24"/>
          <text x="${labelX + 18}" y="14" font-family="IBM Plex Mono, monospace" font-size="10" fill="#161614">V3.1 Main-100</text>
          <rect x="${labelX + 130}" y="6" width="12" height="8" fill="#6E6B64" fill-opacity="0.72"/>
          <text x="${labelX + 148}" y="14" font-family="IBM Plex Mono, monospace" font-size="10" fill="#4E4C46">Qwen3.5-9B matched</text>
          ${[0, 25, 50, 75, 100]
            .map(
              (t) =>
                `<line x1="${sx(t).toFixed(1)}" x2="${sx(t).toFixed(1)}" y1="${top - 4}" y2="${H - 18}" stroke="#E1DDD4"/><text x="${sx(t).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#6E6B64">${t}%</text>`
            )
            .join('')}
          ${bars}
        </svg>
      </div>
    `;
  };

  const renderReleaseStatus = (d: VlmBenchmarksData) => {
    const entries = Object.entries(d.full_release);
    const rows = entries
      .map(([suite, info]) => {
        const mVal = info.main100_pct !== null ? `<strong>${info.main100_pct.toFixed(2)}%</strong>` : '<span style="color:var(--fg-subtle);">Pending (null)</span>';
        const qVal =
          info.qwen_pct !== undefined && info.qwen_pct !== null
            ? `${info.qwen_pct.toFixed(2)}%`
            : '<span style="color:var(--fg-subtle);">Pending (null)</span>';
        return `
          <tr>
            <td><strong>${suite}</strong></td>
            <td class="num">${info.n.toLocaleString()}</td>
            <td class="num">${mVal}</td>
            <td class="num">${qVal}</td>
            <td style="font-family:var(--font-mono); font-size:0.75rem; color:var(--fg-muted);">${info.status}</td>
          </tr>
        `;
      })
      .join('');

    const cap100 = d.caption_audit_100
      ? `Separate ${d.caption_audit_100.n}-image caption audit: ${d.caption_audit_100.useful}/${d.caption_audit_100.n} useful & reliable, ${d.caption_audit_100.material_error}/${d.caption_audit_100.n} with material errors.`
      : '';

    return `
      <div style="padding:0.65rem 0.9rem; border:1px solid var(--accent-border); background:var(--accent-soft); font-family:var(--font-mono); font-size:0.75rem; color:var(--accent); margin-bottom:0.85rem;">
        <strong>Release Gate: HOLD (Research Preview)</strong> — ${cap100} Unverified / pending full suites remain null and are never substituted with subset scores.
      </div>
      <div class="table-wrap" style="margin-block:0;">
        <table>
          <thead>
            <tr>
              <th>Suite</th>
              <th class="num">Total N</th>
              <th class="num">V3.1 Main-100</th>
              <th class="num">Qwen Matched</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  };

  const render = () => {
    if (!data || !panelHost) return;
    tabBtns.forEach((b) => {
      const sel = b.dataset.glTab === activeTab;
      b.setAttribute('aria-selected', String(sel));
      b.setAttribute('aria-pressed', String(sel));
    });
    if (activeTab === 'audit') panelHost.innerHTML = renderAudit(data);
    else if (activeTab === 'subsets') panelHost.innerHTML = renderSubsets(data);
    else panelHost.innerHTML = renderReleaseStatus(data);
  };

  observeLazyMount(root, {
    async onMount() {
      try {
        data = await loadVisualizationData<VlmBenchmarksData>(dataUrl);
        render();
      } catch {
        if (panelHost) {
          panelHost.innerHTML = '<div class="viz-fallback">Could not load reported VLM benchmark JSON.</div>';
        }
      }
    },
  });

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.glTab || 'audit';
      render();
    });
  });
}
