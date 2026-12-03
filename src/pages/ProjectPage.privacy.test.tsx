// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Outlet, RouterProvider, createMemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { formatEffective, projects } from '../content';
import { koulenEm } from '../components/project/title';
import { ProjectPage } from './ProjectPage';

// The project page's privacy view (privacy page spec), and the page turn between the two views.

// vite-react-ssg's <Head> needs its Helmet provider; here it renders its tags, which React 19
// hoists into document.head.
vi.mock('vite-react-ssg', () => ({
  Head: ({ children }: { children: ReactNode }) => <div data-testid="head">{children}</div>,
}));

// The app's two routes, as in routes.tsx: one component, two views.
const makeRouter = (path: string) =>
  createMemoryRouter(
    [
      {
        path: '/',
        element: <Outlet />,
        children: [
          { path: 'projects/:slug', element: <ProjectPage /> },
          { path: 'projects/:slug/privacy', element: <ProjectPage view="privacy" /> },
        ],
      },
    ],
    { initialEntries: [path] },
  );

const renderAt = (path: string) => render(<RouterProvider router={makeRouter(path)} />);

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const frankie = projects.find((p) => p.slug === 'fast-frankie')!;
const policy = frankie.privacy!;

describe('ProjectPage, privacy view', () => {
  test('titles the page in fitted Koulen, its letters split for the roll', () => {
    const { container } = renderAt('/projects/fast-frankie/privacy');
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1.textContent).toContain('Privacy Policy');
    const glyphs = [...h1.querySelectorAll('[aria-hidden="true"] [data-glyph]')];
    expect(glyphs.map((g) => g.textContent).join('')).toBe('PrivacyPolicy');
    const article = container.querySelector('article')!;
    expect(article.style.getPropertyValue('--title-em')).toBe(String(koulenEm('Privacy Policy')));
    expect(article.style.getPropertyValue('--accent')).toBe('var(--mih-brody-red)');
  });

  test('has no key art, so the bar never gives way to the circle', () => {
    const { container } = renderAt('/projects/fast-frankie/privacy');
    expect(container.querySelector('[data-bar-zone]')).toBeNull();
    expect(container.querySelector('[data-art-target]')).toBeNull();
    expect(container.querySelector('article')!.dataset.view).toBe('privacy');
  });

  test('links back to the game and leads with the lede', () => {
    const { container } = renderAt('/projects/fast-frankie/privacy');
    // The arrow is aria-hidden, so the link is named by the game alone.
    const back = screen.getByRole('link', { name: 'Fast Frankie' });
    expect(back.getAttribute('href')).toBe('/projects/fast-frankie');
    const lede = container.querySelector('header p')!;
    expect(lede.textContent).toBe(policy.lede);
  });

  test('puts the effective date, what it covers, and the contact in the rail', () => {
    renderAt('/projects/fast-frankie/privacy');
    const rail = screen.getByRole('complementary', { name: 'About this policy' });
    const terms = [...rail.querySelectorAll('dt')].map((dt) => dt.textContent);
    const values = [...rail.querySelectorAll('dd')].map((dd) => dd.textContent);
    expect(terms).toEqual(['Effective', 'Covers', 'Contact']);
    expect(values).toEqual([formatEffective(policy.effective), policy.covers, policy.contact]);
  });

  test('lists every section in the contents, linked to its heading, the first current', () => {
    // jsdom lays nothing out; put every heading below the read line, as at the top of the page.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 5000,
    } as DOMRect);
    renderAt('/projects/fast-frankie/privacy');
    const nav = screen.getByRole('navigation', { name: 'On this page' });
    const links = within(nav).getAllByRole('link');
    const headings = screen.getAllByRole('heading', { level: 2 });

    expect(links.map((a) => a.textContent)).toEqual(
      policy.sections.map((s, i) => `${String(i + 1).padStart(2, '0')}${s.text}`),
    );
    expect(links.map((a) => a.getAttribute('href'))).toEqual(headings.map((h) => `#${h.id}`));
    expect(headings.map((h) => h.id)).toEqual(policy.sections.map((s) => s.id));
    expect(links[0].getAttribute('aria-current')).toBe('location');
    expect(links.slice(1).every((a) => !a.hasAttribute('aria-current'))).toBe(true);
  });

  test('has one accent dot in the contents, placed on the current section', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 5000,
    } as DOMRect);
    renderAt('/projects/fast-frankie/privacy');
    const nav = screen.getByRole('navigation', { name: 'On this page' });
    expect(nav.querySelectorAll(':scope > span[aria-hidden="true"]')).toHaveLength(1);
    expect(nav.hasAttribute('data-dot')).toBe(true);
    expect(nav.style.getPropertyValue('--dot-y')).toMatch(/px$/);
  });

  test('shows no markers: everything is filled (the publish hold is a frontmatter comment)', () => {
    const { container } = renderAt('/projects/fast-frankie/privacy');
    expect(container.querySelectorAll('mark')).toHaveLength(0);
  });

  test('writes the head tags', () => {
    renderAt('/projects/fast-frankie/privacy');
    const head = document.head;
    expect(head.querySelector('title')!.textContent).toBe(
      'Privacy Policy | Fast Frankie | Made In House',
    );
    expect(head.querySelector('meta[name="description"]')!.getAttribute('content')).toBe(
      policy.lede,
    );
    expect(head.querySelector('meta[property="og:title"]')!.getAttribute('content')).toBe(
      'Fast Frankie Privacy Policy',
    );
  });

  test.each(['/projects/good-luck-valley/privacy', '/projects/nope/privacy'])(
    'shows the not-found page at %s',
    (path) => {
      renderAt(path);
      expect(document.querySelector('article')).toBeNull();
      expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    },
  );
});

