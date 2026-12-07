import { ArrowUpRight } from "lucide-react";
import { BrandIcon } from "@/components/BrandIcon";
import { CopyEmail } from "@/components/CopyEmail";
import type { SectionView, SiteView } from "@/content/view";

export function Contact({ view }: { view: SiteView; section: SectionView }) {
  const { site, email, social } = view;
  const links = social.filter((link) => link.platform !== "email");

  return (
    <section id="contact" aria-labelledby="contact-title" className="shell pt-[var(--section-space)] pb-16 md:pb-24">
      <div className="rule-top pt-6 md:pt-8">
        <h2 id="contact-title" className="t-display max-w-[16ch] text-[clamp(2.6rem,8.4vw,9.5rem)]" data-reveal="lines">
          {site.contact.headline.join(" ")}
        </h2>
      </div>

      <div className="grid-12 mt-14 gap-y-12 md:mt-20">
        <div className="col-span-12 lg:col-span-7" data-reveal="fade">
          {site.contact.body && <p className="max-w-[44ch] text-lg text-muted">{site.contact.body}</p>}
          {email && (
            <div className="mt-8 flex flex-col items-start gap-5">
              <a
                href={`mailto:${email}`}
                className="group inline-flex max-w-full items-center gap-3 text-[clamp(1.25rem,3.4vw,2.75rem)] leading-tight font-[460] tracking-[-0.03em] break-all [font-variation-settings:'wdth'_104]"
              >
                <span className="link-line">{email}</span>
                <ArrowUpRight
                  className="size-[0.8em] shrink-0 text-accent-text transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:translate-x-1 group-hover:-translate-y-1"
                  aria-hidden="true"
                />
              </a>
              {site.contact.showCopyEmail && <CopyEmail email={email} />}
            </div>
          )}
        </div>

        {links.length > 0 && (
          <ul className="col-span-12 self-end lg:col-span-4 lg:col-start-9" data-reveal="stagger">
            {links.map((link) => (
              <li key={link.id} className="rule-top last:rule-bottom">
                <a
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="group -mx-3 flex items-center justify-between gap-4 rounded-[4px] px-3 py-4 transition-colors duration-300 hover:bg-raised/60"
                >
                  <span className="flex items-center gap-3">
                    <BrandIcon platform={link.platform} className="size-[1.1rem] text-muted group-hover:text-fg" />
                    <span className="text-lg">{link.label}</span>
                  </span>
                  <span className="flex items-center gap-3">
                    {link.handle && <span className="t-small text-muted">{link.handle}</span>}
                    <ArrowUpRight className="size-4 text-muted transition-transform duration-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-fg" aria-hidden="true" />
                  </span>
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
