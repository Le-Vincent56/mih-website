import { describe, expect, it } from 'vitest';
import { isSitePath, turnsInPlace } from './links';

describe('isSitePath', () => {
  it('is true for a path on this site', () => {
    expect(isSitePath('/projects/fast-frankie')).toBe(true);
    expect(isSitePath('/')).toBe(true);
  });

  it.each([
    '//cdn.example/x',
    'https://x.test/a',
    'mailto:a@b.co',
    'tel:+15550100',
    '#top',
    'a/b',
    '',
  ])('is false for %s', (href) => {
    expect(isSitePath(href)).toBe(false);
  });

  it('is false without an href', () => {
    expect(isSitePath(undefined)).toBe(false);
  });
});

describe('turnsInPlace', () => {
  it("is true between a project's views", () => {
    expect(
      turnsInPlace('/projects/fast-frankie/privacy', '/projects/fast-frankie/delete-account'),
    ).toBe(true);
    expect(turnsInPlace('/projects/fast-frankie/delete-account', '/projects/fast-frankie')).toBe(
      true,
    );
    expect(
      turnsInPlace('/projects/fast-frankie/delete-account', '/projects/fast-frankie/privacy#ads'),
    ).toBe(true);
  });

  it('is false to another project, or from or to any other page', () => {
    expect(turnsInPlace('/projects/fast-frankie/privacy', '/projects/good-luck-valley')).toBe(
      false,
    );
    expect(turnsInPlace('/', '/projects/fast-frankie/privacy')).toBe(false);
    expect(turnsInPlace('/projects/fast-frankie/privacy', '/')).toBe(false);
  });
});
