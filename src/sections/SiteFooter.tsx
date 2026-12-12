import { BackToTop } from "@/components/BackToTop";
import { BrandIcon } from "@/components/BrandIcon";
import { Mark } from "@/components/Mark";
import type { SiteView } from "@/content/view";

export function SiteFooter({ view, year }: { view: SiteView; year: number }) {
  const { profile, site, social } = view;
  return (
    <footer className="shell relative z-[1] pb-10">
      <div className="rule-top grid-12 items-center gap-y-6 pt-8">
        <div className="col-span-12 flex items-center gap-3 md:col-span-4">
          <Mark className="w-10 text-fg" />
          <p className="t-small">
            {profile.name}
            {profile.handle && <span className="text-muted"> ({profile.handle})</span>}
          </p>
        </div>

        {view.sectionMap.contact ? (
          <p className="t-small col-span-12 text-muted md:col-span-4 md:text-center">{site.footer.note}</p>
        ) : social.length > 0 ? (
          <ul className="col-span-12 flex flex-wrap items-center gap-5 md:col-span-4 md:justify-center" aria-label="Social links">
            {social.map((link) => (
              <li key={link.id}>
                <a
                  href={link.url}
                  className="flex text-muted transition-colors hover:text-fg"
                  {...(link.url.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
                >
                  <BrandIcon platform={link.platform} className="size-[1.05rem]" />
                  <span className="sr-only">{link.label}</span>
                </a>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="col-span-12 flex items-center justify-between gap-6 md:col-span-4 md:justify-end">
          <p className="t-small text-muted">
            © {year} {profile.name}
          </p>
          {site.footer.showBackToTop && <BackToTop />}
        </div>
      </div>
      {!view.sectionMap.contact && site.footer.note && <p className="t-small mt-6 text-muted">{site.footer.note}</p>}
    </footer>
  );
}
