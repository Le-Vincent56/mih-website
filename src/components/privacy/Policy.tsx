import { type ReactNode, useRef } from 'react';
import { type PolicySection, sectionId } from '../../content';
import { jumpToSection, useContentsDot, useCurrentSection } from './contents';
import { splitMarkers, textOf } from './text';
import styles from './Policy.module.css';

// A privacy policy's own pieces, for the project page's privacy view (privacy page spec).

/** Text with its [FILL …]/[CHECK …] markers highlighted (dev and previews only). */
export function Marked({ text }: { text: string }) {
  return (
    <>
      {splitMarkers(text).map((part, i) =>
        part.mark ? (
          <mark key={i} className={styles.mark}>
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
    </>
  );
}

/** The policy's contact: a mailto link once it's an address, its marker until then. */
export function Contact({ value }: { value: string }) {
  if (splitMarkers(value).some((part) => part.mark)) return <Marked text={value} />;
  return (
    <a className={styles.contact} href={`mailto:${value}`}>
      {value}
    </a>
  );
}

/** A section heading with the id its contents link points at. */
export function SectionHeading({ children }: { children?: ReactNode }) {
  return <h2 id={sectionId(textOf(children))}>{children}</h2>;
}

/** "On this page": the numbered sections, the accent dot gliding to the one being read. */
export function PolicyContents({ sections }: { sections: PolicySection[] }) {
  const current = useCurrentSection(sections.map((section) => section.id));
  const navRef = useRef<HTMLElement>(null);
  useContentsDot(navRef, current);
  return (
    <nav ref={navRef} className={styles.contents} aria-label="On this page">
      <p className={styles.contentsHeading}>On this page</p>
      <ol className={styles.contentsList}>
        {sections.map((section, i) => (
          <li key={section.id}>
            <a
              className={styles.contentsLink}
              href={`#${section.id}`}
              aria-current={section.id === current ? 'location' : undefined}
              onClick={(event) => jumpToSection(section.id, event)}
            >
              <span className={styles.number}>{String(i + 1).padStart(2, '0')}</span>
              <span className={styles.label}>
                <Marked text={section.text} />
              </span>
            </a>
          </li>
        ))}
      </ol>
      <span className={styles.dot} aria-hidden="true" />
    </nav>
  );
}
