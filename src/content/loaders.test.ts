import { describe, expect, it } from 'vitest';
import {
  ContentError,
  imageLookup,
  loadContent,
  nextProject,
  postsForProject,
  staticPaths,
  type ContentSources,
  type MdxModule,
} from './loaders';

const Body = () => null;
const mdx = (frontmatter: Record<string, unknown>): MdxModule => ({ default: Body, frontmatter });

const project = (overrides: Record<string, unknown> = {}) =>
  mdx({
    title: 'Fast Frankie',
    status: 'In development',
    accent: 'red',
    keyArt: './keyart.png',
    order: 1,
    description: 'A runner.',
    ...overrides,
  });

const post = (overrides: Record<string, unknown> = {}) =>
  mdx({ title: 'Post', date: '2026-10-01', summary: 'Hello.', ...overrides });

const member = (overrides: Record<string, unknown> = {}) =>
  mdx({
    name: 'Brody',
    role: 'Design',
    accent: 'red',
    photo: 'photo.jpg',
    silhouette: 'silhouette.png',
    order: 1,
    ...overrides,
  });

const studioCopy = (overrides: Record<string, unknown> = {}) =>
  mdx({
    vision: 'Vision text.',
    mission: 'Mission text.',
    values: [
      { title: 'Ambition', text: 'One.', accent: 'red' },
      { title: 'Confidence', text: 'Two.', accent: 'gold' },
      { title: 'Process', text: 'Three.', accent: 'green' },
      { title: 'Transparency', text: 'Four.', accent: 'blue' },
    ],
    ...overrides,
  });

// What vite-imagetools gives each raster project image: a srcset and an OG crop.
function variants(images: Record<string, string>, make: (url: string) => string) {
  return Object.fromEntries(
    Object.entries(images)
      .filter(([path]) => /^\.\/projects\/.*\.(png|jpe?g|webp|avif)$/.test(path))
      .map(([path, url]) => [path, make(url)]),
  );
}

function sources(overrides: Partial<ContentSources> = {}): ContentSources {
  const base = baseSources(overrides);
  return {
    ...base,
    keyArtSrcsets: overrides.keyArtSrcsets ?? variants(base.images, (url) => `${url} 960w`),
    ogImages: overrides.ogImages ?? variants(base.images, (url) => `${url}.og.jpg`),
  };
}

function baseSources(overrides: Partial<ContentSources>): ContentSources {
  return {
    projects: { './projects/fast-frankie/index.mdx': project() },
    devlog: {},
    crew: { './crew/brody/index.md': member() },
    studio: { './studio/index.md': studioCopy() },
    images: {
      './projects/fast-frankie/keyart.png': '/assets/keyart.hash.png',
      './crew/brody/photo.jpg': '/assets/photo.hash.jpg',
      './crew/brody/silhouette.png': '/assets/silhouette.hash.png',
    },
    keyArtSrcsets: {},
    ogImages: {},
    privacy: {},
    privacySource: {},
    deletion: {},
    deletionSource: {},
    ...overrides,
  };
}

function issuesOf(fn: () => unknown): string[] {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(ContentError);
    return (error as ContentError).issues;
  }
  throw new Error('expected a ContentError');
}

const all = { includeDrafts: true };
const published = { includeDrafts: false };

