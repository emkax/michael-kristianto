import fs from "node:fs";
import path from "node:path";
import { LineCounter, parseDocument, type Document } from "yaml";
import type { z } from "zod";
import {
  achievementsFileSchema,
  educationFileSchema,
  experienceFileSchema,
  profileSchema,
  projectsFileSchema,
  siteSchema,
  skillsFileSchema,
  socialFileSchema,
  type Achievement,
  type Education,
  type Experience,
  type Profile,
  type Project,
  type Site,
  type Skills,
  type SocialLink,
} from "./schema";

/*
 * Reads every YAML file in /content, validates it, and runs cross-file checks.
 * Plain Node code with no Next.js imports, so the validation script
 * (scripts/validate-content.ts) and the website use exactly the same rules.
 */

export type IssueLevel = "error" | "warning";

export interface ContentIssue {
  level: IssueLevel;
  /** File relative to the project root, e.g. "content/projects.yaml". */
  file: string;
  /** 1-based line in the YAML file, when it can be located. */
  line?: number;
  /** Readable location inside the file, e.g. `projects[2] "my-id" → links.github`. */
  location?: string;
  message: string;
}

export interface Content {
  site: Site;
  profile: Profile;
  projects: Project[];
  experiences: Experience[];
  education: Education[];
  achievements: Achievement[];
  skills: Skills;
  social: SocialLink[];
}

export interface LoadOptions {
  /** Project root. Defaults to process.cwd(). */
  rootDir?: string;
  /**
   * When true, a project image that does not exist in /public is an error.
   * When false it becomes a warning and the project falls back to its
   * generated visual, so a missing file never breaks the page.
   */
  strictAssets?: boolean;
}

export interface LoadResult {
  content: Content | null;
  issues: ContentIssue[];
}

interface ParsedFile {
  data: unknown;
  doc?: Document;
  lines?: LineCounter;
}

const CONTENT_DIR = "content";

function readYaml(rootDir: string, name: string, required: boolean, issues: ContentIssue[]): ParsedFile | null {
  const file = `${CONTENT_DIR}/${name}`;
  const fullPath = path.join(rootDir, CONTENT_DIR, name);

  if (!fs.existsSync(fullPath)) {
    if (required) {
      issues.push({ level: "error", file, message: "This file is required but was not found." });
    }
    return null;
  }

  const source = fs.readFileSync(fullPath, "utf8");
  const lines = new LineCounter();
  const doc = parseDocument(source, { lineCounter: lines, prettyErrors: false });

  for (const error of doc.errors) {
    const line = error.linePos?.[0]?.line;
    issues.push({ level: "error", file, line, message: `YAML syntax error: ${error.message.split("\n")[0]}` });
  }
  if (doc.errors.length > 0) return null;

  for (const warning of doc.warnings) {
    issues.push({ level: "warning", file, line: warning.linePos?.[0]?.line, message: warning.message });
  }

  return { data: doc.toJS() ?? {}, doc, lines };
}

/** Builds `projects[2] "my-id" → links.github` from a Zod issue path. */
function describePath(data: unknown, issuePath: PropertyKey[]): string | undefined {
  if (issuePath.length === 0) return undefined;
  const parts: string[] = [];
  let cursor: unknown = data;

  for (const key of issuePath) {
    if (typeof key === "number") {
      const item = Array.isArray(cursor) ? cursor[key] : undefined;
      const id = item && typeof item === "object" && "id" in item ? (item as { id: unknown }).id : undefined;
      const label = `[${key}]${typeof id === "string" ? ` "${id}"` : ""}`;
      if (parts.length > 0) parts[parts.length - 1] += label;
      else parts.push(label);
      cursor = item;
    } else {
      parts.push(String(key));
      cursor = cursor && typeof cursor === "object" ? (cursor as Record<PropertyKey, unknown>)[key] : undefined;
    }
  }
  return parts.join(" → ");
}

/** Finds the line of the deepest existing node along a path. */
function lineFor(parsed: ParsedFile, issuePath: PropertyKey[]): number | undefined {
  if (!parsed.doc || !parsed.lines) return undefined;
  for (let depth = issuePath.length; depth >= 0; depth--) {
    const node = parsed.doc.getIn(issuePath.slice(0, depth) as (string | number)[], true) as
      | { range?: [number, number, number] }
      | undefined;
    if (node && typeof node === "object" && node.range) {
      return parsed.lines.linePos(node.range[0]).line;
    }
  }
  return undefined;
}

