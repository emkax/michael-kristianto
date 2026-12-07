import { z } from "zod";

/*
 * Schemas for every file in /content.
 *
 * Objects are strict: an unknown key is reported as an error, which catches
 * typos such as `technolgies:` before they silently drop content.
 * Optional groups use `.prefault({})` so their inner defaults still apply
 * when the whole group is left out of a YAML file.
 */

// ── Primitives ──────────────────────────────────────────────────────────────

/** YAML turns unquoted `2026` or `3.87` into numbers; accept both forms. */
const stringish = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (typeof value === "number" ? String(value) : value), schema);

const text = z.string().trim().min(1, "Cannot be empty");

export const idSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens, e.g. my-project");

export const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Use a 6-digit hex colour, e.g. "#5B8CFF"');

export const yearMonthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use "YYYY-MM", e.g. "2026-02"');

export const yearOrMonthSchema = stringish(
  z.string().regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/, 'Use "YYYY" or "YYYY-MM", e.g. "2026" or "2026-02"'),
);

export const httpUrlSchema = z.url({
  protocol: /^https?$/,
  error: "Must be a full http(s) URL, e.g. https://github.com/you/repo",
});

const nullableUrl = httpUrlSchema.nullable().optional();

/** A link target: a full URL, a mailto: link, a same-page anchor or a site path. */
export const hrefSchema = z
  .string()
  .trim()
  .refine(
    (value) =>
      /^https?:\/\/[^\s]+$/.test(value) ||
      /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ||
      /^#[A-Za-z][\w-]*$/.test(value) ||
      /^\/[^\s]*$/.test(value),
    "Use a full URL (https://…), mailto:you@example.com, an anchor (#contact) or a path (/file.pdf)",
  );

/** An image: a path inside /public (starting with "/") or a full URL. */
export const assetSchema = z
  .string()
  .trim()
  .refine(
    (value) => value.startsWith("/") || /^https?:\/\//.test(value),
    'Use a path inside /public starting with "/", e.g. "/projects/shot.webp", or a full URL',
  );

export const periodSchema = z
  .strictObject({
    start: yearMonthSchema,
    end: z.union([yearMonthSchema, z.literal("present")], {
      error: 'Use "YYYY-MM" or "present"',
    }),
  })
  .refine((period) => period.end === "present" || period.end >= period.start, {
    message: "The end date is before the start date",
    path: ["end"],
  });

// ── site.yaml ───────────────────────────────────────────────────────────────

export const sectionIds = ["about", "work", "expertise", "experience", "journey", "recognition", "contact"] as const;
export type SectionId = (typeof sectionIds)[number];

const sectionSchema = z.strictObject({
  id: z.enum(sectionIds, { error: `Section id must be one of: ${sectionIds.join(", ")}` }),
  enabled: z.boolean().default(true),
  nav: z.boolean().default(true),
  label: text,
  title: text,
  intro: text.optional(),
});

const defaultSections = sectionIds.map((id) => ({
  id,
  enabled: true,
  nav: id !== "contact",
  label: id[0].toUpperCase() + id.slice(1),
  title: id[0].toUpperCase() + id.slice(1),
}));