describe('loadContent', () => {
  it('takes slugs from folder names and resolves images to URLs', () => {
    const content = loadContent(sources(), all);

    expect(content.projects).toHaveLength(1);
    expect(content.projects[0]).toMatchObject({
      slug: 'fast-frankie',
      title: 'Fast Frankie',
      keyArt: '/assets/keyart.hash.png',
      draft: false,
    });
    expect(content.projects[0].icon).toBeUndefined();
    expect(content.projects[0].keyArtFocus).toBe('center');
    expect(content.projects[0].Content).toBe(Body);
    expect(content.crew[0]).toMatchObject({
      slug: 'brody',
      photo: '/assets/photo.hash.jpg',
      silhouette: '/assets/silhouette.hash.png',
    });
    expect(content.crew[0].Bio).toBe(Body);
  });

  it('keeps a project key art focus', () => {
    const content = loadContent(
      sources({
        projects: { './projects/fast-frankie/index.mdx': project({ keyArtFocus: 'left' }) },
      }),
      all,
    );
    expect(content.projects[0].keyArtFocus).toBe('left');
  });

  it('resolves image paths with and without ./ relative to the item folder', () => {
    const content = loadContent(
      sources({
        projects: {
          './projects/fast-frankie/index.mdx': project({
            keyArt: 'keyart.png',
            icon: './img/icon.png',
          }),
        },
        images: {
          './projects/fast-frankie/keyart.png': '/k.png',
          './projects/fast-frankie/img/icon.png': '/i.png',
          './crew/brody/photo.jpg': '/p.jpg',
          './crew/brody/silhouette.png': '/s.png',
        },
      }),
      all,
    );

    expect(content.projects[0]).toMatchObject({ keyArt: '/k.png', icon: '/i.png' });
  });

  it('reports a missing image with its file and field', () => {
    const issues = issuesOf(() =>
      loadContent(
        sources({
          projects: { './projects/fast-frankie/index.mdx': project({ icon: './nope.png' }) },
        }),
        all,
      ),
    );

    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain('projects/fast-frankie/index.mdx');
    expect(issues[0]).toContain('icon');
    expect(issues[0]).toContain('nope.png');
  });

  it('rejects absolute image paths', () => {
    const issues = issuesOf(() =>
      loadContent(
        sources({
          projects: { './projects/fast-frankie/index.mdx': project({ keyArt: '/keyart.png' }) },
        }),
        all,
      ),
    );

    expect(issues[0]).toContain('keyArt');
    expect(issues[0]).toContain('relative');
  });

  it('reports folders that are not kebab-case', () => {
    const issues = issuesOf(() =>
      loadContent(
        sources({
          projects: { './projects/Fast_Frankie/index.mdx': project() },
          images: {
            './projects/Fast_Frankie/keyart.png': '/k.png',
            './crew/brody/photo.jpg': '/p.jpg',
            './crew/brody/silhouette.png': '/s.png',
          },
        }),
        all,
      ),
    );

    expect(issues[0]).toContain('Fast_Frankie');
    expect(issues[0]).toContain('kebab-case');
  });

  it('reports invalid frontmatter with the file and field', () => {
    const issues = issuesOf(() =>
      loadContent(sources({ crew: { './crew/brody/index.md': member({ accent: 'pink' }) } }), all),
    );

    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain('crew/brody/index.md');
    expect(issues[0]).toContain('accent');
  });

  it('reports a module with no frontmatter', () => {
    const issues = issuesOf(() =>
      loadContent(sources({ crew: { './crew/brody/index.md': { default: Body } } }), all),
    );

    expect(issues[0]).toContain('crew/brody/index.md');
    expect(issues[0]).toContain('frontmatter');
  });

  it('reports a missing crew silhouette', () => {
    const issues = issuesOf(() =>
      loadContent(
        sources({ crew: { './crew/brody/index.md': member({ silhouette: './missing.png' }) } }),
        all,
      ),
    );

    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain('crew/brody/index.md');
    expect(issues[0]).toContain('silhouette "./missing.png" does not exist');
  });

  it('collects every problem across files into one error', () => {
    const issues = issuesOf(() =>
      loadContent(
        sources({
          projects: { './projects/fast-frankie/index.mdx': project({ order: 'first' }) },
          devlog: { './devlog/a-post/index.mdx': post({ date: 'soon' }) },
          crew: { './crew/brody/index.md': member({ photo: './missing.jpg' }) },
        }),
        all,
      ),
    );

    expect(issues).toHaveLength(3);
    const error = (() => {
      try {
        loadContent(
          sources({ devlog: { './devlog/a-post/index.mdx': post({ date: 'soon' }) } }),
          all,
        );
      } catch (e) {
        return e as Error;
      }
    })();
    expect(error?.message).toContain('devlog/a-post/index.mdx');
  });

  describe('drafts', () => {
    const withDrafts = () =>
      sources({
        projects: {
          './projects/fast-frankie/index.mdx': project(),
          './projects/secret/index.mdx': project({ title: 'Secret', draft: true }),
        },
        devlog: {
          './devlog/live/index.mdx': post(),
          './devlog/wip/index.mdx': post({ draft: true }),
        },
        images: {
          './projects/fast-frankie/keyart.png': '/k.png',
          './projects/secret/keyart.png': '/s.png',
          './crew/brody/photo.jpg': '/p.jpg',
          './crew/brody/silhouette.png': '/s.png',
        },
      });

    it('drops drafts when includeDrafts is false', () => {
      const content = loadContent(withDrafts(), published);

      expect(content.projects.map((p) => p.slug)).toEqual(['fast-frankie']);
      expect(content.devlog.map((p) => p.slug)).toEqual(['live']);
    });

    it('keeps drafts when includeDrafts is true', () => {
      const content = loadContent(withDrafts(), all);

      expect(content.projects.map((p) => p.slug)).toEqual(['fast-frankie', 'secret']);
      expect(content.projects[1].draft).toBe(true);
      expect(content.devlog.map((p) => p.slug).sort()).toEqual(['live', 'wip']);
    });

    it('still validates drafts when dropping them', () => {
      const issues = issuesOf(() =>
        loadContent(
          sources({
            devlog: { './devlog/wip/index.mdx': post({ draft: true, date: 'soon' }) },
          }),
          published,
        ),
      );

      expect(issues[0]).toContain('devlog/wip/index.mdx');
    });
  });

  describe('devlog project references', () => {
    it('keeps a valid reference', () => {
      const content = loadContent(
        sources({ devlog: { './devlog/a/index.mdx': post({ project: 'fast-frankie' }) } }),
        all,
      );

      expect(content.devlog[0].project).toBe('fast-frankie');
    });

    it('reports an unknown project', () => {
      const issues = issuesOf(() =>
        loadContent(
          sources({ devlog: { './devlog/a/index.mdx': post({ project: 'nope' }) } }),
          all,
        ),
      );

      expect(issues[0]).toContain('devlog/a/index.mdx');
      expect(issues[0]).toContain('nope');
    });

    it('does not pile a reference error onto an invalid project', () => {
      const issues = issuesOf(() =>
        loadContent(
          sources({
            projects: { './projects/fast-frankie/index.mdx': project({ accent: 'purple' }) },
            devlog: { './devlog/a/index.mdx': post({ project: 'fast-frankie' }) },
          }),
          all,
        ),
      );

      expect(issues).toHaveLength(1);
      expect(issues[0]).toContain('projects/fast-frankie/index.mdx');
    });

    it('reports a published post tagged to a draft project when drafts are excluded', () => {
      const draftProject = sources({
        projects: { './projects/secret/index.mdx': project({ draft: true }) },
        devlog: { './devlog/a/index.mdx': post({ project: 'secret' }) },
        images: {
          './projects/secret/keyart.png': '/s.png',
          './crew/brody/photo.jpg': '/p.jpg',
          './crew/brody/silhouette.png': '/sil.png',
        },
      });

      expect(issuesOf(() => loadContent(draftProject, published))[0]).toContain('draft');
      expect(() => loadContent(draftProject, all)).not.toThrow();
    });
  });

  describe('sorting', () => {
    it('sorts projects by order, then title', () => {
      const content = loadContent(
        sources({
          projects: {
            './projects/c/index.mdx': project({ title: 'C', order: 2 }),
            './projects/b/index.mdx': project({ title: 'B', order: 1 }),
            './projects/a/index.mdx': project({ title: 'A', order: 2 }),
          },
          images: {
            './projects/a/keyart.png': '/a.png',
            './projects/b/keyart.png': '/b.png',
            './projects/c/keyart.png': '/c.png',
            './crew/brody/photo.jpg': '/p.jpg',
            './crew/brody/silhouette.png': '/s.png',
          },
        }),
        all,
      );

      expect(content.projects.map((p) => p.slug)).toEqual(['b', 'a', 'c']);
    });

    it('sorts devlog posts newest first, then by slug', () => {
      const content = loadContent(
        sources({
          devlog: {
            './devlog/old/index.mdx': post({ date: '2026-01-05' }),
            './devlog/new-b/index.mdx': post({ date: '2026-10-01' }),
            './devlog/new-a/index.mdx': post({ date: '2026-10-01' }),
          },
        }),
        all,
      );

      expect(content.devlog.map((p) => p.slug)).toEqual(['new-a', 'new-b', 'old']);
    });

    it('sorts crew by order, then name', () => {
      const content = loadContent(
        sources({
          crew: {
            './crew/owen/index.md': member({ name: 'Owen', order: 4, photo: './p.jpg' }),
            './crew/brody/index.md': member({ name: 'Brody', order: 1 }),
            './crew/bella/index.md': member({ name: 'Bella', order: 3, photo: './p.jpg' }),
          },
          images: {
            './projects/fast-frankie/keyart.png': '/k.png',
            './crew/brody/photo.jpg': '/b.jpg',
            './crew/bella/p.jpg': '/be.jpg',
            './crew/owen/p.jpg': '/o.jpg',
            './crew/brody/silhouette.png': '/bs.png',
            './crew/bella/silhouette.png': '/bes.png',
            './crew/owen/silhouette.png': '/os.png',
          },
        }),
        all,
      );

      expect(content.crew.map((c) => c.slug)).toEqual(['brody', 'bella', 'owen']);
    });
  });
});

