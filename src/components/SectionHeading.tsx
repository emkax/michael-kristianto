import type { SectionView } from "@/content/view";

export function SectionHeading({ section, aside }: { section: SectionView; aside?: React.ReactNode }) {
  return (
    <header className="chapter">
      <div className="chapter-copy">
        <span className="chapter-index" aria-hidden="true" />
        <h2 id={`${section.id}-title`} className="t-title" data-reveal="lines">
          {section.title}
        </h2>
        {section.intro && <p className="chapter-intro" data-reveal="fade">{section.intro}</p>}
        {aside}
      </div>
      <div className="artifact" data-artifact={section.id} style={{ "--still": `url(/scenes/${section.id}.webp)` } as React.CSSProperties} aria-hidden="true" />
    </header>
  );
}
