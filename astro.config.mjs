import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

export default defineConfig({
  site: 'https://oguzhanercan.github.io',
  trailingSlash: 'ignore',
  integrations: [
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