function validate<S extends z.ZodType>(
  schema: S,
  parsed: ParsedFile | null,
  name: string,
  issues: ContentIssue[],
): z.output<S> | null {
  const input = parsed?.data ?? {};
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  for (const issue of result.error.issues) {
    issues.push({
      level: "error",
      file: `${CONTENT_DIR}/${name}`,
      line: parsed ? lineFor(parsed, issue.path) : undefined,
      location: describePath(input, issue.path),
      message: issue.message,
    });
  }
  return null;
}

function checkUniqueIds(items: { id: string }[], file: string, collection: string, issues: ContentIssue[]) {
  const seen = new Map<string, number>();
  items.forEach((item, index) => {
    const first = seen.get(item.id);
    if (first !== undefined) {
      issues.push({
        level: "error",
        file,
        location: `${collection}[${index}] "${item.id}"`,
        message: `Duplicate id "${item.id}" (also used by ${collection}[${first}]). Every id must be unique.`,
      });
    } else {
      seen.set(item.id, index);
    }
  });
}

function crossCheck(content: Content, rootDir: string, strictAssets: boolean, issues: ContentIssue[]) {
  const { site, profile, projects, experiences, education, achievements, skills, social } = content;

  checkUniqueIds(projects, "content/projects.yaml", "projects", issues);
  checkUniqueIds(experiences, "content/experience.yaml", "experiences", issues);
  checkUniqueIds(education, "content/education.yaml", "education", issues);
  checkUniqueIds(achievements, "content/achievements.yaml", "achievements", issues);
  checkUniqueIds(skills.categories, "content/skills.yaml", "categories", issues);
  checkUniqueIds(skills.domains, "content/skills.yaml", "domains", issues);
  checkUniqueIds(social, "content/social.yaml", "links", issues);
  checkUniqueIds(site.sections, "content/site.yaml", "sections", issues);

  // Skill categories must point at a declared domain, otherwise filtering hides them.
  const domainIds = new Set(skills.domains.map((domain) => domain.id));
  skills.categories.forEach((category, index) => {
    if (category.domain && domainIds.size > 0 && !domainIds.has(category.domain)) {
      issues.push({
        level: "error",
        file: "content/skills.yaml",
        location: `categories[${index}] "${category.id}" → domain`,
        message: `Unknown domain "${category.domain}". Declare it under "domains" or use one of: ${[...domainIds].join(", ")}.`,
      });
    }
  });

  // Same-page anchors in the hero must point at a visible section.
  const enabledSections = new Set(site.sections.filter((s) => s.enabled).map((s) => s.id as string));
  site.hero.actions.forEach((action, index) => {
    if (action.href.startsWith("#")) {
      const target = action.href.slice(1);
      if (target !== "top" && !enabledSections.has(target)) {
        issues.push({
          level: "warning",
          file: "content/site.yaml",
          location: `hero → actions[${index}] → href`,
          message: `"${action.href}" does not match an enabled section. The button will not scroll anywhere.`,
        });
      }
    }
  });

  // Local images must exist in /public.
  projects.forEach((project, index) => {
    project.gallery.forEach((item, galleryIndex) => {
      if (!item.src.startsWith("/")) return;
      if (!fs.existsSync(path.join(rootDir, "public", item.src))) {
        issues.push({
          level: "error",
          file: "content/projects.yaml",
          location: `projects[${index}] "${project.id}" → gallery[${galleryIndex}] → src`,
          message: `Image not found at public${item.src}.`,
        });
      }
    });
    if (project.results?.max !== undefined) {
      const { min, max, items } = project.results;
      items.forEach((item, itemIndex) => {
        if (item.value < min || item.value > (max ?? Infinity)) {
          issues.push({
            level: "error",
            file: "content/projects.yaml",
            location: `projects[${index}] "${project.id}" → results → items[${itemIndex}]`,
            message: `Value ${item.value} is outside the chart range ${min}–${max}.`,
          });
        }
      });
    }
    if (!project.image) return;
    if (!project.imageAlt) {
      issues.push({
        level: "warning",
        file: "content/projects.yaml",
        location: `projects[${index}] "${project.id}" → imageAlt`,
        message: "Add imageAlt so screen-reader users know what the image shows.",
      });
    }
    if (project.image.startsWith("/")) {
      const assetPath = path.join(rootDir, "public", project.image);
      if (!fs.existsSync(assetPath)) {
        issues.push({
          level: strictAssets ? "error" : "warning",
          file: "content/projects.yaml",
          location: `projects[${index}] "${project.id}" → image`,
          message: `Image not found at public${project.image}.${strictAssets ? "" : " Showing the generated visual instead."}`,
        });
        if (!strictAssets) project.image = undefined;
      }
    }
  });

  const featured = projects.filter((project) => project.featured).length;
  if (featured < site.projects.featuredCount) {
    issues.push({
      level: "warning",
      file: "content/projects.yaml",
      message: `site.yaml asks for ${site.projects.featuredCount} featured projects but only ${featured} have featured: true.`,
    });
  }

  social.forEach((link, index) => {
    if (link.platform === "email" && !link.url.startsWith("mailto:")) {
      issues.push({
        level: "warning",
        file: "content/social.yaml",
        location: `links[${index}] "${link.id}" → url`,
        message: 'Email links should start with "mailto:".',
      });
    }
  });

  const hasContactRoute = Boolean(profile.email) || social.some((link) => link.enabled);
  if (enabledSections.has("contact") && !hasContactRoute) {
    issues.push({
      level: "warning",
      file: "content/profile.yaml",
      message: "The contact section is enabled but there is no email in profile.yaml and no enabled link in social.yaml.",
    });
  }
}

