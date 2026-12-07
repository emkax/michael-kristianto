import type { MetadataRoute } from "next";
import { getContent } from "@/content";
import { siteUrl } from "@/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const { site } = getContent();
  const base = siteUrl(site);
  const lastModified = new Date();

  return [
    {
      url: new URL("/", base).toString(),
      lastModified,
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: new URL("/llms.txt", base).toString(),
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: new URL("/llms-full.txt", base).toString(),
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
    },
  ];
}
