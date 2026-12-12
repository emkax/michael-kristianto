import { ArrowUpRight, Plus } from "lucide-react";
import { SectionHeading } from "@/components/SectionHeading";
import type { Education, Experience as ExperienceEntry } from "@/content/schema";
import { experienceAnchor, type SectionView, type SiteView } from "@/content/view";
import { formatDuration, formatPeriod, isCurrent } from "@/lib/dates";

function Organisation({ name, url }: { name: string; url?: string | null }) {
  if (!url) return <>{name}</>;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="group inline-flex items-baseline gap-1.5">
      <span className="link-line">{name}</span>
      <ArrowUpRight
        className="size-4 self-center text-muted transition-transform duration-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-fg"
        aria-hidden="true"
      />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function When({ period, today, extra }: { period: ExperienceEntry["period"]; today: string; extra?: string }) {
  const current = isCurrent(period);
  return (
    <div className="flex flex-col gap-1.5">
      <p className="t-data flex items-center gap-2.5 text-fg">
        {current && <span className="live-dot" aria-hidden="true" />}
        <time dateTime={period.start}>{formatPeriod(period)}</time>
      </p>
      <p className="t-small text-muted">
        {current ? "Current, " : ""}
        {formatDuration(period, today)}
      </p>
      {extra && <p className="t-small text-muted">{extra}</p>}
    </div>
  );
}

function Chips({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      <p className="t-small text-muted">{label}</p>
      <ul className="flex flex-wrap gap-1.5" aria-label={label}>
        {items.map((item) => (
          <li key={item} className="chip chip-hover">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function FocusArea({ area, open }: { area: ExperienceEntry["focus"][number]; open: boolean }) {
  return (
    <details className="focus-area group rule-top" open={open}>
      <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-5 [&::-webkit-details-marker]:hidden">
        <span className="flex flex-col gap-1.5">
          <span className="text-lg font-[520] tracking-[-0.015em]">{area.title}</span>
          {area.result && <span className="t-small text-muted group-open:hidden">{area.result}</span>}
        </span>
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-line-strong transition-[transform,border-color] duration-500 group-open:rotate-45 group-hover:border-fg">
          <Plus className="size-3.5" aria-hidden="true" />
        </span>
      </summary>
      <dl className="grid gap-x-[var(--col-gap)] gap-y-5 pb-6 md:grid-cols-3">
        {area.context && (
          <div>
            <dt className="t-small text-muted">What needed solving</dt>
            <dd className="t-small mt-1.5">{area.context}</dd>
          </div>
        )}
        <div>
          <dt className="t-small text-muted">What I did</dt>
          <dd className="t-small mt-1.5">{area.work}</dd>
        </div>
        {area.result && (
          <div>
            <dt className="t-small text-muted">Why it mattered</dt>
            <dd className="t-small mt-1.5 text-accent-text">{area.result}</dd>
          </div>
        )}
      </dl>
    </details>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item} className="t-small grid grid-cols-[0.9rem_1fr] gap-2">
          <span className="mt-[0.62em] h-px w-2.5 bg-accent" aria-hidden="true" />
          {item}
        </li>
      ))}
    </ul>
  );
}

function Role({ entry, today }: { entry: ExperienceEntry; today: string }) {
  const extra = [entry.type, entry.location].filter(Boolean).join(", ") || undefined;
  return (
    <li id={experienceAnchor(entry.id)} className="surface role-card p-6 md:p-10" data-reveal="fade" data-spotlight>
      <div className="grid-12 gap-y-6">
        <div className="col-span-12 md:col-span-3">
          <When period={entry.period} today={today} extra={extra} />
        </div>
        <div className="col-span-12 md:col-span-5">
          <h3 className="text-[clamp(1.6rem,2.8vw,2.5rem)] leading-[1.02] font-[500] tracking-[-0.03em] [font-variation-settings:'wdth'_108]">
            {entry.role}
          </h3>
          <p className="mt-2 text-lg text-muted">
            <Organisation name={entry.organization} url={entry.organizationUrl} />
          </p>
        </div>
        <div className="col-span-12 flex flex-col gap-3 md:col-span-4">
          {entry.description && <p className="leading-snug">{entry.description}</p>}
          {entry.organizationSummary && <p className="t-small text-muted">{entry.organizationSummary}</p>}
        </div>
      </div>

      <div className="mt-8 md:mt-10">
        {entry.focus.length > 0 ? (
          <div className="rule-bottom">
            {entry.focus.map((area, index) => (
              <FocusArea key={area.title} area={area} open={index === 0} />
            ))}
          </div>
        ) : (
          [...entry.responsibilities, ...entry.achievements].length > 0 && (
            <Bullets items={[...entry.responsibilities, ...entry.achievements]} />
          )
        )}
      </div>

      {(entry.technologies.length > 0 || entry.methods.length > 0) && (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <Chips label="Stack" items={entry.technologies} />
          <Chips label="Methods" items={entry.methods} />
        </div>
      )}
    </li>
  );
}

function School({ entry, today }: { entry: Education; today: string }) {
  return (
    <li className="surface p-6 md:p-10" data-reveal="fade" data-spotlight>
      <div className="grid-12 gap-y-6">
        <div className="col-span-12 md:col-span-3">
          <When period={entry.period} today={today} />
        </div>
        <div className="col-span-12 md:col-span-5">
          <h3 className="text-[clamp(1.6rem,2.8vw,2.5rem)] leading-[1.02] font-[500] tracking-[-0.03em] [font-variation-settings:'wdth'_108]">
            {entry.degree ? `${entry.degree}, ${entry.program}` : entry.program}
          </h3>
          <p className="mt-2 text-lg text-muted">
            <Organisation name={entry.institution} url={entry.institutionUrl} />
          </p>
        </div>
        <div className="col-span-12 flex flex-col gap-5 md:col-span-4">
          {entry.gpa && (
            <p className="flex items-baseline gap-3">
              <span className="t-metric">{entry.gpa}</span>
              <span className="t-small text-muted">GPA</span>
            </p>
          )}
          {[...entry.highlights, ...entry.activities].length > 0 && <Bullets items={[...entry.highlights, ...entry.activities]} />}
        </div>
      </div>
    </li>
  );
}

export function Experience({ view, section }: { view: SiteView; section: SectionView }) {
  const { experiences, education, today } = view;
  return (
    <section id="experience" aria-labelledby="experience-title" className="section-space shell">
      <SectionHeading section={section} aside={
        <div className="mt-5 flex gap-6">
          {[view.sectionMap.journey, view.sectionMap.recognition].map((item) => item && (
            <a key={item.id} className="link-line flex items-center gap-1 text-sm" href={`#${item.id}`}>
              {item.label} <ArrowUpRight className="size-4 rotate-90 text-accent" aria-hidden="true" />
            </a>
          ))}
        </div>
      } />

      {experiences.length > 0 && (
        <div className="mt-4">
          <h3 className="t-small mb-6 text-muted">Work</h3>
          <ol className="flex flex-col gap-[var(--col-gap)]">
            {experiences.map((entry) => (
              <Role key={entry.id} entry={entry} today={today} />
            ))}
          </ol>
        </div>
      )}

      {education.length > 0 && (
        <div className="mt-16 md:mt-20">
          <h3 className="t-small mb-6 text-muted">Education</h3>
          <ol className="flex flex-col gap-[var(--col-gap)]">
            {education.map((entry) => (
              <School key={entry.id} entry={entry} today={today} />
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
