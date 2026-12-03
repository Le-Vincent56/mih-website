import { type CSSProperties, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Head } from 'vite-react-ssg';
import { Prose } from '../components/mdx/Prose';
import { Contact, Marked, PolicyContents, SectionHeading } from '../components/privacy/Policy';
import { deletionHead, privacyHead } from '../components/privacy/meta';
import { NextProject } from '../components/project/NextProject';
import { isArtFlightPending, startArtReturn } from '../components/project/artMorph';
import { projectHead } from '../components/project/meta';
import {
  type View,
  turnProps,
  turnSlots,
  usePageTurn,
  viewPath,
} from '../components/project/pageTurn';
import { koulenEm, titleWords } from '../components/project/title';
import { useArtReturn } from '../components/project/useArtReturn';
import { useHoverFills } from '../components/project/useHoverFills';
import { type Project, accentVar, formatEffective, nextProject, projects } from '../content';
import { site } from '../content/site';
import { NotFoundPage } from './NotFoundPage';
import styles from './ProjectPage.module.css';

// The project page, its privacy policy at /projects/<slug>/privacy (view="privacy"), and its
// account-deletion page at /projects/<slug>/delete-account (view="deletion"). All three routes
// render this component, so moving between them keeps the article and turns it in place
// (pageTurn.ts). Keyed by slug, so moving between projects mounts a fresh article and its CSS
// arrival plays again.
export function ProjectPage({ view = 'project' }: { view?: View }) {
  const { slug } = useParams();
  const project = projects.find((p) => p.slug === slug);
  if (!project || (view !== 'project' && !documentOf(project, view))) return <NotFoundPage />;
  return <ProjectArticle key={project.slug} project={project} view={view} />;
}

/** A view's document (the policy or the deletion page); none for the project itself. */
function documentOf(project: Project, view: View) {
  if (view === 'privacy') return project.privacy;
  if (view === 'deletion') return project.deletion;
  return undefined;
}

// The policy body's headings get the ids its contents link to.
const policyComponents = { h2: SectionHeading };

