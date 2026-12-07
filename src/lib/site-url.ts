import type { Site } from "@/content/schema";

/**
 * Absolute base URL for metadata, sitemap and social previews.
 * site.yaml → meta.url wins; otherwise the hosting environment; otherwise localhost.
 */
export function siteUrl(site: Site): URL {
  const configured = site.meta.url ?? process.env.SITE_URL;
  if (configured) return new URL(configured);
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return new URL(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  return new URL(`http://localhost:${process.env.PORT ?? 3000}`);
}

export function hasPublicUrl(site: Site): boolean {
  return Boolean(site.meta.url ?? process.env.SITE_URL ?? process.env.VERCEL_PROJECT_PRODUCTION_URL);
}
