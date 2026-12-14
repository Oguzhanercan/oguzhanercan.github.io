interface StageMeta {
  title: string;
  body: string;
}

const STAGES: Record<string, StageMeta> = {
  taps: {
    title: 'Multi-Layer Residual Taps (Layers 12, 24, 35)',
    body: 'Three 4,096-dimensional residual stream states are extracted from the frozen 36-layer Bilge decoder (one-based layers 12, 24, 35; 0-indexed layers 11, 23, 34). Feature extraction conventions were verified against live vLLM Eagle3Qwen3ForCausalLM.',
  },
  fusion: {
    title: 'Concatenation & Linear Fusion F',
    body: 'The three 4,096-d vectors are concatenated into a 12,288-d representation and projected back to 4,096-d: f_t = F[h_t^(12); h_t^(24); h_t^(35)].',
  },
  block: {
    title: 'Single Reused Draft Transformer Block (167.79M trainable params)',
    body: 'Conditioned on the fused feature and the previous token embedding, one compact draft Transformer block (~1.86% of Bilge’s nominal 9B parameters) is reused sequentially for K=3 draft steps before Bilge verifies all proposals in one block.',
  },
  head: {
    title: 'Frequency-Ranked Draft Head vs. Full 144K Target Head',
    body: 'FR-Spec restricts the drafter readout to 16K (~131 MB BF16, 81.31% held-out Turkish coverage; default) or 32K (~262 MB BF16, 89.99% coverage) instead of reading the full 144,000 × 4,096 matrix (~1.18 GB BF16) at every draft step. Bilge itself always verifies over the full 144K vocabulary.',
  },
};

export function initFlashArchitecture(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const stageBtns = root.querySelectorAll<HTMLButtonElement>('[data-fa-stage]');
  const headBtns = root.querySelectorAll<HTMLButtonElement>('[data-fa-head]');
  const detailTitle = root.querySelector<HTMLElement>('[data-fa-title]');
  const detailBody = root.querySelector<HTMLElement>('[data-fa-body]');
  const headLabel = root.querySelector<SVGTextElement>('[data-fa-head-label]');
  const headSub = root.querySelector<SVGTextElement>('[data-fa-head-sub]');
  const svgGroups = root.querySelectorAll<SVGGElement>('[data-fa-node]');

  let activeStage = 'taps';
  let activeHead: '16k' | '32k' = '16k';

  const update = () => {
    const meta = STAGES[activeStage];
    if (detailTitle) detailTitle.textContent = meta.title;
    if (detailBody) detailBody.textContent = meta.body;

    stageBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.faStage === activeStage)));
    headBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.faHead === activeHead)));

    svgGroups.forEach((g) => {
      const isSelected = g.dataset.faNode === activeStage;
      g.setAttribute('opacity', isSelected ? '1' : '0.84');
      const rect = g.querySelector('rect[data-accent-box]');
      if (rect) {
        rect.setAttribute('stroke', isSelected ? '#8B1E24' : '#161614');
        rect.setAttribute('stroke-width', isSelected ? '2.4' : '1.4');
      }
    });

    if (headLabel && headSub) {
      if (activeHead === '16k') {
        headLabel.textContent = 'FR-Spec Head: 16K';
        headSub.textContent = '~131 MB BF16 · 81.31% TR cov.';
      } else {
        headLabel.textContent = 'FR-Spec Head: 32K';
        headSub.textContent = '~262 MB BF16 · 89.99% TR cov.';
      }
    }
  };

  stageBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeStage = btn.dataset.faStage || 'taps';
      update();
    });
  });

  svgGroups.forEach((g) => {
    g.style.cursor = 'pointer';
    g.addEventListener('click', () => {
      activeStage = g.dataset.faNode || 'taps';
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

  update();
}
