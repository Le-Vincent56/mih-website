import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { splitMarkers, textOf } from './text';

describe('splitMarkers', () => {
  it('splits text into plain parts and marks', () => {
    expect(splitMarkers('at [FILL inbox] or [CHECK x]')).toEqual([
      { text: 'at ', mark: false },
      { text: '[FILL inbox]', mark: true },
      { text: ' or ', mark: false },
      { text: '[CHECK x]', mark: true },
    ]);
  });

  it('returns plain text as one part', () => {
    expect(splitMarkers('plain')).toEqual([{ text: 'plain', mark: false }]);
  });
});

describe('textOf', () => {
  it('reads the plain text of React children, through elements', () => {
    const children = [
      'Your ',
      createElement('strong', { key: 1 }, 'choices'),
      ' ',
      createElement('mark', { key: 2 }, '[CHECK: x]'),
      2,
    ];
    expect(textOf(children)).toBe('Your choices [CHECK: x]2');
  });

  it('ignores empty children', () => {
    expect(textOf([null, undefined, false, 'a'])).toBe('a');
  });
});