// --- The page turn -------------------------------------------------------------------------------

describe('ProjectPage, turning between the views', () => {
  let finishes: (() => void)[];

  beforeEach(() => {
    finishes = [];
    document.documentElement.classList.add('mih-motion');
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false })),
    );
    vi.stubGlobal('scrollTo', () => {});
    Element.prototype.animate = function () {
      let finish = () => {};
      const finished = new Promise<void>((resolve) => (finish = resolve));
      finishes.push(finish);
      return { finished, cancel: () => {} } as unknown as Animation;
    } as Element['animate'];
  });

  afterEach(() => {
    document.documentElement.classList.remove('mih-motion');
    // @ts-expect-error jsdom has no Web Animations; the stub is removed again.
    delete Element.prototype.animate;
  });

  const finishTurn = () =>
    act(async () => {
      finishes.forEach((finish) => finish());
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

  const rails = (container: HTMLElement) =>
    [...container.querySelectorAll('aside')].map((aside) => [
      aside.getAttribute('aria-label'),
      aside.dataset.turn ?? null,
    ]);

  test('turns forward in place: both views mid-turn, the policy alone after', async () => {
    const router = makeRouter('/projects/fast-frankie');
    const { container } = render(<RouterProvider router={router} />);
    const article = container.querySelector('article')!;
    expect(article.dataset.arrival).toBe('entry');

    await act(() => router.navigate('/projects/fast-frankie/privacy'));
    // The same article, now holding both views.
    expect(container.querySelector('article')).toBe(article);
    expect(rails(container)).toEqual([
      ['About Fast Frankie', 'out'],
      ['About this policy', 'in'],
    ]);
    expect(container.querySelector('aside[data-turn="out"]')!.hasAttribute('inert')).toBe(true);
    expect(container.querySelectorAll('[data-slot]')).toHaveLength(14);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Privacy Policy');
    expect(container.querySelector('[data-turn-hero]')).not.toBeNull();
    expect(container.querySelector('[data-bar-zone]')).toBeNull();
    expect(article.dataset.view).toBe('project');
    expect(article.dataset.arrival).toBe('turn');
    expect(finishes.length).toBeGreaterThan(0);

    await finishTurn();
    expect(rails(container)).toEqual([['About this policy', null]]);
    expect(container.querySelector('[data-turn-hero]')).toBeNull();
    expect(container.querySelector('[data-slot]')).toBeNull();
    expect(article.dataset.view).toBe('privacy');
    expect(article.dataset.arrival).toBe('turn');
    expect(article.style.getPropertyValue('--title-em')).toBe(String(koulenEm('Privacy Policy')));
  });

  test('turns back the same way, and the hero is the bar zone again once settled', async () => {
    const router = makeRouter('/projects/fast-frankie/privacy');
    const { container } = render(<RouterProvider router={router} />);
    expect(container.querySelector('[data-turn-hero]')).toBeNull();

    await act(() => router.navigate('/projects/fast-frankie'));
    expect(rails(container)).toEqual([
      ['About Fast Frankie', 'in'],
      ['About this policy', 'out'],
    ]);
    expect(container.querySelector('[data-turn-hero]')).not.toBeNull();
    expect(screen.getAllByRole('link', { name: 'Projects' })).toHaveLength(1);

    await finishTurn();
    expect(rails(container)).toEqual([['About Fast Frankie', null]]);
    expect(container.querySelector('[data-bar-zone]')).not.toBeNull();
  });

  test('without Web Animations, switches views at once', async () => {
    // @ts-expect-error as in jsdom by default.
    delete Element.prototype.animate;
    const router = makeRouter('/projects/fast-frankie');
    const { container } = render(<RouterProvider router={router} />);
    await act(() => router.navigate('/projects/fast-frankie/privacy'));
    expect(rails(container)).toEqual([['About this policy', null]]);
  });
});
