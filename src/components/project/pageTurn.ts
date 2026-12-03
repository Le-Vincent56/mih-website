// The page turn (privacy page spec, Revision 1; account-deletion page spec): a project page, its
// privacy policy, and its account-deletion page are one component in three views, and moving
// between them turns the page in place instead of changing it. From the project to a document the
// hero closes (forward); back to the project it opens (back); between the two documents there is
// no hero (across).
//
// During a turn the page renders both views' layers (the leaving one marked `data-turn="out"`, the
// arriving one `data-turn="in"`, each with its `data-part`), the hero (`[data-turn-hero]`), and a
// turning title whose slots (`[data-slot]`) pair the old and the new letters. `playTurn` animates
// them with Web Animations (fill both, so every part holds its last frame) and calls `onDone` at
// the end; the page then renders the new view alone, and the turn's cleanup cancels the
// animations and restores the inline styles it set, in the same commit, so nothing jumps.

import { type RefObject, useLayoutEffect, useRef, useState } from 'react';
import { easings } from '../motion/animation';
import { koulenAdvance } from './title';

export type View = 'project' | 'privacy' | 'deletion';

/** Each view's URL below `/projects/<slug>`. */
const SEGMENTS: Record<View, string> = {
  project: '',
  privacy: '/privacy',
  deletion: '/delete-account',
};

/** A view's URL: `/projects/fast-frankie/delete-account`. */
export function viewPath(slug: string, view: View): string {
  return `/projects/${slug}${SEGMENTS[view]}`;
}