describe('postsForProject', () => {
  it("returns that project's posts, newest first", () => {
    const content = loadContent(
      sources({
        devlog: {
          './devlog/a/index.mdx': post({ project: 'fast-frankie', date: '2026-01-01' }),
          './devlog/b/index.mdx': post({ date: '2026-05-01' }),
          './devlog/c/index.mdx': post({ project: 'fast-frankie', date: '2026-09-01' }),
        },
      }),
      all,
    );

    expect(postsForProject(content.devlog, 'fast-frankie').map((p) => p.slug)).toEqual(['c', 'a']);
    expect(postsForProject(content.devlog, 'other')).toEqual([]);
  });
});

describe('staticPaths', () => {
  it('lists a route for every loaded project and post', () => {
    const content = loadContent(
      sources({ devlog: { './devlog/a/index.mdx': post(), './devlog/b/index.mdx': post() } }),
      all,
    );

    expect(staticPaths(content)).toEqual({
      projects: ['/projects/fast-frankie'],
      devlog: ['/devlog/a', '/devlog/b'],
      privacy: [],
      deletion: [],
    });
  });
});

describe('studio copy', () => {
  it('loads the studio file into content.studio', () => {
    const { studio } = loadContent(sources(), all);
    expect(studio.vision).toBe('Vision text.');
    expect(studio.values.map((v) => [v.title, v.accent])).toEqual([
      ['Ambition', 'red'],
      ['Confidence', 'gold'],
      ['Process', 'green'],
      ['Transparency', 'blue'],
    ]);
  });

  it('reports a missing studio file', () => {
    expect(issuesOf(() => loadContent(sources({ studio: {} }), all))).toEqual([
      'studio/index.md: file is missing',
    ]);
  });

  it('reports invalid studio frontmatter alongside other problems', () => {
    const issues = issuesOf(() =>
      loadContent(
        sources({
          studio: { './studio/index.md': studioCopy({ mission: undefined }) },
          crew: { './crew/brody/index.md': member({ accent: 'purple' }) },
        }),
        all,
      ),
    );
    expect(issues).toHaveLength(2);
    expect(issues.some((issue) => issue.includes('mission'))).toBe(true);
    expect(issues.some((issue) => issue.includes('accent'))).toBe(true);
  });
});

