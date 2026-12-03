// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  PAGE_TURN,
  type Turn,
  type View,
  forwardPlan,
  playTurn,
  turnProps,
  turnSlots,
  usePageTurn,
  viewOfPath,
  viewPath,
} from './pageTurn';

describe('forwardPlan', () => {
  const H = 594;
  const VH = 900;

  test('at the top, the whole hero closes in a second and the type follows', () => {
    expect(forwardPlan(0, H, VH)).toEqual({ kind: 'close', heroFrom: 594, ms: 1000, typeAt: 1050 });
  });

  test('part-way down, only what is left of the hero closes, quicker', () => {
    expect(forwardPlan(297, H, VH)).toEqual({ kind: 'close', heroFrom: 297, ms: 725, typeAt: 775 });
    expect(forwardPlan(594, H, VH)).toEqual({ kind: 'close', heroFrom: 0, ms: 450, typeAt: 500 });
  });

  test('past the hero but within a screen of the title, the page glides back up', () => {
    expect(forwardPlan(595, H, VH)).toEqual({ kind: 'glide', scrollFrom: 1, typeAt: 650 });
    expect(forwardPlan(594 + 900, H, VH)).toEqual({ kind: 'glide', scrollFrom: 900, typeAt: 650 });
  });

  test('further down, it clears to paper first and the type starts at once', () => {
    expect(forwardPlan(594 + 901, H, VH)).toEqual({ kind: 'clear', scrollFrom: 901, typeAt: 0 });
  });

  test('reads a negative scroll (overscroll) as the top', () => {
    expect(forwardPlan(-40, H, VH)).toEqual(forwardPlan(0, H, VH));
  });
});

describe('turnSlots', () => {
  test('pairs the two titles letter by letter, widths from Koulen', () => {
    const slots = turnSlots('Fast Frankie', 'Privacy Policy');
    expect(slots).toHaveLength(14);
    expect(slots[0]).toEqual({ from: 'F', to: 'P', fromEm: 0.4209, toEm: 0.4566 });
    expect(slots[4]).toEqual({ from: ' ', to: 'a', fromEm: 0.2, toEm: 0.4268 });
    expect(slots[7]).toEqual({ from: 'a', to: ' ', fromEm: 0.4268, toEm: 0.2 });
    expect(slots[12]).toEqual({ from: null, to: 'c', fromEm: 0, toEm: 0.4527 });
    expect(slots[13]).toEqual({ from: null, to: 'y', fromEm: 0, toEm: 0.4009 });
  });

  test('collapses repeated spaces, as the title does', () => {
    expect(turnSlots('A  B', 'A B')).toHaveLength(3);
  });
});

describe('view paths', () => {
  test("each view's URL", () => {
    expect(viewPath('fast-frankie', 'project')).toBe('/projects/fast-frankie');
    expect(viewPath('fast-frankie', 'privacy')).toBe('/projects/fast-frankie/privacy');
    expect(viewPath('fast-frankie', 'deletion')).toBe('/projects/fast-frankie/delete-account');
  });

  test('reads a URL back into its project and view', () => {
    for (const view of ['project', 'privacy', 'deletion'] as const) {
      expect(viewOfPath(viewPath('fast-frankie', view))).toEqual({ slug: 'fast-frankie', view });
    }
  });

  test('ignores a query, a hash, and a trailing slash', () => {
    const deletion = { slug: 'fast-frankie', view: 'deletion' };
    expect(viewOfPath('/projects/fast-frankie/delete-account#what')).toEqual(deletion);
    expect(viewOfPath('/projects/fast-frankie/delete-account?a=1')).toEqual(deletion);
    expect(viewOfPath('/projects/fast-frankie/delete-account/')).toEqual(deletion);
    expect(viewOfPath('/projects/fast-frankie#top')).toEqual({
      slug: 'fast-frankie',
      view: 'project',
    });
  });

  test('is no view for any other path', () => {
    for (const path of [
      '/',
      '/projects',
      '/projects/',
      '/projects/a/b',
      '/x/projects/a',
      'https://x.test/projects/a',
    ]) {
      expect(viewOfPath(path)).toBeUndefined();
    }
  });
});

describe('turnProps', () => {
  const turn: Turn = { from: 'project', to: 'privacy' };

  test('marks nothing outside a turn', () => {
    expect(turnProps(null, 'project', 'rail')).toEqual({});
  });

  test('marks the leaving layer out, inert and hidden, and the arriving one in', () => {
    expect(turnProps(turn, 'project', 'rail')).toEqual({
      'data-turn': 'out',
      'data-part': 'rail',
      inert: true,
      'aria-hidden': true,
    });
    expect(turnProps(turn, 'privacy', 'body')).toEqual({ 'data-turn': 'in', 'data-part': 'body' });
  });
});