/** The project and view a site path opens (its query and hash ignored), if it is one. */
export function viewOfPath(path: string): { slug: string; view: View } | undefined {
  const match = /^\/projects\/([^/?#]+)(\/[^/?#]+)?\/?(?:[?#].*)?$/.exec(path);
  if (!match) return undefined;
  const [, slug, segment = ''] = match;
  const view = (Object.keys(SEGMENTS) as View[]).find((v) => SEGMENTS[v] === segment);
  return view && { slug, view };
}

export interface Turn {
  from: View;
  to: View;
}

/** The spec's timings, in ms (and px, %). */
export const PAGE_TURN = {
  /** Leaving layers rise this far (px) as they fade. */
  leaveRise: 16,
  /** Arriving layers rise from this far (px) below. */
  arriveFrom: 24,
  /** A rolling line or letter. */
  roll: 600,
  /** An arriving layer. */
  arrive: 600,
  /** The title's slot widths and fitted size. */
  titleGlide: 800,
  /** Letter `i` rolls at `letter + letterStep × i` after the type starts; the lede at `lede`. */
  letter: 60,
  letterStep: 25,
  lede: 180,
  forward: {
    leave: 500,
    /** The hero closes over `closeMin + closeExtra × (what's left of it / its height)`. */
    closeMin: 450,
    closeExtra: 550,
    imageDelay: 100,
    boxDelay: 150,
    /** The image lifts this far (% of its height) as its box closes. */
    imageLift: 25,
    /** The type starts this long before the box has closed. */
    typeLead: 100,
    glide: 700,
    glideTypeAt: 650,
    clear: 250,
    rail: 300,
    body: 400,
  },
  back: {
    leave: 250,
    /** Scrolled further than this (px), the policy clears to paper before turning. */
    scrolled: 40,
    clear: 200,
    hero: 300,
    image: 450,
    open: 900,
    rail: 1000,
    body: 1100,
  },
  /** Between two documents (no hero): like back, with the new rail and body rising sooner. */
  across: {
    rail: 300,
    body: 400,
  },
} as const;

// --- Pure parts --------------------------------------------------------------------------------

export type ForwardPlan =
  | { kind: 'close'; heroFrom: number; ms: number; typeAt: number }
  | { kind: 'glide'; scrollFrom: number; typeAt: number }
  | { kind: 'clear'; scrollFrom: number; typeAt: number };

/**
 * How the forward turn starts from scroll `scrollY`, with a hero `hero` px tall:
 * - `close`: some of the hero is on screen. It becomes a box of what's left (`heroFrom`) with the
 *   page at the top, which looks the same, and that box closes over `ms`.
 * - `glide`: the hero has gone but the title is within a screen. The hero is dropped, the scroll
 *   reduced by its height (`scrollFrom`, the same view), and the page glides to the top.
 * - `clear`: further down. The same swap, then a clear to paper and a jump to the top.
 */
export function forwardPlan(scrollY: number, hero: number, viewport: number): ForwardPlan {
  const f = PAGE_TURN.forward;
  const s = Math.max(0, scrollY);
  if (s <= hero) {
    const heroFrom = hero - s;
    const ms = Math.round(f.closeMin + f.closeExtra * (hero > 0 ? heroFrom / hero : 0));
    return { kind: 'close', heroFrom, ms, typeAt: f.boxDelay + ms - f.typeLead };
  }
  const scrollFrom = s - hero;
  return scrollFrom <= viewport
    ? { kind: 'glide', scrollFrom, typeAt: f.glideTypeAt }
    : { kind: 'clear', scrollFrom, typeAt: 0 };
}

export interface TurnSlot {
  /** The letter leaving this slot (as written; CSS upper-cases it), a space, or none. */
  from: string | null;
  to: string | null;
  /** The slot's width (em) before and after. */
  fromEm: number;
  toEm: number;
}

const chars = (title: string) => [...title.trim().split(/\s+/).join(' ')];
const advance = (ch: string | null) => (ch === null ? 0 : koulenAdvance(ch));

/** The turning title's slots: letter `i` of the old title and letter `i` of the new one. */
export function turnSlots(from: string, to: string): TurnSlot[] {
  const a = chars(from);
  const b = chars(to);
  return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => {
    const f = a[i] ?? null;
    const t = b[i] ?? null;
    return { from: f, to: t, fromEm: advance(f), toEm: advance(t) };
  });
}

export type TurnPart = 'back' | 'lede' | 'rail' | 'body';

export interface TurnAttributes {
  'data-turn'?: 'out' | 'in';
  'data-part'?: TurnPart;
  inert?: boolean;
  'aria-hidden'?: boolean;
}

/** The attributes a view's layer carries during a turn: leaving ones are inert and hidden. */
export function turnProps(turn: Turn | null, view: View, part: TurnPart): TurnAttributes {
  if (!turn) return {};
  return view === turn.from
    ? { 'data-turn': 'out', 'data-part': part, inert: true, 'aria-hidden': true }
    : { 'data-turn': 'in', 'data-part': part };
}

// --- The choreography -------------------------------------------------------------------------

const quartInOut = (x: number) => (x < 0.5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2);

const LEAVE = (rise: number): Keyframe[] => [
  { opacity: 1, transform: 'translateY(0)' },
  { opacity: 0, transform: `translateY(-${rise}px)` },
];
const ARRIVE = (from: number): Keyframe[] => [
  { opacity: 0, transform: `translateY(${from}px)` },
  { opacity: 1, transform: 'translateY(0)' },
];
/** A line rolling up out of its clip box, or up into it; the back link's box has 12px more room. */
const ROLL_OUT = (extra = ''): Keyframe[] => [
  { transform: 'translateY(0)' },
  { transform: extra ? `translateY(calc(-110% - ${extra}))` : 'translateY(-110%)' },
];
const ROLL_IN = (extra = ''): Keyframe[] => [
  { transform: extra ? `translateY(calc(110% + ${extra}))` : 'translateY(110%)' },
  { transform: 'translateY(0)' },
];

/**
 * Plays the turn on `page` and calls `onDone` once it has finished. Returns `stop`: cancels every
 * animation and restores every inline style the turn set (call it once the new view is rendered).
 */
export function playTurn(page: HTMLElement, turn: Turn, onDone: () => void): () => void {
  const T = PAGE_TURN;
  const ease = easings();
  const forward = turn.from === 'project';
  const back = turn.to === 'project';
  const steps: Promise<unknown>[] = [];
  const animations: Animation[] = [];
  const undo: (() => void)[] = [];
  let stopped = false;
  let frame = 0;

  const play = (
    el: Element,
    frames: Keyframe[],
    duration: number,
    delay: number,
    easing: string,
  ) => {
    const animation = el.animate(frames, { duration, delay, easing, fill: 'both' });
    animations.push(animation);
    steps.push(animation.finished);
    return animation;
  };
  const style = (el: HTMLElement, props: Record<string, string>) => {
    for (const [name, value] of Object.entries(props)) {
      const before = el.style.getPropertyValue(name);
      el.style.setProperty(name, value);
      undo.push(() =>
        before ? el.style.setProperty(name, before) : el.style.removeProperty(name),
      );
    }
  };
  const parts = (role: 'out' | 'in', part: string) =>
    page.querySelectorAll<HTMLElement>(`[data-turn="${role}"][data-part="${part}"]`);

  const hero = page.querySelector<HTMLElement>('[data-turn-hero]');
  const image = hero?.querySelector('img') ?? null;
  // The hero's natural height, read before anything changes it.
  const heroHeight = hero ? hero.getBoundingClientRect().height : 0;
  const scrollY = window.scrollY;

  // The image keeps its full size, pinned to its box's bottom edge, while the box resizes.
  if (image) {
    style(image, { position: 'absolute', left: '0', bottom: '0', height: `${heroHeight}px` });
  }

  /** Where the page is held as the turn starts. */
  let scroll = scrollY;
  /** A clear to paper before the turn proper (ms); everything after it starts this much later. */
  let pre = 0;
  let typeAt = 0;
  let glideFrom: number | null = null;

  if (forward) {
    const plan = forwardPlan(scrollY, heroHeight, window.innerHeight);
    typeAt = plan.typeAt;
    if (hero) style(hero, { 'background-color': 'var(--mih-paper)' });
    if (plan.kind === 'close') {
      scroll = 0;
      if (hero) {
        const box = [{ height: `${plan.heroFrom}px` }, { height: '0px' }];
        play(hero, box, plan.ms, T.forward.boxDelay, ease.lift);
      }
      if (image) {
        const lift = [
          { transform: 'translateY(0)' },
          { transform: `translateY(-${T.forward.imageLift}%)` },
        ];
        play(image, lift, plan.ms, T.forward.imageDelay, ease.lift);
      }
    } else {
      if (hero) style(hero, { height: '0px' });
      scroll = plan.scrollFrom;
      if (plan.kind === 'glide') glideFrom = plan.scrollFrom;
      else pre = T.forward.clear;
    }
  } else if (scrollY > T.back.scrolled) {
    pre = T.back.clear;
  }

  // Leaving: with a clear, the old layers go with it, so they're gone when the page reaches the top.
  const leave = pre || (forward ? T.forward.leave : T.back.leave);
  const leaveEase = forward ? ease.lift : ease.throw;
  for (const part of ['rail', 'body']) {
    for (const el of parts('out', part)) play(el, LEAVE(T.leaveRise), leave, 0, leaveEase);
  }

  // Both rails share one cell; on phones it sits above the body. It keeps the old rail's height
  // until the old layers are gone, then takes the new one's, while nothing below it shows.
  const [oldRail] = parts('out', 'rail');
  const [newRail] = parts('in', 'rail');
  if (oldRail && newRail) {
    const taller = oldRail.offsetHeight - newRail.offsetHeight;
    const px = (n: number) => `${n}px`;
    if (taller < 0) {
      play(newRail, [{ marginBottom: px(taller) }, { marginBottom: '0px' }], leave, 0, 'step-end');
    } else if (taller > 0) {
      play(oldRail, [{ marginBottom: '0px' }, { marginBottom: px(-taller) }], leave, 0, 'step-end');
    }
  }

  // The type turns.
  const at = pre + typeAt;
  for (const el of parts('out', 'back')) play(el, ROLL_OUT('12px'), T.roll, at, ease.throw);
  for (const el of parts('in', 'back')) play(el, ROLL_IN('12px'), T.roll, at, ease.throw);
  for (const el of parts('out', 'lede')) play(el, ROLL_OUT(), T.roll, at + T.lede, ease.throw);
  for (const el of parts('in', 'lede')) play(el, ROLL_IN(), T.roll, at + T.lede, ease.throw);
  // Both ledes share one box, as tall as the taller; it glides from the old one's height to the
  // new one's, so what's below doesn't jump when the turn starts or settles.
  const [oldLede] = parts('out', 'lede');
  const [newLede] = parts('in', 'lede');
  const ledeBox = newLede?.parentElement;
  if (oldLede && newLede && ledeBox && oldLede.offsetHeight !== newLede.offsetHeight) {
    const heights = [
      { height: `${oldLede.offsetHeight}px` },
      { height: `${newLede.offsetHeight}px` },
    ];
    play(ledeBox, heights, T.titleGlide, at + T.lede, ease.lift);
  }

  const slots = [...page.querySelectorAll<HTMLElement>('[data-slot]')];
  for (const slot of slots) {
    const widths = [{ width: `${slot.dataset.fromEm}em` }, { width: `${slot.dataset.toEm}em` }];
    play(slot, widths, T.titleGlide, at, ease.lift);
  }
  const title = page.querySelector<HTMLElement>('h1');
  if (title && slots.length) {
    const toEm = slots.reduce((sum, slot) => sum + Number(slot.dataset.toEm), 0);
    const from = getComputedStyle(title).fontSize;
    title.style.setProperty('--title-em', String(toEm));
    const to = getComputedStyle(title).fontSize;
    title.style.removeProperty('--title-em');
    if (from && to && from !== to) {
      play(title, [{ fontSize: from }, { fontSize: to }], T.titleGlide, at, ease.lift);
    }
  }
  for (const glyph of page.querySelectorAll<HTMLElement>('[data-part="glyph"]')) {
    const delay = at + T.letter + T.letterStep * Number(glyph.dataset.i ?? 0);
    const frames = glyph.dataset.turn === 'out' ? ROLL_OUT() : ROLL_IN();
    play(glyph, frames, T.roll, delay, ease.throw);
  }

  // Back: the hero opens and its art drops in from above.
  if (back) {
    if (hero) {
      const box = [{ height: '0px' }, { height: `${heroHeight}px` }];
      play(hero, box, T.back.open, pre + T.back.hero, ease.lift);
    }
    if (image) {
      const drop = [{ transform: 'translateY(-100%)' }, { transform: 'translateY(0)' }];
      play(image, drop, T.back.open, pre + T.back.image, ease.lift);
    }
  }

  // Arriving.
  const railAt = forward ? at + T.forward.rail : pre + (back ? T.back : T.across).rail;
  const bodyAt = forward ? at + T.forward.body : pre + (back ? T.back : T.across).body;
  for (const el of parts('in', 'rail'))
    play(el, ARRIVE(T.arriveFrom), T.arrive, railAt, ease.throw);
  for (const el of parts('in', 'body'))
    play(el, ARRIVE(T.arriveFrom), T.arrive, bodyAt, ease.throw);

  // The scroll. React Router restores a saved scroll on Back and Forward right after this render,
  // so it is set again once the render's effects are done.
  window.scrollTo(0, scroll);
  queueMicrotask(() => {
    if (!stopped) window.scrollTo(0, scroll);
  });

  if (pre) {
    // Clear everything but the hero to paper, then jump to the top and show it again.
    const layers = [...page.children].filter((el) => !el.hasAttribute('data-turn-hero'));
    const fades = layers.map((el) =>
      el.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: pre,
        easing: ease.lift,
        fill: 'forwards',
      }),
    );
    animations.push(...fades);
    steps.push(
      Promise.all(fades.map((fade) => fade.finished)).then(() => {
        if (stopped) return;
        window.scrollTo(0, 0);
        fades.forEach((fade) => fade.cancel());
      }),
    );
  }

  if (glideFrom !== null) {
    const from = glideFrom;
    steps.push(
      new Promise<void>((resolve) => {
        let start: number | null = null;
        const step = (now: number) => {
          if (stopped) return resolve();
          start ??= now;
          const p = Math.min(1, (now - start) / T.forward.glide);
          window.scrollTo(0, from * (1 - quartInOut(p)));
          if (p < 1) frame = requestAnimationFrame(step);
          else resolve();
        };
        frame = requestAnimationFrame(step);
      }),
    );
  }

  Promise.all(steps).then(
    () => {
      if (!stopped) onDone();
    },
    () => undefined,
  );

  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
    for (const animation of animations) animation.cancel();
    for (const restore of undo.reverse()) restore();
  };
}

