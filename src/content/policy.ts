// Privacy policy logic (privacy page spec): readiness, the contents list's sections, heading
// ids, the effective date, and when unready policies are shown.

export interface PolicySection {
  /** The heading's `id`, shared by the `h2` and its contents link. */
  id: string;
  text: string;
}

/** A policy is ready once nothing is left to fill or check (an unclosed marker counts too). */
export function isReady(source: string): boolean {
  return !/\[(?:FILL|CHECK)\b/.test(source);
}

/** A heading's anchor id: "Deleting your account" -> "deleting-your-account". */
export function headingSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Ids every page or the homepage already uses (the app root, the motion gate, the homepage's
 * sections, the footer's `#contact`). A section must not repeat one, or its link would jump there.
 */
const TAKEN_IDS = new Set(['root', 'mih-motion-gate', 'studio', 'projects', 'crew', 'contact']);

/** A section heading's id: its slug, plus "-section" where the site already uses that id. */
export function sectionId(text: string): string {
  const slug = headingSlug(text);
  return TAKEN_IDS.has(slug) ? `${slug}-section` : slug;
}

/** The `##` headings of an MDX source, after its frontmatter and outside code fences. */
export function policySections(source: string): PolicySection[] {
  const lines = source.split(/\r?\n/);
  let start = 0;
  if (lines[0]?.trim() === '---') {
    const end = lines.indexOf('---', 1);
    start = end < 0 ? lines.length : end + 1;
  }
  const sections: PolicySection[] = [];
  let inFence = false;
  for (const line of lines.slice(start)) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    if (inFence) continue;
    const heading = /^##\s+(.+?)\s*#*\s*$/.exec(line);
    if (!heading) continue;
    const text = heading[1].replace(/(\*\*|__|\*|_|`)/g, '').trim();
    sections.push({ id: sectionId(text), text });
  }
  return sections;
}

const longDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

/** "2026-12-02" -> "December 2, 2026"; a marker stays as it is. */
export function formatEffective(value: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? longDate.format(new Date(`${value}T00:00:00Z`))
    : value;
}

/**
 * Whether policies that still have markers load: in dev, and on Netlify deploy previews and
 * branch deploys. A production build without a CONTEXT (a local `npm run build`) is the live site.
 */
export function unreadyPoliciesVisible(isProd: boolean, context: string | undefined): boolean {
  return !isProd || context === 'deploy-preview' || context === 'branch-deploy';
}
