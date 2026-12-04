// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

// https://astro.build/config
export default defineConfig({
  // The `site` option is required by @astrojs/rss. Use the SITE env var in production.
  site: process.env.SITE ?? 'http://localhost:4321',
  // GFM explicitly: @astrojs/mdx 5 with Astro 6.4 otherwise inherits an unset
  // markdown.gfm and stops autolinking bare URLs in .mdx posts.
  integrations: [mdx({ gfm: true })],
});
