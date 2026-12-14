interface StageMeta {
  title: string;
  body: string;
}

const STAGE_ORDER = ['taps', 'fusion', 'block', 'head', 'verify'] as const;

const STAGES: Record<string, StageMeta> = {
  taps: {
    title: 'Step 1/5 — Multi-Layer Residual Taps (Layers 12, 24, 35)',
    body: 'Three 4,096-dimensional residual-stream states are extracted from the frozen 36-layer Bilge-9B-base decoder (one-based layers 12, 24, 35) and verified against live vLLM execution (per-layer cosine similarity ≥ 0.99997, identical first draft token).',
  },
  fusion: {
    title: 'Step 2/5 — Concatenation & Linear Feature Fusion F',
    body: 'The three 4,096-d tapped vectors are concatenated into a 12,288-d vector and linearly projected back to Bilge-9B-base’s hidden dimension: f_t = F[h_t^(12); h_t^(24); h_t^(35)] ∈ R^4096.',
  },
  block: {
    title: 'Step 3/5 — Single Reused Draft Block (167,788,800 trainable params)',
    body: 'Conditioned on the fused feature and previous token embedding, a single compact draft Transformer block (~1.86% of Bilge’s nominal 9B parameter count) runs recurrently for K = 3 steps, trained with EAGLE-3 Training-Time Test and adapted Soft-MTP.',
  },
  head: {
    title: 'Step 4/5 — Frequency-Ranked Draft Vocabulary (FR-Spec)',
    body: 'Instead of reading Bilge’s full 144K × 4,096 output head (~1.18 GB BF16) on every draft step, Mavera-FLASH-9B uses a 16K (~131 MB, 81.31% held-out Turkish coverage; default) or 32K (~262 MB, 89.99% coverage) frequency-ranked draft head.',
  },
  verify: {
    title: 'Step 5/5 — Full-Vocabulary Parallel Target Verification',
    body: 'Frozen Bilge-9B-base evaluates all K = 3 proposed tokens in a single parallel forward pass over the full 144,000-token vocabulary. Any rare token omitted from the draft vocabulary is recovered during verification.',
  },
};

export function initFlashArchitecture(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const stageBtns = root.querySelectorAll<HTMLButtonElement>('[data-fa-stage]');
  const headBtns = root.querySelectorAll<HTMLButtonElement>('[data-fa-head]');
  const nextBtn = root.querySelector<HTMLButtonElement>('[data-fa-next]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-fa-reset]');
  const detailTitle = root.querySelector<HTMLElement>('[data-fa-title]');
  const detailBody = root.querySelector<HTMLElement>('[data-fa-body]');
  const headLabel = root.querySelector<SVGTextElement>('[data-fa-head-label]');
  const headSub = root.querySelector<SVGTextElement>('[data-fa-head-sub]');
  const headCov = root.querySelector<SVGTextElement>('[data-fa-head-cov]');
  const svgGroups = root.querySelectorAll<SVGGElement>('[data-fa-node]');

  let activeStage: (typeof STAGE_ORDER)[number] = 'taps';
  let activeHead: '16k' | '32k' = '16k';

  const update = () => {
    const meta = STAGES[activeStage];
    if (detailTitle) detailTitle.textContent = meta.title;
    if (detailBody) detailBody.textContent = meta.body;

    stageBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.faStage === activeStage)));
    headBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.faHead === activeHead)));

    svgGroups.forEach((g) => {
      const isSelected = g.dataset.faNode === activeStage;
      g.setAttribute('opacity', isSelected ? '1' : '0.78');
      const rect = g.querySelector('rect[data-accent-box]');
      if (rect) {
        const defaultStroke = g.dataset.faNode === 'verify' ? '#2D5E4A' : '#161614';
        rect.setAttribute('stroke', isSelected ? '#8B1E24' : defaultStroke);
        rect.setAttribute('stroke-width', isSelected ? '2.5' : '1.4');
      }
    });

    if (headLabel && headSub && headCov) {
      if (activeHead === '16k') {
        headLabel.textContent = 'FR-Spec: 16K';
        headSub.textContent = '~131 MB BF16';
        headCov.textContent = '81.31% TR cov.';
      } else {
        headLabel.textContent = 'FR-Spec: 32K';
        headSub.textContent = '~262 MB BF16';
        headCov.textContent = '89.99% TR cov.';
      }
    }
  };

  stageBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeStage = (btn.dataset.faStage as (typeof STAGE_ORDER)[number]) || 'taps';
      update();
    });
  });

  svgGroups.forEach((g) => {
    g.style.cursor = 'pointer';
    g.addEventListener('click', () => {
      activeStage = (g.dataset.faNode as (typeof STAGE_ORDER)[number]) || 'taps';
      update();
    });
  });

  headBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeHead = (btn.dataset.faHead as '16k' | '32k') || '16k';
      activeStage = 'head';
      update();
    });
  });

  nextBtn?.addEventListener('click', () => {
    const idx = STAGE_ORDER.indexOf(activeStage);
    activeStage = STAGE_ORDER[(idx + 1) % STAGE_ORDER.length];
    update();
  });

  resetBtn?.addEventListener('click', () => {
    activeStage = 'taps';
    activeHead = '16k';
    update();
  });

  update();
}
