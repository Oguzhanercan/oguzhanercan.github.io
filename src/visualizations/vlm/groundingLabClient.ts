import { observeLazyMount } from '@/visualizations/core/runtime';

interface BenchRow {
  benchmark: string;
  scope: string;
  sample_count: number;
  mavera_pct: number;
  qwen_pct: number;
  qwen_lower_bound?: boolean;
  metric: string;
  caveat: string;
}

interface VlmBenchmarksPayload {
  common_protocol: string;
  contamination_disclosure: {
    summary: string;
  };
  categories: {
    vqa: { label: string; description: string; rows: BenchRow[] };
    spatial: { label: string; description: string; rows: BenchRow[] };
    hallucination: { label: string; description: string; rows: BenchRow[] };
    captions: {
      label: string;
      description: string;
      sealed_40: {
        scope: string;
        mavera_useful: number;
        mavera_useful_pct: number;
        mavera_material_errors: number;
        qwen_useful: number;
        qwen_useful_pct: number;
        qwen_material_errors: number;
        caveat: string;
      };
      audit_100: {
        scope: string;
        mavera_useful: number;
        mavera_useful_pct: number;
        mavera_material_errors: number;
        caveat: string;
      };
    };
    recognition_diagnostic: {
      label: string;
      warning: string;
      rows: BenchRow[];
    };
  };
}

