import { ArrowUpRight, BookOpen, Camera, Code, Cpu, FlaskConical, Globe, Trophy, Users, type LucideIcon } from "lucide-react";
import { ProcessDiagram } from "@/components/ProcessDiagram";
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
  const stages = about.principles.map((principle, index) => principle.stage ?? `Step ${index + 1}`);

  return (
    <section id="about" aria-labelledby="about-title" className="section-space shell">
      <SectionHeading section={section} />

      {about.lead && (
        <p className="t-lead mt-16 max-w-[26ch] md:mt-24 md:max-w-[30ch]" data-reveal="lines">
          {about.lead}
        </p>
      )}

      <div className="grid-12 mt-14 gap-y-12 md:mt-20">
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
        <dl className="mt-24 grid grid-cols-2 gap-x-[var(--col-gap)] gap-y-10 md:mt-32 lg:grid-cols-4" data-reveal="stagger">
          {about.numbers.map((item) => (
            <div key={item.label} className="rule-top flex flex-col gap-3 pt-5">
              <dt className="t-small order-2 max-w-[24ch] text-muted">{item.label}</dt>
              <dd className="order-1 text-[clamp(2.4rem,5vw,4.5rem)] leading-none font-[500] tracking-[-0.045em] [font-variation-settings:'wdth'_112]">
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
        <div className="grid-12 mt-28 gap-y-10 md:mt-40">
          <div className="col-span-12 md:col-span-5 lg:col-span-4">
            <div className="md:sticky md:top-[calc(var(--header-h)+3rem)]">
              <h3 className="t-heading">How I work</h3>
              <p className="t-small mt-4 max-w-[34ch] text-muted">
                The same four steps show up in most of my projects, from where the data comes from to what the model is allowed to
                say.
              </p>
              <div className="mt-10 hidden md:block">
                <ProcessDiagram stages={stages} />
              </div>
            </div>
          </div>

          <ol className="col-span-12 md:col-span-7 md:col-start-6 lg:col-span-7 lg:col-start-6">
            {about.principles.map((principle, index) => (
              <li
                key={principle.title}
                data-process-step={index}
                className="process-step rule-top grid grid-cols-[3rem_1fr] gap-x-4 py-8 md:min-h-[38svh] md:py-10"
              >
                <span className="t-data pt-2 text-muted">{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <p className="t-small text-accent-text">{stages[index]}</p>
                  <h4 className="mt-2 text-[clamp(1.5rem,2.6vw,2.25rem)] leading-tight font-[500] tracking-[-0.025em] [font-variation-settings:'wdth'_106]">
                    {principle.title}
                  </h4>
                  <p className="measure mt-4 text-muted">{principle.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {about.interests.length > 0 && (
        <div className="mt-24 md:mt-36">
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
