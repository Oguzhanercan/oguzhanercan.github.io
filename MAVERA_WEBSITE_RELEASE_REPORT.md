# MAVERA — Website Release Candidate Report

**Prepared:** 2026-12-14  
**Repository:** `/home/oguzhan/Desktop/HobbyProjects/oguzhanercan.github.io`  
**Branch:** `release/mavera-launch` (local only — NOT pushed, NOT deployed)  
**Implementation Commit:** `8a55e9d`  
**Publication State:** `VISUALLY_ACCEPTABLE_CANDIDATE` (all Mavera articles and research pages remain in `draft: true` with 0-byte leakage into production `dist/`).

---

## 1. Final Article Titles

- **Mavera-FLASH-9B:** *Making Bilge 9B faster with speculative decoding*
- **Mavera-9B-VLM:** *Teaching Bilge 9B to see*

---

## 2. Exact Final URLs (for GitHub READMEs & Hugging Face Model Cards)

Because the site separates project overview pages (`/research/<slug>/`) from long-form scientific essays (`/writing/<slug>/`), each release has two stable, cross-linked URLs:

| Release | Research Overview URL | Full Interactive Article URL | Open Graph Preview URL |
| --- | --- | --- | --- |
| **Mavera-FLASH-9B** | `https://oguzhanercan.github.io/research/mavera-flash-9b/` | `https://oguzhanercan.github.io/writing/mavera-flash-9b/` | `https://oguzhanercan.github.io/mavera/og-mavera-flash-9b.png` |
| **Mavera-9B-VLM** | `https://oguzhanercan.github.io/research/mavera-9b-vlm/` | `https://oguzhanercan.github.io/writing/mavera-9b-vlm/` | `https://oguzhanercan.github.io/mavera/og-mavera-9b-vlm.png` |

**Official Release Repository Links (embedded on both project pages and articles):**
- Mavera-FLASH-9B: `https://huggingface.co/oguzhanercan/Mavera-FLASH-9B` · `https://github.com/Oguzhanercan/Mavera-FLASH-9B`
- Mavera-9B-VLM: `https://huggingface.co/oguzhanercan/Mavera-9B-VLM` · `https://github.com/Oguzhanercan/Mavera-9B-VLM`
- Upstream Model & License: `https://huggingface.co/BILGEM-AI/Bilge-9B-base` · `https://bilge.gov.tr/license/`

---

## 3. Article Word Counts

Measured programmatically excluding YAML frontmatter, JSX imports/tags, display math blocks, figure captions, and references (target: 1,300–1,800 words):

- `src/content/articles/mavera-flash-9b.mdx`: **1,493 words**
- `src/content/articles/mavera-9b-vlm.mdx`: **1,333 words**

---

## 4. Scientific Corrections Applied

