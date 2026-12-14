import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

export interface ProfileLinks {
  github?: string;
  scholar?: string;
  huggingface?: string;
  linkedin?: string;
  x?: string;
  email?: string;
  cv?: string;
}

export interface BackgroundEntry {
  period: string;
  role: string;
  organization: string;
  location?: string;
  note?: string;
}

export interface ProfileData {
  name: string;
  displayName: string;
  headline: string;
  location: string;
  bio: string;
  shortBio: string;
  research_interests: string[];
  data_expertise?: string[];
  links: ProfileLinks;
  background: BackgroundEntry[];
}

export interface SiteConfig {
  title: string;
  description: string;
  url: string;
  author: string;
  defaultLang: string;
  nav: Array<{ label: string; href: string }>;
  footerNote: string;
}

export interface Publication {
  id: string;
  title: string;
  authors: string[];
  venue: string;
  year: number;
  date: string;
  arxiv?: string;
  paperUrl?: string;
  pdfUrl?: string;
  codeUrl?: string;
  projectUrl?: string;
  abstract?: string;
  bibtex?: string;
  featured?: boolean;
}

const ROOT = process.cwd();

function loadYaml<T>(relativePath: string): T {
  const fullPath = path.join(ROOT, relativePath);
  const raw = fs.readFileSync(fullPath, 'utf-8');
  return yaml.load(raw) as T;
}

export function getProfile(): ProfileData {
  return loadYaml<ProfileData>('src/data/profile.yaml');
}

export function getSiteConfig(): SiteConfig {
  return loadYaml<SiteConfig>('src/data/site-config.yaml');
}

export function getPublications(): Publication[] {
  const doc = loadYaml<{ publications: Publication[] }>(
    'src/content/publications/publications.yaml'
  );
  return (doc?.publications ?? []).sort((a, b) => b.year - a.year || b.date.localeCompare(a.date));
}

export function includeDrafts(): boolean {
  return import.meta.env.DEV || process.env.INCLUDE_DRAFTS === 'true';
}

export function isVisibleEntry(data: { draft?: boolean; devOnly?: boolean }): boolean {
  if (includeDrafts()) return true;
  return !data.draft && !data.devOnly;
}

export function estimateReadingTime(body: string | undefined, lang: 'tr' | 'en' = 'tr'): string {
  if (!body) return lang === 'tr' ? '1 dk okuma' : '1 min read';
  const cleaned = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' equation ')
    .replace(/\$[^$\n]+\$/g, ' eq ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/import\s+.*$/gm, ' ');
  const words = cleaned.trim().split(/\s+/).filter(Boolean).length;
  const wpm = lang === 'tr' ? 185 : 210;
  const minutes = Math.max(1, Math.round(words / wpm));
  return lang === 'tr' ? `${minutes} dk okuma` : `${minutes} min read`;
}

export function formatDate(date: Date, lang: 'tr' | 'en' = 'en'): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  if (lang === 'tr') {
    const monthsTr = [
      'Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz',
      'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara',
    ];
    return `${Number(d)} ${monthsTr[date.getUTCMonth()]} ${y}`;
  }
  return `${y}-${m}-${d}`;
}

export function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
