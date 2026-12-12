"use client";

import { ArrowDownRight, ChevronDown, ArrowRight, X } from "lucide-react";
import { useState } from "react";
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

/** One discipline at a time keeps the project links close to their skills. */
export function SkillExplorer({ domains, categories }: Props) {
  const [domain, setDomain] = useState("all");
  const [current, setCurrent] = useState(categories[0].id);
  const [selected, setSelected] = useState<SkillView | null>(null);
  const visible = categories.filter((category) => domain === "all" || category.domain === domain);
  const active = visible.find((category) => category.id === current) ?? visible[0];
  const evidence = selected ? selected.evidence : active.usedIn;

  function chooseCategory(id: string) {
    setCurrent(id);
    setSelected(null);
  }

  return (
    <div className="skill-index">
      {domains.length > 1 && (
        <div role="group" aria-label="Filter skills by discipline" className="flex flex-wrap gap-2">
          {[{ id: "all", label: "All" }, ...domains].map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={domain === option.id}
              onClick={() => {
                const first = categories.find((category) => option.id === "all" || category.domain === option.id);
                if (!first) return;
                setDomain(option.id);
                chooseCategory(first.id);
              }}
              className="chip h-9 cursor-pointer hover:border-line-strong hover:text-fg aria-pressed:border-fg aria-pressed:bg-fg aria-pressed:text-bg"
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid-12 mt-7 items-start gap-y-4">
        <div className="rule-bottom col-span-5 hidden md:block" role="group" aria-label="Skill categories">
          {categories.map((category, i) => (
            <button
              key={category.id}
              className="category-choice rule-top"
              type="button"
              hidden={!visible.includes(category)}
              aria-controls="skill-panel"
              aria-pressed={category === active}
              data-cluster={i}
              data-cluster-size={category.items.length}
              onClick={() => chooseCategory(category.id)}
            >
              <span className="t-data">{String(i + 1).padStart(2, "0")}</span>
              {category.title}
              <ArrowRight aria-hidden="true" className="ml-auto size-5 shrink-0" />
            </button>
          ))}
        </div>
        <label className="relative col-span-12 md:hidden">
          <span className="sr-only">Skill category</span>
          <select value={active.id} onChange={(event) => chooseCategory(event.target.value)}
            className="w-full appearance-none truncate rounded-xl border border-line-strong bg-bg py-3 pr-10 pl-4 text-base">
            {visible.map((category) => <option key={category.id} value={category.id}>{category.title}</option>)}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2" />
        </label>

        <div id="skill-panel" className="surface col-span-12 p-6 md:col-span-7 md:p-8 lg:col-span-6 lg:col-start-7" data-spotlight>
          <div className="evidence-swap" key={active.id}>
            <h3 className="t-sub">{active.title}</h3>
            {active.description && <p className="t-small mt-3 text-muted">{active.description}</p>}
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-lg leading-snug tracking-tight">
              {active.items.map((skill) => (
                <li key={skill.key}>
                  <button type="button" className="skill py-1" aria-pressed={selected === skill} aria-controls="evidence"
                    data-evidence={skill.evidence.length > 0}
                    onClick={() => setSelected(selected === skill ? null : skill)}>
                    {skill.name}
                    {skill.evidence.length > 0 && (
                      <sup className="t-data ml-1 align-super text-[.58em] text-accent-text">
                        {skill.evidence.length}<span className="sr-only"> linked items</span>
                      </sup>
                    )}
                  </button>
                </li>
              ))}
            </ul>
            <div id="evidence" className="mt-8" aria-live="polite">
              <div className="mb-3 flex items-center justify-between">
                <p className="t-small text-muted">{selected ? `Where I used ${selected.name}` : "Related work"}</p>
                {selected && (
                  <button type="button" onClick={() => setSelected(null)}
                    className="flex size-8 cursor-pointer items-center justify-center text-muted hover:text-fg"
                    aria-label="Show all related work">
                    <X className="size-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              {evidence.length ? <EvidenceList refs={evidence} /> : (
                <p className="t-small rule-top pt-3 text-muted">No linked projects or roles yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