### Mavera-FLASH-9B (`C1`–`C13` + 42-Prompt Overlap Audit)
- **Official naming & attribution (`C1`):** Replaced all `Bilge 9B FLASH` references with `Mavera-FLASH-9B`, `Mavera-FLASH-9B (16K)`, and `Mavera-FLASH-9B (32K)`. Explicitly distinguished Mavera-FLASH-9B as an inference acceleration module for `Bilge-9B-base`, not a standalone 9B foundation model. Added **Built with Bilge**, upstream model link, license link (`https://bilge.gov.tr/license/`), and non-endorsement notice. Removed all internal identifiers (`FLASH-TR`, `M0/M1/M2`, `F0/F1/F7`, `V2`, `LOOP`).
- **Soft-MTP scope & math (`C2`):** Attributed Soft-MTP to Jayden Teoh (`arXiv:2610.38331`), distinguishing its original joint-backbone MTP training from our frozen-backbone external drafter adaptation. Preserved $p - e_y = (p - q) + (q - e_y)$ and $W^\top(p-q) = W^\top(p-e_y) - W^\top(q-e_y)$, and explicitly separated hidden-state gradient equivalence from scalar loss equivalence.
- **Headline speedup definition & overlap check (`C3` + overlap audit):** Defined `1.729×` (95% CI `1.592–1.895`) precisely as the **ratio of summed end-to-end latencies** across 42 prompts including prefill (distinct from throughput ratio `1.713×` and unweighted mean paired ratio `1.867×`), reporting `81.30 → 139.26 tok/s` on A100-80GB, native vLLM 0.35.0, BF16, single-request inference. Added the independent overlap audit finding: 4 of 42 prompts (1 exact math prompt + 3 near-duplicate templates) overlapped drafter training prompts; excluding them yields **1.706×** (95% CI `1.567–1.862`, `n=38`).
- **Long-context & concurrency limitations (`C4`):** Reported drop to `~1.57×` (128 tok), `~1.35×` (2K), and **`~1.06×` at 4K–8K** (`1.058×` / `1.070×`, 3 prompts/length) explicitly flagged as an **in-distribution diagnostic** due to training-document overlap. Reported concurrency scaling (`+28.1%` at `c=4`, `+24.6%` at `c=8`, `+15.8%` at `c=16`).
- **Numerical reproducibility & batched batch-invariant regression (`C5`, `C6`, `C7`):** Reported default BF16 exact GSM8K-TR text agreement (**535 / 1,319**), framing 6,607-item task deltas as finite-precision divergence/uncertainty rather than capability changes (plus 60 procedural Local SQL tasks and ~2-token Gen-MC answers). Reported `VLLM_BATCH_INVARIANT=1` exactness (**360 / 360**: 160 token-ID + 200 GSM8K-TR text/length), **1.644×** single-request (`43.34` vs `26.37 tok/s`, ~2.5× slower than default), and **`0.74×`** on 120 batched prompts (slower than batch-invariant AR).
- **Architecture & minor details (`C8`–`C13`):** Verified 167,788,800 trainable params, taps `[12, 24, 35]` (`cos ≥ 0.99997` vs live vLLM, identical first draft token), 4.65M token pool / 4.63M supervised positions, validation set checkpoint selection disclosure, TTT hidden-state recurrence wording, `K=4` vs `K=3` measured (`0.91` vs `0.84` accepted/round; `1.682×` vs `1.700×` for 32K), and excluded experimental backbone LoRA/adaptive-depth paths from the released architecture diagram.

### Mavera-9B-VLM (`A1`–`A5`, Section 8)
- **Official naming & framing (`A1`):** Renamed `Bilge 9B VLM` → `Mavera-9B-VLM` everywhere. Framed strictly as a **multimodal research preview built on Bilge-9B-base and SigLIP 2**, adapted on a single RTX 3090 (adaptation compute only; training code private). Removed all internal nomenclature (`GÖRÜ-TR`, `V2`, `V3`, `V3.1`, `Main-75`, `Main-100`).
- **Released inference architecture:** Documented the verified path (`256×256 RGB` → frozen `SigLIP 2 Base/16` `256×768` → `8×8` adaptive avg pooling `64×768` → learned row/col embeddings → 2-layer GELU MLP projector `64×4096` → fixed native-scale LayerNorm → `Bilge-9B-base` + QLoRA; Global Weight Compensation disabled; no Platonic/DINOv2 path in released model).
- **Audited benchmarks & Qwen CV-Bench correction (`A2`):** Replaced preliminary 360/240/112/220 subset tables with audited full/screened scores (`CV-Bench 2,638: 48.86% vs 78.67%*`, `CV-Bench screened 2,629: 48.84% vs 78.73%*`, `POPE screened 8,388: Acc 79.26% / F1 75.44% vs 86.50% / 85.21%`, `VQAv2-TR screened 2,196: EM 62.16% / consensus 66.53% vs 80.92% / 85.94%`, `GQA subset 1,500: 36.53% vs 65.00%`, `Natural spatial 388 pairs: 52.32% vs 57.22%`). Documented the 636-row Qwen cap retry (146 residual invalid → lower bound; outdated `65.84%` removed). Removed the misleading TurkishMMLU base comparison.
- **Recognition vocabulary caveat (`A3`):** Isolated COCO dominant-object recognition (`65.20%` vs `49.30%`, `n=1,000`) into a dedicated caveated diagnostic tab and explicitly stated it reflects Turkish COCO training-vocabulary alignment and strict exact-match rejection of valid Qwen synonyms, not general recognition superiority.
- **Overlap disclosure (`A4`):** Disclosed 28 overlapping POPE images (504 questions) and 139 overlapping VQAv2-TR images (148 questions), reported screened rosters as primary, and stated upstream pretraining exposure remains unknown.
- **Caption reliability (`A5`):** Retained sealed 40-image audit (`10/40` useful vs `31/40` matched Qwen; `25/40` material errors) and separate 100-image audit (`36/100` useful; `51/100` material errors), explicitly stating both used source-blind, model-assisted inspection rather than human verification.