function ProjectArticle({ project, view }: { project: Project; view: View }) {
  // A card's art is flying here: it lands on the hero, so skip the hero's rise and start the type
  // as it lands. Read once at mount (false while prerendering and hydrating).
  const [arrival] = useState(() => (isArtFlightPending() ? 'morph' : 'entry'));
  const pageRef = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLElement>(null);
  const { turn, turned } = usePageTurn(view, pageRef);
  // During a turn both views are on the page: the one leaving and the one arriving.
  const views: View[] = turn ? [turn.from, turn.to] : [view];
  const showsProject = views.includes('project');
  const policy = views.includes('privacy') ? project.privacy : undefined;
  const deletion = views.includes('deletion') ? project.deletion : undefined;
  useHoverFills(railRef, showsProject);
  // Browser Back to the homepage flies the hero back into its card.
  useArtReturn(project.slug);
  const navigate = useNavigate();

  const titleOf = (v: View) => documentOf(project, v)?.title ?? project.title;
  const head =
    view === 'privacy' && project.privacy
      ? privacyHead(project, project.privacy, site.url)
      : view === 'deletion' && project.deletion
        ? deletionHead(project, project.deletion, site.url)
        : projectHead(project, site.url);
  const next = nextProject(projects, project.slug);

  return (
    <article
      ref={pageRef}
      className={styles.page}
      // A turn to or from the project keeps the project's layout (the hero closes or opens);
      // otherwise a document is a plain document page.
      data-view={turn && showsProject ? 'project' : view}
      data-arrival={turned ? 'turn' : arrival}
      style={
        {
          '--accent': accentVar(project.accent),
          '--title-em': koulenEm(titleOf(turn ? turn.from : view)),
        } as CSSProperties
      }
    >
      <Head>
        <title>{head.title}</title>
        <meta name="description" content={head.description} />
        {head.canonical && <link rel="canonical" href={head.canonical} />}
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content={site.name} />
        <meta property="og:title" content={head.ogTitle} />
        <meta property="og:description" content={head.description} />
        {head.canonical && <meta property="og:url" content={head.canonical} />}
        {head.image && <meta property="og:image" content={head.image} />}
        {head.image && <meta property="og:image:width" content="1200" />}
        {head.image && <meta property="og:image:height" content="630" />}
        {head.image && <meta property="og:image:alt" content={head.imageAlt} />}
        <meta name="twitter:card" content="summary_large_image" />
      </Head>

      {showsProject && (
        <div
          className={styles.hero}
          data-art-target=""
          data-bar-zone={turn ? undefined : ''}
          data-turn-hero=""
        >
          <img
            className={styles.heroImg}
            src={project.keyArt}
            srcSet={project.keyArtSrcset}
            sizes="100vw"
            alt=""
            data-focus={project.keyArtFocus}
            fetchPriority="high"
            decoding="async"
          />
          {project.draft && <span className={styles.draft}>Draft</span>}
        </div>
      )}

      <div className={styles.grid}>
        <header className={styles.head}>
          <div className={styles.backBox}>
            {views.map((v) =>
              v === 'project' ? (
                // The hero flies back into its card; the link lands on the Projects section.
                <Link
                  key={v}
                  className={`${styles.back} ${styles.roll}`}
                  to="/#projects"
                  onClick={(event) =>
                    startArtReturn(project.slug, () => navigate('/#projects'), event)
                  }
                  {...turnProps(turn, v, 'back')}
                >
                  <span aria-hidden="true">← </span>Projects
                </Link>
              ) : (
                <Link
                  key={v}
                  className={`${styles.back} ${styles.roll}`}
                  to={viewPath(project.slug, 'project')}
                  preventScrollReset
                  {...turnProps(turn, v, 'back')}
                >
                  <span aria-hidden="true">← </span>
                  {project.title}
                </Link>
              ),
            )}
          </div>
          <h1 className={styles.title}>
            <span className={styles.visuallyHidden}>{titleOf(view)}</span>
            {turn ? (
              <TurningTitle from={titleOf(turn.from)} to={titleOf(turn.to)} />
            ) : (
              <TitleLetters title={titleOf(view)} />
            )}
          </h1>
          <div className={styles.ledeBox}>
            {views.map((v) => {
              const doc = documentOf(project, v);
              return (
                <p
                  key={v}
                  className={`${styles.lede} ${styles.roll}`}
                  {...turnProps(turn, v, 'lede')}
                >
                  {doc ? <Marked text={doc.lede} /> : project.description}
                </p>
              );
            })}
          </div>
        </header>

        {showsProject && (
          <aside
            ref={railRef}
            className={`${styles.rail} ${styles.rise}`}
            aria-label={`About ${project.title}`}
            {...turnProps(turn, 'project', 'rail')}
          >
            <p className={styles.status}>
              <span className={styles.dot} aria-hidden="true" />
              {project.status}
            </p>
            {project.links.length > 0 && (
              <ul className={styles.links}>
                {project.links.map((link, i) => (
                  <li key={link.url}>
                    {i === 0 ? (
                      <a
                        className={`${styles.button} ${styles.primary}`}
                        href={link.url}
                        data-primary=""
                      >
                        {link.label}
                        <span aria-hidden="true">↗</span>
                      </a>
                    ) : (
                      <a className={styles.button} href={link.url} data-hover-fill="">
                        <span className={styles.ink} aria-hidden="true" data-ink="" />
                        {link.label}
                        <span aria-hidden="true">↗</span>
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {project.facts.length > 0 && (
              <dl className={styles.sheet}>
                {project.facts.map((fact) => (
                  <div key={fact.label} className={styles.row}>
                    <dt>{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {project.privacy && (
              <Link
                className={styles.privacyLink}
                to={viewPath(project.slug, 'privacy')}
                preventScrollReset
              >
                Privacy policy<span aria-hidden="true"> →</span>
              </Link>
            )}
          </aside>
        )}

        {policy && (
          <aside
            className={`${styles.rail} ${styles.rise}`}
            aria-label="About this policy"
            {...turnProps(turn, 'privacy', 'rail')}
          >
            <dl className={styles.sheet}>
              <div className={styles.row}>
                <dt>Effective</dt>
                <dd>
                  <Marked text={formatEffective(policy.effective)} />
                </dd>
              </div>
              <div className={styles.row}>
                <dt>Covers</dt>
                <dd>{policy.covers}</dd>
              </div>
              <div className={styles.row}>
                <dt>Contact</dt>
                <dd>
                  <Contact value={policy.contact} />
                </dd>
              </div>
            </dl>
            <PolicyContents sections={policy.sections} />
          </aside>
        )}

        {deletion && (
          <aside
            className={`${styles.rail} ${styles.rise}`}
            aria-label="About deleting an account"
            {...turnProps(turn, 'deletion', 'rail')}
          >
            <dl className={styles.sheet}>
              <div className={styles.row}>
                <dt>Covers</dt>
                <dd>{deletion.covers}</dd>
              </div>
              <div className={styles.row}>
                <dt>Contact</dt>
                <dd>
                  <Contact value={deletion.contact} />
                </dd>
              </div>
            </dl>
            <Link
              className={styles.privacyLink}
              to={viewPath(project.slug, 'privacy')}
              preventScrollReset
            >
              Privacy policy<span aria-hidden="true"> →</span>
            </Link>
          </aside>
        )}

        {showsProject && (
          <div className={styles.body} {...turnProps(turn, 'project', 'body')}>
            <Prose folder={project.folder} Content={project.Content} />
          </div>
        )}

        {policy && (
          <div className={styles.body} {...turnProps(turn, 'privacy', 'body')}>
            <Prose folder={project.folder} Content={policy.Content} components={policyComponents} />
          </div>
        )}

        {deletion && (
          <div className={styles.body} {...turnProps(turn, 'deletion', 'body')}>
            <Prose folder={project.folder} Content={deletion.Content} />
          </div>
        )}
      </div>

      {next && showsProject && (
        <div {...turnProps(turn, 'project', 'body')}>
          <NextProject project={next} />
        </div>
      )}
    </article>
  );
}

/** The fitted title's letters, each in its own clip box for the arrival's roll. */
function TitleLetters({ title }: { title: string }) {
  return (
    <span className={styles.letters} aria-hidden="true">
      {titleWords(title).map(({ letters, start }) => (
        <span key={start} className={styles.word}>
          {letters.map((letter, l) => (
            <span key={l} className={styles.letter}>
              <span
                className={`${styles.glyph} ${styles.roll}`}
                style={{ '--i': start + l } as CSSProperties}
                data-glyph=""
              >
                {letter}
              </span>
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

/** The title mid-turn: slot `i` holds the old letter `i` and the new one (pageTurn.ts). */
function TurningTitle({ from, to }: { from: string; to: string }) {
  return (
    <span className={styles.turnLetters} aria-hidden="true">
      {turnSlots(from, to).map((slot, i) => (
        <span
          key={i}
          className={`${styles.letter} ${styles.slot}`}
          style={{ width: `${slot.fromEm}em` }}
          data-slot=""
          data-from-em={slot.fromEm}
          data-to-em={slot.toEm}
        >
          {slot.from && slot.from !== ' ' && (
            <span className={styles.glyph} data-turn="out" data-part="glyph" data-i={i}>
              {slot.from}
            </span>
          )}
          {slot.to && slot.to !== ' ' && (
            <span className={styles.glyph} data-turn="in" data-part="glyph" data-i={i}>
              {slot.to}
            </span>
          )}
        </span>
      ))}
    </span>
  );
}