export function loadContent(options: LoadOptions = {}): LoadResult {
  const rootDir = options.rootDir ?? process.cwd();
  const strictAssets = options.strictAssets ?? false;
  const issues: ContentIssue[] = [];

  const site = validate(siteSchema, readYaml(rootDir, "site.yaml", false, issues), "site.yaml", issues);
  const profile = validate(profileSchema, readYaml(rootDir, "profile.yaml", true, issues), "profile.yaml", issues);
  const projects = validate(projectsFileSchema, readYaml(rootDir, "projects.yaml", false, issues), "projects.yaml", issues);
  const experience = validate(experienceFileSchema, readYaml(rootDir, "experience.yaml", false, issues), "experience.yaml", issues);
  const education = validate(educationFileSchema, readYaml(rootDir, "education.yaml", false, issues), "education.yaml", issues);
  const achievements = validate(achievementsFileSchema, readYaml(rootDir, "achievements.yaml", false, issues), "achievements.yaml", issues);
  const skills = validate(skillsFileSchema, readYaml(rootDir, "skills.yaml", false, issues), "skills.yaml", issues);
  const social = validate(socialFileSchema, readYaml(rootDir, "social.yaml", false, issues), "social.yaml", issues);

  if (!site || !profile || !projects || !experience || !education || !achievements || !skills || !social) {
    return { content: null, issues };
  }

  const content: Content = {
    site,
    profile,
    projects: projects.projects,
    experiences: experience.experiences,
    education: education.education,
    achievements: achievements.achievements,
    skills,
    social: social.links,
  };

  crossCheck(content, rootDir, strictAssets, issues);
  const hasErrors = issues.some((issue) => issue.level === "error");
  return { content: hasErrors ? null : content, issues };
}

export function formatIssue(issue: ContentIssue): string {
  const where = `${issue.file}${issue.line ? `:${issue.line}` : ""}`;
  const location = issue.location ? `  (${issue.location})` : "";
  return `${where}${location}\n    ${issue.message}`;
}

export class ContentError extends Error {
  constructor(public readonly issues: ContentIssue[]) {
    const errors = issues.filter((issue) => issue.level === "error");
    super(
      `Content validation failed with ${errors.length} error${errors.length === 1 ? "" : "s"}:\n\n` +
        errors.map(formatIssue).join("\n\n") +
        "\n\nFix the files above, or run `npm run validate:content` for the full report.",
    );
    this.name = "ContentError";
  }
}
