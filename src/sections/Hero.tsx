import { ArrowDown, ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Fragment } from "react";
import { BrandIcon } from "@/components/BrandIcon";
import { HeadlineFlex } from "@/components/HeadlineFlex";
import { Magnetic } from "@/components/Magnetic";
import { RotatingWords } from "@/components/RotatingWords";
import type { SiteView } from "@/content/view";
import { Sculpture } from "@/three/Sculpture";

type Action = SiteView["site"]["hero"]["actions"][number];

function HeroAction({ action }: { action: Action }) {
  const external = action.href.startsWith("http");
  const primary = action.style === "primary";
  const Icon = external ? ArrowUpRight : ArrowDownRight;
  const link = (
    <a
      href={action.href}
      className={`btn ${primary ? "btn-primary" : "btn-secondary"}`}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
    >
      {action.href.startsWith("https://github.com/") && <BrandIcon platform="github" className="size-[1.12rem]" />}
      {action.label}
      <Icon className="size-[1.125rem]" aria-hidden="true" />
      {external && <span className="sr-only">(opens in a new tab)</span>}
    </a>
  );
  return primary ? <Magnetic>{link}</Magnetic> : link;
}

export function Hero({ view }: { view: SiteView }) {
  const { profile, site } = view;
  const { hero, three } = site;
  const lines = hero.headline ?? profile.name.split(/\s+/);
  return (
    <section id="top" tabIndex={-1} data-hero aria-labelledby="hero-title" className="hero relative isolate overflow-hidden outline-none">
      <div className="shell hero-frame">
        <div className="hero-copy" data-parallax="65">
          <p className="hero-role rise-fade"><span className="signal" aria-hidden="true" />{profile.role}</p>
          <h1 id="hero-title" className="hero-name">
            {lines.map((line, i) => (
              <Fragment key={i}>
                {i > 0 && " "}
                <span className="rise-line">
                  <span style={{ "--i": i } as React.CSSProperties}>{line}</span>
                </span>
              </Fragment>
            ))}
          </h1>
          {hero.interactiveHeadline && <HeadlineFlex target="hero-title" />}
          <div className="rise-fade" style={{ "--i": 2 } as React.CSSProperties}>
            {hero.rotating && <RotatingWords prefix={hero.rotating.prefix} words={hero.rotating.words} />}
            <p className="hero-intro">{profile.summary}</p>
            {profile.availability.enabled && <p className="t-small mt-3 flex items-center gap-2"><span className="live-dot" />{profile.availability.label}</p>}
            {hero.actions.length > 0 && (
              <div className="hero-actions flex flex-wrap items-center gap-3">
                {hero.actions.map((action) => <HeroAction key={action.label} action={action} />)}
              </div>
            )}
          </div>
        </div>
        <Sculpture settings={three} />
        {hero.showScrollIndicator && view.sections[0] && (
          <a className="explore" href={`#${view.sections[0].id}`}>
            <span><ArrowDown size={16} strokeWidth={1.6} aria-hidden="true" /></span>
            Scroll to explore
          </a>
        )}
      </div>
    </section>
  );
}
