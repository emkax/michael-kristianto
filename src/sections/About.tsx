import { ArrowUpRight, BookOpen, Camera, Code, Plus, Cpu, FlaskConical, Globe, Trophy, Users, type LucideIcon } from "lucide-react";
import { TrainingScene } from "@/three/TrainingScene";
import { LandscapeFallback } from "@/three/LandscapeFallback";
import { SectionHeading } from "@/components/SectionHeading";
import type { InterestIcon } from "@/content/schema";
import type { SectionView, SiteView } from "@/content/view";

const ICONS: Record<InterestIcon, LucideIcon> = {
  cpu: Cpu,
  users: Users,
  trophy: Trophy,
  code: Code,
  book: BookOpen,
  camera: Camera,
  globe: Globe,
  flask: FlaskConical,
};

/** True when the value is a plain number such as "45,510" or "0.973", which can count up. */
const countable = (value: string) => /^\d[\d,]*(\.\d+)?$/.test(value);

export function About({ view, section }: { view: SiteView; section: SectionView }) {
  const { about } = view.profile;
  const { three } = view.site;

  return (
    <section id="about" aria-labelledby="about-title" className="section-space shell">
      <SectionHeading section={section} />

      {about.lead && (
        <p className="t-lead rule-top max-w-[38ch] pt-10" data-reveal="lines">
          {about.lead}
        </p>
      )}

      <div className="grid-12 mt-10 gap-y-12">
        <div className="col-span-12 flex flex-col gap-6 md:col-span-7 lg:col-span-6" data-reveal="stagger">
          {about.paragraphs.map((paragraph, index) => (
            <p key={index} className={`measure ${index === 1 ? "text-fg" : "text-muted"}`}>
              {paragraph}
            </p>
          ))}
        </div>

        {about.facts.length > 0 && (
          <dl className="col-span-12 self-start md:col-span-5 md:col-start-8 lg:col-span-4 lg:col-start-9" data-reveal="stagger">
            {about.facts.map((fact) => (
              <div key={fact.label} className="rule-top grid grid-cols-[7.5rem_1fr] gap-4 py-3.5 last:rule-bottom">
                <dt className="t-small text-muted">{fact.label}</dt>
                <dd className="t-small">{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {about.numbers.length > 0 && (
        <dl className="mt-16 grid grid-cols-2 gap-x-[var(--col-gap)] gap-y-10 md:mt-20 lg:grid-cols-4" data-reveal="stagger">
          {about.numbers.map((item) => (
            <div key={item.label} className="rule-top flex flex-col gap-3 pt-5">
              <dt className="t-small order-2 max-w-[24ch] text-muted">{item.label}</dt>
              <dd className="order-1 text-[clamp(1.9rem,4vw,4.25rem)] leading-none font-[500] tracking-[-0.045em] [font-variation-settings:'wdth'_112]">
                {countable(item.value) ? (
                  <>
                    <span aria-hidden="true" data-count={item.value}>
                      {item.value}
                    </span>
                    <span className="sr-only">{item.value}</span>
                  </>
                ) : (
                  item.value
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {about.principles.length > 0 && (
        <div className="training grid-12 mt-24 items-center gap-y-8">
          <div className="col-span-12 lg:col-span-5">
            <h3 className="t-heading mb-8" data-reveal="lines">How I work</h3>
            <div className="rule-bottom">
              {about.principles.map((principle, index) => (
                <details className="smooth-details group rule-top" name="principles" key={principle.title} open={index === 0}>
                  <summary className="flex cursor-pointer list-none items-center gap-4 py-5 [&::-webkit-details-marker]:hidden">
                    <span className="t-data text-accent-text">{String(index + 1).padStart(2, "0")}</span>
                    <span className="text-lg leading-tight tracking-tight">{principle.title}</span>
                    <Plus className="ml-auto size-5 shrink-0 transition-transform group-open:rotate-45" aria-hidden="true" />
                  </summary>
                  <p className="t-small max-w-[52ch] pb-6 pl-8 text-muted">{principle.body}</p>
                </details>
              ))}
            </div>
          </div>
          <figure className="col-span-12 lg:col-span-7 lg:pl-8">
            <div className="loss-field" data-loss>
              <TrainingScene {...three} fallback={<LandscapeFallback />} />
            </div>
            <figcaption className="eyebrow mt-4 justify-center">
              <span className="live-dot" aria-hidden="true" /> Gradient descent
            </figcaption>
          </figure>
        </div>
      )}

      {about.interests.length > 0 && (
        <div className="mt-24">
          <h3 className="t-sub mb-8 text-muted">Outside the models</h3>
          <ul className="grid grid-cols-1 gap-[var(--col-gap)] md:grid-cols-3" data-reveal="stagger">
            {about.interests.map((interest) => {
              const Icon = ICONS[interest.icon];
              return (
                <li key={interest.title} className="surface flex flex-col gap-4 p-6 md:p-7" data-spotlight>
                  <Icon className="size-5 text-accent-text" strokeWidth={1.6} aria-hidden="true" />
                  <h4 className="text-lg font-[520] tracking-[-0.015em]">{interest.title}</h4>
                  <p className="t-small text-muted">{interest.body}</p>
                  {interest.links.length > 0 && (
                    <ul className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-2">
                      {interest.links.map((link) => (
                        <li key={link.url}>
                          <a href={link.url} target="_blank" rel="noreferrer" className="t-small link-line inline-flex items-center gap-1 text-fg">
                            {link.label}
                            <ArrowUpRight className="size-3.5" aria-hidden="true" />
                            <span className="sr-only"> (opens in a new tab)</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
