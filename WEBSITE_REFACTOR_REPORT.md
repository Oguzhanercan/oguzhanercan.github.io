# Website Refactor Report — oguzhanercan.github.io

Date: 2026-12-14  
Repository: `https://github.com/Oguzhanercan/oguzhanercan.github.io`  
Public URL: `https://oguzhanercan.github.io/`

---

## 1. Original Repository Findings

Before modifying any files, the existing repository and live deployment were audited:

- **Default branch**: `main` (HEAD `078033d`, committed 2025-01-05).
- **Existing files**:
  - `index.html` (21 MB) — a single-file `pdf2htmlEX`-converted 72-slide presentation titled *"Diffusion and Flow Models: Control, Optimization, Quality Enhancement and more…"* by Oğuzhan Ercan (`x.com/oguzhannercan`), originally uploaded May 2024 and updated through January 5, 2025.
  - `README.md` (`# oguzhanercan.github.io — Slides about Diffusion Models Research`).
- **Git history**: 17 commits dating back to 2022-12-15 (earlier versions of `notes.html` / `index_transformers_old.html` and iterative updates to `Diffusion-Models.html` / `index.html`). All history was preserved without force-pushing.
- **Original GitHub Pages configuration**: Legacy branch deployment (`build_type: legacy`, `main` branch `/` root).
- **CV / Images / Blog posts**: None existed in the repository. No fake CV or fabricated content was invented; optional CV wiring is documented in `src/data/profile.yaml` and `CONTENT_GUIDE.md`.
- **Backup branch created**: `backup/pre-refactor-2026-12-14` at original commit `078033d`.

---

## 2. Design Decisions

The site implements an understated Swiss-editorial and slightly brutalist independent research aesthetic:

- **Palette**: Warm archival paper background (`#F2F1ED`), near-black editorial ink (`#161614`), muted slate-ink secondary text (`#4E4C46` / `#6E6B64`), hairline rules (`#D2CEC4`), and a single restrained deep oxblood burgundy accent (`#8B1E24`). Multi-series scientific visualizations use muted slate-cobalt (`#1D4E68`) and sage (`#2D5E4A`) strictly for data clarity.
- **Typography** (all self-hosted via `@fontsource` with full Turkish `latin-ext` glyph support for `ğ, Ğ, ş, Ş, ı, İ, ö, Ö, ü, Ü, ç, Ç`):
  - Display & Name: `Space Grotesk Variable`
  - Long-form Scientific Reading: `Source Serif 4 Variable` (720px reading column, `1.78` line height)
  - UI & Metadata: `Inter Variable`
  - Technical Labels, Dates & Code: `IBM Plex Mono`
- **Composition**: Asymmetric two-column index lists (`124px` monospace date column + content column), thin horizontal separators, zero cards, zero marketing hero, zero decorative animations, zero WebGL on the homepage.
- **JavaScript-free baseline**: Homepage, Research, Talks, Publications, About, and ordinary scientific articles (including KaTeX math and BibTeX disclosures) work completely without JavaScript.

---

## 3. Technology Choices

- **Framework**: Astro 5 (`astro@^5.17.1`), TypeScript strict mode, MDX (`@astrojs/mdx`), Astro Content Collections with Zod schema validation (`src/content.config.ts`).
- **Mathematical Notation**: Build-time `remark-math` + `rehype-katex` (`output: 'htmlAndMathml'`) with accessible MathML and custom macros (`\R`, `\E`, `\P`, `\N`, `\L`, `\argmin`, `\argmax`).
- **Code Highlighting**: Build-time Shiki (`github-light`) with progressive copy buttons.
- **Interactive Scientific Visualizations**: Reusable `<VisualizationFrame>`, `IntersectionObserver` lazy mounting and offscreen pausing (`runtime.ts`), local JSON/CSV loader (`dataLoader.ts`), and dynamic-import Three.js lifecycle manager (`sceneManager.ts` — `three.module` is never loaded on pages that do not use 3D scenes).
- **SEO & Feeds**: `@astrojs/sitemap`, `@astrojs/rss`, Open Graph & Twitter metadata, canonical URLs, semantic HTML5, custom `404.html`, legacy `/diffusion-models/` pointer page.
- **CI/CD**: GitHub Actions workflow (`.github/workflows/deploy.yml`) deploying static `./dist` to GitHub Pages.

