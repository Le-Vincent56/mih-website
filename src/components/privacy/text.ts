// Text helpers for the privacy page: markers in frontmatter strings, and the plain text of a
// heading's React children (for its id, which must match the contents list's).
import { isValidElement, type ReactNode } from 'react';
import { MARKER } from '../../content/schema';

const MARKERS = new RegExp(`(${MARKER.source})`, 'g');

/** "at [FILL inbox]" -> [{ text: 'at ', mark: false }, { text: '[FILL inbox]', mark: true }]. */
export function splitMarkers(text: string): { text: string; mark: boolean }[] {
  return text
    .split(MARKERS)
    .map((part, i) => ({ text: part, mark: i % 2 === 1 }))
    .filter((part) => part.text !== '');
}

/** The plain text of React children: strings, numbers, arrays, and elements' children. */
export function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}
