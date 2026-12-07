/*
 * npm run validate:content
 *
 * Validates every file in /content against the same schemas the website uses,
 * plus cross-file checks (unique ids, missing images, broken anchors).
 * Exits with code 1 when there are errors, so `npm run build` stops early.
 */
import { formatIssue, loadContent } from "../src/content/load";

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code: string, value: string) => (useColor ? `\x1b[${code}m${value}\x1b[0m` : value);
const red = (value: string) => paint("31", value);
const yellow = (value: string) => paint("33", value);
const green = (value: string) => paint("32", value);
const dim = (value: string) => paint("2", value);

const { content, issues } = loadContent({ strictAssets: true });
const errors = issues.filter((issue) => issue.level === "error");
const warnings = issues.filter((issue) => issue.level === "warning");

console.log(dim("Validating /content …\n"));

for (const issue of errors) console.log(`${red("error")}   ${formatIssue(issue)}\n`);
for (const issue of warnings) console.log(`${yellow("warning")} ${formatIssue(issue)}\n`);

if (errors.length > 0 || !content) {
  console.log(red(`✖ ${errors.length} error(s), ${warnings.length} warning(s). Fix the errors above before building.`));
  process.exit(1);
}

const featured = content.projects.filter((project) => project.featured).length;
const summary = [
  `${content.projects.length} projects (${featured} featured)`,
  `${content.experiences.length} experience`,
  `${content.education.length} education`,
  `${content.achievements.length} achievements`,
  `${content.skills.categories.reduce((sum, category) => sum + category.items.length, 0)} skills in ${content.skills.categories.length} categories`,
  `${content.social.filter((link) => link.enabled).length} social links`,
];

console.log(green(`✔ Content is valid${warnings.length ? ` with ${warnings.length} warning(s)` : ""}.`));
console.log(dim(`  ${summary.join(", ")}`));
