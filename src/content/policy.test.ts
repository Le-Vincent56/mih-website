import { describe, expect, it } from 'vitest';
import {
  formatEffective,
  headingSlug,
  isReady,
  policySections,
  sectionId,
  unreadyPoliciesVisible,
} from './policy';

describe('isReady', () => {
  it.each([
    ['a FILL marker', 'Effective [FILL date].'],
    ['a CHECK marker', 'Under 13 [CHECK: counsel].'],
    ['a marker over two lines', 'We do not sell. [CHECK with counsel: whether\n"sharing" counts]'],
    ['an unclosed marker', 'Email us at [FILL'],
  ])('is false with %s', (_, source) => {
    expect(isReady(source)).toBe(false);
  });

  it('is true without markers, even with bracketed words that merely start alike', () => {
    expect(isReady('## Contact\n\nhello@example.com')).toBe(true);
    expect(isReady('The [FILLER] text.')).toBe(true);
  });
});

describe('headingSlug', () => {
  it('lowercases and hyphenates', () => {
    expect(headingSlug('Where information is processed')).toBe('where-information-is-processed');
    expect(headingSlug('Deleting your account')).toBe('deleting-your-account');
  });

  it('collapses punctuation and trims the ends', () => {
    expect(headingSlug('  Ads & you! ')).toBe('ads-you');
  });
});

describe('sectionId', () => {
  it("is the heading's slug", () => {
    expect(sectionId('Deleting your account')).toBe('deleting-your-account');
  });

  it('steps around ids the site already uses (the footer is #contact)', () => {
    expect(sectionId('Contact')).toBe('contact-section');
    expect(sectionId('Projects')).toBe('projects-section');
  });
});

describe('policySections', () => {
  it('lists ## headings after the frontmatter, outside code fences, as plain text', () => {
    const source = [
      '---',
      'lede: "## Not a heading either"',
      '---',
      '',
      '## What we collect',
      '',
      'Text.',
      '',
      '```',
      '## Not a heading',
      '```',
      '',
      '### Sub',
      '',
      '## **Your** choices [CHECK: x] ##',
      '',
    ].join('\n');

    expect(policySections(source)).toEqual([
      { id: 'what-we-collect', text: 'What we collect' },
      { id: 'your-choices-check-x', text: 'Your choices [CHECK: x]' },
    ]);
  });
});

describe('formatEffective', () => {
  it('writes an ISO date as a long US date, with no timezone shift', () => {
    expect(formatEffective('2026-12-02')).toBe('December 2, 2026');
    expect(formatEffective('2026-01-01')).toBe('January 1, 2026');
  });

  it('leaves a marker as it is', () => {
    expect(formatEffective('[FILL date]')).toBe('[FILL date]');
  });
});

describe('unreadyPoliciesVisible', () => {
  it.each([
    [false, undefined, true],
    [true, 'deploy-preview', true],
    [true, 'branch-deploy', true],
    [true, 'production', false],
    [true, '', false],
    [true, undefined, false],
  ])('isProd %s, CONTEXT %j -> %s', (isProd, context, expected) => {
    expect(unreadyPoliciesVisible(isProd, context)).toBe(expected);
  });
});