---

## 4. Existing Content Migration & Presentation Preservation

- **Preserved presentation**: The original 21 MB `index.html` slide deck was moved via `git mv` to `public/presentations/diffusion-and-flow-models/index.html` and registered in `src/content/talks/diffusion-and-flow-models.yaml`.
  - Accessible at `/talks/diffusion-and-flow-models/` with an embedded interactive slide viewer, `Open Fullscreen`, and direct `Download self-contained HTML slides (21 MB)` link.
  - Featured on both the Homepage (`TALKS & PRESENTATIONS`) and `/talks/`.
  - Legacy pointer route added at `/diffusion-models/`.
- **Verified profile & external links**: Populated strictly from verified public sources (GitHub API, arXiv API, Hugging Face API, Google Scholar, slide deck header):
  - GitHub (`https://github.com/Oguzhanercan`), Google Scholar (`fwhjZlYAAAAJ`), Hugging Face (`oguzhanercan`), LinkedIn (`oguzhanercancs`), X (`@oguzhannercan`).
  - Background: Akbank, TÜBİTAK BİLGEM, Syntonym, Yıldız Technical University (2018–2023).
- **Verified publication**: *Phase Marginalization for Patch-Grid Instability in Vision Transformers* (Oğuzhan Ercan, June 2026, `arXiv:2606.08132 [cs.CV, cs.LG]`), included in `src/content/publications/publications.yaml` and `src/content/research/phase-marginalization.yaml` with a custom editorial SVG diagram (`public/figures/phase-marginalization-diagram.svg`).
- **Verified open-source projects**: *Generative Vision Modeling* and *Vision Transformers & Low-Precision FP8 Training*.

---

## 5. Bilge Licensing, Attribution & Naming Compliance Finding

Before publishing model-related pages, the official **TÜBİTAK Bilge Community License Agreement v1.0** and **Trademark and Naming Policy** (`https://bilge.gov.tr/license`) were verified directly:

- **Mandatory attribution**: Any derived model or project must display `Built with Bilge — https://bilge.gov.tr/license` (or Turkish `Bilge ile geliştirilmiştir — https://bilge.gov.tr/license`) plus a non-endorsement notice.
- **Naming policy conflict**: Under Part I, Section 1 (`NAMING`) and Section 2 of the Trademark and Naming Policy:
  > The name “Bilge”, the prefix “Bilge-”, and the official Bilge version-naming scheme, including variant suffixes such as `-Base`, `-Instruct`, `-Chat`, `-Coder`, `-VL`, and `-Embedding`, and parameter-size indicators such as `-1B`, `-9B`, `-27B` are reserved to TÜBİTAK BİLGEM.
  > Third-party derived models must begin with your own distinctive name or organization name, with “Bilge” appearing only in a secondary position (permitted examples: `XYZ-Bilge-9B-Vision`; not permitted examples: `Bilge-9B-VL`, `Bilge-Vision`).
- **Action taken**:
  - The requested display names **`Bilge 9B VLM`** and **`Bilge 9B FLASH`** were **preserved in draft content (`draft: true`)** rather than silently renamed or published noncompliantly.
  - Both draft project files and draft Turkish articles include the mandatory attribution notice (`Built with Bilge` / `Bilge ile geliştirilmiştir` + `https://bilge.gov.tr/license`) and a visible draft compliance warning.
  - Neither draft is included in the public production build, sitemap, or RSS feed.
  - `Bilge 9B LOOP` is not referenced or announced anywhere on the website.

### Exact Paths to VLM and FLASH Draft Files

- Research project records (YAML):
  - `src/content/research/bilge-9b-vlm.yaml` (`draft: true`)
  - `src/content/research/bilge-9b-flash.yaml` (`draft: true`)
- Draft Turkish MDX articles:
  - `src/content/articles/bilge-9b-vlm.mdx` (`draft: true`, *"Bir dil modeline görmeyi nasıl öğretebiliriz?"*)
  - `src/content/articles/bilge-9b-flash.mdx` (`draft: true`, *"Bir dil modeli neden her seferinde yalnızca bir token üretir?"*)
- Development-only scientific validation article (excluded from production):
  - `src/content/articles/bilimsel-yazi-ornegi.mdx` (`draft: true`, `devOnly: true`)

---

## 6. Quality Assurance & Refinement Results

