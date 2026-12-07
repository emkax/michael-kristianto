import { ArrowUpRight, Plus } from "lucide-react";
import { SectionHeading } from "@/components/SectionHeading";
import type { Achievement } from "@/content/schema";
import type { SectionView, SiteView } from "@/content/view";
import { formatDate } from "@/lib/dates";

function range(start?: string, end?: string) {
  if (!start) return end ? formatDate(end) : "";
  return end ? `${formatDate(start)} – ${formatDate(end)}` : formatDate(start);
}

function Linked({ item, children }: { item: Achievement; children: React.ReactNode }) {
  const href = item.credentialUrl ?? item.url;
  if (!href) return <>{children}</>;
  return (
    <a href={href} target="_blank" rel="noreferrer" className="group inline-flex items-baseline gap-1.5">
      <span className="link-line">{children}</span>
      <ArrowUpRight className="size-3.5 self-center text-muted group-hover:text-fg" aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function Ranked({ items }: { items: Achievement[] }) {
  return (
    <ol className="rule-bottom" data-reveal="stagger">
      {items.map((item) => (
        <li
          key={item.id}
          className="rule-top -mx-3 grid grid-cols-[5.5rem_1fr] items-baseline gap-x-5 gap-y-1 rounded-[4px] px-3 py-5 transition-colors duration-300 hover:bg-raised/60 sm:grid-cols-[8.5rem_1fr_auto]"
        >
          <p
            className={`row-span-2 leading-none whitespace-nowrap font-[520] [font-variation-settings:'wdth'_112] ${
              (item.rank ?? "").length <= 4
                ? "text-[clamp(1.6rem,3vw,2.6rem)] tracking-[-0.04em]"
                : "text-[clamp(1.05rem,1.7vw,1.5rem)] tracking-[-0.02em]"
            }`}
          >
            {item.rank ?? "—"}
          </p>
          <div>
            <h4 className="text-lg leading-snug font-[480]">
              <Linked item={item}>{item.title}</Linked>
            </h4>
            <p className="t-small mt-1 text-muted">
              {[item.issuer, item.date && formatDate(item.date)].filter(Boolean).join(", ")}
              {item.description && <span className="block max-w-[52ch]">{item.description}</span>}
            </p>
          </div>
          {item.result && <p className="t-data col-start-2 text-accent-text sm:col-start-3 sm:row-start-1 sm:text-right">{item.result}</p>}
        </li>
      ))}
    </ol>
  );
}

function Listing({ title, items, showValidity }: { title: string; items: Achievement[]; showValidity?: boolean }) {
  return (
    <div>
      <h3 className="t-small mb-4 text-muted">{title}</h3>
      <ul className="rule-bottom">
        {items.map((item) => (
          <li key={item.id} className="rule-top py-4">
            <p className="font-[480]">
              <Linked item={item}>{item.title}</Linked>
            </p>
            <p className="t-small mt-0.5 text-muted">
              {[
                item.issuer,
                showValidity && item.validUntil ? `${formatDate(item.date)} – ${formatDate(item.validUntil)}` : range(item.date, item.endDate),
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
            {item.description && <p className="t-small mt-2 text-muted">{item.description}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Courses({ items }: { items: Achievement[] }) {
  const issuers = [...new Set(items.map((item) => item.issuer).filter(Boolean))];
  return (
    <details className="smooth-details group rule-bottom">
      <summary className="rule-top flex cursor-pointer list-none items-center justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block font-[480]">
            {items.length} course{items.length === 1 ? "" : "s"}
          </span>
          {issuers.length > 0 && <span className="t-small block text-muted">{issuers.join(", ")}</span>}
        </span>
        <span className="flex size-8 items-center justify-center rounded-full border border-line-strong transition-transform duration-500 group-open:rotate-45">
          <Plus className="size-3.5" aria-hidden="true" />
        </span>
      </summary>
      <ul className="pb-4">
        {items.map((item) => (
          <li key={item.id} className="flex items-baseline justify-between gap-4 py-1.5">
            <span className="t-small">
              <Linked item={item}>{item.title}</Linked>
            </span>
            <span className="t-data shrink-0 text-muted">{formatDate(item.date)}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function Recognition({ view, section }: { view: SiteView; section: SectionView }) {
  const { ranked, certifications, training, courses } = view;
  const side = certifications.length + training.length + courses.length > 0;

  return (
    <section id="recognition" aria-labelledby="recognition-title" className="section-space shell">
      <SectionHeading section={section} />
      <div className="grid-12 mt-16 gap-y-16 md:mt-24">
        {ranked.length > 0 && (
          <div className={`col-span-12 ${side ? "lg:col-span-7" : ""}`}>
            <h3 className="t-small mb-4 text-muted">Competitions and awards</h3>
            <Ranked items={ranked} />
          </div>
        )}
        {side && (
          <div className={`col-span-12 flex flex-col gap-12 ${ranked.length ? "lg:col-span-4 lg:col-start-9" : "lg:col-span-6"}`} data-reveal="fade">
            {certifications.length > 0 && <Listing title="Certifications" items={certifications} showValidity />}
            {training.length > 0 && <Listing title="Training" items={training} />}
            {courses.length > 0 && (
              <div>
                <h3 className="t-small mb-4 text-muted">Courses</h3>
                <Courses items={courses} />
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