export const siteSchema = z.strictObject({
  meta: z
    .strictObject({
      title: text.default("Portfolio"),
      description: text.default("Personal portfolio"),
      url: httpUrlSchema.nullable().optional(),
      locale: text.default("en_US"),
      keywords: z.array(text).default([]),
    })
    .prefault({}),
  theme: z
    .strictObject({
      mode: z.enum(["dark", "light"]).default("dark"),
      accent: hexColorSchema.default("#5B8CFF"),
    })
    .prefault({}),
  motion: z
    .strictObject({
      intensity: z.enum(["full", "subtle", "off"]).default("full"),
      /** Inertial wheel scrolling (desktop). */
      smoothScroll: z.boolean().default(true),
      /** A soft ring that trails the mouse cursor. */
      cursor: z.boolean().default(true),
    })
    .prefault({}),
  three: z
    .strictObject({
      enabled: z.boolean().default(true),
      quality: z.enum(["auto", "high", "low"]).default("auto"),
      mobile: z.boolean().default(true),
      interactive: z.boolean().default(true),
      showReadout: z.boolean().default(true),
      /** The point cloud behind the sections below the hero. */
      ambient: z.boolean().default(true),
    })
    .prefault({}),
  /** Bands of large moving type between sections. */
  marquee: z
    .strictObject({
      enabled: z.boolean().default(true),
      /** Section ids after which a band appears. */
      after: z.array(z.enum(sectionIds)).default([]),
      items: z.array(text).default([]),
    })
    .prefault({}),
  navigation: z
    .strictObject({
      enabled: z.boolean().default(true),
      hideOnScroll: z.boolean().default(true),
      contactLabel: text.default("Get in touch"),
    })
    .prefault({}),
  hero: z
    .strictObject({
      headline: z.array(text).min(1, "Add at least one headline line").default(["Hello."]),
      /** A line under the headline whose last words cycle through examples. */
      rotating: z
        .strictObject({
          prefix: text,
          words: z.array(text).min(2, "Add at least two words to rotate through"),
        })
        .optional(),
      /** Headline letters thicken near the cursor (desktop, full motion only). */
      interactiveHeadline: z.boolean().default(true),
      showScrollIndicator: z.boolean().default(true),
      actions: z
        .array(
          z.strictObject({
            label: text,
            href: hrefSchema,
            style: z.enum(["primary", "secondary"]).default("secondary"),
          }),
        )
        .max(3, "Use at most three hero actions")
        .default([]),
    })
    .prefault({}),
  sections: z.array(sectionSchema).min(1).default(defaultSections),
  projects: z
    .strictObject({
      featuredCount: z.number().int().min(0).max(12).default(4),
      showArchive: z.boolean().default(true),
      archiveTitle: text.default("More projects"),
    })
    .prefault({}),
  contact: z
    .strictObject({
      headline: z.array(text).min(1).default(["Let's talk."]),
      body: text.optional(),
      showCopyEmail: z.boolean().default(true),
    })
    .prefault({}),
  footer: z
    .strictObject({
      note: text.optional(),
      showBackToTop: z.boolean().default(true),
    })
    .prefault({}),
});

// ── profile.yaml ────────────────────────────────────────────────────────────

const labelValue = z.strictObject({ label: text, value: stringish(text) });

const linkSchema = z.strictObject({ label: text, url: httpUrlSchema });

export const interestIcons = ["cpu", "users", "trophy", "code", "book", "camera", "globe", "flask"] as const;

export const profileSchema = z.strictObject({
  name: text,
  handle: text.optional(),
  role: text,
  location: text.optional(),
  email: z.email({ error: "Must be a valid email address" }).optional(),
  summary: text,
  availability: z
    .strictObject({
      enabled: z.boolean().default(false),
      label: text.default("Available for new work"),
    })
    .prefault({}),
  now: z.array(labelValue).default([]),
  about: z
    .strictObject({
      lead: text.optional(),
      paragraphs: z.array(text).default([]),
      /** Headline numbers; numeric values count up when they scroll into view. */
      numbers: z
        .array(z.strictObject({ value: stringish(text), label: text }))
        .max(6, "Keep it to six numbers or fewer")
        .default([]),
      /** How you work, in order. `stage` labels the step in the process diagram. */
      principles: z.array(z.strictObject({ title: text, body: text, stage: text.optional() })).default([]),
      /** Interests outside the day job. */
      interests: z
        .array(
          z.strictObject({
            title: text,
            body: text,
            icon: z.enum(interestIcons, { error: `Use one of: ${interestIcons.join(", ")}` }).default("code"),
            links: z.array(linkSchema).default([]),
          }),
        )
        .default([]),
      facts: z.array(labelValue).default([]),
    })
    .prefault({}),
  /** Extra entries for the Journey section, on top of the ones taken from other files. */
  journey: z
    .strictObject({
      milestones: z
        .array(
          z.strictObject({
            date: yearOrMonthSchema,
            title: text,
            body: text.optional(),
            kind: text.default("Milestone"),
            url: nullableUrl,
          }),
        )
        .default([]),
    })
    .prefault({}),
});

