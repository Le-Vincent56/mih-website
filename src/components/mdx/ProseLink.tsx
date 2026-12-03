import type { AnchorHTMLAttributes } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { isSitePath, turnsInPlace } from './links';

type AnchorProps = AnchorHTMLAttributes<HTMLAnchorElement>;

/** An MDX body's link: in-app for a path on this site, a plain link for anything else. */
export function ProseLink({ href, ...rest }: AnchorProps) {
  return isSitePath(href) ? <SiteLink to={href} {...rest} /> : <a href={href} {...rest} />;
}

/**
 * A link to a page on this site. Between one project's views it turns the page, and the turn owns
 * the scroll, so the link leaves it alone (account-deletion page spec, "Links inside MDX bodies").
 */
function SiteLink({ to, ...rest }: AnchorProps & { to: string }) {
  const { pathname } = useLocation();
  return <Link to={to} preventScrollReset={turnsInPlace(pathname, to)} {...rest} />;
}