describe('project page fields', () => {
  it('resolves the folder, the key art srcset, and the OG crop, and defaults links and facts', () => {
    const [frankie] = loadContent(sources(), all).projects;

    expect(frankie.folder).toBe('projects/fast-frankie');
    expect(frankie.keyArtSrcset).toBe('/assets/keyart.hash.png 960w');
    expect(frankie.ogImage).toBe('/assets/keyart.hash.png.og.jpg');
    expect(frankie.links).toEqual([]);
    expect(frankie.facts).toEqual([]);
  });

  it('keeps links and facts in order', () => {
    const links = [{ label: 'Play', url: 'https://a.itch.io/x' }];
    const facts = [
      { label: 'Genre', value: 'Runner' },
      { label: 'Platforms', value: 'PC' },
    ];
    const content = loadContent(
      sources({ projects: { './projects/fast-frankie/index.mdx': project({ links, facts }) } }),
      all,
    );

    expect(content.projects[0].links).toEqual(links);
    expect(content.projects[0].facts).toEqual(facts);
  });

  it('reports a key art the pipeline cannot process', () => {
    const issues = issuesOf(() =>
      loadContent(
        sources({
          projects: { './projects/fast-frankie/index.mdx': project({ keyArt: './keyart.svg' }) },
          images: { ...sources().images, './projects/fast-frankie/keyart.svg': '/assets/k.svg' },
        }),
        all,
      ),
    );

    expect(issues).toEqual([
      'projects/fast-frankie/index.mdx: keyArt "./keyart.svg" must be a PNG, JPEG, WebP, or AVIF image',
    ]);
  });
});