// --- The choreography, on a stubbed Web Animations API -------------------------------------------

interface Call {
  el: Element;
  frames: Keyframe[];
  options: KeyframeAnimationOptions;
  finish: () => void;
  cancel: ReturnType<typeof vi.fn>;
}

let calls: Call[];
let scrolls: [number, number][];

function fakeAnimate(this: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
  let finish = () => {};
  let fail = (_: unknown) => {};
  const finished = new Promise<void>((resolve, reject) => {
    finish = resolve;
    fail = reject;
  });
  finished.catch(() => undefined);
  const cancel = vi.fn(() => fail(new DOMException('cancelled', 'AbortError')));
  calls.push({ el: this, frames, options, finish, cancel });
  return { finished, cancel } as unknown as Animation;
}

const PAGE = `
  <div data-turn-hero><img alt=""></div>
  <div class="grid">
    <header>
      <div><a data-turn="out" data-part="back"></a><a data-turn="in" data-part="back"></a></div>
      <h1>
        <span data-slot data-from-em="0.4209" data-to-em="0.4566">
          <span data-turn="out" data-part="glyph" data-i="0"></span>
          <span data-turn="in" data-part="glyph" data-i="0"></span>
        </span>
        <span data-slot data-from-em="0" data-to-em="0.4009">
          <span data-turn="in" data-part="glyph" data-i="1"></span>
        </span>
      </h1>
      <div><p data-turn="out" data-part="lede"></p><p data-turn="in" data-part="lede"></p></div>
    </header>
    <aside data-turn="out" data-part="rail"></aside>
    <aside data-turn="in" data-part="rail"></aside>
    <div data-turn="out" data-part="body"></div>
    <div data-turn="in" data-part="body"></div>
  </div>`;

function makePage(heroHeight = 594): HTMLElement {
  const page = document.createElement('article');
  page.innerHTML = PAGE;
  document.body.append(page);
  const hero = page.querySelector<HTMLElement>('[data-turn-hero]')!;
  hero.getBoundingClientRect = () => ({ height: heroHeight }) as DOMRect;
  return page;
}

const setScroll = (y: number) =>
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true });

const callOn = (el: Element | null, nth = 0) => calls.filter((c) => c.el === el)[nth];
const sel = (page: HTMLElement, s: string) => page.querySelector(s);
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  calls = [];
  scrolls = [];
  Element.prototype.animate = fakeAnimate as unknown as Element['animate'];
  vi.stubGlobal('scrollTo', (x: number, y: number) => scrolls.push([x, y]));
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  Object.defineProperty(window, 'innerHeight', { value: 900, configurable: true });
  setScroll(0);
});

afterEach(() => {
  document.body.innerHTML = '';
  document.documentElement.className = '';
  // @ts-expect-error jsdom has no Web Animations; the stub is removed again.
  delete Element.prototype.animate;
  vi.unstubAllGlobals();
});

