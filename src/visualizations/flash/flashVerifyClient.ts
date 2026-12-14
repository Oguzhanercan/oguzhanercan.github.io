import { observeLazyMount, prefersReducedMotion } from '@/visualizations/core/runtime';

const TARGET_STREAM = [
  'len', '(', 'data', ')', ':', '↵', '⇥', 'if', '␣', 'data', '[', 'i', ']', '>', '0', ':', '↵', '⇥⇥', 'acc', '+=', 'data', '[', 'i', ']'
];

const ALT_DRAFTS = [
  'size', '[', 'items', ']', ',', ';', '⇥', 'for', '_', 'arr', '(', 'j', ')', '<', '1', ';', '↵', '⇥', 'sum', '=', 'val', '(', 'k', ')'
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface RoundResult {
  proposed: string[];
  targetChoices: string[];
  firstMismatch: number; // -1 if all K accepted
  acceptedCount: number;
  emitted: string[];
  bonusToken: string | null;
}

export function initFlashVerify(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const stageHost = root.querySelector<HTMLElement>('[data-fv-stage]');
  const summaryHost = root.querySelector<HTMLElement>('[data-fv-summary]');
  const kSlider = root.querySelector<HTMLInputElement>('[data-fv-k]');
  const pSlider = root.querySelector<HTMLInputElement>('[data-fv-p]');
  const cdSlider = root.querySelector<HTMLInputElement>('[data-fv-cd]');
  const kVal = root.querySelector<HTMLElement>('[data-fv-k-val]');
  const pVal = root.querySelector<HTMLElement>('[data-fv-p-val]');
  const cdVal = root.querySelector<HTMLElement>('[data-fv-cd-val]');
  const playBtn = root.querySelector<HTMLButtonElement>('[data-fv-play]');
  const stepBtn = root.querySelector<HTMLButtonElement>('[data-fv-step]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-fv-reset]');

  let k = 3;
  let acceptProb = 0.65;
  let draftCost = 0.08;
  let roundIndex = 1;
  let arCommitted = 1;
  let arPasses = 1;
  let specCommitted = 0;
  let specPasses = 0;
  let specEquivCost = 0;
  let lastRound: RoundResult | null = null;
  let rng = mulberry32(42);
  let playing = false;
  let visible = true;
  let timer: number | null = null;

  const resetSim = () => {
    rng = mulberry32(42 + Math.round(acceptProb * 100) + k * 7);
    roundIndex = 0;
    arCommitted = 0;
    arPasses = 0;
    specCommitted = 0;
    specPasses = 0;
    specEquivCost = 0;
    lastRound = null;
    stepRound();
  };

  const stepRound = () => {
    if (specCommitted >= TARGET_STREAM.length) {
      resetSim();
      return;
    }

    roundIndex += 1;
    // Standard AR: 1 target pass commits 1 token
    arPasses += 1;
    arCommitted = Math.min(TARGET_STREAM.length, arCommitted + 1);

    // Speculative round: propose K tokens, verify in 1 target pass
    const startIdx = specCommitted;
    const proposed: string[] = [];
    const targetChoices: string[] = [];
    let firstMismatch = -1;

    for (let i = 0; i < k; i++) {
      const idx = (startIdx + i) % TARGET_STREAM.length;
      const tgt = TARGET_STREAM[idx];
      targetChoices.push(tgt);
      const accepted = firstMismatch === -1 && rng() < acceptProb;
      if (accepted) {
        proposed.push(tgt);
      } else {
        if (firstMismatch === -1) firstMismatch = i;
        proposed.push(ALT_DRAFTS[idx]);
      }
    }

    const acceptedCount = firstMismatch === -1 ? k : firstMismatch;
    const emitted: string[] = [];
    for (let i = 0; i < acceptedCount; i++) {
      emitted.push(proposed[i]);
    }
    let bonusToken: string | null = null;
    if (firstMismatch === -1) {
      bonusToken = TARGET_STREAM[(startIdx + k) % TARGET_STREAM.length];
      emitted.push(bonusToken);
    } else {
      emitted.push(targetChoices[firstMismatch]);
    }

    specPasses += 1;
    specCommitted = Math.min(TARGET_STREAM.length, specCommitted + emitted.length);
    specEquivCost += 1 + k * draftCost;

    lastRound = {
      proposed,
      targetChoices,
      firstMismatch,
      acceptedCount,
      emitted,
      bonusToken,
    };

    render();
  };

  const pill = (text: string, border: string, bg: string, fg: string, extra = '') =>
    `<span style="display:inline-block;padding:2px 7px;border:1px solid ${border};background:${bg};color:${fg};font-family:var(--font-mono);font-size:0.75rem;${extra}">${text}</span>`;

  const render = () => {
    if (kVal) kVal.textContent = String(k);
    if (pVal) pVal.textContent = acceptProb.toFixed(2);
    if (cdVal) cdVal.textContent = draftCost.toFixed(2);

    const r = lastRound;
    const prefix = ['for', ' i', ' in', ' range', '('];

    const arTokens = TARGET_STREAM.slice(0, arCommitted)
      .map((t, i) =>
        pill(
          t,
          i === arCommitted - 1 ? '#8B1E24' : '#D2CEC4',
          i === arCommitted - 1 ? 'rgba(139,30,36,0.10)' : '#ECE9E2',
          i === arCommitted - 1 ? '#8B1E24' : '#161614'
        )
      )
      .join('');

    const specDoneTokens = TARGET_STREAM.slice(0, specCommitted)
      .map((t) => pill(t, '#2D5E4A', 'rgba(45,94,74,0.10)', '#1C3F31'))
      .join('');

    const draftRow = r
      ? r.proposed
          .map((tok, i) => {
            if (r.firstMismatch === -1 || i < r.firstMismatch) {
              return pill(`${tok} ✓`, '#2D5E4A', 'rgba(45,94,74,0.12)', '#1C3F31');
            }
            if (i === r.firstMismatch) {
              return pill(`${tok} ✕`, '#8B1E24', 'rgba(139,30,36,0.12)', '#8B1E24');
            }
            return pill(tok, '#D2CEC4', 'transparent', '#9A968E', 'text-decoration:line-through;');
          })
          .join('')
      : '';

    const targetRow = r
      ? r.targetChoices
          .map((tok, i) => {
            if (i === r.firstMismatch) {
              return pill(`${tok} (fix)`, '#8B1E24', 'rgba(139,30,36,0.12)', '#8B1E24', 'font-weight:600;');
            }
            if (r.firstMismatch !== -1 && i > r.firstMismatch) {
              return pill(tok, '#E1DDD4', 'transparent', '#A8A39A');
            }
            return pill(tok, '#2D5E4A', 'rgba(45,94,74,0.08)', '#1C3F31');
          })
          .join('') +
        (r.bonusToken
          ? pill(`${r.bonusToken} (+bonus)`, '#1D4E68', 'rgba(29,78,104,0.14)', '#1D4E68', 'font-weight:600;')
          : '')
      : '';

    const effSpeedup = specEquivCost > 0 ? specCommitted / specEquivCost : 1;

    if (stageHost) {
      stageHost.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:0.4rem 1rem;margin-bottom:0.85rem;padding-bottom:0.55rem;border-bottom:1px solid var(--border-subtle);font-family:var(--font-mono);font-size:0.74rem;">
          <span>Round <strong>${roundIndex}</strong> · Prefix: <code>${prefix.join('')}</code></span>
          <span>Simulated speedup vs AR: <strong style="color:var(--accent);">${effSpeedup.toFixed(2)}×</strong> (at c_d=${draftCost.toFixed(2)})</span>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(270px, 1fr));gap:0.9rem;">
          <!-- Standard AR Column -->
          <div style="border:1px solid var(--border);background:var(--bg-panel);padding:0.75rem 0.85rem;">
            <div style="display:flex;justify-content:space-between;align-items:baseline;gap:0.5rem;margin-bottom:0.55rem;">
              <span style="font-family:var(--font-mono);font-size:0.73rem;font-weight:600;text-transform:uppercase;color:var(--fg);">Standard Autoregressive</span>
              <span style="font-family:var(--font-mono);font-size:0.72rem;color:var(--fg-subtle);">1 tok / target pass</span>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:0.28rem;min-height:54px;align-content:flex-start;margin-bottom:0.65rem;">
              ${arTokens}
            </div>
            <div style="display:flex;justify-content:space-between;padding-top:0.5rem;border-top:1px solid var(--border-subtle);font-family:var(--font-mono);font-size:0.73rem;color:var(--fg-muted);">
              <span>Committed: <strong>${arCommitted}</strong> tok</span>
              <span>Target passes: <strong>${arPasses}</strong></span>
            </div>
          </div>

          <!-- Speculative Column -->
          <div style="border:1px solid var(--border);border-left:3px solid var(--accent);background:var(--bg-panel);padding:0.75rem 0.85rem;">
            <div style="display:flex;justify-content:space-between;align-items:baseline;gap:0.5rem;margin-bottom:0.55rem;">
              <span style="font-family:var(--font-mono);font-size:0.73rem;font-weight:600;text-transform:uppercase;color:var(--accent);">Speculative (K=${k})</span>
              <span style="font-family:var(--font-mono);font-size:0.72rem;color:var(--fg-subtle);">+${r ? r.emitted.length : 0} tok this round</span>
            </div>
            <div style="display:grid;gap:0.42rem;margin-bottom:0.6rem;">
              <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.28rem;">
                <span style="font-family:var(--font-mono);font-size:0.7rem;color:#1D4E68;min-width:66px;">DRAFT:</span>
                ${draftRow}
              </div>
              <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.28rem;">
                <span style="font-family:var(--font-mono);font-size:0.7rem;color:#8B1E24;min-width:66px;">VERIFY:</span>
                ${targetRow}
              </div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:0.25rem;padding-top:0.45rem;border-top:1px dashed var(--border-subtle);margin-bottom:0.55rem;">
              ${specDoneTokens}
            </div>
            <div style="display:flex;justify-content:space-between;padding-top:0.5rem;border-top:1px solid var(--border-subtle);font-family:var(--font-mono);font-size:0.73rem;color:var(--fg-muted);">
              <span>Committed: <strong>${specCommitted}</strong> tok</span>
              <span>Target passes: <strong>${specPasses}</strong></span>
            </div>
          </div>
        </div>
      `;
    }

    if (summaryHost && r) {
      const outcome =
        r.firstMismatch === -1
          ? `All ${k} draft proposals matched; the target committed all ${k} tokens plus 1 bonus token (${r.emitted.length} tokens in 1 target pass).`
          : r.firstMismatch === 0
            ? `First proposal rejected ("${r.proposed[0]}" vs "${r.targetChoices[0]}"); the target emitted its own token and discarded the suffix (1 token in 1 target pass).`
            : `${r.acceptedCount}/${k} proposals matched; position ${r.firstMismatch + 1} disagreed ("${r.proposed[r.firstMismatch]}" vs "${r.targetChoices[r.firstMismatch]}"), so the target emitted its correction and discarded the suffix (${r.emitted.length} tokens in 1 target pass).`;
      summaryHost.textContent = outcome;
    }
  };

  const schedule = () => {
    if (timer) window.clearInterval(timer);
    if (!playing || !visible) return;
    timer = window.setInterval(() => {
      stepRound();
    }, 1450);
  };

  observeLazyMount(root, {
    onMount() {
      playing = !prefersReducedMotion();
      if (playBtn) {
        playBtn.textContent = playing ? 'Pause' : 'Play';
        playBtn.setAttribute('aria-pressed', String(playing));
      }
      resetSim();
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

  const stopAuto = () => {
    playing = false;
    if (playBtn) {
      playBtn.textContent = 'Play';
      playBtn.setAttribute('aria-pressed', 'false');
    }
    schedule();
  };

  kSlider?.addEventListener('input', () => {
    k = Number(kSlider.value);
    resetSim();
  });

  pSlider?.addEventListener('input', () => {
    acceptProb = Number(pSlider.value);
    resetSim();
  });

  cdSlider?.addEventListener('input', () => {
    draftCost = Number(cdSlider.value);
    render();
  });

  playBtn?.addEventListener('click', () => {
    playing = !playing;
    playBtn.textContent = playing ? 'Pause' : 'Play';
    playBtn.setAttribute('aria-pressed', String(playing));
    schedule();
  });

  stepBtn?.addEventListener('click', () => {
    stopAuto();
    stepRound();
  });

  resetBtn?.addEventListener('click', () => {
    stopAuto();
    k = 3;
    acceptProb = 0.65;
    draftCost = 0.08;
    if (kSlider) kSlider.value = '3';
    if (pSlider) pSlider.value = '0.65';
    if (cdSlider) cdSlider.value = '0.08';
    resetSim();
  });
}
