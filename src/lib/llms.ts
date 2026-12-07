import type { Project } from "@/content/schema";
import { experienceAnchor, projectAnchor, type SiteView } from "@/content/view";
import { formatDate, formatPeriod } from "@/lib/dates";
import { siteUrl } from "@/lib/site-url";

function projectUrls(project: Project): string[] {
  const urls: string[] = [];
  if (project.links.github) urls.push(`Repository: ${project.links.github}`);
  if (project.links.demo) urls.push(`Demo: ${project.links.demo}`);
  if (project.links.paper) urls.push(`Paper: ${project.links.paper}`);
  project.links.other.forEach((item) => urls.push(`${item.label}: ${item.url}`));
  return urls;
}

/**
 * Concise, llmstxt.org-compliant Markdown index for AI assistants and crawlers.
 */
export function renderLlmsTxt(view: SiteView): string {
  const { profile, site, featuredProjects, archiveProjects, experiences, education, skillCategories, ranked, certifications, social, email } = view;
  const base = siteUrl(site).origin;
  const lines: string[] = [];

  const title = profile.handle ? `${profile.name} (${profile.handle})` : profile.name;
  lines.push(`# ${title} — ${profile.role}`);
  lines.push("");
  lines.push(`> ${profile.summary}`);
  lines.push("");

  lines.push("## Overview");
  lines.push(`- Website: ${base}/`);
  lines.push(`- Full Dossier: ${base}/llms-full.txt`);
  if (profile.location) lines.push(`- Location: ${profile.location}`);
  if (email) lines.push(`- Email: ${email}`);
  if (profile.availability.enabled) lines.push(`- Availability: ${profile.availability.label}`);
  for (const item of profile.now) {
    lines.push(`- ${item.label}: ${item.value}`);
  }
  if (education[0]) {
    const edu = education[0];
    const gpa = edu.gpa ? ` (GPA ${edu.gpa})` : "";
    lines.push(`- Education: ${edu.degree ? `${edu.degree}, ` : ""}${edu.program}, ${edu.institution}${gpa}`);
  }
  lines.push("");

  if (featuredProjects.length > 0) {
    lines.push("## Selected Projects");
    for (const p of featuredProjects) {
      const meta = [p.category, formatDate(p.date), p.context].filter(Boolean).join(" · ");
      const metrics = p.metrics.map((m) => `${m.label}: ${m.value}`).join("; ");
      const links = projectUrls(p).join(" | ");
      lines.push(`- [${p.title}](${base}/#${projectAnchor(p.id)}) (${meta}): ${p.description}`);
      if (metrics) lines.push(`  - Key metrics: ${metrics}`);
      if (p.technologies.length) lines.push(`  - Stack: ${p.technologies.join(", ")}`);
      if (links) lines.push(`  - ${links}`);
    }
    lines.push("");
  }

  if (archiveProjects.length > 0) {
    lines.push("## More Projects");
    for (const p of archiveProjects) {
      const primary = p.links.github ?? p.links.demo ?? p.links.paper ?? `${base}/#${projectAnchor(p.id)}`;
      const meta = [p.category, formatDate(p.date)].filter(Boolean).join(" · ");
      lines.push(`- [${p.title}](${primary}) (${meta}): ${p.description}`);
    }
    lines.push("");
  }

  if (experiences.length > 0) {
    lines.push("## Experience");
    for (const exp of experiences) {
      lines.push(`- [${exp.role} at ${exp.organization}](${base}/#${experienceAnchor(exp.id)}) (${formatPeriod(exp.period)}): ${exp.description ?? exp.organizationSummary ?? ""}`.trim());
    }
    lines.push("");
  }

  if (skillCategories.length > 0) {
    lines.push("## Skills");
    for (const cat of skillCategories) {
      lines.push(`- ${cat.title}: ${cat.items.map((i) => i.name).join(", ")}`);
    }
    lines.push("");
  }

  if (ranked.length > 0 || certifications.length > 0) {
    lines.push("## Recognition");
    for (const item of ranked) {
      const parts = [item.rank, item.title, item.issuer, formatDate(item.date), item.result].filter(Boolean);
      lines.push(`- ${parts.join(" — ")}`);
    }
    for (const cert of certifications) {
      const parts = [cert.title, cert.issuer, formatDate(cert.date)].filter(Boolean);
      lines.push(`- Certification: ${parts.join(" — ")}`);
    }
    lines.push("");
  }

  if (social.length > 0) {
    lines.push("## Links");
    for (const link of social) {
      lines.push(`- [${link.label}](${link.url})${link.handle ? ` (${link.handle})` : ""}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

/**
 * Complete machine-readable portfolio dossier for deep LLM context retrieval.
 */
export function renderLlmsFullTxt(view: SiteView): string {
  const {
    profile,
    site,
    featuredProjects,
    archiveProjects,
    experiences,
    education,
    skillCategories,
    ranked,
    certifications,
    training,
    courses,
    journey,
    social,
    email,
  } = view;
  const base = siteUrl(site).origin;
  const lines: string[] = [];

  const title = profile.handle ? `${profile.name} (${profile.handle})` : profile.name;
  lines.push(`# ${title} — ${profile.role}`);
  lines.push("");
  lines.push(`> ${profile.summary}`);
  lines.push("");
  lines.push(`Canonical URL: ${base}/`);
  if (profile.location) lines.push(`Location: ${profile.location}`);
  if (email) lines.push(`Email: ${email}`);
  lines.push("");

  if (profile.about.lead || profile.about.paragraphs.length > 0) {
    lines.push("## About");
    if (profile.about.lead) {
      lines.push(profile.about.lead);
      lines.push("");
    }
    for (const para of profile.about.paragraphs) {
      lines.push(para);
      lines.push("");
    }
    if (profile.about.numbers.length > 0) {
      lines.push("### Key Numbers");
      for (const n of profile.about.numbers) {
        lines.push(`- **${n.value}**: ${n.label}`);
      }
      lines.push("");
    }
    if (profile.about.principles.length > 0) {
      lines.push("### Engineering Principles");
      profile.about.principles.forEach((p, idx) => {
        lines.push(`${idx + 1}. **${p.title}** (${p.stage ?? `Step ${idx + 1}`}): ${p.body}`);
      });
      lines.push("");
    }
    if (profile.about.interests.length > 0) {
      lines.push("### Outside the Models");
      for (const interest of profile.about.interests) {
        const extraLinks = interest.links.map((l) => `[${l.label}](${l.url})`).join(", ");
        lines.push(`- **${interest.title}**: ${interest.body}${extraLinks ? ` (${extraLinks})` : ""}`);
      }
      lines.push("");
    }
  }

  if (featuredProjects.length > 0) {
    lines.push("## Selected Case Studies");
    lines.push("");
    for (const p of featuredProjects) {
      lines.push(`### ${p.title}`);
      const meta = [p.category, formatDate(p.date), p.context, p.role].filter(Boolean).join(" · ");
      if (meta) lines.push(`*${meta}*`);
      lines.push("");
      lines.push(p.description);
      lines.push("");
      if (p.objective) lines.push(`- **Objective**: ${p.objective}`);
      if (p.problem) lines.push(`- **Problem**: ${p.problem}`);
      if (p.contribution) lines.push(`- **Contribution**: ${p.contribution}`);
      if (p.challenges.length > 0) {
        lines.push("- **Challenges**:");
        p.challenges.forEach((c) => lines.push(`  - ${c}`));
      }
      if (p.approach.length > 0) {
        lines.push("- **Approach**:");
        p.approach.forEach((step, idx) => lines.push(`  ${idx + 1}. ${step}`));
      }
      if (p.results) {
        lines.push(`- **Benchmark (${p.results.title})**:`);
        for (const item of p.results.items) {
          const val = `${item.value.toFixed(p.results.decimals)}${p.results.unit}`;
          const note = item.note ? ` (${item.note})` : "";
          const mark = item.highlight ? " [best/selected]" : "";
          lines.push(`  - ${item.label}: ${val}${note}${mark}`);
        }
      }
      if (p.outcome) lines.push(`- **Outcome**: ${p.outcome}`);
      if (p.metrics.length > 0) {
        lines.push(`- **Metrics**: ${p.metrics.map((m) => `${m.label}: ${m.value}`).join(" | ")}`);
      }
      if (p.facts.length > 0) {
        lines.push(`- **Facts**: ${p.facts.map((f) => `${f.label}: ${f.value}`).join(" | ")}`);
      }
      if (p.technologies.length > 0) {
        lines.push(`- **Technologies**: ${p.technologies.join(", ")}`);
      }
      const urls = projectUrls(p);
      if (urls.length > 0) {
        lines.push(`- **Links**: ${urls.join(" | ")}`);
      }
      lines.push("");
    }
  }

  if (archiveProjects.length > 0) {
    lines.push("## Additional Projects");
    for (const p of archiveProjects) {
      const urls = projectUrls(p).join(" | ");
      lines.push(`- **${p.title}** (${[p.category, formatDate(p.date)].filter(Boolean).join(", ")}): ${p.description} [Stack: ${p.technologies.join(", ")}]${urls ? ` — ${urls}` : ""}`);
    }
    lines.push("");
  }

  if (experiences.length > 0) {
    lines.push("## Work Experience");
    lines.push("");
    for (const exp of experiences) {
      lines.push(`### ${exp.role} — ${exp.organization}`);
      lines.push(`*${[formatPeriod(exp.period), exp.type, exp.location].filter(Boolean).join(" · ")}*`);
      if (exp.organizationUrl) lines.push(`Organization URL: ${exp.organizationUrl}`);
      lines.push("");
      if (exp.description) lines.push(exp.description);
      if (exp.organizationSummary) lines.push(exp.organizationSummary);
      lines.push("");
      if (exp.focus.length > 0) {
        for (const area of exp.focus) {
          lines.push(`- **${area.title}**`);
          if (area.context) lines.push(`  - Context: ${area.context}`);
          lines.push(`  - Work: ${area.work}`);
          if (area.result) lines.push(`  - Result: ${area.result}`);
        }
      }
      for (const r of exp.responsibilities) lines.push(`- ${r}`);
      for (const a of exp.achievements) lines.push(`- ${a}`);
      if (exp.technologies.length > 0) lines.push(`- Stack: ${exp.technologies.join(", ")}`);
      if (exp.methods.length > 0) lines.push(`- Methods: ${exp.methods.join(", ")}`);
      lines.push("");
    }
  }

  if (education.length > 0) {
    lines.push("## Education");
    for (const edu of education) {
      lines.push(`- **${edu.degree ? `${edu.degree}, ` : ""}${edu.program}** — ${edu.institution} (${formatPeriod(edu.period)})${edu.gpa ? `, GPA: ${edu.gpa}` : ""}`);
      for (const h of edu.highlights) lines.push(`  - ${h}`);
      for (const a of edu.activities) lines.push(`  - ${a}`);
    }
    lines.push("");
  }

  if (skillCategories.length > 0) {
    lines.push("## Expertise & Skills");
    for (const cat of skillCategories) {
      lines.push(`- **${cat.title}**: ${cat.items.map((i) => i.name).join(", ")}`);
    }
    lines.push("");
  }

  if (ranked.length + certifications.length + training.length + courses.length > 0) {
    lines.push("## Recognition, Certifications & Training");
    for (const item of ranked) {
      lines.push(`- **${item.rank ? `${item.rank} — ` : ""}${item.title}** (${[item.issuer, formatDate(item.date), item.result].filter(Boolean).join(", ")})${item.description ? `: ${item.description}` : ""}`);
    }
    for (const cert of certifications) {
      lines.push(`- **Certification**: ${cert.title} (${[cert.issuer, formatDate(cert.date), cert.validUntil ? `valid until ${formatDate(cert.validUntil)}` : ""].filter(Boolean).join(", ")})`);
    }
    for (const tr of training) {
      lines.push(`- **Training**: ${tr.title} (${[tr.issuer, formatDate(tr.date)].filter(Boolean).join(", ")})`);
    }
    if (courses.length > 0) {
      lines.push(`- **Completed Courses (${courses.length})**: ${courses.map((c) => `${c.title} (${c.issuer ?? ""}${c.date ? ` ${formatDate(c.date)}` : ""})`).join("; ")}`);
    }
    lines.push("");
  }

  if (journey.length > 0) {
    lines.push("## Timeline");
    for (const yr of journey) {
      lines.push(`### ${yr.year}`);
      for (const entry of yr.entries) {
        const when = entry.month ? `${entry.month} ${entry.year}` : entry.year;
        const badge = entry.badge ? ` [${entry.badge}]` : "";
        lines.push(`- **${when}** · ${entry.kind}${badge}: ${entry.title}${entry.detail ? ` — ${entry.detail}` : ""}`);
      }
      lines.push("");
    }
  }

  if (social.length > 0) {
    lines.push("## Contact & Profiles");
    if (email) lines.push(`- Email: mailto:${email}`);
    for (const link of social) {
      lines.push(`- ${link.label}: ${link.url}${link.handle ? ` (${link.handle})` : ""}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}
