// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { currentSection, jumpToSection, useContentsDot, useCurrentSection } from './contents';

describe('currentSection', () => {
  it.each([
    [[100, 600, 1200], 1000, 0],
    [[-500, 300, 900], 1000, 1],
    [[-900, -400, 400], 1000, 2],
    [[500, 900], 1000, 0],
    [[], 800, -1],
  ])('tops %j in a %ipx viewport -> %i', (tops, height, expected) => {
    expect(currentSection(tops, height)).toBe(expected);
  });
});

function heading(id: string, top: number) {
  const el = document.createElement('h2');
  el.id = id;
  el.getBoundingClientRect = () => ({ top }) as DOMRect;
  el.scrollIntoView = vi.fn();
  document.body.append(el);
  return el;
}

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query }));
  window.innerHeight = 1000;
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
  document.documentElement.className = '';
  history.replaceState(null, '', '/');
});

describe('useCurrentSection', () => {
  it('follows the scroll', () => {
    heading('a', 100);
    const b = heading('b', 900);
    const { result } = renderHook(() => useCurrentSection(['a', 'b']));
    expect(result.current).toBe('a');

    b.getBoundingClientRect = () => ({ top: 100 }) as DOMRect;
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(result.current).toBe('b');
  });
});

describe('jumpToSection', () => {
  const event = () => ({ preventDefault: vi.fn() });

  it('jumps without the motion gate and puts the hash in the URL', () => {
    const b = heading('b', 900);
    const e = event();
    jumpToSection('b', e);
    expect(e.preventDefault).toHaveBeenCalled();
    expect(b.scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
    expect(location.hash).toBe('#b');
  });

  it('glides under the motion gate', () => {
    document.documentElement.classList.add('mih-motion');
    const b = heading('b', 900);
    jumpToSection('b', event());
    expect(b.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
  });

  it('jumps when reduced motion is on, even under the gate', () => {
    document.documentElement.classList.add('mih-motion');
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: true, media: query }));
    const b = heading('b', 900);
    jumpToSection('b', event());
    expect(b.scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
  });

  it('leaves the click alone when the heading is missing', () => {
    const e = event();
    jumpToSection('nope', e);
    expect(e.preventDefault).not.toHaveBeenCalled();
    expect(location.hash).toBe('');
  });
});

describe('useContentsDot', () => {
  function nav() {
    const el = document.createElement('nav');
    el.innerHTML = ['a', 'b', 'c'].map((id) => `<a href="#${id}"></a>`).join('');
    [...el.querySelectorAll('a')].forEach((a, i) => {
      Object.defineProperty(a, 'offsetTop', { value: 30 + i * 45, configurable: true });
      Object.defineProperty(a, 'offsetHeight', { value: 45 });
    });
    document.body.append(el);
    return el;
  }
  const mark = (el: HTMLElement, id: string | null) =>
    el.querySelectorAll('a').forEach((a) => {
      if (a.getAttribute('href') === `#${id}`) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });

  it("puts the dot on the current link's middle, and glides only after it is first placed", () => {
    const el = nav();
    mark(el, 'a');
    const { rerender } = renderHook(({ current }) => useContentsDot({ current: el }, current), {
      initialProps: { current: 'a' as string | null },
    });
    expect(el.style.getPropertyValue('--dot-y')).toBe('52.5px');
    expect(el.hasAttribute('data-dot')).toBe(true);
    // The stubbed frame runs at once: from now on the dot glides between rows.
    expect(el.hasAttribute('data-dot-glide')).toBe(true);

    mark(el, 'c');
    rerender({ current: 'c' });
    expect(el.style.getPropertyValue('--dot-y')).toBe('142.5px');
  });

  it('hides the dot while no section is current', () => {
    const el = nav();
    renderHook(() => useContentsDot({ current: el }, null));
    expect(el.hasAttribute('data-dot')).toBe(false);
    expect(el.hasAttribute('data-dot-glide')).toBe(false);
  });

  it('places it again when the window resizes (rows can rewrap)', () => {
    const el = nav();
    mark(el, 'b');
    renderHook(() => useContentsDot({ current: el }, 'b'));
    const link = el.querySelector<HTMLElement>('a[href="#b"]')!;
    Object.defineProperty(link, 'offsetTop', { value: 200 });
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(el.style.getPropertyValue('--dot-y')).toBe('222.5px');
  });
});
