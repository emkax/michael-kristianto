import { ImageResponse } from "next/og";
import { getSiteView } from "@/content";
import { buildFallbackScene } from "@/three/LandscapeFallback";

export const alt = "Portfolio preview with name, role and a contour landscape";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Social preview: name and role over a still of the hero landscape. */
export default function OpenGraphImage() {
  const { profile, site } = getSiteView();
  const light = site.theme.mode === "light";
  const bg = light ? "#eceef1" : "#0d0e11";
  const fg = light ? "#121316" : "#ece8e1";
  const muted = light ? "#565a61" : "#9a968f";
  const accent = site.theme.accent;

  // Same projection, surface and optimiser paths as the hero's static fallback.
  const { rows, trails } = buildFallbackScene();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 900" width="1440" height="900">
    <g fill="none" stroke="${muted}" stroke-width="2" stroke-linecap="round" stroke-dasharray="0 7">
      ${rows.map((row) => `<path d="${row.d}" opacity="${row.opacity}"/>`).join("")}
    </g>
    <g fill="none" stroke="${accent}" stroke-width="2">
      ${trails
        .map(
          (trail) =>
            `<path d="${trail.d}" opacity="0.8"/><circle cx="${trail.end.x}" cy="${trail.end.y}" r="8" opacity="0.7"/><circle cx="${trail.end.x}" cy="${trail.end.y}" r="3" fill="${fg}" stroke="none"/>`,
        )
        .join("")}
    </g>
  </svg>`;
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: bg, position: "relative", fontFamily: "sans-serif" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain <img> */}
        <img src={src} width={1200} height={630} alt="" style={{ position: "absolute", top: 0, left: 120, objectFit: "cover" }} />
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            backgroundImage: `linear-gradient(90deg, ${bg} 14%, ${bg}00 58%)`,
          }}
        />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, width: "100%", position: "relative" }}>
          <div style={{ display: "flex", fontSize: 30, color: fg, letterSpacing: -0.5 }}>{profile.handle ?? profile.name}</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 84, color: fg, letterSpacing: -3, lineHeight: 1 }}>{profile.name}</div>
            <div style={{ display: "flex", fontSize: 34, color: muted, marginTop: 20 }}>{profile.role}</div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
