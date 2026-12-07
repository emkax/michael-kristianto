import { periodSortKey } from "@/lib/dates";
import type { Content } from "./load";
import type {
  Achievement,
  Education,
  Experience,
  Profile,
  Project,
  SectionId,
  Site,
  SocialLink,
} from "./schema";

/*
 * Turns validated content into what the page renders: sorted lists, the
 * featured/archive split, navigation, and the links between skills and the
 * projects or roles that use them. Pure functions, no I/O.
 */

export interface SectionView {
  id: SectionId;
  label: string;
  title: string;
  intro?: string;
  nav: boolean;
}

export interface NavItem {
  id: SectionId;
  label: string;
  href: string;
}

export interface EvidenceRef {
  kind: "project" | "experience";
  id: string;
  title: string;
  detail: string;
  href: string;
}

export interface SkillView {
  key: string;
  name: string;
  evidence: EvidenceRef[];
}

export interface SkillCategoryView {
  id: string;
  title: string;
  description?: string;
  domain?: string;
  primary: boolean;
  items: SkillView[];
  /** Distinct projects and roles that use any skill in the category. */
  usedIn: EvidenceRef[];
}

export interface JourneyEntry {
  key: string;
  /** "YYYY-MM" or "YYYY". */
  date: string;
  year: string;
  /** Month label, or null when only the year is known. */
  month: string | null;
  kind: string;
  /** Short rank shown beside competition entries, e.g. "1st". */
  badge?: string;
  title: string;
  detail?: string;
  href?: string;
  external: boolean;
}

export interface JourneyYear {
  year: string;
  entries: JourneyEntry[];
}

export interface SiteView {
  content: Content;
  site: Site;
  profile: Profile;
  sections: SectionView[];
  sectionMap: Partial<Record<SectionId, SectionView>>;
  nav: NavItem[];
  featuredProjects: Project[];
  archiveProjects: Project[];
  experiences: Experience[];
  education: Education[];
  ranked: Achievement[];
  certifications: Achievement[];
  training: Achievement[];
  courses: Achievement[];
  skillDomains: { id: string; label: string }[];
  skillCategories: SkillCategoryView[];
  journey: JourneyYear[];
  social: SocialLink[];
  email?: string;
  /** "YYYY-MM" at build time; used for the length of current roles. */
  today: string;
}

export const projectAnchor = (id: string) => `project-${id}`;
export const experienceAnchor = (id: string) => `experience-${id}`;

/** "Scikit-learn" and "scikit learn" compare equal. */
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9+#]/g, "");

const byOrder = (a: { order?: number }, b: { order?: number }) =>
  (a.order ?? Number.POSITIVE_INFINITY) - (b.order ?? Number.POSITIVE_INFINITY);

function sortProjects(projects: Project[]): Project[] {
  return [...projects].sort((a, b) => byOrder(a, b) || (b.date ?? "").localeCompare(a.date ?? ""));
}

function sortByPeriod<T extends { order?: number; period: Experience["period"] }>(items: T[]): T[] {
  return [...items].sort((a, b) => byOrder(a, b) || periodSortKey(b.period).localeCompare(periodSortKey(a.period)));
}

function sortAchievements(items: Achievement[]): Achievement[] {
  // Keep the file order for equal dates so the author controls ties.
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => (b.item.date ?? "").localeCompare(a.item.date ?? "") || a.index - b.index)
    .map(({ item }) => item);
}

