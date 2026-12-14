import { observeLazyMount, prefersReducedMotion } from '@/visualizations/core/runtime';

interface Scenario {
  id: string;
  label: string;
  prefix: string[];
  draft: string[];
  target: string[];
  bonus: string;
  note: string;
}

const SCENARIOS: Record<string, Scenario> = {
  partial: {
    id: 'partial',
    label: 'Partial accept (2/3)',
    prefix: ['for', ' i', ' in', ' range', '('],
    draft: ['len', '(', 'items', ')', ':'],
    target: ['len', '(', 'data', ')', ':'],
    bonus: '\n',
    note: 'First two proposals match; position 3 disagrees ("items" vs "data"), so the target emits "data" and discards the speculative suffix.',
  },
  full: {
    id: 'full',
    label: 'All accepted (+1 bonus)',
    prefix: ['for', ' i', ' in', ' range', '('],
    draft: ['len', '(', 'xs', ')', ':'],
    target: ['len', '(', 'xs', ')', ':'],
    bonus: '\n    ',
    note: 'All K proposed tokens agree with the target, so the verification pass emits all K tokens plus one bonus token from the final position.',
  },
  early: {
    id: 'early',
    label: 'First token rejected (0/3)',
    prefix: ['for', ' i', ' in', ' range', '('],
    draft: ['1', ',', ' n', ')', ':'],
    target: ['0', ',', ' n', ')', ':'],
    bonus: '\n',
    note: 'The first proposal disagrees ("1" vs "0"); the target immediately emits "0" and discards the rest—exact greedy output is preserved.',
  },
};