describe('playTurn forward (project to privacy)', () => {
  const forward: Turn = { from: 'project', to: 'privacy' };

  test('swaps the scroll for a shorter hero, then closes it with the image lifting', () => {
    setScroll(297);
    const page = makePage();
    playTurn(page, forward, () => {});
    const hero = sel(page, '[data-turn-hero]') as HTMLElement;
    const image = hero.querySelector('img')!;

    expect(scrolls[0]).toEqual([0, 0]);
    expect(image.style.position).toBe('absolute');
    expect(image.style.bottom).toBe('0px');
    expect(image.style.height).toBe('594px');
    expect(hero.style.backgroundColor).toBe('var(--mih-paper)');

    const box = callOn(hero);
    expect(box.frames).toEqual([{ height: '297px' }, { height: '0px' }]);
    expect(box.options).toMatchObject({ duration: 725, delay: 150, fill: 'both' });
    const lift = callOn(image);
    expect(lift.frames).toEqual([
      { transform: 'translateY(0)' },
      { transform: 'translateY(-25%)' },
    ]);
    expect(lift.options).toMatchObject({ duration: 725, delay: 100 });
  });

  test('fades the project out at once and brings the policy in after the type', () => {
    const page = makePage();
    playTurn(page, forward, () => {});
    const typeAt = 1050;

    const out = callOn(sel(page, '[data-turn="out"][data-part="rail"]'));
    expect(out.frames.at(-1)).toEqual({ opacity: 0, transform: 'translateY(-16px)' });
    expect(out.options).toMatchObject({ duration: 500, delay: 0 });
    expect(callOn(sel(page, '[data-turn="out"][data-part="body"]')).options.delay).toBe(0);

    const rail = callOn(sel(page, '[data-turn="in"][data-part="rail"]'));
    expect(rail.frames[0]).toEqual({ opacity: 0, transform: 'translateY(24px)' });
    expect(rail.options).toMatchObject({ duration: 600, delay: typeAt + 300 });
    expect(callOn(sel(page, '[data-turn="in"][data-part="body"]')).options.delay).toBe(
      typeAt + 400,
    );

    expect(callOn(sel(page, '[data-turn="in"][data-part="back"]')).options.delay).toBe(typeAt);
    expect(callOn(sel(page, '[data-turn="in"][data-part="lede"]')).options.delay).toBe(
      typeAt + 180,
    );
  });

  test('turns the title letter by letter while the slots and the size glide', () => {
    const page = makePage();
    playTurn(page, forward, () => {});
    const typeAt = 1050;
    const [first, second] = page.querySelectorAll('[data-slot]');

    expect(callOn(first).frames).toEqual([{ width: '0.4209em' }, { width: '0.4566em' }]);
    expect(callOn(first).options).toMatchObject({ duration: 800, delay: typeAt });
    expect(callOn(second).frames).toEqual([{ width: '0em' }, { width: '0.4009em' }]);

    const outGlyph = callOn(sel(page, '[data-part="glyph"][data-turn="out"]'));
    expect(outGlyph.frames.at(-1)).toEqual({ transform: 'translateY(-110%)' });
    expect(outGlyph.options.delay).toBe(typeAt + 60);
    const secondIn = callOn(sel(page, '[data-part="glyph"][data-i="1"]'));
    expect(secondIn.frames[0]).toEqual({ transform: 'translateY(110%)' });
    expect(secondIn.options.delay).toBe(typeAt + 60 + 25);
  });

  test("glides the lede's box from the old lede's height to the new one's", () => {
    const page = makePage();
    const [out, inn] = page.querySelectorAll<HTMLElement>('[data-part="lede"]');
    Object.defineProperty(out, 'offsetHeight', { value: 105 });
    Object.defineProperty(inn, 'offsetHeight', { value: 140 });
    playTurn(page, forward, () => {});
    const box = callOn(out.parentElement);
    expect(box.frames).toEqual([{ height: '105px' }, { height: '140px' }]);
    expect(box.options).toMatchObject({ duration: 800, delay: 1050 + 180 });
  });

  test("keeps the old rail's height in the rails' cell until the old layers are gone", () => {
    // On phones the rails sit above the body, so a taller new rail would push it down at once.
    const page = makePage();
    const [out, inn] = page.querySelectorAll<HTMLElement>('aside');
    Object.defineProperty(out, 'offsetHeight', { value: 400 });
    Object.defineProperty(inn, 'offsetHeight', { value: 768 });
    playTurn(page, forward, () => {});
    const hold = calls.find((c) => c.el === inn && 'marginBottom' in c.frames[0])!;
    expect(hold.frames).toEqual([{ marginBottom: '-368px' }, { marginBottom: '0px' }]);
    expect(hold.options).toMatchObject({ duration: 500, delay: 0, easing: 'step-end' });
  });

  test('past the hero, drops it and glides up from the same view', () => {
    setScroll(594 + 200);
    const page = makePage();
    playTurn(page, forward, () => {});
    const hero = sel(page, '[data-turn-hero]') as HTMLElement;
    expect(hero.style.height).toBe('0px');
    expect(scrolls[0]).toEqual([0, 200]);
    expect(callOn(sel(page, '[data-turn="in"][data-part="rail"]')).options.delay).toBe(650 + 300);
  });

  test('far down, clears to paper, then jumps to the top and turns', async () => {
    setScroll(594 + 2000);
    const page = makePage();
    playTurn(page, forward, () => {});
    const grid = sel(page, '.grid')!;
    const clear = callOn(grid);
    expect(clear.frames).toEqual([{ opacity: 1 }, { opacity: 0 }]);
    expect(clear.options.duration).toBe(250);
    expect(scrolls).toEqual([[0, 2000]]);
    // The leaving layers go with the clear; the type starts as the page reaches the top.
    expect(callOn(sel(page, '[data-turn="out"][data-part="rail"]')).options.duration).toBe(250);
    expect(callOn(sel(page, '[data-turn="in"][data-part="back"]')).options.delay).toBe(250);

    await flush();
    expect(scrolls).toEqual([
      [0, 2000],
      [0, 2000],
    ]);
    clear.finish();
    await flush();
    expect(scrolls.at(-1)).toEqual([0, 0]);
    expect(clear.cancel).toHaveBeenCalled();
  });
});

