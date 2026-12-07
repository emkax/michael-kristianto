import type { MetadataRoute } from "next";
import { getSiteView } from "@/content";

export default function manifest(): MetadataRoute.Manifest {
  const { site, profile } = getSiteView();
  const bg = site.theme.mode === "light" ? "#eceef1" : "#0a0b0e";

  return {
    name: site.meta.title,
    short_name: profile.handle ?? profile.name,
    description: site.meta.description,
    start_url: "/",
    display: "standalone",
    background_color: bg,
    theme_color: bg,
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
