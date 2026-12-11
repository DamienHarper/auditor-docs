// Every page of the latest version of every package, for agents that want everything at once.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { llmsIntro, markdownTwin, orderedPages, PACKAGES } from '../lib/markdown';

export const GET: APIRoute = async () => {
  const entries = await getCollection('docs');
  const parts = PACKAGES.flatMap((p) => orderedPages(entries, p, p.versions.find((v) => v.latest)!).map(markdownTwin));
  return new Response(`# auditor\n\n> ${llmsIntro}\n\n${parts.join('\n\n')}`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
