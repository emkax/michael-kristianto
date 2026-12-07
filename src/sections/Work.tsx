import { ArrowUpRight } from "lucide-react";
import { BrandIcon } from "@/components/BrandIcon";
import { CaseToggle } from "@/components/CaseToggle";
import { ProjectMedia, type MediaImage } from "@/components/ProjectMedia";
import { ProjectVisual, visualDescriptions } from "@/components/ProjectVisual";
import { ResultsChart } from "@/components/ResultsChart";
import { SectionHeading } from "@/components/SectionHeading";
import type { Project } from "@/content/schema";
import { projectAnchor, type SectionView, type SiteView } from "@/content/view";
import { formatDate, yearOf } from "@/lib/dates";

function ExternalLink({ href, children, className = "" }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function ProjectLinks({ project }: { project: Project }) {
  const { github, demo, paper, other } = project.links;
  const items = [
    github && { href: github, label: "Repository", icon: <BrandIcon platform="github" className="size-4" /> },
    demo && { href: demo, label: "Live demo", icon: <ArrowUpRight className="size-4" aria-hidden="true" /> },
    paper && { href: paper, label: "Paper", icon: <ArrowUpRight className="size-4" aria-hidden="true" /> },
    ...other.map((link) => ({ href: link.url, label: link.label, icon: <ArrowUpRight className="size-4" aria-hidden="true" /> })),
  ].filter(Boolean) as { href: string; label: string; icon: React.ReactNode }[];

  if (items.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-2">
      {items.map((item) => (
        <li key={item.href}>
          <ExternalLink href={item.href} className="link-line inline-flex items-center gap-2 pb-0.5 text-[0.9375rem]">
            {item.icon}
            {item.label}
          </ExternalLink>
        </li>
      ))}
    </ul>
  );
}

function mediaFor(project: Project): MediaImage[] {
  if (project.gallery.length > 0) return project.gallery;
  if (project.image) return [{ src: project.image, alt: project.imageAlt ?? project.title }];
  return [];
}

function Block({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className} data-case-part>
      <h4 className="t-small mb-3 text-muted">{title}</h4>
      {children}
    </div>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((item) => (
        <li key={item} className="t-small grid grid-cols-[0.9rem_1fr] gap-2">
          <span className="mt-[0.62em] h-px w-2.5 bg-accent" aria-hidden="true" />
          {item}
        </li>
      ))}
    </ul>
  );
}