export function initGroundingLab(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const panelHost = root.querySelector<HTMLElement>('[data-gl-panel]');
  const tabBtns = root.querySelectorAll<HTMLButtonElement>('[data-gl-tab]');
  const jsonEl = root.querySelector<HTMLScriptElement>('[data-gl-json]');

  let data: VlmBenchmarksPayload | null = null;
  if (jsonEl?.textContent) {
    try {
      data = JSON.parse(jsonEl.textContent) as VlmBenchmarksPayload;
    } catch {
      data = null;
    }
  }

  let activeTab = 'vqa';

  const renderPairedBars = (rows: BenchRow[], headerNote: string) => {
    const W = 760;
    const rowH = 50;
    const top = 30;
    const H = top + rows.length * rowH + 24;
    const labelX = 278;
    const chartW = 372;
    const sx = (pct: number) => labelX + (pct / 100) * chartW;

    const bars = rows
      .map((r, idx) => {
        const y = top + idx * rowH;
        const wM = (r.mavera_pct / 100) * chartW;
        const wQ = (r.qwen_pct / 100) * chartW;
        const qSuffix = r.qwen_lower_bound ? '%*' : '%';
        const shortLabel = r.benchmark.replace('COCO dominant-object recognition', 'COCO object recognition');
        return `
          <text x="${labelX - 10}" y="${y + 15}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600" fill="#161614">${shortLabel}</text>
          <text x="${labelX - 10}" y="${y + 29}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="8.8" fill="#6E6B64">${r.scope}</text>
          <rect x="${labelX}" y="${y + 3}" width="${wM.toFixed(1)}" height="13" fill="#8B1E24"/>
          <text x="${(labelX + wM + 6).toFixed(1)}" y="${y + 13}" font-family="IBM Plex Mono, monospace" font-size="9.8" font-weight="700" fill="#8B1E24">${r.mavera_pct.toFixed(2)}%</text>
          <rect x="${labelX}" y="${y + 19}" width="${wQ.toFixed(1)}" height="13" fill="#1D4E68" fill-opacity="0.78"/>
          <text x="${(labelX + wQ + 6).toFixed(1)}" y="${y + 29}" font-family="IBM Plex Mono, monospace" font-size="9.8" fill="#1D4E68">${r.qwen_pct.toFixed(2)}${qSuffix}</text>
        `;
      })
      .join('');

    const notes = rows
      .map(
        (r) =>
          `<li style="margin-bottom:0.35rem;"><strong>${r.benchmark}</strong> (${r.metric}): ${r.caveat}</li>`
      )
      .join('');

    return `
      <div style="font-family:var(--font-mono); font-size:0.73rem; color:var(--fg-muted); margin-bottom:0.65rem;">
        ${headerNote}
      </div>
      <div style="overflow-x:auto;">
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Matched benchmark comparison between Mavera-9B-VLM and Qwen3.5-9B" style="width:100%; min-width:560px; height:auto; display:block;">
          <rect x="${labelX}" y="6" width="12" height="8" fill="#8B1E24"/>
          <text x="${labelX + 18}" y="14" font-family="IBM Plex Mono, monospace" font-size="10" fill="#161614">Mavera-9B-VLM</text>
          <rect x="${labelX + 142}" y="6" width="12" height="8" fill="#1D4E68" fill-opacity="0.78"/>
          <text x="${labelX + 160}" y="14" font-family="IBM Plex Mono, monospace" font-size="10" fill="#1D4E68">Qwen3.5-9B (matched 256×256, 4-bit)</text>
          ${[0, 25, 50, 75, 100]
            .map(
              (t) =>
                `<line x1="${sx(t).toFixed(1)}" x2="${sx(t).toFixed(1)}" y1="${top - 4}" y2="${H - 20}" stroke="#E1DDD4"/><text x="${sx(t).toFixed(1)}" y="${H - 5}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#6E6B64">${t}%</text>`
            )
            .join('')}
          ${bars}
        </svg>
      </div>
      <ul style="margin:0.65rem 0 0; padding-left:1.15rem; font-size:0.8rem; line-height:1.5; color:var(--fg-muted);">
        ${notes}
      </ul>
    `;
  };

  const renderCaptions = (d: VlmBenchmarksPayload) => {
    const s40 = d.categories.captions.sealed_40;
    const a100 = d.categories.captions.audit_100;

    return `
      <div style="padding:0.6rem 0.85rem; border:1px solid var(--accent-border); background:var(--accent-soft); font-family:var(--font-mono); font-size:0.74rem; color:var(--accent); margin-bottom:0.85rem;">
        <strong>Research Preview Limitation:</strong> Source-blind, model-assisted photograph inspection (not independently human-verified). Free-running captions remain unreliable for production use.
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:1rem;">
        <div style="border:1px solid var(--border); background:var(--bg); padding:0.9rem 1rem;">
          <div style="font-family:var(--font-mono); font-size:0.71rem; text-transform:uppercase; color:var(--fg); letter-spacing:0.05em; margin-bottom:0.55rem;">
            Sealed 40-Image Audit (Crossmodal-3600)
          </div>
          <svg viewBox="0 0 330 124" role="img" aria-label="Sealed 40-image caption audit comparing Mavera-9B-VLM and Qwen3.5-9B" style="width:100%; height:auto; display:block;">
            <text x="0" y="24" font-family="IBM Plex Mono, monospace" font-size="10" fill="#161614">Mavera useful</text>
            <rect x="116" y="12" width="${((s40.mavera_useful / 40) * 148).toFixed(1)}" height="15" fill="#2D5E4A"/>
            <text x="${(122 + (s40.mavera_useful / 40) * 148).toFixed(1)}" y="24" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="#2D5E4A">${s40.mavera_useful}/40 (25%)</text>

            <text x="0" y="54" font-family="IBM Plex Mono, monospace" font-size="10" fill="#161614">Qwen useful</text>
            <rect x="116" y="42" width="${((s40.qwen_useful / 40) * 148).toFixed(1)}" height="15" fill="#1D4E68"/>
            <text x="${(122 + (s40.qwen_useful / 40) * 148).toFixed(1)}" y="54" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600" fill="#1D4E68">${s40.qwen_useful}/40 (78%)</text>

            <text x="0" y="86" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600" fill="#8B1E24">Mavera errors</text>
            <rect x="116" y="74" width="${((s40.mavera_material_errors / 40) * 148).toFixed(1)}" height="15" fill="#8B1E24"/>
            <text x="${(122 + (s40.mavera_material_errors / 40) * 148).toFixed(1)}" y="86" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="#8B1E24">${s40.mavera_material_errors}/40 (63%)</text>

            <text x="0" y="114" font-family="IBM Plex Mono, monospace" font-size="9" fill="#6E6B64">Single Turkish sentence, 64-token budget · Qwen errors: ${s40.qwen_material_errors}/40.</text>
          </svg>
        </div>

        <div style="border:1px solid var(--border); background:var(--bg); padding:0.9rem 1rem;">
          <div style="font-family:var(--font-mono); font-size:0.71rem; text-transform:uppercase; color:var(--fg); letter-spacing:0.05em; margin-bottom:0.55rem;">
            Separate 100-Image Audit (Mavera-9B-VLM)
          </div>
          <svg viewBox="0 0 330 124" role="img" aria-label="Separate 100-image Mavera-9B-VLM caption audit" style="width:100%; height:auto; display:block;">
            <text x="0" y="28" font-family="IBM Plex Mono, monospace" font-size="10" fill="#161614">Useful &amp; reliable</text>
            <rect x="122" y="16" width="${((a100.mavera_useful / 100) * 142).toFixed(1)}" height="16" fill="#2D5E4A"/>
            <text x="${(128 + (a100.mavera_useful / 100) * 142).toFixed(1)}" y="28" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="#2D5E4A">${a100.mavera_useful}/100</text>

            <text x="0" y="64" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600" fill="#8B1E24">Material error</text>
            <rect x="122" y="52" width="${((a100.mavera_material_errors / 100) * 142).toFixed(1)}" height="16" fill="#8B1E24"/>
            <text x="${(128 + (a100.mavera_material_errors / 100) * 142).toFixed(1)}" y="64" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="#8B1E24">${a100.mavera_material_errors}/100</text>

            <text x="0" y="114" font-family="IBM Plex Mono, monospace" font-size="9" fill="#6E6B64">Remaining 13/100 were partial or minor-error descriptions.</text>
          </svg>
        </div>
      </div>
    `;
  };

  const renderRecognition = (d: VlmBenchmarksPayload) => {
    const rec = d.categories.recognition_diagnostic;
    return `
      <div style="padding:0.7rem 0.9rem; border:1px solid var(--accent-border); border-left:3px solid var(--accent); background:var(--accent-soft); font-size:0.84rem; line-height:1.5; color:var(--fg); margin-bottom:0.85rem;">
        <strong style="color:var(--accent);">Separated Diagnostic — Vocabulary Bias Caveat:</strong> ${rec.warning}
      </div>
      ${renderPairedBars(
        rec.rows,
        'Isolated diagnostic fixture (not part of general visual understanding comparisons).'
      )}
    `;
  };

  const render = () => {
    if (!data || !panelHost) return;
    tabBtns.forEach((b) => {
      const sel = b.dataset.glTab === activeTab;
      b.setAttribute('aria-selected', String(sel));
      b.setAttribute('aria-pressed', String(sel));
    });

    if (activeTab === 'vqa') {
      panelHost.innerHTML = renderPairedBars(
        data.categories.vqa.rows,
        'Visual QA suites (* Qwen CV-Bench score is a cap-corrected lower bound after replaying 636 capped rows; 146 remain invalid).'
      );
    } else if (activeTab === 'spatial') {
      panelHost.innerHTML = renderPairedBars(
        [...data.categories.hallucination.rows, data.categories.spatial.rows[0]],
        'Hallucination screening (POPE, exposure-screened 8,388) and paired left/right & above/below spatial discrimination (388 pairs).'
      );
    } else if (activeTab === 'captions') {
      panelHost.innerHTML = renderCaptions(data);
    } else {
      panelHost.innerHTML = renderRecognition(data);
    }
  };

  observeLazyMount(root, { onMount: render });

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.glTab || 'vqa';
      render();
    });
  });
}
