import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { JourneyYear } from "@/components/JourneyYear";
import { SectionHeading } from "@/components/SectionHeading";
import type { JourneyEntry, SectionView, SiteView } from "@/content/view";

function Entry({ entry }: { entry: JourneyEntry }) {
  const Arrow = entry.external ? ArrowUpRight : ArrowDownRight;
  const title = (
    <span className="text-[clamp(1.1rem,1.5vw,1.35rem)] leading-snug font-[480] tracking-[-0.015em]">{entry.title}</span>
  );

  return (
    <li className="journey-entry relative grid grid-cols-[4.5rem_1fr] gap-x-4 py-5 pl-7 md:grid-cols-[5.5rem_1fr]" data-journey-entry data-year={entry.year}>
      <span className="journey-dot" aria-hidden="true" />
      <p className="t-data pt-1 text-muted">{entry.month ?? entry.year}</p>
      <div className="flex flex-col gap-1.5">
        <p className="t-small flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-muted">{entry.kind}</span>
          {entry.badge && <span className="text-accent-text">{entry.badge}</span>}
        </p>
        {entry.href ? (
          <a
            href={entry.href}
            className="group inline-flex items-start gap-2 self-start"
            {...(entry.external ? { target: "_blank", rel: "noreferrer" } : {})}
          >
            <span className="link-line">{title}</span>
            <Arrow
              className="mt-1.5 size-4 shrink-0 text-muted transition-transform duration-500 group-hover:translate-x-0.5 group-hover:text-fg"
              aria-hidden="true"
            />
            {entry.external && <span className="sr-only"> (opens in a new tab)</span>}
          </a>
        ) : (
          title
        )}
        {entry.detail && <p className="t-small max-w-[56ch] text-muted">{entry.detail}</p>}
      </div>
    </li>
  );
}

export function Journey({ view, section }: { view: SiteView; section: SectionView }) {
  const { journey } = view;
  const count = journey.reduce((sum, year) => sum + year.entries.length, 0);

  return (
    <section id="journey" aria-labelledby="journey-title" className="stage section-space" data-stage>
      <div className="shell">
        <SectionHeading section={section} />

        <div className="grid-12 mt-14 gap-y-8 md:mt-24">
          <div className="col-span-12 md:col-span-5">
            <div className="journey-sticky sticky top-[var(--header-h)] z-10 -mx-[var(--gutter)] px-[var(--gutter)] py-3 md:top-[calc(var(--header-h)+2rem)] md:mx-0 md:px-0 md:py-0">
              <JourneyYear years={journey.map((year) => year.year)} count={count} />
            </div>
          </div>

          <div className="relative col-span-12 md:col-span-7">
            <div className="timeline-track" style={{ left: "0.3rem" }} aria-hidden="true">
              <div className="timeline-fill" data-scrub="line" />
            </div>
            <ol>
              {journey.map((year, index) => (
                <li key={year.year}>
                  <h3 className={`t-small pb-1 pl-7 text-faint ${index === 0 ? "" : "pt-6"}`}>{year.year}</h3>
                  <ol>
                    {year.entries.map((entry) => (
                      <Entry key={entry.key} entry={entry} />
                    ))}
                  </ol>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
