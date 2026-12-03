// The contents rail (design-system.md, "Contents rail"): which section is being read, the accent
// dot that glides down the list to it, and the contents links' jump.
import { type RefObject, useEffect, useLayoutEffect, useState } from 'react';

/** The line a heading has to pass to become current, as a share of the viewport's height. */
const READ_LINE = 0.4;

/** The last section whose heading is above the read line, else the first; -1 with none. */
export function currentSection(tops: number[], viewportHeight: number): number {
  if (tops.length === 0) return -1;
  let current = 0;
  tops.forEach((top, i) => {
    if (top <= viewportHeight * READ_LINE) current = i;
  });
  return current;
}

/** The id of the section being read, following the scroll; null until mounted (no JS: none). */
export function useCurrentSection(ids: string[]): string | null {
  const [current, setCurrent] = useState<string | null>(null);
  const key = ids.join(' ');

  useEffect(() => {
    const list = key.split(' ').filter(Boolean);
    let frame = 0;
    let pending = false;
    const update = () => {
      pending = false;
      const tops = list.map(
        (id) => document.getElementById(id)?.getBoundingClientRect().top ?? Infinity,
      );
      setCurrent(list[currentSection(tops, window.innerHeight)] ?? null);
    };
    // One measure per frame, however many scroll events arrive in it.
    const schedule = () => {
      if (pending) return;
      pending = true;
      frame = requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [key]);

  return current;
}

/**
 * The contents' dot: one element in the nav, moved to the middle of the current link (the one
 * with `aria-current`) through `--dot-y`; `data-dot` shows it. `data-dot-glide` is set a frame
 * after the first placement, so the dot glides between rows but doesn't slide in on load. Placed
 * again on resize, since rows can rewrap.
 */
export function useContentsDot(navRef: RefObject<HTMLElement | null>, current: string | null) {
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const place = () => {
      const link = nav.querySelector<HTMLElement>('[aria-current]');
      if (!link) {
        nav.removeAttribute('data-dot');
        return false;
      }
      nav.style.setProperty('--dot-y', `${link.offsetTop + link.offsetHeight / 2}px`);
      nav.setAttribute('data-dot', '');
      return true;
    };
    let frame = 0;
    if (place() && !nav.hasAttribute('data-dot-glide')) {
      frame = requestAnimationFrame(() => nav.setAttribute('data-dot-glide', ''));
    }
    window.addEventListener('resize', place);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', place);
    };
  }, [navRef, current]);
}

/**
 * A contents link's click: scroll to the heading (gliding under the motion gate, jumping under
 * reduced motion) and put its hash in the URL. replaceState keeps the router's state and fires no
 * popstate, so React Router doesn't jump there again. A missing heading leaves the link alone.
 */
export function jumpToSection(id: string, event: { preventDefault(): void }): void {
  const heading = document.getElementById(id);
  if (!heading) return;
  event.preventDefault();
  const glide =
    document.documentElement.classList.contains('mih-motion') &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  heading.scrollIntoView({ behavior: glide ? 'smooth' : 'auto', block: 'start' });
  history.replaceState(history.state, '', `#${id}`);
}
