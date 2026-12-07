import { ContentError, formatIssue, loadContent, type Content } from "./load";
import { buildView, type SiteView } from "./view";

/*
 * Server-side entry point for content. Files are read synchronously, which
 * Next.js treats as static data: pages are prerendered at build time.
 *
 * In development the files are re-read on every render, so saving a YAML
 * file and refreshing the browser shows the change. In production the
 * result is cached for the lifetime of the process.
 */

let cached: SiteView | null = null;
const reportedWarnings = new Set<string>();

function reportWarnings(content: ReturnType<typeof loadContent>) {
  for (const issue of content.issues) {
    if (issue.level !== "warning") continue;
    const message = formatIssue(issue);
    if (reportedWarnings.has(message)) continue;
    reportedWarnings.add(message);
    console.warn(`[content] warning  ${message}`);
  }
}

export function getContent(): Content {
  return getSiteView().content;
}

export function getSiteView(): SiteView {
  if (cached && process.env.NODE_ENV === "production") return cached;

  const result = loadContent();
  if (!result.content) throw new ContentError(result.issues);
  reportWarnings(result);

  cached = buildView(result.content);
  return cached;
}
