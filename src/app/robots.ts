import type { MetadataRoute } from "next";
import { getContent } from "@/content";
import { hasPublicUrl, siteUrl } from "@/lib/site-url";

const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "PerplexityBot",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
];

export default function robots(): MetadataRoute.Robots {
  const { site } = getContent();
  const base = siteUrl(site);
  const allowAll = ["/", "/llms.txt", "/llms-full.txt"];

  return {
    rules: [
      { userAgent: "*", allow: allowAll },
      { userAgent: AI_CRAWLERS, allow: allowAll },
    ],
    sitemap: new URL("/sitemap.xml", base).toString(),
    host: hasPublicUrl(site) ? base.origin : undefined,
  };
}
