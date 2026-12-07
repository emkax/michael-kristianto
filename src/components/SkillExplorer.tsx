"use client";

import { ArrowDownRight, X } from "lucide-react";
import { useMemo, useState } from "react";
import type { EvidenceRef, SkillCategoryView, SkillView } from "@/content/view";

interface Props {
  domains: { id: string; label: string }[];
  categories: SkillCategoryView[];
}

function EvidenceList({ refs, onPick }: { refs: EvidenceRef[]; onPick?: () => void }) {
  return (
    <ul className="flex flex-col">
      {refs.map((ref) => (
        <li key={`${ref.kind}-${ref.id}`} className="rule-top">
          <a href={ref.href} onClick={onPick} className="group flex items-start justify-between gap-4 py-2.5">
            <span>
              <span className="block text-[0.9375rem] group-hover:text-accent-text">{ref.title}</span>
              <span className="t-small block text-muted">
                {ref.kind === "project" ? "Project" : "Role"}, {ref.detail}
              </span>
            </span>
            <ArrowDownRight
              className="mt-1 size-4 shrink-0 text-muted transition-transform duration-500 group-hover:translate-x-0.5 group-hover:translate-y-0.5"
              aria-hidden="true"
            />
          </a>
        </li>
      ))}
    </ul>
  );
}

function usage(refs: EvidenceRef[]) {
  const projects = refs.filter((ref) => ref.kind === "project").length;
  const roles = refs.length - projects;
  const parts = [];
  if (projects) parts.push(`${projects} project${projects === 1 ? "" : "s"}`);
  if (roles) parts.push(`${roles} role${roles === 1 ? "" : "s"}`);
  return parts.join(", ");
}

/**
 * Skills as discipline cards rather than ratings. Each card says where the
 * discipline was applied; selecting a skill lists the exact projects and
 * roles on this page that use it. Filtering dims other disciplines instead
 * of removing them, so the layout never jumps.
 */
export function SkillExplorer({ domains, categories }: Props) {
  const [domain, setDomain] = useState<string>("all");
  const [selected, setSelected] = useState<SkillView | null>(null);

  const linked = useMemo(
    () => categories.reduce((sum, category) => sum + category.items.filter((item) => item.evidence.length > 0).length, 0),
    [categories],
  );
  const total = categories.reduce((sum, category) => sum + category.items.length, 0);
  const choose = (skill: SkillView) => setSelected((current) => (current?.key === skill.key ? null : skill));

  return (
    <div className="mt-14 md:mt-20">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        {domains.length > 1 && (
          <div role="group" aria-label="Filter skills by discipline" className="flex flex-wrap gap-2">
            {[{ id: "all", label: "All" }, ...domains].map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={domain === option.id}
                onClick={() => setDomain(option.id)}
                className="chip cursor-pointer transition-colors duration-300 hover:border-line-strong hover:text-fg aria-pressed:border-fg aria-pressed:bg-fg aria-pressed:text-bg"
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
        <p className="t-small text-muted">
          {linked} of {total} skills link to work on this page. Select one to see where.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-[var(--col-gap)] md:grid-cols-2 xl:grid-cols-3">
        {categories.map((category, categoryIndex) => {
          const dimmed = domain !== "all" && category.domain !== domain;
          const picked = selected && category.items.some((item) => item.key === selected.key) ? selected : null;
          return (
            <section
              key={category.id}
              aria-labelledby={`skills-${category.id}`}
              className={`skill-card surface flex flex-col p-6 md:p-7 ${category.primary ? "skill-card-primary" : ""}`}
              data-dimmed={dimmed}
              data-reveal="fade"
              data-spotlight
              data-cluster={categoryIndex}
              data-cluster-size={category.items.length}
              inert={dimmed}
            >
              <div className="flex items-baseline justify-between gap-4">
                <h3 id={`skills-${category.id}`} className="text-lg font-[520] tracking-[-0.015em]">
                  {category.title}
                </h3>
                {category.usedIn.length > 0 && <p className="t-data shrink-0 text-muted">{usage(category.usedIn)}</p>}
              </div>
              {category.description && <p className="t-small mt-2 text-muted">{category.description}</p>}

              <ul
                className={`mt-6 flex flex-wrap gap-x-[0.85em] gap-y-1 ${
                  category.primary
                    ? "text-[clamp(1.15rem,1.45vw,1.38rem)] leading-[1.4] tracking-[-0.018em] [font-variation-settings:'wdth'_104]"
                    : "text-[clamp(1rem,1.15vw,1.1rem)] leading-[1.55] tracking-[-0.01em]"
                }`}
              >
                {category.items.map((skill) => (
                  <li key={skill.key}>
                    <button
                      type="button"
                      className="skill"
                      aria-pressed={selected?.key === skill.key}
                      aria-controls={`skills-${category.id}-evidence`}
                      data-evidence={skill.evidence.length > 0}
                      onClick={() => choose(skill)}
                    >
                      {skill.name}
                      {skill.evidence.length > 0 && (
                        <sup className="t-data ml-0.5 align-super text-[0.55em] text-accent-text">
                          {skill.evidence.length}
                          <span className="sr-only"> linked {skill.evidence.length === 1 ? "item" : "items"}</span>
                        </sup>
                      )}
                    </button>
                  </li>
                ))}
              </ul>

              <div id={`skills-${category.id}-evidence`} className="mt-auto pt-6" aria-live="polite">
                {picked ? (
                  <div key={picked.key} className="evidence-swap">
                    <div className="mb-2 flex items-center justify-between gap-4">
                      <p className="t-small">
                        <span className="text-muted">Where I used </span>
                        {picked.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => setSelected(null)}
                        className="-mr-1.5 flex size-8 items-center justify-center rounded-full text-muted hover:text-fg"
                        aria-label={`Close ${picked.name}`}
                      >
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                    {picked.evidence.length > 0 ? (
                      <EvidenceList refs={picked.evidence} onPick={() => setSelected(null)} />
                    ) : (
                      <p className="t-small rule-top pt-3 text-muted">
                        Not linked to a project on this site yet. It comes from coursework, competitions or day-to-day practice.
                      </p>
                    )}
                  </div>
                ) : (
                  category.usedIn.length > 0 && (
                    <p className="t-small rule-top pt-3 text-muted">
                      <span className="text-faint">Applied in </span>
                      {category.usedIn
                        .slice(0, 4)
                        .map((ref) => ref.title)
                        .join(", ")}
                      {category.usedIn.length > 4 && ` and ${category.usedIn.length - 4} more`}
                    </p>
                  )
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
