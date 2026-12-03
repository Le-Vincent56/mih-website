// Links in MDX bodies (account-deletion page spec, "Links inside MDX bodies").
import { viewOfPath } from '../project/pageTurn';

/** A path on this site (`/…`, not `//host`): rendered as an in-app link. */
export function isSitePath(href: string | undefined): href is string {
  return href !== undefined && /^\/(?!\/)/.test(href);
}

/**
 * Whether a link from `from` to `href` stays on the same project page and turns it (both are views
 * of one project): the turn owns the scroll then, so the link must not reset it.
 */
export function turnsInPlace(from: string, href: string): boolean {
  const a = viewOfPath(from);
  const b = viewOfPath(href);
  return a !== undefined && b !== undefined && a.slug === b.slug;
}