export function initFlashVerify(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const stageHost = root.querySelector<HTMLElement>('[data-fv-stage]');
  const summaryHost = root.querySelector<HTMLElement>('[data-fv-summary]');
  const presetBtns = root.querySelectorAll<HTMLButtonElement>('[data-fv-preset]');
  const kSlider = root.querySelector<HTMLInputElement>('[data-fv-k]');
  const kVal = root.querySelector<HTMLElement>('[data-fv-k-val]');
  const playBtn = root.querySelector<HTMLButtonElement>('[data-fv-play]');
  const stepBtn = root.querySelector<HTMLButtonElement>('[data-fv-step]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-fv-reset]');

  let scenarioKey: keyof typeof SCENARIOS = 'partial';
  let k = 3;
  // Phase 0: Prefix only, 1: Drafter proposes K tokens, 2: Target verifies block in parallel, 3: Commit result
  let phase = 3;
  let playing = !prefersReducedMotion();
  let visible = true;
  let timer: number | null = null;

  const phaseLabels = [
    'Stage 1/4: Current prefix in KV cache',
    'Stage 2/4: Lightweight drafter proposes K candidate tokens sequentially',
    'Stage 3/4: Target model verifies all K positions in one parallel block',
    'Stage 4/4: Commit accepted prefix + target correction / bonus token',
  ];

  const render = () => {
    const sc = SCENARIOS[scenarioKey];
    if (kVal) kVal.textContent = String(k);

    const proposed = sc.draft.slice(0, k);
    const targetChoices = sc.target.slice(0, k);

    let firstMismatch = -1;
    for (let i = 0; i < k; i++) {
      if (proposed[i] !== targetChoices[i]) {
        firstMismatch = i;
        break;
      }
    }

    const acceptedCount = firstMismatch === -1 ? k : firstMismatch;
    const emittedCount = acceptedCount + 1;

    const prefixPills = sc.prefix
      .map(
        (t) =>
          `<span style="display:inline-block;padding:3px 7px;border:1px solid #D2CEC4;background:#ECE9E2;color:#4E4C46;font-family:var(--font-mono);font-size:0.78rem;">${t}</span>`
      )
      .join('');

    const draftRow = proposed
      .map((tok, i) => {
        if (phase < 1) {
          return `<span style="display:inline-block;padding:3px 9px;border:1px dashed #D2CEC4;color:#9A968E;font-family:var(--font-mono);font-size:0.78rem;">d${i + 1}</span>`;
        }
        let border = '#1D4E68';
        let bg = 'rgba(29,78,104,0.10)';
        let fg = '#1D4E68';
        let badge = '';
        let strike = '';
        if (phase >= 2) {
          if (firstMismatch === -1 || i < firstMismatch) {
            border = '#2D5E4A';
            bg = 'rgba(45,94,74,0.12)';
            fg = '#1C3F31';
            badge = ' ✓';
          } else if (i === firstMismatch) {
            border = '#8B1E24';
            bg = 'rgba(139,30,36,0.12)';
            fg = '#8B1E24';
            badge = ' ✕';
          } else {
            border = '#D2CEC4';
            bg = 'transparent';
            fg = '#9A968E';
            strike = 'text-decoration:line-through;';
          }
        }
        return `<span style="display:inline-block;padding:3px 8px;border:1px solid ${border};background:${bg};color:${fg};font-family:var(--font-mono);font-size:0.78rem;${strike}">${tok}${badge}</span>`;
      })
      .join('');

    const targetRow =
      phase < 2
        ? `<span style="font-family:var(--font-mono);font-size:0.76rem;color:var(--fg-subtle);">Waiting for parallel verification block…</span>`
        : targetChoices
            .map((tok, i) => {
              const isReplacement = i === firstMismatch;
              const isDiscarded = firstMismatch !== -1 && i > firstMismatch;
              const border = isReplacement ? '#8B1E24' : isDiscarded ? '#E1DDD4' : '#2D5E4A';
              const bg = isReplacement
                ? 'rgba(139,30,36,0.12)'
                : isDiscarded
                  ? 'transparent'
                  : 'rgba(45,94,74,0.08)';
              const fg = isReplacement ? '#8B1E24' : isDiscarded ? '#A8A39A' : '#1C3F31';
              return `<span style="display:inline-block;padding:3px 8px;border:1px solid ${border};background:${bg};color:${fg};font-family:var(--font-mono);font-size:0.78rem;">${tok}${isReplacement ? ' (emit)' : ''}</span>`;
            })
            .join('') +
          (firstMismatch === -1
            ? `<span style="display:inline-block;padding:3px 8px;border:1px solid #1D4E68;background:rgba(29,78,104,0.14);color:#1D4E68;font-family:var(--font-mono);font-size:0.78rem;">${sc.bonus.replace('\n', '↵')} (+1 bonus)</span>`
            : '');

    const committedTokens: string[] = [];
    if (phase >= 3) {
      for (let i = 0; i < acceptedCount; i++) committedTokens.push(proposed[i]);
      if (firstMismatch === -1) {
        committedTokens.push(sc.bonus.replace('\n', '↵'));
      } else {
        committedTokens.push(targetChoices[firstMismatch]);
      }
    }

    const commitRow =
      phase < 3
        ? `<span style="font-family:var(--font-mono);font-size:0.76rem;color:var(--fg-subtle);">Pending commit…</span>`
        : committedTokens
            .map(
              (tok, idx) =>
                `<span style="display:inline-block;padding:3px 8px;border:1px solid ${idx === committedTokens.length - 1 ? '#1D4E68' : '#2D5E4A'};background:${idx === committedTokens.length - 1 ? 'rgba(29,78,104,0.12)' : 'rgba(45,94,74,0.12)'};color:#161614;font-family:var(--font-mono);font-size:0.78rem;font-weight:600;">${tok}</span>`
            )
            .join('');

    if (stageHost) {
      stageHost.innerHTML = `
        <div style="font-family:var(--font-mono);font-size:0.75rem;color:var(--accent);margin-bottom:0.85rem;font-weight:600;">
          ${phaseLabels[phase]}
        </div>
        <div style="display:grid;gap:0.75rem;">
          <div style="display:grid;grid-template-columns:minmax(96px, 130px) 1fr;gap:0.5rem 0.85rem;align-items:center;">
            <span style="font-family:var(--font-mono);font-size:0.73rem;color:var(--fg-subtle);text-transform:uppercase;">Prefix</span>
            <div style="display:flex;flex-wrap:wrap;gap:0.3rem;">${prefixPills}</div>
          </div>
          <div style="display:grid;grid-template-columns:minmax(96px, 130px) 1fr;gap:0.5rem 0.85rem;align-items:center;">
            <span style="font-family:var(--font-mono);font-size:0.73rem;color:#1D4E68;text-transform:uppercase;">Drafter (K=${k})</span>
            <div style="display:flex;flex-wrap:wrap;gap:0.35rem;">${draftRow}</div>
          </div>
          <div style="display:grid;grid-template-columns:minmax(96px, 130px) 1fr;gap:0.5rem 0.85rem;align-items:center;">
            <span style="font-family:var(--font-mono);font-size:0.73rem;color:#8B1E24;text-transform:uppercase;">Target Verify</span>
            <div style="display:flex;flex-wrap:wrap;gap:0.35rem;">${targetRow}</div>
          </div>
          <div style="display:grid;grid-template-columns:minmax(96px, 130px) 1fr;gap:0.5rem 0.85rem;align-items:center;padding-top:0.55rem;border-top:1px solid var(--border-subtle);">
            <span style="font-family:var(--font-mono);font-size:0.73rem;color:var(--fg);font-weight:600;text-transform:uppercase;">Emitted (+${phase >= 3 ? emittedCount : 0})</span>
            <div style="display:flex;flex-wrap:wrap;gap:0.35rem;">${commitRow}</div>
          </div>
        </div>
      `;
    }

    if (summaryHost) {
      summaryHost.textContent = `${sc.note} (1 target pass → ${emittedCount} greedy token${emittedCount === 1 ? '' : 's'} emitted.)`;
    }

    presetBtns.forEach((btn) => {
      const active = btn.dataset.fvPreset === scenarioKey;
      btn.setAttribute('aria-pressed', String(active));
    });
  };

  const schedule = () => {
    if (timer) window.clearInterval(timer);
    if (!playing || !visible) return;
    timer = window.setInterval(() => {
      phase = (phase + 1) % 4;
      render();
    }, 1700);
  };

  observeLazyMount(root, {
    onMount() {
      render();
      if (playBtn) {
        playBtn.textContent = playing ? 'Pause' : 'Play';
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

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      scenarioKey = (btn.dataset.fvPreset as keyof typeof SCENARIOS) || 'partial';
      phase = 3;
      playing = false;
      if (playBtn) {
        playBtn.textContent = 'Play';
        playBtn.setAttribute('aria-pressed', 'false');
      }
      schedule();
      render();
    });
  });

  kSlider?.addEventListener('input', () => {
    k = Number(kSlider.value);
    phase = 3;
    render();
  });

  playBtn?.addEventListener('click', () => {
    playing = !playing;
    playBtn.textContent = playing ? 'Pause' : 'Play';
    playBtn.setAttribute('aria-pressed', String(playing));
    schedule();
  });

  stepBtn?.addEventListener('click', () => {
    playing = false;
    if (playBtn) {
      playBtn.textContent = 'Play';
      playBtn.setAttribute('aria-pressed', 'false');
    }
    schedule();
    phase = (phase + 1) % 4;
    render();
  });

  resetBtn?.addEventListener('click', () => {
    scenarioKey = 'partial';
    k = 3;
    if (kSlider) kSlider.value = '3';
    phase = 0;
    render();
  });
}
