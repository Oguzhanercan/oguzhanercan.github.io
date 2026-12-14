# oguzhanercan.github.io

Personal research website and scientific publishing platform of **Oğuzhan Ercan** — built with Astro, TypeScript, MDX, KaTeX, and static GitHub Pages deployment.

Live site: **https://oguzhanercan.github.io/**

## Key Features

- **Swiss-editorial typography** on warm archival paper (`#F2F1ED`) with self-hosted Turkish-ready fonts (`Space Grotesk`, `Source Serif 4`, `Inter`, `IBM Plex Mono`).
- **Content-first architecture** — edit biography, research projects, articles, presentations, and publications via YAML and MDX files without touching frontend code. See [`CONTENT_GUIDE.md`](./CONTENT_GUIDE.md).
- **Scientific MDX publishing** — build-time KaTeX math with accessible MathML, numbered figures, wide breakouts, footnotes, citations, references, BibTeX blocks, syntax-highlighted copyable code, and comparison tools.
- **Interactive visualization framework** — lazy-loaded Three.js / WebGL, Canvas 2D, SVG, and local JSON/CSV data support, with zero JavaScript shipped on ordinary pages.
- **Preserved presentation archive** — retains the original 72-slide *Diffusion and Flow Models* presentation with an embedded viewer and direct download.

## Local Development

```bash
# Install dependencies (Node 22+)
npm install

# Run local dev server (includes draft articles & projects for preview)
npm run dev

# Type-check & validate all content collection schemas
npm run check

# Build production static site (strictly excludes draft & devOnly entries)
npm run build

# Build with drafts included for local preview / QA
npm run build:preview-drafts

# Preview built output locally
npm run preview
```

## Repository Layout

```text
src/
  content/
    articles/          # MDX research essays (draft: true excluded from production)
    research/          # YAML research project records
    talks/             # YAML presentations & seminar metadata
    publications/      # Structured publications.yaml
    pages/             # Editable markdown pages (about.md)
  data/
    profile.yaml       # Name, bio, research interests, links, background
    site-config.yaml   # Site title, navigation, metadata
  components/
    scientific/        # Reusable MDX scientific components
  visualizations/
    core/              # VisualizationFrame, lazy runtime, JSON/CSV loader
    three/             # Reusable Three.js scene lifecycle manager
    experiments/       # Interactive scientific visualization modules
  layouts/             # BaseLayout & ArticleLayout
  pages/               # Astro static routes + RSS + 404
  styles/              # Design tokens, global editorial CSS, article typography
public/
  presentations/       # Preserved HTML / PDF slide decks
  figures/             # Static SVG / PNG / WebP figures
  documents/           # CV PDF and downloadable documents
  visualization-data/  # Local JSON / CSV datasets for interactive charts & 3D scenes
  animations/          # Prerecorded MP4 / WebM scientific animations
```

## Deployment

Pushes to `main` trigger [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml), which runs `npm ci`, `npm run check`, `npm run build`, and deploys `./dist` to GitHub Pages.