describe('playTurn back (privacy to project)', () => {
  const back: Turn = { from: 'privacy', to: 'project' };

  test('turns the type at once, then opens the hero and drops the art in', () => {
    const page = makePage();
    playTurn(page, back, () => {});
    const hero = sel(page, '[data-turn-hero]') as HTMLElement;

    expect(callOn(sel(page, '[data-turn="in"][data-part="back"]')).options.delay).toBe(0);
    const open = callOn(hero);
    expect(open.frames).toEqual([{ height: '0px' }, { height: '594px' }]);
    expect(open.options).toMatchObject({ duration: 900, delay: 300 });
    const drop = callOn(hero.querySelector('img'));
    expect(drop.frames).toEqual([
      { transform: 'translateY(-100%)' },
      { transform: 'translateY(0)' },
    ]);
    expect(drop.options).toMatchObject({ duration: 900, delay: 450 });
    expect(hero.style.backgroundColor).toBe('');

    const out = callOn(sel(page, '[data-turn="out"][data-part="rail"]'));
    expect(out.options).toMatchObject({ duration: 250, delay: 0 });
    expect(callOn(sel(page, '[data-turn="in"][data-part="rail"]')).options.delay).toBe(1000);
    expect(callOn(sel(page, '[data-turn="in"][data-part="body"]')).options.delay).toBe(1100);
  });

  test("a taller old rail gives up its height once it's gone", () => {
    const page = makePage();
    const [out, inn] = page.querySelectorAll<HTMLElement>('aside');
    Object.defineProperty(out, 'offsetHeight', { value: 768 });
    Object.defineProperty(inn, 'offsetHeight', { value: 400 });
    playTurn(page, back, () => {});
    const hold = calls.find((c) => c.el === out && 'marginBottom' in c.frames[0])!;
    expect(hold.frames).toEqual([{ marginBottom: '0px' }, { marginBottom: '-368px' }]);
    expect(hold.options).toMatchObject({ duration: 250, easing: 'step-end' });
  });

  test('from a scrolled policy, clears to paper first and starts 200ms later', () => {
    setScroll(500);
    const page = makePage();
    playTurn(page, back, () => {});
    expect(callOn(sel(page, '.grid')).options.duration).toBe(200);
    expect(scrolls[0]).toEqual([0, 500]);
    expect(callOn(sel(page, '[data-turn="in"][data-part="rail"]')).options.delay).toBe(1200);
    expect(callOn(sel(page, '[data-turn-hero]')).options.delay).toBe(500);
  });

  test('a small scroll is left as it is', () => {
    setScroll(PAGE_TURN.back.scrolled);
    const page = makePage();
    playTurn(page, back, () => {});
    expect(callOn(sel(page, '.grid'))).toBeUndefined();
  });
});

describe('playTurn across (privacy to deletion)', () => {
  const across: Turn = { from: 'privacy', to: 'deletion' };
  // Neither document has key art: no hero on the page.
  const makeDocument = () => {
    const page = makePage();
    page.querySelector('[data-turn-hero]')!.remove();
    return page;
  };

  test('turns the type at once, then brings the new rail and body in', () => {
    const page = makeDocument();
    playTurn(page, across, () => {});
    expect(callOn(sel(page, '[data-turn="in"][data-part="back"]')).options.delay).toBe(0);
    expect(callOn(sel(page, '[data-turn="in"][data-part="lede"]')).options.delay).toBe(180);
    const out = callOn(sel(page, '[data-turn="out"][data-part="rail"]'));
    expect(out.options).toMatchObject({ duration: 250, delay: 0 });
    expect(callOn(sel(page, '[data-turn="in"][data-part="rail"]')).options.delay).toBe(300);
    expect(callOn(sel(page, '[data-turn="in"][data-part="body"]')).options.delay).toBe(400);
    expect(callOn(sel(page, '.grid'))).toBeUndefined();
  });

  test('from a scrolled page, clears to paper first and starts 200ms later', async () => {
    setScroll(500);
    const page = makeDocument();
    playTurn(page, across, () => {});
    const clear = callOn(sel(page, '.grid'));
    expect(clear.options.duration).toBe(200);
    expect(scrolls[0]).toEqual([0, 500]);
    expect(callOn(sel(page, '[data-turn="in"][data-part="back"]')).options.delay).toBe(200);
    expect(callOn(sel(page, '[data-turn="in"][data-part="rail"]')).options.delay).toBe(500);
    expect(callOn(sel(page, '[data-turn="in"][data-part="body"]')).options.delay).toBe(600);
    clear.finish();
    await flush();
    expect(scrolls.at(-1)).toEqual([0, 0]);
  });

  test('back the other way is the same turn', () => {
    const page = makeDocument();
    playTurn(page, { from: 'deletion', to: 'privacy' }, () => {});
    expect(callOn(sel(page, '[data-turn="in"][data-part="rail"]')).options.delay).toBe(300);
  });
});

