import type { SectionView } from "@/content/view";

/**
 * Section opener: a hairline, a large title on the left and a short
 * explanation in the right-hand columns.
 */
export function SectionHeading({ section, aside }: { section: SectionView; aside?: React.ReactNode }) {
  return (
    <header className="grid-12 relative gap-y-6 pt-6 md:pt-8">
      <span className="section-rule" data-reveal="rule" aria-hidden="true" />
      <h2 id={`${section.id}-title`} className="t-title col-span-12 md:col-span-8" data-reveal="lines">
        {section.title}
      </h2>
      {(section.intro || aside) && (
        <div className="col-span-12 flex flex-col gap-4 md:col-span-4 md:pt-3" data-reveal="fade">
          {section.intro && <p className="t-small max-w-[38ch] text-muted">{section.intro}</p>}
          {aside}
        </div>
      )}
    </header>
  );
}
