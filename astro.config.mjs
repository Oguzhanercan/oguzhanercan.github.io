import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

const MAVERA_ASSET_DIR = path.resolve(process.cwd(), 'src/assets/mavera');
const MIME_TYPES = {
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
};

function collectHtmlFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectHtmlFiles(full, out);
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

/**
 * Draft-safe asset publisher for Mavera branding, thumbnails, and OG images.
 * Serves /mavera/* in local dev and copies only referenced files into dist/mavera/
 * on build, so production builds with draft: true emit zero Mavera assets.
 */
function draftSafeMaveraAssets() {
  return {
    name: 'draft-safe-mavera-assets',
    hooks: {
      'astro:server:setup'({ server }) {
        server.middlewares.use((req, res, next) => {
          const rawUrl = (req.url || '').split('?')[0];
          if (!rawUrl.startsWith('/mavera/')) return next();
          const filename = path.basename(rawUrl);
          const filePath = path.join(MAVERA_ASSET_DIR, filename);
          if (!filePath.startsWith(MAVERA_ASSET_DIR) || !fs.existsSync(filePath)) {
            return next();
          }
          const ext = path.extname(filename).toLowerCase();
          res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
          fs.createReadStream(filePath).pipe(res);
        });
      },
      'astro:build:done'({ dir }) {
        const outDir = fileURLToPath(dir);
        const htmlFiles = collectHtmlFiles(outDir);

        // 1. Copy only /mavera/* assets referenced by rendered HTML pages
        if (fs.existsSync(MAVERA_ASSET_DIR)) {
          const referenced = new Set();
          const pattern = /\/mavera\/([A-Za-z0-9._-]+)/g;
          for (const htmlFile of htmlFiles) {
            const text = fs.readFileSync(htmlFile, 'utf-8');
            for (const match of text.matchAll(pattern)) {
              referenced.add(match[1]);
            }
          }
          if (referenced.size > 0) {
            const destDir = path.join(outDir, 'mavera');
            fs.mkdirSync(destDir, { recursive: true });
            for (const name of referenced) {
              const src = path.join(MAVERA_ASSET_DIR, name);
              if (fs.existsSync(src)) {
                fs.copyFileSync(src, path.join(destDir, name));
              }
            }
          }
        }

        // 2. Prune unreferenced _astro/*.js chunks (e.g., scripts from excluded draft MDX articles)
        const astroDir = path.join(outDir, '_astro');
        if (fs.existsSync(astroDir)) {
          const keep = new Set();
          const queue = [];
          const htmlJsPattern = /\/_astro\/([A-Za-z0-9._-]+\.js)/g;
          for (const htmlFile of htmlFiles) {
            const text = fs.readFileSync(htmlFile, 'utf-8');
            for (const match of text.matchAll(htmlJsPattern)) {
              if (!keep.has(match[1])) {
                keep.add(match[1]);
                queue.push(match[1]);
              }
            }
          }
          const jsImportPattern = /["']\.\/([A-Za-z0-9._-]+\.js)["']/g;
          while (queue.length > 0) {
            const curr = queue.pop();
            const full = path.join(astroDir, curr);
            if (!fs.existsSync(full)) continue;
            const code = fs.readFileSync(full, 'utf-8');
            for (const match of code.matchAll(jsImportPattern)) {
              if (!keep.has(match[1])) {
                keep.add(match[1]);
                queue.push(match[1]);
              }
            }
          }
          for (const entry of fs.readdirSync(astroDir)) {
            if (entry.endsWith('.js') && !keep.has(entry)) {
              fs.unlinkSync(path.join(astroDir, entry));
            }
          }
        }
      },
    },
  };
}

export default defineConfig({
  site: 'https://oguzhanercan.github.io',
  trailingSlash: 'ignore',
  integrations: [
    draftSafeMaveraAssets(),
    mdx({
      remarkPlugins: [remarkMath],
      rehypePlugins: [
        [
          rehypeKatex,
          {
            output: 'htmlAndMathml',
            strict: false,
            trust: false,
            macros: {
              '\\R': '\\mathbb{R}',
              '\\E': '\\mathbb{E}',
              '\\P': '\\mathbb{P}',
              '\\N': '\\mathcal{N}',
              '\\L': '\\mathcal{L}',
              '\\argmin': '\\operatorname*{arg\\,min}',
              '\\argmax': '\\operatorname*{arg\\,max}',
            },
          },
        ],
      ],
    }),
    sitemap({
      filter: (page) => !page.includes('/404'),
    }),
  ],
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [
      [
        rehypeKatex,
        {
          output: 'htmlAndMathml',
          strict: false,
        },
      ],
    ],
    shikiConfig: {
      theme: 'github-light',
      wrap: false,
    },
  },
  vite: {
    build: {
      chunkSizeWarningLimit: 700,
    },
  },
});