describe('nextProject', () => {
  const named = (...slugs: string[]) => slugs.map((slug) => ({ slug }));

  it('returns the following project and wraps from the last to the first', () => {
    const list = named('a', 'b', 'c');
    expect(nextProject(list, 'a')?.slug).toBe('b');
    expect(nextProject(list, 'c')?.slug).toBe('a');
  });

  it('returns nothing for a single project or an unknown slug', () => {
    expect(nextProject(named('a'), 'a')).toBeUndefined();
    expect(nextProject(named('a', 'b'), 'zzz')).toBeUndefined();
  });
});

describe('imageLookup', () => {
  const lookup = imageLookup({
    './projects/a/shot.png': '/assets/shot.png',
    './projects/b/other.png': '/assets/other.png',
  });

  it("resolves a path relative to an item's folder, with or without ./", () => {
    expect(lookup('projects/a', './shot.png')).toBe('/assets/shot.png');
    expect(lookup('projects/a', 'shot.png')).toBe('/assets/shot.png');
    expect(lookup('projects/a', '../b/other.png')).toBe('/assets/other.png');
  });

  it('returns undefined for a missing file or an absolute path', () => {
    expect(lookup('projects/a', './missing.png')).toBeUndefined();
    expect(lookup('projects/a', '/projects/a/shot.png')).toBeUndefined();
  });
});