---

## 5. VLM Research Disclosures Removed or Shortened (Section 9)

- **D1 (Projector failure analysis):** Removed internal L2 norm-inflation trajectory (`1.82 → 3.74`), same-position cosine collapse (`0.10 → 0.84`), corrective training recipe, and `11/55 → 47/55` / `21/48 → 33/48` dev numbers from both prose and `PortalNormLab`. Replaced with concise PORTAL + output-norm matching note.
- **D2 (Grounding vs. generative reliability):** Removed grounding-gap formula $G = \mathrm{NLL}(y \mid I_{\text{shuffle}}, q) - \mathrm{NLL}(y \mid I_{\text{true}}, q)$, `1.209 → 1.851` trajectory, and `p=0.727` internal analysis from both prose and `GroundingLab`. Retained general scientific observation and public caption audit counts.
- **D3 (Representation availability vs. utilization):** Removed `44/44` vs `0/44` class-conditioned encoder-probing details. Retained high-level observation motivating future work.
- **D4 (Curriculum & training strategy):** Removed exact multitask mixture, caption-degraded-spatial ablation details, and checkpoint-selection methodology. Replaced with general mention of mixed multimodal supervision and text replay.
- **D5 (Platonic Reasoning experiments):** Removed Procrustes alignment recipe, DINOv2 retrieval trajectory (`4% / 20.5% / 42%`), and `116`-item (`68.1% vs 1.7%`) prototype results from both prose and `RepresentationAlignment`. Kept brief mention of initial latent-alignment exploration before adopting spatial visual prefixes.

---

## 6. Benchmark Source Files

- **Authoritative audit sources inspected:**
  - `/home/oguzhan/Desktop/ResearchProjects/Bilge/FLASH-TR/release_audit/FLASH_VERIFIED_BENCHMARKS.json`
  - `/home/oguzhan/Desktop/ResearchProjects/Bilge/FLASH-TR/release_audit/FLASH_LATENCY42_OVERLAP.json`
  - `/home/oguzhan/Desktop/ResearchProjects/Bilge/FLASH-TR/release_audit/FLASH_ARTICLE_CORRECTIONS.md`
  - `/home/oguzhan/Desktop/ResearchProjects/GORU-TR-release-work/audit/VLM_VERIFIED_BENCHMARKS.json`
  - `/home/oguzhan/Desktop/ResearchProjects/GORU-TR-release-work/audit/VLM_ARTICLE_CORRECTIONS.md`
- **Clean website data files (build-time imported only; zero public `dist/` leak while `draft: true`):**
  - `src/data/benchmarks/mavera-flash-9b.json`
  - `src/data/benchmarks/mavera-9b-vlm.json`
- **Missing upstream kit files (reported as discovered):** `bilge-blog-kit-en.zip`, `VISUALIZATIONS.md`, and `REFERENCES.bib` do not exist on disk; existing swapped kit files in `/home/oguzhan/Desktop/bile_artcs/` (`ARTICLE.mdx` + `benchmarks(1).json` = FLASH; `ARTICLE(1).mdx` + `benchmarks.json` = VLM) were superseded by the independent release audits above.

---

## 7. Visualization Implementation Details

All 8 interactive visualizations use lazy mounting (`IntersectionObserver`), offscreen pause, reduced-motion defaults, accessible keyboard controls, static fallbacks, and explicit labels distinguishing **Conceptual Simulation**, **Synthetic 3D**, and **Measured Experimental Data**:

1. `src/visualizations/flash/FlashVerify.astro` (+ `flashVerifyClient.ts`): Side-by-side **Standard Autoregressive vs. Speculative Decoding** conceptual simulation with draft depth $K$, acceptance probability $p$, draft cost $c_d$, Play/Pause, Step Round, Reset, committed token counts, and target pass counters.
2. `src/visualizations/flash/FlashArchitecture.astro` (+ `flashArchitectureClient.ts`): 5-stage step-through SVG architecture diagram (`Taps [12,24,35]` → `Fusion F` → `167.79M Draft Block` → `16K/32K FR-Spec Head` → `Full 144K Parallel Verify`) with 16K/32K toggle.
3. `src/visualizations/flash/FlashSpeedPlayground.astro` (+ `flashSpeedPlaygroundClient.ts`): Analytical trade-off model with explicit assumptions banner separating modeled speedup from measured A100 latencies.
4. `src/visualizations/flash/FlashBenchmarks.astro` (+ `flashBenchmarksClient.ts`): Audited Mavera-FLASH-9B data explorer (embedded at build time from `src/data/benchmarks/mavera-flash-9b.json`) across 4 tabs: Throughput & Domains (`n=42` + 38-prompt overlap-screened), Context & Concurrency (with in-distribution diagnostic badge), Active Eval (`N=6,607`), and Reproducibility Modes (Default BF16 vs Batch-Invariant `c=1` vs Batched 120 `0.74×`).
5. `src/visualizations/vlm/VisionPipeline.astro` (+ `visionPipelineClient.ts`): Canvas 2D step-by-step pixel-to-visual-token pipeline using local original `/mavera/sample-scene-256.png` (`256×256 RGB` → `16×16` frozen SigLIP 2 → `8×8` adaptive pool → learned row/col pos + 2-layer GELU MLP + native-scale norm → `Bilge-9B-base + QLoRA`), with interactive cell tracing.
6. `src/visualizations/vlm/RepresentationAlignment.astro` (+ `representationAlignmentClient.ts`): Lazy-loaded Three.js 3D synthetic representation space playground with orbit/zoom, camera presets, projection slider, Envelope Match vs. Paired Target modes, GPU resource disposal, and crisp English 2D SVG fallback when WebGL is unavailable.
7. `src/visualizations/vlm/PortalNormLab.astro` (+ `portalNormLabClient.ts`): 4-step conceptual PORTAL initialization geometry (`Uninitialized` → `Center & PCA` → `Rotate Axes` → `Scale σ`) alongside conceptual pre-norm residual scale intuition (no D1 trajectories).
8. `src/visualizations/vlm/GroundingLab.astro` (+ `groundingLabClient.ts`): Audited Mavera-9B-VLM benchmark explorer (embedded at build time from `src/data/benchmarks/mavera-9b-vlm.json`) with 4 tabs (`Visual QA`, `Spatial & Hallucination`, `Caption Reliability`, isolated `Recognition Diagnostic`) plus an expandable 9-row detailed table and overlap disclosure.

---

## 8. Screenshots Captured & Visually Inspected

Saved in conversation artifacts under `qa-mavera-c1/` (Cycle 1) and `qa-mavera-c2/` (Cycle 2):
- Desktop (`1440×1000`): `desktop-home.png`, `desktop-research.png`, `desktop-research-flash.png`, `desktop-research-vlm.png`, `desktop-flash-top.png`, `desktop-vlm-top.png`, `desktop-presentation.png`
- Interactive components (Cycle 1 & Cycle 2): `comp-flash-verify.png`, `comp-flash-arch.png`, `comp-flash-speed.png`, `comp-flash-bench-speed.png`, `comp-flash-bench-limits.png`, `comp-flash-bench-active.png`, `comp-flash-bench-modes.png`, `comp-vlm-pipeline.png`, `comp-vlm-alignment.png`, `comp-vlm-alignment-webgl-fallback.png`, `comp-vlm-portal.png`, `comp-vlm-eval-vqa.png`, `comp-vlm-eval-spatial.png`, `comp-vlm-eval-captions.png`, `comp-vlm-eval-recognition.png`, `comp-vlm-eval-table.png`
- Tablet (`768×1024`) & Mobile (`390×844`): `tablet-home.png`, `tablet-flash.png`, `tablet-vlm.png`, `mobile-home.png`, `mobile-research-flash.png`, `mobile-flash.png`, `mobile-vlm.png`