// --- The hook ---------------------------------------------------------------------------------

const canTurn = () =>
  typeof Element.prototype.animate === 'function' &&
  document.documentElement.classList.contains('mih-motion') &&
  !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

interface TurnState {
  view: View;
  turn: Turn | null;
  /** How many times the view has changed. */
  switches: number;
}

/**
 * Turns the page whenever `view` changes (the route moved between the project's views).
 * `turn` is set while both views are on the page; `turned` once the page has changed view, after
 * which the CSS arrival stays off. Under reduced motion, before the motion gate, or mid-turn, the
 * view switches at once, at the top.
 */
export function usePageTurn(
  view: View,
  pageRef: RefObject<HTMLElement | null>,
): { turn: Turn | null; turned: boolean } {
  const [state, setState] = useState<TurnState>({ view, turn: null, switches: 0 });
  let current = state;
  if (state.view !== view) {
    // Derived during render, so the first frame of the new route already shows both views.
    current = {
      view,
      turn: !state.turn && canTurn() ? { from: state.view, to: view } : null,
      switches: state.switches + 1,
    };
    setState(current);
  }
  const { turn, switches } = current;

  useLayoutEffect(() => {
    const page = pageRef.current;
    if (!turn || !page) return;
    return playTurn(page, turn, () =>
      setState((s) => (s.turn === turn ? { ...s, turn: null } : s)),
    );
  }, [turn, pageRef]);

  const handled = useRef(0);
  useLayoutEffect(() => {
    if (switches === handled.current) return;
    handled.current = switches;
    if (!turn) window.scrollTo(0, 0);
  }, [switches, turn]);

  return { turn, turned: switches > 0 };
}
