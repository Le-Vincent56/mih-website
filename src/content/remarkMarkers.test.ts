import { describe, expect, it } from 'vitest';
import { remarkMarkers, type MdastNode } from './remarkMarkers';

const text = (value: string): MdastNode => ({ type: 'text', value });
const mark = (value: string): MdastNode => ({
  type: 'placeholderMark',
  data: { hName: 'mark' },
  children: [text(value)],
});
const root = (...children: MdastNode[]): MdastNode => ({ type: 'root', children });
const paragraph = (...children: MdastNode[]): MdastNode => ({ type: 'paragraph', children });

const run = (tree: MdastNode) => {
  remarkMarkers()(tree);
  return tree;
};

describe('remarkMarkers', () => {
  it('wraps each marker in a mark, keeping the text around it', () => {
    const tree = run(root(paragraph(text('made by [FILL legal name] ("Made In House")'))));
    expect(tree).toEqual(
      root(paragraph(text('made by '), mark('[FILL legal name]'), text(' ("Made In House")'))),
    );
  });

  it('keeps a marker that spans a line break as one mark', () => {
    const tree = run(root(paragraph(text('Sell. [CHECK with counsel: whether\n"sharing"]'))));
    expect(tree).toEqual(
      root(paragraph(text('Sell. '), mark('[CHECK with counsel: whether\n"sharing"]'))),
    );
  });

  it('finds markers inside other inline nodes', () => {
    const tree = run(root(paragraph({ type: 'strong', children: [text('[FILL inbox] now')] })));
    expect(tree).toEqual(
      root(paragraph({ type: 'strong', children: [mark('[FILL inbox]'), text(' now')] })),
    );
  });

  it('leaves text without markers untouched', () => {
    const plain = text('Nothing to fill.');
    const tree = run(root(paragraph(plain)));
    expect((tree.children![0].children as MdastNode[])[0]).toBe(plain);
  });
});