// ── projects.yaml ───────────────────────────────────────────────────────────

export const visualPatterns = ["fusion", "detection", "sequence", "simplex", "graph", "field"] as const;
export type VisualPattern = (typeof visualPatterns)[number];

const resultsSchema = z
  .strictObject({
    title: text,
    caption: text.optional(),
    /** bars: length from zero. dots: position on a min–max axis, for values close together. */
    type: z.enum(["bars", "dots"]).default("bars"),
    unit: z.string().default(""),
    decimals: z.number().int().min(0).max(4).default(2),
    min: z.number().default(0),
    max: z.number().optional(),
    items: z
      .array(
        z.strictObject({
          label: text,
          value: z.number({ error: "Chart values must be numbers" }),
          note: text.optional(),
          highlight: z.boolean().default(false),
        }),
      )
      .min(2, "A chart needs at least two items")
      .max(10),
  })
  .refine((chart) => chart.max === undefined || chart.max > chart.min, {
    message: "max must be greater than min",
    path: ["max"],
  });

export const projectSchema = z.strictObject({
  id: idSchema,
  title: text,
  subtitle: text.optional(),
  date: yearOrMonthSchema.optional(),
  category: text,
  context: text.optional(),
  featured: z.boolean().default(false),
  order: z.number().optional(),
  /** Include in the Journey section. Featured projects are included unless set to false. */
  journey: z.boolean().optional(),
  description: text,
  /** Your part in the project, in a few words. */
  role: text.optional(),
  objective: text.optional(),
  problem: text.optional(),
  contribution: text.optional(),
  challenges: z.array(text).default([]),
  approach: z.array(text).default([]),
  outcome: text.optional(),
  facts: z.array(labelValue).max(6).default([]),
  results: resultsSchema.optional(),
  metrics: z
    .array(z.strictObject({ value: stringish(text), label: text }))
    .max(6, "Keep it to six metrics or fewer")
    .default([]),
  technologies: z.array(text).default([]),
  links: z
    .strictObject({
      github: nullableUrl,
      demo: nullableUrl,
      paper: nullableUrl,
      other: z.array(z.strictObject({ label: text, url: httpUrlSchema })).default([]),
    })
    .prefault({}),
  image: assetSchema.optional(),
  imageAlt: text.optional(),
  /** Several images shown with tabs, e.g. the same input through different models. */
  gallery: z
    .array(z.strictObject({ src: assetSchema, alt: text, label: text, caption: text.optional() }))
    .max(6)
    .default([]),
  visual: z.enum(visualPatterns, { error: `Use one of: ${visualPatterns.join(", ")}` }).default("field"),
});

export const projectsFileSchema = z.strictObject({
  projects: z.array(projectSchema).default([]),
});

// ── experience.yaml ─────────────────────────────────────────────────────────

export const experienceSchema = z.strictObject({
  id: idSchema,
  organization: text,
  organizationUrl: nullableUrl,
  /** One line about the organisation itself. */
  organizationSummary: text.optional(),
  role: text,
  type: text.optional(),
  location: text.optional(),
  period: periodSchema,
  description: text.optional(),
  /**
   * Areas of work. Each reads as: what needed solving (context), what you did
   * (work) and why it mattered (result). Shown instead of `responsibilities`
   * when present.
   */
  focus: z
    .array(
      z.strictObject({
        title: text,
        context: text.optional(),
        work: text,
        result: text.optional(),
      }),
    )
    .default([]),
  responsibilities: z.array(text).default([]),
  achievements: z.array(text).default([]),
  technologies: z.array(text).default([]),
  /** Practices and methods, as opposed to tools. */
  methods: z.array(text).default([]),
  featured: z.boolean().default(true),
  journey: z.boolean().optional(),
  order: z.number().optional(),
});

