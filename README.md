# emkax — portfolio of Michael Kristianto

Personal site for an AI and machine learning engineer. Built with Next.js 16 (App Router), TypeScript, Tailwind CSS 4, three.js and GSAP.

All of the content is in YAML files in [`content/`](content). You can add a project, a role, a certification or a skill without touching any React code. Zod checks every file when the site builds, and `npm run validate:content` runs the same checks on their own.

---

## Running the site

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev              # http://localhost:3000, re-reads content on every refresh
npm run build            # validates content, then builds a static site
npm start                # serves the production build
```

| Command | What it does |
| --- | --- |
| `npm run validate:content` | Checks every YAML file and reports problems with file and line numbers |
| `npm run typecheck` | TypeScript, no emit |
| `npm run lint` | ESLint |
| `npm run check` | All three of the above |

`npm run build` runs content validation first, so a broken YAML file stops the build before Next.js starts.

---

## Where things live

```text
content/            ← edit these
  site.yaml           theme, motion, 3D, navigation, section order, hero and contact copy
  profile.yaml        name, role, summary, about section
  projects.yaml       case studies and the project index
  experience.yaml     work history
  education.yaml      schools and programmes
  achievements.yaml   competitions, awards, certifications, training, courses
  skills.yaml         skill categories and discipline filters
  social.yaml         email and social links

public/projects/    project screenshots (webp recommended)
data_me/            source CV the content was taken from (not used by the site)

scripts/validate-content.ts   the `validate:content` command
src/
  content/          Zod schemas (schema.ts), YAML loader (load.ts), derived page data (view.ts)
  sections/         one Server Component per page section
  components/       shared UI; client components only where there is interaction
  animations/       GSAP setup and the scroll-reveal system
  three/            hero landscape: WebGL scene, shared surface maths, SVG fallback
  app/              layout, page, metadata, OG image, robots, sitemap, styles
```

---

## Editing content

Save the file and refresh the browser while `npm run dev` is running. Then run `npm run validate:content` before you commit or deploy.

Rules that apply to every file:

- **`id`** values are lowercase with hyphens (`my-new-project`) and must be unique within their file. They are used as page anchors.
- **Dates** are `"YYYY-MM"` (for example `"2026-02"`). For a role that hasn't ended, use `end: "present"`. Achievements also accept just `"YYYY"`.
- **URLs** must be complete (`https://…`). Use `null` or leave the field out when there is no link.
- Optional fields can be left out. Sections with no entries hide themselves.
- Misspelled keys are reported as errors, so a typo like `technolgies:` won't silently drop content.

### Add a project

Add an entry to `content/projects.yaml`:

```yaml
  - id: my-new-project
    title: "My New Project"
    date: "2026-11"                     # sorts newest first
    category: "Computer vision"
    featured: true                      # true = full case study, false = compact index row
    order: 2                            # optional: overrides date order (lower first)
    description: "One or two sentences on what it is."
    problem: "What made it hard or worth doing."          # optional
    contribution: "What you personally built or decided." # optional
    approach:                                             # optional, shown in the expanded case study
      - "First step of the method."
      - "Second step."
    metrics:                                              # optional, real measured numbers only
      - value: "0.91"
        label: "mAP@50 on the test set"
    technologies: [Python, PyTorch, YOLO]
    links:
      github: "https://github.com/emkax/my-new-project"
      demo: null
    image: "/projects/my-new-project.webp"                # optional, file in public/projects/
    imageAlt: "What the screenshot shows, for screen readers."
```

