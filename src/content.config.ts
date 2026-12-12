import { defineCollection, z } from 'astro:content';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';

export const collections = {
  docs: defineCollection({
    loader: docsLoader(),
    schema: docsSchema({
      extend: z.object({
        // Set by scripts/prepare-content.mjs on every page of a package.
        package: z.string().optional(),
        version: z.string().optional(),
        latest: z.boolean().optional(),
        // Path of the page in its package repository, for "Edit this page" and the Markdown twin.
        source: z.string().optional(),
        // Version of the package that brought what the page describes, shown under the title.
        since: z.string().optional(),
      }),
    }),
  }),
};