function buildSkillCategories(content: Content): SkillCategoryView[] {
  const sources: { ref: EvidenceRef; terms: Set<string> }[] = [
    ...content.projects.map((project) => ({
      ref: {
        kind: "project" as const,
        id: project.id,
        title: project.title,
        detail: project.category,
        href: `#${projectAnchor(project.id)}`,
      },
      terms: new Set(project.technologies.map(normalize)),
    })),
    ...content.experiences.map((experience) => ({
      ref: {
        kind: "experience" as const,
        id: experience.id,
        title: experience.organization,
        detail: experience.role,
        href: `#${experienceAnchor(experience.id)}`,
      },
      terms: new Set(experience.technologies.map(normalize)),
    })),
  ];

  return content.skills.categories.map((category) => {
    const items = category.items.map((item) => {
      const names = [item.name, ...item.aliases].map(normalize);
      const evidence = sources
        .filter((source) => names.some((name) => source.terms.has(name)))
        .map((source) => source.ref);
      return { key: `${category.id}:${normalize(item.name)}`, name: item.name, evidence };
    });
    const usedIn = new Map<string, EvidenceRef>();
    items.forEach((item) => item.evidence.forEach((ref) => usedIn.set(`${ref.kind}:${ref.id}`, ref)));
    return {
      id: category.id,
      title: category.title,
      description: category.description,
      domain: category.domain,
      primary: category.primary,
      items,
      usedIn: [...usedIn.values()],
    };
  });
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * The Journey section: dated entries from every content file, oldest first,
 * grouped by year. Each file decides what is included by default; any entry
 * can opt in or out with `journey: true / false`.
 */
function buildJourney(content: Content): JourneyYear[] {
  const entries: Omit<JourneyEntry, "year" | "month">[] = [];

  for (const role of content.experiences) {
    if (role.journey === false) continue;
    entries.push({
      key: `experience:${role.id}`,
      date: role.period.start,
      kind: "Role",
      title: `${role.role} at ${role.organization}`,
      detail: role.description,
      href: `#${experienceAnchor(role.id)}`,
      external: false,
    });
  }

  for (const school of content.education) {
    if (school.journey === false) continue;
    entries.push({
      key: `education:${school.id}`,
      date: school.period.start,
      kind: "Study",
      title: `Started ${school.program} at ${school.institution}`,
      detail: school.highlights[0],
      href: "#experience",
      external: false,
    });
  }

  for (const project of content.projects) {
    if (!project.date || project.journey === false || !(project.featured || project.journey)) continue;
    entries.push({
      key: `project:${project.id}`,
      date: project.date,
      kind: "Project",
      title: project.title,
      detail: project.description,
      href: `#${projectAnchor(project.id)}`,
      external: false,
    });
  }

  const defaults = new Set(["competition", "award", "hackathon", "certification", "training"]);
  const kinds: Record<string, string> = {
    competition: "Competition",
    award: "Award",
    hackathon: "Hackathon",
    certification: "Certification",
    training: "Training",
    course: "Course",
  };
  for (const item of content.achievements) {
    if (!item.date || item.journey === false || !(item.journey || defaults.has(item.type))) continue;
    const link = item.credentialUrl ?? item.url ?? undefined;
    entries.push({
      key: `achievement:${item.id}`,
      date: item.date,
      kind: kinds[item.type],
      badge: item.rank,
      title: item.title,
      detail: [item.result, item.issuer].filter(Boolean).join(", ") || undefined,
      href: link ?? "#recognition",
      external: Boolean(link),
    });
  }

  content.profile.journey.milestones.forEach((milestone, index) => {
    entries.push({
      key: `milestone:${index}`,
      date: milestone.date,
      kind: milestone.kind,
      title: milestone.title,
      detail: milestone.body,
      href: milestone.url ?? undefined,
      external: Boolean(milestone.url),
    });
  });

  // Oldest first. Year-only dates sort after the dated entries of that year.
  const sortKey = (date: string) => (date.length === 4 ? `${date}-13` : date);
  const sorted = entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => sortKey(a.entry.date).localeCompare(sortKey(b.entry.date)) || a.index - b.index)
    .map(({ entry }) => ({
      ...entry,
      year: entry.date.slice(0, 4),
      month: entry.date.length > 4 ? MONTHS[Number(entry.date.slice(5, 7)) - 1] : null,
    }));

  const years: JourneyYear[] = [];
  for (const entry of sorted) {
    const last = years[years.length - 1];
    if (last?.year === entry.year) last.entries.push(entry);
    else years.push({ year: entry.year, entries: [entry] });
  }
  return years;
}

export function buildView(content: Content): SiteView {
  const { site, profile } = content;
  const journey = buildJourney(content);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const hasContent: Record<SectionId, boolean> = {
    about: Boolean(profile.about.lead || profile.about.paragraphs.length || profile.about.principles.length),
    work: content.projects.length > 0,
    expertise: content.skills.categories.length > 0,
    experience: content.experiences.length > 0 || content.education.length > 0,
    journey: journey.length > 0,
    recognition: content.achievements.length > 0,
    contact: true,
  };

  // A section disappears when it is disabled or its file has no entries.
  const sections: SectionView[] = site.sections
    .filter((section) => section.enabled && hasContent[section.id])
    .map(({ id, label, title, intro, nav }) => ({ id, label, title, intro, nav }));

  const sectionMap = Object.fromEntries(sections.map((section) => [section.id, section])) as SiteView["sectionMap"];

  const sorted = sortProjects(content.projects);
  const featuredProjects = sorted.filter((project) => project.featured).slice(0, site.projects.featuredCount);
  const featuredIds = new Set(featuredProjects.map((project) => project.id));
  const archiveProjects = site.projects.showArchive ? sorted.filter((project) => !featuredIds.has(project.id)) : [];

  const achievements = sortAchievements(content.achievements);
  const social = content.social.filter((link) => link.enabled);
  const emailLink = social.find((link) => link.platform === "email");

  return {
    content,
    site,
    profile,
    sections,
    sectionMap,
    nav: sections.filter((section) => section.nav).map(({ id, label }) => ({ id, label, href: `#${id}` })),
    featuredProjects,
    archiveProjects,
    experiences: sortByPeriod(content.experiences),
    education: sortByPeriod(content.education),
    ranked: achievements.filter((a) => a.type === "competition" || a.type === "hackathon" || a.type === "award"),
    certifications: achievements.filter((a) => a.type === "certification"),
    training: achievements.filter((a) => a.type === "training"),
    courses: achievements.filter((a) => a.type === "course"),
    skillDomains: content.skills.domains.filter((domain) =>
      content.skills.categories.some((category) => category.domain === domain.id),
    ),
    skillCategories: buildSkillCategories(content),
    journey,
    social,
    email: profile.email ?? emailLink?.url.replace(/^mailto:/, ""),
    today,
  };
}
