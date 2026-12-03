// The head tags of a project's documents (privacy page spec and account-deletion page spec,
// "Metadata"). Same shape as the project page's.
import { projectHead, type ProjectHead } from '../project/meta';

type HeadProject = { slug: string; title: string; ogImage: string };
type HeadDocument = { title: string; lede: string };

/** A document's head: the project's OG image and its alt; the rest is the document's. */
function documentHead(
  project: HeadProject,
  doc: HeadDocument,
  siteUrl: string,
  path: string,
  ogTitle: string,
): ProjectHead {
  const base = projectHead({ ...project, description: doc.lede }, siteUrl);
  return {
    ...base,
    title: `${doc.title} | ${project.title} | Made In House`,
    ogTitle,
    canonical: siteUrl ? `${siteUrl}/projects/${project.slug}/${path}` : undefined,
  };
}

export function privacyHead(
  project: HeadProject,
  policy: HeadDocument,
  siteUrl: string,
): ProjectHead {
  return documentHead(project, policy, siteUrl, 'privacy', `${project.title} ${policy.title}`);
}

export function deletionHead(
  project: HeadProject,
  page: HeadDocument,
  siteUrl: string,
): ProjectHead {
  return documentHead(
    project,
    page,
    siteUrl,
    'delete-account',
    `Delete a ${project.title} account`,
  );
}
