import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const thoughts = defineCollection({
  // Posts live at YYYY/MM/<slug>/index.md(x); the entry id is YYYY/MM/<slug>.
  loader: glob({ pattern: '**/index.{md,mdx}', base: './src/content/thoughts' }),
  schema: z.object({
    title: z.string(),
    date: z.date(),
    topics: z.array(z.string()),
    summary: z.string(),
  })
});

export const collections = {
  thoughts,
};
