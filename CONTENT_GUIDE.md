# Content & Publishing Guide

This guide explains how to update every part of **oguzhanercan.github.io** without editing frontend layout or routing code.

---

## 1. Editing Biography, Links, and Background

Edit [`src/data/profile.yaml`](./src/data/profile.yaml):

- `shortBio`: shown on the homepage under your name.
- `research_interests`: shown in the homepage right column and About page.
- `data_expertise`: shown directly under Research Interests on the homepage and About page.
- `links`: GitHub, Google Scholar, Hugging Face, LinkedIn, X, email, and optional `cv`.
- `background`: chronological roles and education displayed on the homepage and About page.

To edit the full About page narrative, edit [`src/content/pages/about.md`](./src/content/pages/about.md).

---

## 2. Updating Your CV

1. Place your PDF file at `public/documents/cv.pdf`.
2. In `src/data/profile.yaml`, uncomment or set:
   ```yaml
   links:
     cv: /documents/cv.pdf
   ```
3. The **CV** link will automatically appear on the homepage and About page.

---

## 3. Adding a Research Project

Create a new YAML file in `src/content/research/<slug>.yaml`. It automatically gets a page at `/research/<slug>/` and appears in the Research archive (and Homepage if `featured: true`).

### Template (`src/content/research/my-project.yaml`)

```yaml
title: "Project Display Title"
description: >
  One or two concise sentences describing the research contribution.
summary: |
  A slightly longer technical overview displayed on the project detail page.
area: "Multimodal Learning"
status: published # published | preprint | active | in-preparation | archived
date: 2026-12-14
year: 2026
featured: true
draft: false # Set true to keep hidden from production builds
order: 10
figure: "/figures/my-diagram.svg" # Optional
figureAlt: "Accessible description of the diagram."
figureCaption: "Optional caption shown on the detail page."
articleSlug: "my-article-slug" # Optional: links to /writing/<slug>/
links:
  paper: "https://arxiv.org/abs/..."
  pdf: "https://arxiv.org/pdf/..."
  code: "https://github.com/Oguzhanercan/..."
  model: "https://huggingface.co/..."
  huggingface: "https://huggingface.co/..."
  report: "https://..."
  demo: "https://..."
collaborators:
  - "Collaborator Name"
highlights:
  - "First concise finding or contribution."
  - "Second concise finding or contribution."
attribution: "Optional license or base-model attribution notice."
licenseUrl: "https://..."
citation: |
  @article{ercan2026example,
    title={Project Display Title},
    author={Ercan, O{\u{g}}uzhan},
    year={2026}
  }
```

All fields except `title`, `description`, and `year` are optional.

---

## 4. Writing a New Scientific Article

Create an MDX file in `src/content/articles/<slug>.mdx`.

- While `draft: true`, the article is visible in `npm run dev` (and `npm run build:preview-drafts`), and **excluded** from production builds, RSS, and sitemap.
- When ready to publish, change `draft: false`. No route registration or homepage edits are needed.

### Template (`src/content/articles/ornek-makale.mdx`)

```mdx
---
title: "Makale Başlığı"
subtitle: "İsteğe bağlı alt başlık."
description: "Arşiv ve sosyal paylaşım önizlemesi için kısa açıklama."
date: 2026-12-14
updated: 2026-12-15
lang: tr # tr | en
category: essay # essay | technical-note | experiment-report | research-post
tags:
  - representation-learning
  - multimodal-learning
draft: true
projectSlug: "my-project" # Optional link back to /research/my-project/
attribution: "İsteğe bağlı atıf / lisans metni."
licenseUrl: "https://..."
bibtex: |
  @misc{ercan2026ornek,
    title={Makale Başlığı},
    author={Ercan, O{\u{g}}uzhan},
    year={2026},
    url={https://oguzhanercan.github.io/writing/ornek-makale/}
  }
---

import Figure from '@/components/scientific/Figure.astro';
import Note from '@/components/scientific/Note.astro';

## Giriş

Türkçe metniniz ve satır içi denklem $p_\theta(x_t \mid x_{<t})$ burada yer alır.

$$
\mathcal{L}(\theta) = -\sum_{t=1}^{T} \log p_\theta(x_t \mid x_{<t})
$$

<Figure
  src="/figures/example.svg"
  alt="Şeklin erişilebilir açıklaması"
  number="1"
  caption="Görsel temsil uzayının şematik gösterimi."
/>
```

---

## 5. Writing LaTeX Math

Equations are rendered at build time with **KaTeX** (`output: 'htmlAndMathml'`), so readers get crisp math with zero client-side JavaScript and accessible MathML.

- **Inline math**: `$p(x \mid z)$`
- **Display math**:
  ```latex
  $$
  \mathcal{L}(\theta) = -\sum_{t=1}^{T} \log p_\theta(x_t \mid x_{<t})
  $$
  ```
- **Aligned derivations & matrices**:
  ```latex
  $$
  \begin{aligned}
  z_v &= f_{\text{vision}}(I) \\
  h_v &= W_p z_v + b
  \end{aligned}
  $$
  ```
- **Built-in macros**: `\R`, `\E`, `\P`, `\N`, `\L`, `\argmin`, `\argmax`.

---

## 6. Embedding Figures & Scientific Components

Import only the components you need from `@/components/scientific/`:

| Component | Purpose |
| --- | --- |
| `Figure` | Numbered figure inside the 720px reading column (`src`, `alt`, `number`, `caption`, `credit`) |
| `WideFigure` | Wide breakout figure (`980px`) for multi-panel plots and diagrams |
| `Aside` | Margin / inset editorial note (`label`) |
| `Note` | Callout box (`type`: `note`, `math`, `theorem`, `warning`, `attribution`; `title`) |
| `Experiment` | Expandable technical detail / hyperparameter block (works without JS) |
| `CodeBlock` | Titled code block wrapper with copy button |
| `Citation` + `References` | Inline citation `[1]` linked to numbered bibliography |
| `BenchmarkTable` | Responsive scientific table with tabular numerals and row highlighting (`_highlight: true`) |
| `InteractiveChart` | Interactive SVG chart from inline `series` or local `dataUrl` JSON/CSV |
| `ModelOutput` | Structured prompt / model response showcase |
| `ImageComparison` | Before/after image slider (`beforeSrc`, `afterSrc`, `beforeLabel`, `afterLabel`) |
| `VideoEmbed` | Prerecorded MP4/WebM animation player with poster & caption |

Place static figures in `public/figures/` and reference them as `/figures/filename.svg`.

---

## 7. Interactive Visualizations (Three.js, Canvas 2D, SVG)

### Embedding an Existing Visualization in MDX

```mdx
import EmbeddingSpace from '@/visualizations/EmbeddingSpace.astro';
import SpeculativeDecoding from '@/visualizations/SpeculativeDecoding.astro';
import VisionPatchProjection from '@/visualizations/VisionPatchProjection.astro';

<EmbeddingSpace dimensions={3} interactive={true} figureNumber="1" />

<SpeculativeDecoding draftLength={4} acceptanceRate={0.75} figureNumber="2" />

<VisionPatchProjection gridSize={4} figureNumber="3" />
```

### Supplying Experimental Data (JSON or CSV)

1. Save your dataset under `public/visualization-data/my-experiment.json` (or `.csv`).
2. Pass `dataUrl="/visualization-data/my-experiment.json"` to `InteractiveChart`, `EmbeddingSpace`, or your own visualization component.
3. Client modules load datasets lazily via `loadVisualizationData(url)` from `@/visualizations/core/dataLoader`.

### Adding a New Three.js Visualization

1. Create a client script in `src/visualizations/experiments/mySceneClient.ts` using:
   - `observeLazyMount` from `@/visualizations/core/runtime` (lazy-loads only when scrolled into view, pauses offscreen, disposes on removal).
   - `createThreeScene` from `@/visualizations/three/sceneManager` (dynamically imports `three` + `OrbitControls`, caps DPR, handles resizing & WebGL fallback, disposes GPU resources).
2. Wrap it in an Astro component `src/visualizations/experiments/MyScene.astro` using `<VisualizationFrame>` from `@/visualizations/core/VisualizationFrame.astro`.
3. Optionally export a convenience wrapper at `src/visualizations/MyScene.astro`.
4. Import and embed it directly in any `.mdx` article — **no global layout or route edits required**.

### Static Fallback Images & Prerecorded Animations

- Pass `fallbackImage="/figures/my-fallback.svg"` and `fallbackAlt="..."` to `<VisualizationFrame>` so readers without JS or WebGL still see a clear figure.
- For prerecorded Manim/Blender/Python renders, save MP4/WebM files in `public/animations/` and embed with `<VideoEmbed mp4="/animations/demo.mp4" webm="/animations/demo.webm" poster="/figures/demo-poster.png" caption="..." />`.

---

## 8. Adding a Presentation

1. Place your PDF (or HTML slide deck) inside `public/slides/` (e.g., `public/slides/my-talk.pdf`).
2. Create `src/content/presentations/my-talk.yaml`:

```yaml
title: "Presentation Title"
subtitle: "Optional subtitle."
date: 2026-12-14
event: "Workshop / Seminar Name"
description: "Short overview of the talk."
topics:
  - "Topic 1"
  - "Topic 2"
format: pdf # pdf | html | pptx | external
file: "/slides/my-talk.pdf"
downloadFile: "/slides/my-talk.pdf"
downloadLabel: "Download PDF Slides"
videoUrl: "https://..." # Optional
articleSlug: "related-article" # Optional
slideCount: 45 # Optional
featured: true
draft: false
```

PDF and HTML presentations automatically render an embedded viewer on `/presentations/<slug>/` alongside a direct download link.

---

## 9. Adding a Publication

Append an entry to [`src/content/publications/publications.yaml`](./src/content/publications/publications.yaml):

```yaml
  - id: ercan2027example
    title: "Paper Title"
    authors:
      - "Oğuzhan Ercan"
    venue: "Venue / arXiv preprint"
    year: 2027
    date: "2027-01-15"
    arxiv: "2701.00000"
    paperUrl: "https://arxiv.org/abs/2701.00000"
    pdfUrl: "https://arxiv.org/pdf/2701.00000"
    codeUrl: "https://github.com/Oguzhanercan/..."
    projectUrl: "/research/..."
    featured: true
    abstract: >
      Concise paper abstract.
    bibtex: |
      @article{ercan2027example,
        title={Paper Title},
        author={Ercan, O{\u{g}}uzhan},
        year={2027}
      }
```

---

## 10. Local Preview, Testing, and Publishing

```bash
# Preview locally (drafts and dev visualizations visible)
npm run dev

# Validate TypeScript & all YAML/MDX schemas before pushing
npm run check

# Verify production build (drafts excluded)
npm run build
npm run preview
```

To publish changes:

```bash
git add .
git commit -m "Publish <article or update>"
git push origin main
```

GitHub Actions automatically builds and deploys the updated site to `https://oguzhanercan.github.io/`.