describe('playTurn completion', () => {
  test('calls onDone once every step has finished', async () => {
    const page = makePage();
    const done = vi.fn();
    playTurn(page, { from: 'privacy', to: 'project' }, done);
    calls.slice(0, -1).forEach((c) => c.finish());
    await flush();
    expect(done).not.toHaveBeenCalled();
    calls.at(-1)!.finish();
    await flush();
    expect(done).toHaveBeenCalledOnce();
  });

  test('stop cancels everything, restores the styles it set, and never calls onDone', async () => {
    setScroll(100);
    const page = makePage();
    const done = vi.fn();
    const stop = playTurn(page, { from: 'project', to: 'privacy' }, done);
    const image = page.querySelector('img')!;
    stop();
    expect(calls.every((c) => c.cancel.mock.calls.length === 1)).toBe(true);
    expect(image.getAttribute('style')).toBeFalsy();
    expect((sel(page, '[data-turn-hero]') as HTMLElement).getAttribute('style')).toBeFalsy();
    calls.forEach((c) => c.finish());
    await flush();
    expect(done).not.toHaveBeenCalled();
  });
});

// --- The hook ---------------------------------------------------------------------------------------

describe('usePageTurn', () => {
  let reduce: boolean;

  beforeEach(() => {
    reduce = false;
    document.documentElement.classList.add('mih-motion');
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({ matches: query.includes('reduce') ? reduce : false })),
    );
  });

  const mount = (view: View) => {
    const page = { current: makePage() };
    return renderHook(({ v }: { v: View }) => usePageTurn(v, page), { initialProps: { v: view } });
  };

  test('a first render is no turn', () => {
    const { result } = mount('privacy');
    expect(result.current).toEqual({ turn: null, turned: false });
    expect(calls).toHaveLength(0);
  });

  test('a change of view turns the page, then settles', async () => {
    const { result, rerender } = mount('project');
    rerender({ v: 'privacy' });
    expect(result.current).toEqual({ turn: { from: 'project', to: 'privacy' }, turned: true });
    expect(calls.length).toBeGreaterThan(0);
    await flush();
    const before = scrolls.length;
    await act(async () => {
      calls.forEach((c) => c.finish());
      await flush();
    });
    expect(result.current).toEqual({ turn: null, turned: true });
    expect(calls.every((c) => c.cancel.mock.calls.length === 1)).toBe(true);
    // Settling leaves the scroll where the visitor has it.
    expect(scrolls).toHaveLength(before);
  });

  test('a change between the two documents turns the page too', () => {
    const { result, rerender } = mount('privacy');
    rerender({ v: 'deletion' });
    expect(result.current.turn).toEqual({ from: 'privacy', to: 'deletion' });
  });

  test('under reduced motion, switches at once, at the top', () => {
    reduce = true;
    const { result, rerender } = mount('project');
    rerender({ v: 'privacy' });
    expect(result.current).toEqual({ turn: null, turned: true });
    expect(calls).toHaveLength(0);
    expect(scrolls).toEqual([[0, 0]]);
  });

  test('before the motion gate opens, switches at once', () => {
    document.documentElement.classList.remove('mih-motion');
    const { result, rerender } = mount('project');
    rerender({ v: 'privacy' });
    expect(result.current.turn).toBeNull();
  });

  test('a second change mid-turn stops the turn and switches at once', () => {
    const { result, rerender } = mount('project');
    rerender({ v: 'privacy' });
    const first = [...calls];
    rerender({ v: 'project' });
    expect(result.current).toEqual({ turn: null, turned: true });
    expect(first.every((c) => c.cancel.mock.calls.length === 1)).toBe(true);
    expect(scrolls.at(-1)).toEqual([0, 0]);
  });
});