export const experienceFileSchema = z.strictObject({
  experiences: z.array(experienceSchema).default([]),
});

// ── education.yaml ──────────────────────────────────────────────────────────

export const educationSchema = z.strictObject({
  id: idSchema,
  institution: text,
  institutionUrl: nullableUrl,
  program: text,
  degree: text.optional(),
  location: text.optional(),
  period: periodSchema,
  gpa: stringish(text).optional(),
  highlights: z.array(text).default([]),
  activities: z.array(text).default([]),
  journey: z.boolean().optional(),
  order: z.number().optional(),
});

export const educationFileSchema = z.strictObject({
  education: z.array(educationSchema).default([]),
});

// ── achievements.yaml ───────────────────────────────────────────────────────

export const achievementTypes = [
  "competition",
  "award",
  "hackathon",
  "certification",
  "training",
  "course",
] as const;
export type AchievementType = (typeof achievementTypes)[number];

export const achievementSchema = z.strictObject({
  id: idSchema,
  type: z.enum(achievementTypes, { error: `Use one of: ${achievementTypes.join(", ")}` }),
  title: text,
  issuer: text.optional(),
  rank: stringish(text).optional(),
  result: text.optional(),
  date: yearOrMonthSchema.optional(),
  endDate: yearOrMonthSchema.optional(),
  validUntil: yearOrMonthSchema.optional(),
  description: text.optional(),
  url: nullableUrl,
  credentialUrl: nullableUrl,
  /**
   * Include in the Journey section. Competitions, awards, certifications and
   * training with a date are included unless set to false; courses only when true.
   */
  journey: z.boolean().optional(),
});

export const achievementsFileSchema = z.strictObject({
  achievements: z.array(achievementSchema).default([]),
});

// ── skills.yaml ─────────────────────────────────────────────────────────────

const skillItemSchema = z.union(
  [
    text.transform((name) => ({ name, aliases: [] as string[] })),
    z.strictObject({ name: text, aliases: z.array(text).default([]) }),
  ],
  { error: "A skill is either a name or { name, aliases }" },
);

export const skillsFileSchema = z.strictObject({
  domains: z
    .array(z.strictObject({ id: idSchema, label: text }))
    .default([]),
  categories: z
    .array(
      z.strictObject({
        id: idSchema,
        title: text,
        description: text.optional(),
        domain: idSchema.optional(),
        primary: z.boolean().default(false),
        items: z.array(skillItemSchema).min(1, "Add at least one skill"),
      }),
    )
    .default([]),
});

// ── social.yaml ─────────────────────────────────────────────────────────────

export const socialPlatforms = [
  "github",
  "linkedin",
  "email",
  "x",
  "instagram",
  "kaggle",
  "website",
  "other",
] as const;
export type SocialPlatform = (typeof socialPlatforms)[number];

export const socialFileSchema = z.strictObject({
  links: z
    .array(
      z.strictObject({
        id: idSchema,
        platform: z.enum(socialPlatforms, { error: `Use one of: ${socialPlatforms.join(", ")}` }),
        label: text,
        handle: text.optional(),
        url: hrefSchema,
        enabled: z.boolean().default(true),
      }),
    )
    .default([]),
});

// ── Types ───────────────────────────────────────────────────────────────────

export type Site = z.output<typeof siteSchema>;
export type Profile = z.output<typeof profileSchema>;
export type Project = z.output<typeof projectSchema>;
export type Experience = z.output<typeof experienceSchema>;
export type Education = z.output<typeof educationSchema>;
export type Achievement = z.output<typeof achievementSchema>;
export type Skills = z.output<typeof skillsFileSchema>;
export type SkillCategory = Skills["categories"][number];
export type SocialLink = z.output<typeof socialFileSchema>["links"][number];
export type Period = z.output<typeof periodSchema>;
export type ProjectResults = NonNullable<Project["results"]>;
export type InterestIcon = (typeof interestIcons)[number];