describe('privacy policies', () => {
  const policy = (overrides: Record<string, unknown> = {}) =>
    mdx({
      lede: 'Fast Frankie is a mobile game.',
      effective: '2026-12-02',
      covers: 'iOS and Android app',
      contact: 'privacy@example.com',
      ...overrides,
    });
  const readyBody = '---\nlede: x\n---\n\n## What we collect\n\nText.\n\n## Contact\n\nUs.\n';
  const file = './projects/fast-frankie/privacy.mdx';
  const withPolicy = (body = readyBody, module = policy(), slug = 'fast-frankie') => ({
    privacy: { [`./projects/${slug}/privacy.mdx`]: module },
    privacySource: { [`./projects/${slug}/privacy.mdx`]: body },
  });

  it('attaches a ready policy to its project, in either setting', () => {
    for (const includeUnreadyPolicies of [true, false]) {
      const content = loadContent(sources(withPolicy()), { ...all, includeUnreadyPolicies });
      const privacy = content.projects[0].privacy!;
      expect(privacy).toMatchObject({
        title: 'Privacy Policy',
        lede: 'Fast Frankie is a mobile game.',
        effective: '2026-12-02',
        covers: 'iOS and Android app',
        contact: 'privacy@example.com',
        ready: true,
        sections: [
          { id: 'what-we-collect', text: 'What we collect' },
          { id: 'contact-section', text: 'Contact' },
        ],
      });
      expect(privacy.Content).toBe(Body);
    }
  });

  it('keeps a title from the frontmatter', () => {
    const content = loadContent(sources(withPolicy(readyBody, policy({ title: 'Privacy' }))), all);
    expect(content.projects[0].privacy!.title).toBe('Privacy');
  });

  it('shows a policy with markers only when unready policies are included', () => {
    const body = readyBody.replace('Text.', 'Made by [FILL legal name].');
    const shown = loadContent(sources(withPolicy(body)), { ...all, includeUnreadyPolicies: true });
    expect(shown.projects[0].privacy!.ready).toBe(false);

    const hidden = loadContent(sources(withPolicy(body)), all);
    expect(hidden.projects[0].privacy).toBeUndefined();
  });

  it('reports a policy with no project', () => {
    const issues = issuesOf(() =>
      loadContent(sources(withPolicy(readyBody, policy(), 'ghost')), all),
    );
    expect(issues).toEqual([expect.stringMatching(/^projects\/ghost\/privacy\.mdx: .*no project/)]);
  });

  it('reports duplicate section headings', () => {
    const body = readyBody.replace('## What we collect', '## Contact');
    const issues = issuesOf(() => loadContent(sources(withPolicy(body)), all));
    expect(issues).toEqual([`${file.slice(2)}: duplicate section heading "Contact"`]);
  });

  it('reports a policy with no sections', () => {
    const issues = issuesOf(() =>
      loadContent(sources(withPolicy('---\nlede: x\n---\n\nJust text.\n')), all),
    );
    expect(issues).toEqual([`${file.slice(2)}: has no ## sections`]);
  });

  it('reports invalid policy frontmatter with the file and field', () => {
    const issues = issuesOf(() =>
      loadContent(sources(withPolicy(readyBody, policy({ contact: 'nobody' }))), all),
    );
    expect(issues).toEqual([
      expect.stringMatching(/^projects\/fast-frankie\/privacy\.mdx: contact: /),
    ]);
  });

  it("leaves out a draft project's policy with the project", () => {
    const content = loadContent(
      sources({
        ...withPolicy(),
        projects: { './projects/fast-frankie/index.mdx': project({ draft: true }) },
      }),
      { ...published, includeUnreadyPolicies: true },
    );
    expect(content.projects).toEqual([]);
    expect(staticPaths(content).privacy).toEqual([]);
  });

  it('lists a privacy path only for projects with a policy', () => {
    const content = loadContent(
      sources({
        ...withPolicy(),
        projects: {
          './projects/fast-frankie/index.mdx': project(),
          './projects/good-luck-valley/index.mdx': project({ title: 'Good Luck Valley', order: 2 }),
        },
        images: {
          './projects/fast-frankie/keyart.png': '/assets/keyart.hash.png',
          './projects/good-luck-valley/keyart.png': '/assets/glv.hash.png',
          './crew/brody/photo.jpg': '/assets/photo.hash.jpg',
          './crew/brody/silhouette.png': '/assets/silhouette.hash.png',
        },
      }),
      all,
    );
    expect(staticPaths(content).privacy).toEqual(['/projects/fast-frankie/privacy']);
  });
});

