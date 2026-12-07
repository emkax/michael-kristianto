import { SectionHeading } from "@/components/SectionHeading";
import { SkillExplorer } from "@/components/SkillExplorer";
import type { SectionView, SiteView } from "@/content/view";

export function Expertise({ view, section }: { view: SiteView; section: SectionView }) {
  return (
    <section id="expertise" aria-labelledby="expertise-title" className="stage section-space" data-stage>
      <div className="shell">
        <SectionHeading section={section} />
        <SkillExplorer domains={view.skillDomains} categories={view.skillCategories} />
      </div>
    </section>
  );
}
