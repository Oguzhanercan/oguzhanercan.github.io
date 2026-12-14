import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getCollection } from 'astro:content';
import { getSiteConfig } from '@/lib/data';

export async function GET(context: APIContext) {
  const site = getSiteConfig();
  // RSS always publishes ONLY finalized non-draft, non-devOnly articles
  const articles = (await getCollection('articles'))
    .filter((entry) => !entry.data.draft && !entry.data.devOnly)
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());

  return rss({
    title: `${site.title} — Research & Writing`,
    description: site.description,
    site: context.site ?? site.url,
    items: articles.map((article) => ({
      title: article.data.title,
      pubDate: article.data.date,
      description: article.data.description ?? article.data.subtitle ?? '',
      link: `/writing/${article.id}/`,
      categories: article.data.tags,
    })),
    customData: '<language>en-us</language>',
  });
}
