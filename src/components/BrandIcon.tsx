import { Globe, Link2, Mail } from "lucide-react";
import type { SocialPlatform } from "@/content/schema";

/* Brand marks are not part of lucide, so the few needed live here. */

const paths: Partial<Record<SocialPlatform, string>> = {
  github:
    "M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2 0-.3-.5-1.5.2-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.7 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3",
  linkedin:
    "M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.8 0 0 .77 0 1.73v20.54C0 23.23.8 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z",
  x: "M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.4l-5.8-7.59-6.64 7.59H.47l8.6-9.83L0 1.15h7.6l5.24 6.93 6.06-6.93Zm-1.29 19.5h2.04L6.49 3.24H4.3l13.31 17.41Z",
  kaggle:
    "M18.83 23.85c-.03.1-.12.15-.27.15h-3.1a.48.48 0 0 1-.4-.2l-5.13-6.53-1.43 1.36v5.05c0 .21-.11.32-.32.32H5.77c-.21 0-.32-.11-.32-.32V.47c0-.21.11-.32.32-.32h2.41c.21 0 .32.11.32.32v14.62l6.19-6.25a.46.46 0 0 1 .35-.15h3.22c.14 0 .23.06.27.17.05.13.04.23-.02.29l-6.55 6.34 6.83 8.53c.08.11.1.2.04.3Z",
};

export function BrandIcon({ platform, className = "size-4" }: { platform: SocialPlatform; className?: string }) {
  if (platform === "email") return <Mail className={className} aria-hidden="true" strokeWidth={1.6} />;
  if (platform === "website") return <Globe className={className} aria-hidden="true" strokeWidth={1.6} />;
  if (platform === "instagram") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.3" cy="6.7" r="0.6" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  const d = paths[platform];
  if (!d) return <Link2 className={className} aria-hidden="true" strokeWidth={1.6} />;
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
      <path d={d} />
    </svg>
  );
}
