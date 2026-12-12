import { ArrowUpRight } from "lucide-react";
import { BrandIcon } from "@/components/BrandIcon";
import { CopyEmail } from "@/components/CopyEmail";
import type { SectionView, SiteView } from "@/content/view";

export function Contact({ view }: { view: SiteView; section: SectionView }) {
  const { site, email, social } = view;
  const links = social.filter((link) => link.platform !== "email");
  return (
    <section id="contact" aria-labelledby="contact-title" className="contact shell text-center">
      <div className="artifact" data-artifact="contact" aria-hidden="true" />
      <h2 id="contact-title" data-reveal="lines">{site.contact.headline.join(" ")}</h2>
      <div data-reveal="fade">
        {site.contact.body && <p className="mx-auto mt-6 max-w-[46ch] text-base text-muted md:text-lg">{site.contact.body}</p>}
        {email && (
          <div className="mt-9 flex flex-wrap items-center justify-center gap-5">
            <a href={`mailto:${email}`} className="contact-address group">
              <span className="link-line">{email}</span>
              <ArrowUpRight className="size-[.9em] shrink-0 text-accent-text transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" aria-hidden="true" />
            </a>
            {site.contact.showCopyEmail && <CopyEmail email={email} />}
          </div>
        )}
      </div>
      {links.length > 0 && (
        <ul className="mt-12 flex flex-wrap justify-center gap-x-8 gap-y-4" data-reveal="stagger">
          {links.map((link) => (
            <li key={link.id}>
              <a href={link.url} target="_blank" rel="noreferrer" className="link-line flex items-center gap-2 pb-1 text-sm hover:text-accent-text">
                <BrandIcon platform={link.platform} className="size-4" />
                {link.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