describe('account-deletion pages', () => {
  const policyBody = '---\nlede: x\n---\n\n## What we collect\n\nText.\n';
  const policyFiles = (body = policyBody, slug = 'fast-frankie') => ({
    privacy: {
      [`./projects/${slug}/privacy.mdx`]: mdx({
        lede: 'Fast Frankie is a mobile game.',
        effective: '2026-12-02',
        covers: 'iOS and Android app',
        contact: 'privacy@example.com',
      }),
    },
    privacySource: { [`./projects/${slug}/privacy.mdx`]: body },
  });
  const page = (overrides: Record<string, unknown> = {}) =>
    mdx({
      lede: 'How to delete a Fast Frankie account.',
      covers: 'iOS and Android app',
      contact: 'privacy@example.com',
      ...overrides,
    });
  const pageBody = '---\nlede: x\n---\n\n**In the game:** tap Delete account.\n';
  const withDeletion = (body = pageBody, module = page(), slug = 'fast-frankie') => ({
    deletion: { [`./projects/${slug}/delete-account.mdx`]: module },
    deletionSource: { [`./projects/${slug}/delete-account.mdx`]: body },
  });
  const unready = (body: string) => body.replace('Text.', 'Made by [FILL legal name].');

  it('attaches a ready page to its project, beside a ready policy, in either setting', () => {
    for (const includeUnreadyPolicies of [true, false]) {
      const content = loadContent(sources({ ...policyFiles(), ...withDeletion() }), {
        ...all,
        includeUnreadyPolicies,
      });
      const deletion = content.projects[0].deletion!;
      expect(deletion).toMatchObject({
        title: 'Delete Account',
        lede: 'How to delete a Fast Frankie account.',
        covers: 'iOS and Android app',
        contact: 'privacy@example.com',
        ready: true,
      });
      expect(deletion.Content).toBe(Body);
      expect(content.projects[0].privacy).toBeDefined();
    }
  });

  it('keeps a title from the frontmatter', () => {
    const content = loadContent(
      sources({ ...policyFiles(), ...withDeletion(pageBody, page({ title: 'Delete' })) }),
      all,
    );
    expect(content.projects[0].deletion!.title).toBe('Delete');
  });

  it('reports a page with no project', () => {
    const issues = issuesOf(() =>
      loadContent(sources({ ...policyFiles(), ...withDeletion(pageBody, page(), 'ghost') }), all),
    );
    expect(issues).toEqual([
      'projects/ghost/delete-account.mdx: has no project: its folder needs an index.mdx',
    ]);
  });

  it('reports a page with no policy beside it', () => {
    const issues = issuesOf(() => loadContent(sources(withDeletion()), all));
    expect(issues).toEqual([
      'projects/fast-frankie/delete-account.mdx: needs a privacy.mdx beside it',
    ]);
  });

  it('reports invalid frontmatter with the file and field', () => {
    const issues = issuesOf(() =>
      loadContent(
        sources({ ...policyFiles(), ...withDeletion(pageBody, page({ contact: 'nobody' })) }),
        all,
      ),
    );
    expect(issues).toEqual([
      expect.stringMatching(/^projects\/fast-frankie\/delete-account\.mdx: contact: /),
    ]);
  });

  it.each([
    ['the policy is unready', unready(policyBody), pageBody],
    ['the page is unready', policyBody, pageBody.replace('Delete account', '[FILL button]')],
  ])('shows both or neither: when %s', (_, policy, body) => {
    const files = sources({ ...policyFiles(policy), ...withDeletion(body) });
    const hidden = loadContent(files, all);
    expect(hidden.projects[0].privacy).toBeUndefined();
    expect(hidden.projects[0].deletion).toBeUndefined();
    expect(staticPaths(hidden)).toMatchObject({ privacy: [], deletion: [] });

    const shown = loadContent(files, { ...all, includeUnreadyPolicies: true });
    expect(shown.projects[0].privacy).toBeDefined();
    expect(shown.projects[0].deletion).toBeDefined();
  });

  it('leaves a policy without a deletion page to its own readiness', () => {
    const content = loadContent(sources(policyFiles()), all);
    expect(content.projects[0].privacy!.ready).toBe(true);
    expect(content.projects[0].deletion).toBeUndefined();
  });

  it('lists a deletion path only for projects with a page', () => {
    const content = loadContent(sources({ ...policyFiles(), ...withDeletion() }), all);
    expect(staticPaths(content).deletion).toEqual(['/projects/fast-frankie/delete-account']);
    expect(staticPaths(loadContent(sources(policyFiles()), all)).deletion).toEqual([]);
  });
});
