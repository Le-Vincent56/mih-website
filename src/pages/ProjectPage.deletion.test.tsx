// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Outlet, RouterProvider, createMemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { projects } from '../content';
import { koulenEm } from '../components/project/title';
import { ProjectPage } from './ProjectPage';

// The project page's account-deletion view (account-deletion page spec), and the turn between it
// and the policy.

vi.mock('vite-react-ssg', () => ({
  Head: ({ children }: { children: ReactNode }) => <div data-testid="head">{children}</div>,
}));

// The app's three project routes, as in routes.tsx: one component, three views.
const makeRouter = (path: string) =>
  createMemoryRouter(
    [
      {
        path: '/',
        element: <Outlet />,
        children: [
          { path: 'projects/:slug', element: <ProjectPage /> },
          { path: 'projects/:slug/privacy', element: <ProjectPage view="privacy" /> },
          { path: 'projects/:slug/delete-account', element: <ProjectPage view="deletion" /> },
        ],
      },
    ],
    { initialEntries: [path] },
  );

const renderAt = (path: string) => {
  const router = makeRouter(path);
  return { router, ...render(<RouterProvider router={router} />) };
};

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal('scrollTo', () => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const frankie = projects.find((p) => p.slug === 'fast-frankie')!;
const page = frankie.deletion!;
const PATH = '/projects/fast-frankie/delete-account';

describe('ProjectPage, account-deletion view', () => {
  test('titles the page in fitted Koulen, its letters split for the roll', () => {
    const { container } = renderAt(PATH);
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1.textContent).toContain('Delete Account');
    const glyphs = [...h1.querySelectorAll('[aria-hidden="true"] [data-glyph]')];
    expect(glyphs.map((g) => g.textContent).join('')).toBe('DeleteAccount');
    const article = container.querySelector('article')!;
    expect(article.style.getPropertyValue('--title-em')).toBe(String(koulenEm('Delete Account')));
  });

  test('is a document: no key art, no bar zone', () => {
    const { container } = renderAt(PATH);
    expect(container.querySelector('[data-bar-zone]')).toBeNull();
    expect(container.querySelector('[data-art-target]')).toBeNull();
    expect(container.querySelector('article')!.dataset.view).toBe('deletion');
  });

  test('links back to the game and leads with the lede', () => {
    const { container } = renderAt(PATH);
    const back = screen.getByRole('link', { name: 'Fast Frankie' });
    expect(back.getAttribute('href')).toBe('/projects/fast-frankie');
    expect(container.querySelector('header p')!.textContent).toBe(page.lede);
  });

  test('puts what it covers, the contact, and the policy link in the rail', () => {
    renderAt(PATH);
    const rail = screen.getByRole('complementary', { name: 'About deleting an account' });
    const rows = [...rail.querySelectorAll('dt')].map((dt) => [
      dt.textContent,
      dt.nextElementSibling!.textContent,
    ]);
    expect(rows).toEqual([
      ['Covers', 'iOS and Android app'],
      ['Contact', 'madeinhousestudios@gmail.com'],
    ]);
    const contact = within(rail).getByRole('link', { name: 'madeinhousestudios@gmail.com' });
    expect(contact.getAttribute('href')).toBe('mailto:madeinhousestudios@gmail.com');
    const policy = within(rail).getByRole('link', { name: 'Privacy policy' });
    expect(policy.getAttribute('href')).toBe('/projects/fast-frankie/privacy');
  });

  test("shows the brief's text, with the policy's reply time and no markers", () => {
    const { container } = renderAt(PATH);
    const body = container.querySelector('article > div:last-child')!;
    expect(body.textContent).toContain('tap Delete account');
    expect(body.textContent).toContain('normally within 14 days');
    expect(body.textContent).toContain('kept for 7 years');
    expect(body.querySelectorAll('ol > li')).toHaveLength(2);
    expect(container.querySelectorAll('mark')).toHaveLength(0);
    expect(container.querySelectorAll('h2')).toHaveLength(0);
  });

  test('writes the head tags', () => {
    renderAt(PATH);
    const head = document.head;
    expect(head.querySelector('title')!.textContent).toBe(
      'Delete Account | Fast Frankie | Made In House',
    );
    expect(head.querySelector('meta[name="description"]')!.getAttribute('content')).toBe(page.lede);
    expect(head.querySelector('meta[property="og:title"]')!.getAttribute('content')).toBe(
      'Delete a Fast Frankie account',
    );
  });

  test.each(['/projects/good-luck-valley/delete-account', '/projects/nope/delete-account'])(
    'shows the not-found page at %s',
    (path) => {
      renderAt(path);
      expect(document.querySelector('article')).toBeNull();
      expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    },
  );
});

describe('the links between the policy and the account-deletion page', () => {
  test("the policy's body links here in-app, and the click opens this view", async () => {
    const { router } = renderAt('/projects/fast-frankie/privacy');
    const link = screen.getByRole('link', { name: 'Delete a Fast Frankie account' });
    expect(link.getAttribute('href')).toBe(PATH);
    await act(async () => {
      fireEvent.click(link);
    });
    expect(router.state.location.pathname).toBe(PATH);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Delete Account');
  });

  test("this page's body links back to the policy in-app", async () => {
    const { router, container } = renderAt(PATH);
    const body = container.querySelector('article > div:last-child') as HTMLElement;
    const link = within(body).getByRole('link', { name: 'privacy policy' });
    expect(link.getAttribute('href')).toBe('/projects/fast-frankie/privacy');
    await act(async () => {
      fireEvent.click(link);
    });
    expect(router.state.location.pathname).toBe('/projects/fast-frankie/privacy');
  });
});

describe('ProjectPage, turning across between the policy and this page', () => {
  let finishes: (() => void)[];

  beforeEach(() => {
    finishes = [];
    document.documentElement.classList.add('mih-motion');
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false })),
    );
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

  const rails = (container: HTMLElement) =>
    [...container.querySelectorAll('aside')].map((aside) => [
      aside.getAttribute('aria-label'),
      aside.dataset.turn ?? null,
    ]);

  test('turns in place with no hero, the document layout kept', async () => {
    const { router, container } = renderAt('/projects/fast-frankie/privacy');
    const article = container.querySelector('article')!;

    await act(() => router.navigate(PATH));
    expect(container.querySelector('article')).toBe(article);
    expect(rails(container)).toEqual([
      ['About this policy', 'out'],
      ['About deleting an account', 'in'],
    ]);
    expect(container.querySelector('[data-turn-hero]')).toBeNull();
    expect(article.dataset.view).toBe('deletion');
    expect(screen.getAllByRole('link', { name: 'Fast Frankie' })).toHaveLength(1);

    await act(async () => {
      finishes.forEach((finish) => finish());
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(rails(container)).toEqual([['About deleting an account', null]]);
    expect(container.querySelector('[data-slot]')).toBeNull();
  });

  test('turns back to the project with the hero opening', async () => {
    const { router, container } = renderAt(PATH);
    await act(() => router.navigate('/projects/fast-frankie'));
    expect(rails(container)).toEqual([
      ['About Fast Frankie', 'in'],
      ['About deleting an account', 'out'],
    ]);
    expect(container.querySelector('[data-turn-hero]')).not.toBeNull();
    expect(container.querySelector('article')!.dataset.view).toBe('project');
  });
});
