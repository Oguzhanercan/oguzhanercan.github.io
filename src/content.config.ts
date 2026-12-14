import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const articles = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/articles' }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string().optional(),
    description: z.string().optional(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    lang: z.enum(['tr', 'en']).default('tr'),
    category: z
      .enum(['essay', 'technical-note', 'experiment-report', 'research-post'])
      .default('essay'),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
    devOnly: z.boolean().default(false),
    featured: z.boolean().default(false),
    math: z.boolean().default(true),
    projectSlug: z.string().optional(),
    showMaveraBanner: z.boolean().default(false),
    ogImage: z.string().optional(),
    ogImageAlt: z.string().optional(),
    repoLinks: z
      .object({
        huggingface: z.string().url().optional(),
        github: z.string().url().optional(),
      })
      .optional(),
    upstreamModelUrl: z.string().url().optional(),
    attribution: z.string().optional(),
    licenseUrl: z.string().url().optional(),
    citationKey: z.string().optional(),
    bibtex: z.string().optional(),
  }),
});

const research = defineCollection({
  loader: glob({ pattern: '**/*.{yaml,yml,json}', base: './src/content/research' }),
  schema: z.object({
    title: z.string(),
    shortTitle: z.string().optional(),
    description: z.string(),
    summary: z.string().optional(),
    area: z.string().optional(),
    status: z
      .enum([
        'published',
        'preprint',
        'active',
        'in-preparation',
        'archived',
        'research-release',
        'research-preview',
      ])
      .default('published'),
    statusLabel: z.string().optional(),
    date: z.coerce.date().optional(),
    year: z.number().int(),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
    order: z.number().int().default(100),
    showMaveraBanner: z.boolean().default(false),
    ogImage: z.string().optional(),
    ogImageAlt: z.string().optional(),
    figure: z.string().optional(),
    figureAlt: z.string().optional(),
    figureCaption: z.string().optional(),
    articleSlug: z.string().optional(),
    links: z
      .object({
        paper: z.string().optional(),
        pdf: z.string().optional(),
        code: z.string().optional(),
        github: z.string().optional(),
        model: z.string().optional(),
        huggingface: z.string().optional(),
        report: z.string().optional(),
        demo: z.string().optional(),
      })
      .optional(),
    collaborators: z.array(z.string()).optional(),
    highlights: z.array(z.string()).optional(),
    upstreamModelUrl: z.string().url().optional(),
    attribution: z.string().optional(),
    attributionTr: z.string().optional(),
    licenseUrl: z.string().url().optional(),
    complianceNote: z.string().optional(),
    citation: z.string().optional(),
  }),
});

const presentations = defineCollection({
  loader: glob({ pattern: '**/*.{yaml,yml,json}', base: './src/content/presentations' }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string().optional(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    event: z.string().optional(),
    context: z.string().optional(),
    location: z.string().optional(),
    description: z.string(),
    topics: z.array(z.string()).default([]),
    prerequisites: z.array(z.string()).optional(),
    format: z.enum(['html', 'pdf', 'pptx', 'external']).default('pdf'),
    file: z.string().optional(),
    downloadFile: z.string().optional(),
    downloadLabel: z.string().optional(),
    externalUrl: z.string().url().optional(),
    videoUrl: z.string().url().optional(),
    articleSlug: z.string().optional(),
    slideCount: z.number().int().optional(),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    updated: z.coerce.date().optional(),
  }),
});

export const collections = {
  articles,
  research,
  presentations,
  pages,
};
