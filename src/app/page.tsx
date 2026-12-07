import { Fragment } from "react";
import { ScrollReveals } from "@/animations/ScrollReveals";
import { SmoothScroll } from "@/animations/SmoothScroll";
import { Spotlight } from "@/animations/Spotlight";
import { CursorRing } from "@/components/CursorRing";
import { Marquee } from "@/components/Marquee";
import { SiteHeader } from "@/components/SiteHeader";
import { getSiteView } from "@/content";
import type { SectionId } from "@/content/schema";
import type { SectionView, SiteView } from "@/content/view";
import { personJsonLd } from "@/lib/jsonld";
import { About } from "@/sections/About";
import { Contact } from "@/sections/Contact";
import { Experience } from "@/sections/Experience";
import { Expertise } from "@/sections/Expertise";
import { Hero } from "@/sections/Hero";
import { Journey } from "@/sections/Journey";
import { Recognition } from "@/sections/Recognition";
import { SiteFooter } from "@/sections/SiteFooter";
import { Work } from "@/sections/Work";
import { AmbientScene } from "@/three/AmbientScene";

type SectionComponent = (props: { view: SiteView; section: SectionView }) => React.ReactNode;

/** Maps a section id from site.yaml to its component. Order comes from the YAML. */
const SECTIONS: Record<SectionId, SectionComponent> = {
  about: About,
  work: Work,
  expertise: Expertise,
  experience: Experience,
  journey: Journey,
  recognition: Recognition,
  contact: Contact,
};

export default function HomePage() {
  const view = getSiteView();
  const { site, profile } = view;
  const contactSection = view.sectionMap.contact;
  const year = new Date().getFullYear();
  let marqueeIndex = 0;

  return (
    <>
      {site.navigation.enabled && (
        <SiteHeader
          handle={profile.handle ?? profile.name}
          name={profile.name}
          nav={view.nav}
          contact={contactSection ? { label: site.navigation.contactLabel, href: "#contact" } : null}
          hideOnScroll={site.navigation.hideOnScroll}
          social={view.social.map(({ id, platform, label, url }) => ({ id, platform, label, url }))}
        />
      )}

      <AmbientScene
        enabled={site.three.enabled && site.three.ambient}
        mobile={site.three.mobile}
        quality={site.three.quality}
      />

      <main id="main" className="relative z-[1]">
        <Hero view={view} />
        {view.sections.map((section) => {
          const Section = SECTIONS[section.id];
          const showMarquee =
            site.marquee.enabled && site.marquee.items.length > 0 && site.marquee.after.includes(section.id);
          const reverse = showMarquee ? marqueeIndex++ % 2 === 1 : false;

          return (
            <Fragment key={section.id}>
              <Section view={view} section={section} />
              {showMarquee && <Marquee items={site.marquee.items} reverse={reverse} />}
            </Fragment>
          );
        })}
      </main>

      <SiteFooter view={view} year={year} />
      {site.motion.smoothScroll && <SmoothScroll />}
      {site.motion.cursor && <CursorRing />}
      <ScrollReveals />
      <Spotlight />

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: personJsonLd(view) }} />
    </>
  );
}
