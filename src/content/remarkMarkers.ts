// Highlights [FILL …] and [CHECK …] markers in MDX bodies (design-system.md, "Placeholder marks"):
// each becomes a <mark>. Content with markers never reaches the live site (privacy page spec), so
// this only shows in dev and on previews.
import { MARKER } from './schema';

/** The few mdast fields this plugin touches. */
export interface MdastNode {
  type: string;
  value?: string;
  data?: { hName?: string };
  children?: MdastNode[];
}

const MARKERS = new RegExp(MARKER.source, 'g');

function split(node: MdastNode): MdastNode[] {
  const value = node.value ?? '';
  const parts: MdastNode[] = [];
  let last = 0;
  for (const match of value.matchAll(MARKERS)) {
    if (match.index > last) parts.push({ type: 'text', value: value.slice(last, match.index) });
    parts.push({
      type: 'placeholderMark',
      data: { hName: 'mark' },
      children: [{ type: 'text', value: match[0] }],
    });
    last = match.index + match[0].length;
  }
  if (parts.length === 0) return [node];
  if (last < value.length) parts.push({ type: 'text', value: value.slice(last) });
  return parts;
}

function walk(node: MdastNode): void {
  if (!node.children) return;
  node.children = node.children.flatMap((child) => {
    if (child.type === 'text') return split(child);
    walk(child);
    return [child];
  });
}

/** A remark plugin: wraps every marker in text in a `mark` element. */
export function remarkMarkers() {
  return (tree: MdastNode): void => walk(tree);
}