/** The expanded story: context, method, results, outcome. */
function CasePanel({ project, panelId }: { project: Project; panelId: string }) {
  return (
    <div id={panelId} role="region" aria-label={`${project.title} case study`} className="col-span-12 h-0 overflow-hidden opacity-0" inert>
      <div className="case-panel grid-12 gap-y-12 rule-top pt-10 pb-6">
        {(project.objective || project.problem) && (
          <Block title="Context" className="col-span-12 md:col-span-6 lg:col-span-4">
            {project.objective && <p className="text-lg leading-snug">{project.objective}</p>}
            {project.problem && <p className="t-small mt-4 text-muted">{project.problem}</p>}
          </Block>
        )}
        {project.contribution && (
          <Block title="My contribution" className="col-span-12 md:col-span-6 lg:col-span-4">
            <p className="t-small">{project.contribution}</p>
          </Block>
        )}
        {project.challenges.length > 0 && (
          <Block title="What made it hard" className="col-span-12 md:col-span-6 lg:col-span-4">
            <Bullets items={project.challenges} />
          </Block>
        )}

        {project.approach.length > 0 && (
          <Block title="Approach" className="col-span-12 lg:col-span-6">
            <ol className="flex flex-col">
              {project.approach.map((step, index) => (
                <li key={step} className="rule-top grid grid-cols-[2.5rem_1fr] gap-3 py-4">
                  <span className="t-data pt-0.5 text-accent-text">{String(index + 1).padStart(2, "0")}</span>
                  <span className="t-small">{step}</span>
                </li>
              ))}
            </ol>
          </Block>
        )}
        {project.results && (
          <div className="col-span-12 lg:col-span-5 lg:col-start-8" data-case-part>
            <h4 className="t-small mb-3 text-muted">Results</h4>
            <div className="surface p-5 md:p-6">
              <ResultsChart chart={project.results} id={project.id} />
            </div>
          </div>
        )}

        {(project.outcome || project.facts.length > 0) && (
          <div className="col-span-12 grid-12 gap-y-8" data-case-part>
            {project.outcome && (
              <div className="col-span-12 lg:col-span-7">
                <h4 className="t-small mb-3 text-muted">Outcome</h4>
                <p className="text-[clamp(1.15rem,1.6vw,1.4rem)] leading-snug tracking-[-0.01em] [font-variation-settings:'wdth'_104]">
                  {project.outcome}
                </p>
              </div>
            )}
            {project.facts.length > 0 && (
              <dl className="col-span-12 grid grid-cols-2 gap-x-6 lg:col-span-5 lg:col-start-8">
                {project.facts.map((fact) => (
                  <div key={fact.label} className="rule-top py-3">
                    <dt className="t-small text-muted">{fact.label}</dt>
                    <dd className="t-small mt-0.5 text-fg">{fact.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        )}

        {project.technologies.length > 0 && (
          <Block title="Stack" className="col-span-12">
            <ul className="flex flex-wrap gap-1.5">
              {project.technologies.map((tech) => (
                <li key={tech} className="chip chip-hover">
                  {tech}
                </li>
              ))}
            </ul>
          </Block>
        )}
      </div>
    </div>
  );
}

function CaseStudy({ project, index }: { project: Project; index: number }) {
  const flip = index % 2 === 1;
  const panelId = `${projectAnchor(project.id)}-details`;
  const hasDetails = Boolean(
    project.problem || project.contribution || project.approach.length || project.results || project.outcome,
  );
  const meta = [formatDate(project.date), project.context].filter(Boolean);
  const description = project.imageAlt ?? visualDescriptions[project.visual];
  const images = mediaFor(project);

  return (
    <article id={projectAnchor(project.id)} aria-labelledby={`${project.id}-title`} className="case grid-12 gap-y-8 rule-top pt-6 md:gap-y-12 md:pt-8">
      <div className="col-span-12 flex flex-wrap items-baseline gap-x-4 gap-y-1 md:col-span-3 md:flex-col" data-reveal="fade">
        <p className="t-small text-fg">{project.category}</p>
        {meta.map((item) => (
          <p key={item} className="t-small text-muted">
            {item}
          </p>
        ))}
      </div>

      <div className="col-span-12 md:col-span-9">
        <h3 id={`${project.id}-title`} className="t-heading max-w-[18ch]" data-reveal="lines">
          {project.title}
        </h3>
        {project.subtitle && <p className="t-small mt-3 text-muted">{project.subtitle}</p>}
      </div>

      <div className={`col-span-12 md:row-start-2 md:col-span-7 ${flip ? "md:col-start-6" : "md:col-start-1"}`}>
        <ProjectMedia
          images={images}
          panelId={hasDetails ? panelId : undefined}
          visual={images.length === 0 ? <ProjectVisual pattern={project.visual} id={project.id} label={description} /> : undefined}
        />
      </div>

      <div
        className={`col-span-12 flex flex-col gap-8 md:row-start-2 md:col-span-4 ${flip ? "md:col-start-1" : "md:col-start-9"}`}
        data-reveal="stagger"
      >
        <p className="text-lg leading-snug [font-variation-settings:'wdth'_102]">{project.description}</p>

        {project.role && (
          <p className="t-small flex flex-col gap-1">
            <span className="text-muted">My role</span>
            <span>{project.role}</span>
          </p>
        )}

        {project.metrics.length > 0 && (
          // Long values ("5.44 → 2.84 MB") need a full row; keep the whole list in one rhythm.
          <dl className={`grid gap-x-6 gap-y-6 ${project.metrics.some((m) => m.value.length > 8) ? "grid-cols-1" : "grid-cols-2"}`}>
            {project.metrics.map((metric) => (
              <div key={metric.label} className="rule-top flex flex-col gap-2 pt-3">
                <dt className="t-small order-2 text-muted">{metric.label}</dt>
                <dd className="t-metric order-1 whitespace-nowrap text-fg">{metric.value}</dd>
              </div>
            ))}
          </dl>
        )}

        <ProjectLinks project={project} />
        {hasDetails && <CaseToggle target={panelId} title={project.title} />}
      </div>

      {hasDetails && <CasePanel project={project} panelId={panelId} />}
    </article>
  );
}

function Archive({ title, projects }: { title: string; projects: Project[] }) {
  return (
    <div className="mt-28 md:mt-40">
      <div className="mb-6 flex items-baseline justify-between gap-4" data-reveal="fade">
        <h3 className="t-sub">{title}</h3>
        <p className="t-data text-muted">
          {projects.length}
          <span className="sr-only"> {projects.length === 1 ? "project" : "projects"}</span>
        </p>
      </div>
      <ul className="rule-bottom">
        {projects.map((project) => {
          const primary = project.links.github ?? project.links.demo ?? project.links.paper;
          return (
            <li
              key={project.id}
              id={projectAnchor(project.id)}
              className="archive-row grid-12 relative items-baseline gap-y-2 rule-top px-0 py-5 md:px-3"
              data-reveal="fade"
              data-spotlight
            >
              <span className="t-data col-span-2 text-muted md:col-span-1">{yearOf(project.date)}</span>
              <div className="col-span-10 md:col-span-5">
                {primary ? (
                  <ExternalLink href={primary} className="text-xl font-[520] tracking-[-0.015em] after:absolute after:inset-0">
                    {project.title}
                  </ExternalLink>
                ) : (
                  <span className="text-xl font-[520] tracking-[-0.015em]">{project.title}</span>
                )}
                <p className="t-small mt-1 max-w-[60ch] text-muted">{project.description}</p>
              </div>
              <p className="t-small col-span-6 col-start-3 text-muted md:col-span-2 md:col-start-auto">{project.category}</p>
              <ul className="hidden flex-wrap gap-1 md:col-span-3 md:flex" aria-label="Technologies">
                {project.technologies.slice(0, 4).map((tech) => (
                  <li key={tech} className="chip h-6 px-2 text-[0.75rem]">
                    {tech}
                  </li>
                ))}
              </ul>
              <div className="relative z-10 col-span-4 flex items-center justify-end gap-4 md:col-span-1">
                {project.links.demo && project.links.demo !== primary && (
                  <ExternalLink href={project.links.demo} className="t-small text-muted hover:text-fg">
                    Demo
                  </ExternalLink>
                )}
                {primary && <ArrowUpRight className="archive-arrow size-5 text-muted" aria-hidden="true" />}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function Work({ view, section }: { view: SiteView; section: SectionView }) {
  const { featuredProjects, archiveProjects, site } = view;
  return (
    <section id="work" aria-labelledby="work-title" className="section-space shell">
      <SectionHeading section={section} />
      <div className="mt-20 flex flex-col gap-28 md:mt-28 md:gap-44">
        {featuredProjects.map((project, index) => (
          <CaseStudy key={project.id} project={project} index={index} />
        ))}
      </div>
      {archiveProjects.length > 0 && <Archive title={site.projects.archiveTitle} projects={archiveProjects} />}
    </section>
  );
}
