import type { MDXComponents, MDXContent } from 'mdx/types';
import { Figure } from './Figure';
import { Gallery } from './Gallery';
import { ProseLink } from './ProseLink';
import { Video } from './Video';
import { ContentFolderContext } from './useContentImage';
import styles from './Prose.module.css';

// The components an MDX body can use. Links to the site's own pages are in-app links.
const components = { Figure, Gallery, Video, a: ProseLink };

/**
 * An MDX body in the prose styles, resolving its images in its content folder. `components`
 * adds to or replaces the defaults (the privacy page gives its headings ids).
 */
export function Prose({
  folder,
  Content,
  components: extra,
}: {
  folder: string;
  Content: MDXContent;
  components?: MDXComponents;
}) {
  return (
    <ContentFolderContext.Provider value={folder}>
      <div className={styles.prose}>
        <Content components={extra ? { ...components, ...extra } : components} />
      </div>
    </ContentFolderContext.Provider>
  );
}
