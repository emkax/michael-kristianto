import { ArrowDown, ArrowUpRight } from "lucide-react";
import { Fragment } from "react";
import { HeadlineFlex } from "@/components/HeadlineFlex";
import { Magnetic } from "@/components/Magnetic";
import { RotatingWords } from "@/components/RotatingWords";
import type { SiteView } from "@/content/view";
import { HeroScene } from "@/three/HeroScene";
import { LandscapeFallback } from "@/three/LandscapeFallback";

type Action = SiteView["site"]["hero"]["actions"][number];

function HeroAction({ action }: { action: Action }) {
  const external = action.href.startsWith("http");
  const anchor = action.href.startsWith("#");
  const link = (
    <a
      href={action.href}
      className={`btn ${action.style === "primary" ? "btn-primary" : "btn-secondary"}`}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
    >
      {action.label}
      {external && <ArrowUpRight className="size-4" aria-hidden="true" />}
      {anchor && action.style === "primary" && <ArrowDown className="btn-arrow-down size-4" aria-hidden="true" />}
      {external && <span className="sr-only">(opens in a new tab)</span>}
    </a>
  );
  // Only the primary action pulls toward the cursor.
  return action.style === "primary" ? <Magnetic>{link}</Magnetic> : link;
}

export function Hero({ view }: { view: SiteView }) {
  const { profile, site } = view;
  const { hero, three } = site;
  const subtitle = [profile.role, profile.location].filter(Boolean).join(", ");
  const lines = hero.headline.length;

  return (
    <section
      id="top"
      tabIndex={-1}
      data-hero
      aria-labelledby="hero-title"
      className="hero relative isolate flex min-h-[100svh] flex-col overflow-hidden outline-none"
    >
      <HeroScene
        enabled={three.enabled}
        quality={three.quality}
        mobile={three.mobile}
        interactive={three.interactive}
        showReadout={three.showReadout}
        fallback={<LandscapeFallback />}
      />

      <div className="shell relative flex flex-1 flex-col pt-[calc(var(--header-h)+1.75rem)] pb-8 md:pb-10">
        <div className="rise-fade flex flex-wrap items-baseline gap-x-4 gap-y-1" style={{ "--i": 0 } as React.CSSProperties}>
          <p className="t-sub">{profile.name}</p>
          <p className="t-small text-muted">{subtitle}</p>
          {profile.availability.enabled && (
            <p className="t-small flex items-center gap-2 text-fg">
              <span className="live-dot" aria-hidden="true" />
              {profile.availability.label}
            </p>
          )}
        </div>

        <div className="mt-auto pt-[26svh] md:pt-12" data-parallax="90">
          <h1 id="hero-title" className="t-display">
            {hero.headline.map((line, index) => (
              // The space between block-level lines is invisible but keeps
              // words apart for screen readers and copy-paste.
              <Fragment key={index}>
                {index > 0 && " "}
                <span className="rise-line">
                  <span style={{ "--i": index + 1 } as React.CSSProperties}>{line}</span>
                </span>
              </Fragment>
            ))}
          </h1>
          {hero.interactiveHeadline && <HeadlineFlex target="hero-title" />}
        </div>

        <div className="grid-12 mt-8 items-end gap-y-8 md:mt-10">
          <div className="rise-fade col-span-12 md:col-span-7 lg:col-span-6" style={{ "--i": lines + 1 } as React.CSSProperties}>
            {hero.rotating && <RotatingWords prefix={hero.rotating.prefix} words={hero.rotating.words} />}
            <p className={`max-w-[50ch] text-[1.0625rem] leading-relaxed text-muted ${hero.rotating ? "mt-3" : ""}`}>
              {profile.summary}
            </p>
            {hero.actions.length > 0 && (
              <div className="mt-7 flex flex-wrap items-center gap-3">
                {hero.actions.map((action) => (
                  <HeroAction key={action.label} action={action} />
                ))}
              </div>
            )}
          </div>

          {profile.now.length > 0 && (
            <dl
              className="rise-fade col-span-12 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 md:col-span-5 md:col-start-8 lg:col-span-4 lg:col-start-8"
              style={{ "--i": lines + 2 } as React.CSSProperties}
            >
              {profile.now.map((item) => (
                <div key={item.label} className="contents">
                  <dt className="t-small text-muted">{item.label}</dt>
                  <dd className="t-small">{item.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {hero.showScrollIndicator && (
            <a
              href={view.sections[0] ? `#${view.sections[0].id}` : "#top"}
              className="rise-fade col-span-1 col-start-12 hidden flex-col items-end gap-3 justify-self-end text-sm text-muted hover:text-fg lg:flex"
              style={{ "--i": lines + 3 } as React.CSSProperties}
            >
              Scroll
              <span className="scroll-cue" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