### Functional Verification

- `npm run check` (`astro check && tsc --noEmit`): **0 errors, 0 warnings, 0 hints** across 46 files.
- Production build (`npm run build`): **12 public pages** built cleanly in ~2.0s; verified **zero leaks** of `bilge-9b-vlm`, `bilge-9b-flash`, or `bilimsel-yazi-ornegi` in `dist/`, `sitemap-0.xml`, or `rss.xml`.
- Draft-preview build (`npm run build:preview-drafts`): **17 pages** built cleanly including all 3 interactive visualizations (`EmbeddingSpace` Three.js WebGL, `SpeculativeDecoding`, `VisionPatchProjection`), `InteractiveChart` CSV loading, `ImageComparison`, KaTeX equations (`14` expressions with accessible MathML), footnotes, citations, and Shiki code blocks.
- Automated Playwright checks across **54 page-viewports** (1440×1000 desktop, 1280×800 laptop, 768×1024 tablet, 390×844 mobile):
  - Console errors: **0**
  - Uncaught page errors: **0**
  - Broken internal links: **0**
  - Horizontal overflow: **0** (fixed after Cycle 1)
  - Three.js network requests: **0** on all ordinary pages; loaded lazily **only** on `/writing/bilimsel-yazi-ornegi/`
  - JavaScript-disabled check: Homepage, Research, Talks, Writing, and Turkish KaTeX article all render cleanly without JS.

### Visual QA Refinement Cycles

- **Cycle 1** identified 5 concrete issues via screenshot inspection and DOM measurement:
  1. Overlapping header & right-edge label clipping in `phase-marginalization-diagram.svg`.
  2. Slight text overflow inside box #2 (`z_i = W_p · p_i + e_i`) of the Canvas 2D `VisionPatchProjection` diagram.
  3. Horizontal overflow (`13px` at 768px tablet, `20px` at 390px mobile) on the math showcase article caused by unclipped KaTeX `.katex-mathml` `<mtable>` elements and breakout width calculations.
  4. Mobile navigation wrapping `About` onto an orphan second line at `390px`.
  5. Slight right-edge clipping of the 72-slide `pdf2htmlEX` presentation inside the desktop `<iframe>`.
- **Cycle 2** verified all 5 fixes visually and programmatically across all 4 viewports on both the draft-preview and production builds, achieving **0 overflow**, clean single-row mobile navigation, crisp non-overlapping SVG & Canvas diagrams, and full-width desktop slide framing.

---

## 7. Content Editing Instructions

Full copy-paste templates and workflows (biography, CV, research projects, Turkish MDX articles, LaTeX, figures, Three.js visualizations, JSON/CSV datasets, presentations, publications, local preview, and publishing) are documented in [`CONTENT_GUIDE.md`](./CONTENT_GUIDE.md).

---

## 8. Remaining Limitations & Next Steps for Launch

1. **Bilge naming compliance**: Before setting `draft: false` on `bilge-9b-vlm` or `bilge-9b-flash`, confirm either official TÜBİTAK BİLGEM authorization or rename to a compliant third-party name (putting your own distinctive name before `Bilge`), and fill in verified architecture details, benchmarks, and model/code links.
2. **CV PDF**: No CV PDF existed in the original repo. Drop `cv.pdf` into `public/documents/cv.pdf` and uncomment `cv: /documents/cv.pdf` in `src/data/profile.yaml` whenever ready.
3. **Writing archive**: Currently shows a quiet editorial notice until your first article switches from `draft: true` to `draft: false`.
4. **Slide deck size**: The preserved original `pdf2htmlEX` HTML slide deck is 21 MB (identical to the original `index.html`); it is served lazily only when visiting `/talks/diffusion-and-flow-models/` or downloading it, so the rest of the site stays lightweight.

---

## 9. Git & Deployment Status

- **Backup branch**: `backup/pre-refactor-2026-12-14` (pushed to `origin`, points to pre-refactor `078033d`).
- **Working branch**: `refactor/astro-research-site` (pushed to `origin`, merged cleanly into `main` preserving full Git history; no force-push).
- **Production branch**: `main`.
- **GitHub Pages**: Configured to deploy via GitHub Actions (`.github/workflows/deploy.yml`).
- **Live verification**: Completed after deployment (see deployment verification record in final summary).
