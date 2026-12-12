import type { Metadata, Viewport } from "next";
import { Martian_Mono, Mona_Sans } from "next/font/google";
import { getSiteView } from "@/content";
import { hasPublicUrl, siteUrl } from "@/lib/site-url";
import "./globals.css";

const sans = Mona_Sans({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-sans-family",
  display: "swap",
});

const mono = Martian_Mono({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-mono-family",
  display: "swap",
});

export function generateMetadata(): Metadata {
  const { site, profile, social } = getSiteView();
  const base = siteUrl(site);
  const x = social.find((link) => link.platform === "x");
  const nameParts = profile.name.trim().split(/\s+/);
  const firstName = nameParts[0];
  const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : undefined;

  return {
    metadataBase: base,
    title: { default: site.meta.title, template: `%s · ${profile.name}` },
    description: site.meta.description,
    keywords: site.meta.keywords,
    authors: [{ name: profile.name, url: base.toString() }],
    creator: profile.name,
    publisher: profile.name,
    category: "technology",
    alternates: {
      ...(hasPublicUrl(site) ? { canonical: "/" } : {}),
      types: {
        "text/markdown": "/llms.txt",
      },
    },
    openGraph: {
      type: "profile",
      title: site.meta.title,
      description: site.meta.description,
      siteName: profile.name,
      locale: site.meta.locale,
      url: "/",
      firstName,
      lastName,
      username: profile.handle,
    },
    twitter: {
      card: "summary_large_image",
      title: site.meta.title,
      description: site.meta.description,
      creator: x?.handle ? `@${x.handle}` : undefined,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    other: {
      "llms-txt": "/llms.txt",
      "llms-full-txt": "/llms-full.txt",
    },
  };
}

export function generateViewport(): Viewport {
  const { site } = getSiteView();
  return {
    themeColor: site.theme.mode === "light" ? "#eceef1" : "#050507",
    colorScheme: site.theme.mode,
    width: "device-width",
    initialScale: 1,
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { site } = getSiteView();

  return (
    <html
      lang={site.meta.locale.split("_")[0] || "en"}
      data-theme={site.theme.mode}
      data-motion={site.motion.intensity}
      className={`${sans.variable} ${mono.variable}`}
      style={{ "--accent": site.theme.accent } as React.CSSProperties}
    >
      <body>
        <a
          href="#main"
          className="sr-only z-[100] rounded-full bg-fg px-4 py-2 text-bg focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
