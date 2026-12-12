import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { MARK_PATH } from "@/components/Mark";
import { getSiteView } from "@/content";

export const alt = "Michael Kristianto, AI and machine learning engineer, beside a 3D particle portrait";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const portrait = await readFile(join(process.cwd(), "public/scenes/0.jpg"), "base64");

export default function OpenGraphImage() {
  const { profile, site } = getSiteView();
  const accent = site.theme.accent;
  const [first, ...rest] = profile.name.trim().split(/\s+/);
  const lines = rest.length ? [first, rest.join(" ")] : [first];

  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#050507", color: "#f8f8fa" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain images at build time. */}
      <img src={`data:image/jpeg;base64,${portrait}`} width={846} height={677} alt=""
        style={{ position: "absolute", top: -23, left: 487 }} />
      <div style={{ position: "absolute", inset: 0, backgroundImage: "linear-gradient(90deg, #050507 41%, #05050700 63%)" }} />
      <div style={{ display: "flex", flexDirection: "column", padding: "64px 72px" }}>
        <svg width="75" height="39" viewBox="0 0 62 32">
          <path fill="#f8f8fa" d={MARK_PATH} />
          <circle cx="59.2" cy="25.4" r="2.6" fill={accent} />
        </svg>
        <div style={{ display: "flex", alignItems: "center", marginTop: 107, marginBottom: 24, fontSize: 17, letterSpacing: 2.3 }}>
          <div style={{ width: 44, height: 2, background: accent, marginRight: 16 }} />
          {profile.role.toUpperCase()}
        </div>
        {lines.map((line, i) => (
          <div key={i} style={{ display: "flex", alignItems: "baseline", fontWeight: 700, fontSize: 112, letterSpacing: -6, lineHeight: 1 }}>
            {line}
            {i === lines.length - 1 && <div style={{ marginLeft: 7, marginBottom: 17, alignSelf: "flex-end", width: 13, height: 13, borderRadius: 9, background: accent }} />}
          </div>
        ))}
      </div>
    </div>,
    size,
  );
}
