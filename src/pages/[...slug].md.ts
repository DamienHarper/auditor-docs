// Markdown twin of every docs page, at the URL of the page followed by ".md" (https://llmstxt.org).
import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
import { isPackagePage, isSitePage, markdownTwin } from '../lib/markdown';

export const getStaticPaths: GetStaticPaths = async () =>
  (await getCollection('docs')).filter((e) => isPackagePage(e) || isSitePage(e.id)).map((entry) => ({ params: { slug: entry.id }, props: { entry } }));

export const GET: APIRoute<{ entry: CollectionEntry<'docs'> }> = ({ props }) =>
  new Response(markdownTwin(props.entry), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
