import { describe, expect, it } from 'vitest';
import { deletionHead, privacyHead } from './meta';

const project = { slug: 'fast-frankie', title: 'Fast Frankie', ogImage: '/assets/og.hash.jpg' };
const policy = { title: 'Privacy Policy', lede: 'Fast Frankie is a mobile game.' };

describe('privacyHead', () => {
  it('names the policy, its game, and the studio, and describes it by its lede', () => {
    const head = privacyHead(project, policy, 'https://x.test');
    expect(head).toEqual({
      title: 'Privacy Policy | Fast Frankie | Made In House',
      description: 'Fast Frankie is a mobile game.',
      ogTitle: 'Fast Frankie Privacy Policy',
      canonical: 'https://x.test/projects/fast-frankie/privacy',
      image: 'https://x.test/assets/og.hash.jpg',
      imageAlt: 'Fast Frankie key art',
    });
  });

  it('leaves out absolute URLs when the build has no site URL', () => {
    const head = privacyHead(project, policy, '');
    expect(head.canonical).toBeUndefined();
    expect(head.image).toBeUndefined();
  });
});

describe('deletionHead', () => {
  const page = { title: 'Delete Account', lede: 'How to delete a Fast Frankie account.' };

  it('names the page and its game, and titles the share card as a task', () => {
    expect(deletionHead(project, page, 'https://x.test')).toEqual({
      title: 'Delete Account | Fast Frankie | Made In House',
      description: 'How to delete a Fast Frankie account.',
      ogTitle: 'Delete a Fast Frankie account',
      canonical: 'https://x.test/projects/fast-frankie/delete-account',
      image: 'https://x.test/assets/og.hash.jpg',
      imageAlt: 'Fast Frankie key art',
    });
  });

  it('leaves out absolute URLs when the build has no site URL', () => {
    const head = deletionHead(project, page, '');
    expect(head.canonical).toBeUndefined();
    expect(head.image).toBeUndefined();
  });
});