**Cycle 1 → Cycle 2 visual refinements actually applied and re-verified:**
1. Fixed `.prose p` specificity overriding `.prose > * + *` paragraph margin in `src/styles/article.css` (restoring crisp 1.25rem editorial paragraph rhythm).
2. Fixed left SVG label clipping on `COCO dominant-object recognition (strict EM)` in `groundingLabClient.ts`.
3. Fixed right SVG footer clipping and `"visual 'cat'"` label overlap in `portalNormLabClient.ts`.
4. Fixed right-edge Canvas text crowding (`Bilge-9B-base + QLoRA (all-lin)`) in `visionPipelineClient.ts`.
5. Removed persistent burgundy `viz-btn--accent` highlight from inactive tab/stage buttons across `FlashBenchmarks`, `GroundingLab`, `VisionPipeline`, and `PortalNormLab`.
6. Replaced invisible whitespace tokens (`'  '`) with legible glyphs (`'␣'`, `'⇥'`) in `flashVerifyClient.ts`.
7. Removed duplicate top link strip on `src/pages/research/[slug].astro`, keeping a single clean button bar (`Research Article`, `Model Weights`, `GitHub`).

---

## 9. Functional and Visual QA Results

- **Typecheck (`npm run check`):** 0 errors, 0 warnings, 0 hints across 63 files.
- **Production Build (`npm run build`, `draft: true`):** 12 public pages built; **0 leaks** confirmed across `dist/` (`dist/mavera/` absent, `dist/_astro/*.js` empty, `sitemap-0.xml` and `rss.xml` contain zero draft entries or Mavera strings).
- **Draft-Preview Build (`npm run build:preview-drafts`):** 17 pages built; all 6 `/mavera/*` assets copied automatically; all 4 `og:image` tags verified; zero forbidden internal nomenclature or D1–D5 strings in rendered prose/data.
- **Playwright Browser QA (Cycle 2, SwiftShader CPU software WebGL — zero local GPU/Colab used):**
  - Console errors: **0**
  - Failed HTTP/asset requests: **0**
  - Horizontal overflow (`1440`, `768`, `390`): **0 pages**
  - Broken images: **0**
  - Global Three.js avoidance: Three.js **not loaded** on homepage or FLASH article; lazy-loaded only when scrolling to VLM's 3D playground.
  - Reduced motion (`prefers-reduced-motion: reduce`): `flash_verify_playing = "false"`, `vlm_alignment_playing = "false"`.
  - JavaScript disabled: Both articles render full prose (`18,611` / `20,048` chars) + KaTeX (`31` / `25` expressions) + readable static fallbacks with `overflow: false`.
  - WebGL disabled: English 2D SVG fallback renders cleanly (`webgl_fallback: true`).
  - Existing Presentations, CV/Background, Data Expertise, `about.md`, and Publications verified intact.

---

## 10. Changed Files

- **Configuration & Layouts:** `astro.config.mjs`, `src/content.config.ts`, `src/layouts/BaseLayout.astro`, `src/layouts/ArticleLayout.astro`, `src/pages/index.astro`, `src/pages/research/index.astro`, `src/pages/research/[slug].astro`, `src/pages/writing/[slug].astro`, `src/pages/writing/index.astro`, `src/styles/global.css`, `src/styles/article.css`
- **Mavera Content & Verified Data:** `src/content/articles/mavera-flash-9b.mdx`, `src/content/articles/mavera-9b-vlm.mdx`, `src/content/research/mavera-flash-9b.yaml`, `src/content/research/mavera-9b-vlm.yaml`, `src/data/benchmarks/mavera-flash-9b.json`, `src/data/benchmarks/mavera-9b-vlm.json` (removed `bilge-9b-*` drafts & `public/visualization-data/{flash,vlm}-benchmarks.json`)
- **Mavera Visual Assets (draft-safe):** `src/assets/mavera/mavera-banner.png`, `src/assets/mavera/og-mavera-flash-9b.png`, `src/assets/mavera/og-mavera-9b-vlm.png`, `src/assets/mavera/thumb-mavera-flash-9b.svg`, `src/assets/mavera/thumb-mavera-9b-vlm.svg`, `src/assets/mavera/sample-scene-256.png`
- **Interactive Visualizations (8 components):** `src/visualizations/flash/{FlashVerify,FlashArchitecture,FlashSpeedPlayground,FlashBenchmarks}.astro` + client TS; `src/visualizations/vlm/{VisionPipeline,RepresentationAlignment,PortalNormLab,GroundingLab}.astro` + client TS; `src/visualizations/three/sceneManager.ts`
- **Preserved Prior Local Updates:** Presentations rename (`src/pages/presentations/`, `src/content/presentations/`, `public/slides/diffusion-and-flow-models/index.html`, `/talks/` redirect), Data Expertise & CV background (`src/data/profile.yaml`), `src/content/pages/about.md`.