- `projects.featuredCount` in `site.yaml` caps how many featured projects get the full case-study layout. Any other projects go in the "More from the lab" index.
- Without an `image`, a featured project shows generated artwork chosen with `visual:`. The options are `fusion` (multimodal pipeline), `sequence` (recurrent model), `simplex` (mixture optimisation), `graph` (knowledge graph), `detection` (bounding boxes) and `field` (contour map, the default).
- Images: export at about 1600 px wide as `.webp`. Next.js serves resized AVIF and WebP versions. A missing image fails validation, and in development the generated visual shows instead.
- Anything in `technologies` that matches a skill in `skills.yaml` gets linked automatically (see [Add skills](#add-skills)).

### Add a role

Add an entry to `content/experience.yaml`:

```yaml
  - id: acme-ml-intern
    organization: "Acme"
    organizationUrl: "https://acme.example"   # optional
    role: "Machine Learning Intern"
    type: "Internship"                         # optional: Full-time, Part-time, Contract…
    location: "Jakarta"                        # optional
    period:
      start: "2027-01"
      end: "2027-06"                           # or "present"
    description: "One line on the team or product."
    responsibilities:
      - "What you did, ideally with the result."
    achievements: []                           # optional, listed with responsibilities
    technologies: [Python, PyTorch]
```

Roles are sorted by date, with current roles first. Current roles get a "Current" label and a status dot.

### Add education

Add an entry to `content/education.yaml`. It uses the same `period` format, and `gpa`, `degree`, `highlights` and `activities` are optional.

### Add certifications and achievements

Add an entry to `content/achievements.yaml`. The `type` decides where it appears:

| `type` | Shown in |
| --- | --- |
| `competition`, `hackathon`, `award` | The ranked list, with `rank` set large (`"1st"`, `"Top 50"`) and `result` in the accent colour |
| `certification` | The Certifications column, with `date – validUntil` |
| `training` | The Training column |
| `course` | Grouped into a collapsible "N courses" list |

```yaml
  - id: kaggle-2027-forecasting
    type: competition
    rank: "2nd"
    title: "Example Forecasting Challenge"
    issuer: "Kaggle"
    date: "2027-03"
    result: "0.912 RMSE"
    url: "https://www.kaggle.com/competitions/…"     # optional

  - id: gcp-ml-engineer
    type: certification
    title: "Professional Machine Learning Engineer"
    issuer: "Google Cloud"
    date: "2027-05"
    validUntil: "2029-05"
    credentialUrl: "https://…"                      # optional, makes the title a link
```

### Add skills

`content/skills.yaml` has **domains** (the filter buttons) and **categories** (the rows):

```yaml
categories:
  - id: deep-learning
    title: "Deep learning & AI"
    domain: ai              # must match an id under `domains`
    primary: true           # larger type; use for your core specialisation
    items:
      - PyTorch
      - name: Computer vision
        aliases: ["YOLO", "OpenCV"]   # other names used in projects/roles
```

Each skill links to every project and role whose `technologies` mention its name or one of its `aliases`. Matching ignores case and punctuation. Selecting a skill on the page lists that work. Skills with no linked work show in a lighter colour. To link a skill, add its name to the project's `technologies` or add the project's term as an alias.

There are no proficiency ratings, by design.

### Social links

Edit `content/social.yaml`. Supported `platform` values are `github`, `linkedin`, `email`, `x`, `instagram`, `kaggle`, `website` and `other`, each with its own icon. Use `enabled: false` to keep an entry without showing it. Email links must start with `mailto:`.

### Profile

`content/profile.yaml` holds your name, role, location, summary, the "Working / Studying" lines in the hero, and the About section (lead sentence, paragraphs, working principles and the fact list). Set `availability.enabled: true` to show an availability badge in the hero.

---

## Site settings (`content/site.yaml`)

### Theme

```yaml
theme:
  mode: dark          # dark | light
  accent: "#5B8CFF"   # any 6-digit hex
```

The accent colours links, focus rings, metrics, the timeline and the 3D scene. In light mode it is darkened automatically for text contrast. The colour tokens are at the top of [`src/app/globals.css`](src/app/globals.css) if you want to change the palette itself.

### Animation intensity

```yaml
motion:
  intensity: full     # full | subtle | off
```

- `full`: heading lines rise into place, the hero parallax runs, the timeline fills as you scroll, and the 3D camera follows scroll.
- `subtle`: shorter, smaller entrance animations, with no scroll-linked motion.
- `off`: no animation.

Visitors who have "reduce motion" turned on in their operating system always get `off`, and the 3D scene renders one still frame.

### 3D effects

```yaml
three:
  enabled: true       # false shows the static SVG landscape instead
  quality: auto       # auto | high | low  (point density and pixel ratio)
  mobile: true        # false shows the static landscape on phones
  interactive: true   # cursor raises a hill that pushes the optimisers
  showReadout: true   # step/loss label following one optimiser (desktop)
```

### Sections, navigation, hero, contact

- **`sections`**: the order here is the order on the page. `enabled: false` hides a section, and `nav: false` keeps it on the page but out of the navigation bar. `label` is the nav text, and `title` and `intro` head the section.
- **`navigation`**: `enabled`, `hideOnScroll`, and `contactLabel` for the button text.
- **`hero.headline`**: one entry per line. `hero.actions` takes up to three buttons, each with an `href` (`#contact`, a URL, or `mailto:`).
- **`contact`**: the closing headline, the text under it, and the copy-address button.
- **`meta`**: page title, description and keywords. **Set `meta.url` to your domain before deploying** so canonical URLs, the sitemap and social previews use absolute links. The `SITE_URL` environment variable works too.

---

## Validating content

```bash
npm run validate:content
```

It checks:

- YAML syntax
- Required fields and value types, against the Zod schemas in [`src/content/schema.ts`](src/content/schema.ts)
- Unknown keys (usually typos)
- Date formats, and end dates that come before start dates
- URL and email formats
- Duplicate ids in every file
- Skill categories that point at a domain that doesn't exist
- Project images that don't exist in `public/`
- Hero buttons that link to a hidden section (warning)
- Fewer featured projects than `featuredCount` (warning)

Errors include the file, line and entry:

```text
error   content/projects.yaml:183  (projects[3] "biomass-blend-optimization" → links → github)
    Must be a full http(s) URL, e.g. https://github.com/you/repo
error   content/experience.yaml:35  (experiences[1] "fave-solution-backend" → period → start)
    Use "YYYY-MM", e.g. "2026-02"
```

The site loads content with the same code. An invalid file fails `next build` and shows the same messages in the dev overlay. Missing optional files and fields are fine: `site.yaml` falls back to defaults, and empty sections are hidden.

---

## How the hero works

The hero shows a loss landscape drawn as about 34,000 points. A few optimisers run gradient descent with momentum across it, leave trails, and pulse when they converge, after which a new run starts. Contour bands light up along iso-heights. The cursor raises a hill that pushes the optimisers away.

- [`src/three/surface.ts`](src/three/surface.ts) defines the surface once. The same function runs in GLSL (point displacement) and in TypeScript (optimiser physics), so the trails stay on the surface.
- [`src/three/landscape.ts`](src/three/landscape.ts) is plain three.js with no React. It pauses when the hero is off screen or the tab is hidden, lowers its pixel ratio on slow devices, and frees every GPU resource on unmount.
- [`src/three/HeroScene.tsx`](src/three/HeroScene.tsx) loads three.js with a dynamic import once the browser is idle, so the 3D code never delays first paint.
- [`src/three/LandscapeFallback.tsx`](src/three/LandscapeFallback.tsx) renders a still of the same surface and optimiser paths as SVG on the server. It shows before WebGL starts, and instead of WebGL when 3D is off or unsupported. The social preview image reuses it.

If you change the surface in `surface.ts`, the optimiser start points in `LandscapeFallback.tsx` (`TRAIL_STARTS`) may need adjusting so the static paths stay clear of the headline.

---

## Deploying

The site builds to static HTML, so any Next.js host works. On Vercel, import the repository and it deploys with no extra configuration. Remember to set `meta.url` in `site.yaml`.

## Troubleshooting

- **A CSS change doesn't appear in `npm run dev`.** Restart the dev server. Turbopack occasionally keeps a stale stylesheet after many quick edits to `globals.css`.
- **The build stops at "Content validation failed".** Run `npm run validate:content` and fix the listed lines.
