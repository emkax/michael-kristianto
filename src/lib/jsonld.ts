import { projectAnchor, type SiteView } from "@/content/view";
import { siteUrl } from "./site-url";

/**
 * Rich Schema.org @graph (WebSite, ProfilePage, Person, and ItemList of
 * SoftwareSourceCode projects) so search engines and AI parsers connect
 * identity, credentials, skills, and published engineering work.
 */
export function personJsonLd(view: SiteView) {
  const {
    profile,
    site,
    social,
    education,
    experiences,
    skillCategories,
    featuredProjects,
    archiveProjects,
    certifications,
    ranked,
  } = view;
  const origin = siteUrl(site).origin;
  const websiteId = `${origin}/#website`;
  const profilePageId = `${origin}/#profilepage`;
  const personId = `${origin}/#person`;
  const projectsId = `${origin}/#projects`;
  const language = site.meta.locale.split("_")[0] || "en";

  const currentRoles = experiences.filter((entry) => entry.period.end === "present");
  const allProjects = [...featuredProjects, ...archiveProjects];
  const allSkills = [...new Set(skillCategories.flatMap((category) => category.items.map((item) => item.name)))];

  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": websiteId,
        name: site.meta.title,
        url: `${origin}/`,
        description: site.meta.description,
        inLanguage: language,
        author: { "@id": personId },
      },
      {
        "@type": "ProfilePage",
        "@id": profilePageId,
        url: `${origin}/`,
        name: site.meta.title,
        description: site.meta.description,
        inLanguage: language,
        dateModified: new Date().toISOString().split("T")[0],
        mainEntity: { "@id": personId },
        isPartOf: { "@id": websiteId },
      },
      {
        "@type": "Person",
        "@id": personId,
        name: profile.name,
        alternateName: profile.handle,
        jobTitle: profile.role,
        description: profile.summary,
        url: `${origin}/`,
        email: view.email ? `mailto:${view.email}` : undefined,
        address: profile.location ? { "@type": "PostalAddress", addressCountry: profile.location } : undefined,
        sameAs: social.filter((link) => link.url.startsWith("http")).map((link) => link.url),
        worksFor: currentRoles.map((entry) => ({
          "@type": "Organization",
          name: entry.organization,
          url: entry.organizationUrl ?? undefined,
        })),
        alumniOf: education.map((entry) => ({
          "@type": "CollegeOrUniversity",
          name: entry.institution,
          url: entry.institutionUrl ?? undefined,
        })),
        knowsAbout: allSkills,
        hasCredential: certifications.map((cert) => ({
          "@type": "EducationalOccupationalCredential",
          name: cert.title,
          credentialCategory: "certification",
          recognizedBy: cert.issuer ? { "@type": "Organization", name: cert.issuer } : undefined,
          url: cert.credentialUrl ?? cert.url ?? undefined,
        })),
        award: ranked.map((item) => [item.rank, item.title, item.issuer].filter(Boolean).join(" — ")),
      },
      {
        "@type": "ItemList",
        "@id": projectsId,
        name: "Selected Work",
        numberOfItems: allProjects.length,
        itemListElement: allProjects.map((project, index) => ({
          "@type": "ListItem",
          position: index + 1,
          item: {
            "@type": "SoftwareSourceCode",
            name: project.title,
            description: project.description,
            url: `${origin}/#${projectAnchor(project.id)}`,
            datePublished: project.date,
            codeRepository: project.links.github ?? undefined,
            programmingLanguage: project.technologies,
            keywords: [project.category, ...project.technologies].join(", "),
            author: { "@id": personId },
          },
        })),
      },
    ],
  };

  // Escape "<" so the JSON cannot close the surrounding <script> tag.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
