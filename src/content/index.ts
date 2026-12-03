import { imageLookup, loadContent, staticPaths, type MdxModule } from './loaders';
import { unreadyPoliciesVisible } from './policy';

const images = import.meta.glob<string>('./**/*.{png,jpg,jpeg,webp,avif,gif,svg}', {
  eager: true,
  query: '?url',
  import: 'default',
});

// The only place that reads the content folders. Globs are eager and resolved by Vite at build
// time, so a content error throws while prerendering and fails `npm run build`.
const content = loadContent(
  {
    projects: import.meta.glob<MdxModule>('./projects/*/index.mdx', { eager: true }),
    devlog: import.meta.glob<MdxModule>('./devlog/*/index.mdx', { eager: true }),
    crew: import.meta.glob<MdxModule>('./crew/*/index.md', { eager: true }),
    studio: import.meta.glob<MdxModule>('./studio/index.md', { eager: true }),
    images,
    // Key art variants through vite-imagetools. Every raster image
    // in a project folder gets them; the loader picks the key art's.
    keyArtSrcsets: import.meta.glob<string>('./projects/*/*.{png,jpg,jpeg,webp,avif}', {
      eager: true,
      query: { w: '960;1600;2560', format: 'webp', as: 'srcset' },
      import: 'default',
    }),
    ogImages: import.meta.glob<string>('./projects/*/*.{png,jpg,jpeg,webp,avif}', {
      eager: true,
      query: { w: '1200', h: '630', fit: 'cover', format: 'jpg' },
      import: 'default',
    }),
    // Privacy policies: compiled for the page, and as source text for the marker check and the
    // contents list.
    privacy: import.meta.glob<MdxModule>('./projects/*/privacy.mdx', { eager: true }),
    privacySource: import.meta.glob<string>('./projects/*/privacy.mdx', {
      eager: true,
      query: '?raw',
      import: 'default',
    }),
    // Account-deletion pages, beside their policy: compiled, and as source text for the marker check.
    deletion: import.meta.glob<MdxModule>('./projects/*/delete-account.mdx', { eager: true }),
    deletionSource: import.meta.glob<string>('./projects/*/delete-account.mdx', {
      eager: true,
      query: '?raw',
      import: 'default',
    }),
  },
  {
    // Drafts are visible in `npm run dev` for previewing and left out of production builds.
    includeDrafts: !import.meta.env.PROD,
    // Unfilled policies and deletion pages show in dev and on Netlify previews, never on the live
    // site.
    includeUnreadyPolicies: unreadyPoliciesVisible(
      import.meta.env.PROD,
      import.meta.env.DEPLOY_CONTEXT,
    ),
  },
);

export const { projects, devlog, crew, studio } = content;

/**
 * Prerender paths for `/projects/:slug`, `/projects/:slug/privacy`,
 * `/projects/:slug/delete-account`, and `/devlog/:slug`.
 */
export const paths = staticPaths(content);

/** A body image's URL by its path relative to a content folder (`./shot.png`), if it exists. */
export const contentImage = imageLookup(images);

export { nextProject, postsForProject } from './loaders';
export type {
  CrewMember,
  DeletionPage,
  DevlogPost,
  PrivacyPolicy,
  Project,
  Studio,
} from './loaders';
export { formatEffective, sectionId, type PolicySection } from './policy';
export {
  ACCENTS,
  accentVar,
  type Accent,
  type KeyArtFocus,
  type ProjectFact,
  type ProjectLink,
} from './schema';