---

## 11. Git Branch and Commit Hash

- **Branch:** `release/mavera-launch` (local only; `origin` untouched)
- **Website Implementation Commit:** `8a55e9d`
- **Backup Branch (pre-refactor):** `backup/pre-refactor-2026-12-14` (`078033d`)

---

## 12. Remaining Issues (Severity Classification)

- **P0 (Publication blockers):**
  - Model repositories (`oguzhanercan/Mavera-FLASH-9B`, `oguzhanercan/Mavera-9B-VLM` on Hugging Face & GitHub) are intentionally still **private**; flipping `draft: false` must be coordinated with making those repositories public and updating the draft publication date (`2026-12-14`) to the actual release date.
- **P1 (Material issues):**
  - None remaining on the website release candidate.
- **P2 (Minor imperfections):**
  - `bilge-blog-kit-en.zip`, `VISUALIZATIONS.md`, and `REFERENCES.bib` were absent from disk; references were cross-checked directly against the audited essays and live arXiv records instead.
  - `rss.xml` still specifies `<language>tr-tr</language>`; once English Mavera essays are published, consider updating RSS language metadata to `en-us` or omitting a single-language constraint.
- **P3 (Future improvements):**
  - Add downloadable BibTeX citation blocks to `mavera-flash-9b.mdx` and `mavera-9b-vlm.mdx` once final release dates and repository commit tags are frozen.
  - Add interactive point-click tooltips in `RepresentationAlignment` showing 3D coordinate readouts per synthetic point.

---

## 13. Exact Coordinated Publication Steps

Do **not** run these until you are ready to make the Hugging Face and GitHub model repositories public:

1. **Review locally first:** Open `http://127.0.0.1:4321/` (`astro dev` shows drafts automatically) and inspect:
   - `/` (Homepage Selected Research + Writing)
   - `/research/mavera-flash-9b/` and `/writing/mavera-flash-9b/`
   - `/research/mavera-9b-vlm/` and `/writing/mavera-9b-vlm/`
2. **Make model repositories public** (HF + GitHub for `Mavera-FLASH-9B` and `Mavera-9B-VLM`) and add the final article URLs from Section 2 to their READMEs and model cards.
3. **Flip draft flags and set final release date** in all 4 files:
   - `src/content/articles/mavera-flash-9b.mdx` (`draft: false`, update `date`)
   - `src/content/articles/mavera-9b-vlm.mdx` (`draft: false`, update `date`)
   - `src/content/research/mavera-flash-9b.yaml` (`draft: false`, update `date`)
   - `src/content/research/mavera-9b-vlm.yaml` (`draft: false`, update `date`)
4. **Verify production build locally:**
   ```bash
   cd /home/oguzhan/Desktop/HobbyProjects/oguzhanercan.github.io
   npm run check && npm run build
   ```
   Confirm `dist/mavera/` now contains the 6 referenced Mavera assets and `dist/sitemap-0.xml` + `dist/rss.xml` list both articles.
5. **Merge and deploy to GitHub Pages:**
   ```bash
   git checkout main
   git merge --no-ff release/mavera-launch
   git push origin main
   ```
   Verify the GitHub Actions Pages workflow completes and inspect `https://oguzhanercan.github.io/writing/mavera-flash-9b/` and `https://oguzhanercan.github.io/writing/mavera-9b-vlm/` live.
