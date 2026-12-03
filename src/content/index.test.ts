import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isReady } from './policy';
import { describe, expect, it } from 'vitest';
import { contentImage, crew, devlog, paths, projects, studio } from './index';

// Loads the real files under src/content/, so a broken content file fails this test too.
describe('site content', () => {
  it('has the Fast Frankie project with resolved images', () => {
    const frankie = projects.find((p) => p.slug === 'fast-frankie');

    expect(frankie).toBeDefined();
    expect(frankie!.keyArt).toMatch(/keyart\.png/);
    expect(frankie!.icon).toMatch(/icon\.png/);
    expect(typeof frankie!.Content).toBe('function');
  });

  it('has Good Luck Valley after Fast Frankie', () => {
    expect(projects.map((p) => p.slug).slice(0, 2)).toEqual(['fast-frankie', 'good-luck-valley']);
    const valley = projects[1];
    expect(valley.accent).toBe('green');
    expect(valley.status).toBe('In development');
    expect(valley.keyArt).toMatch(/keyart\.jpg/);
    expect(valley.keyArtFocus).toBe('left');
  });

  it('has the four crew members in hero order with resolved art', () => {
    expect(crew.map((c) => c.slug)).toEqual(['bella', 'brody', 'owen', 'vincent']);
    expect(crew.map((c) => c.accent)).toEqual(['green', 'red', 'blue', 'gold']);
    for (const member of crew) {
      expect(member.photo).toMatch(/photo\.jpg/);
      expect(member.silhouette).toMatch(/silhouette\.png/);
    }
  });

  it('has a key art srcset (never upscaled) and an OG crop for every project', () => {
    for (const project of projects) {
      const widths = [...project.keyArtSrcset.matchAll(/\s(\d+)w/g)].map((m) => Number(m[1]));
      expect(widths.length).toBeGreaterThan(0);
      expect(widths.length).toBeLessThanOrEqual(3);
      expect(Math.max(...widths)).toBeLessThanOrEqual(2560);
      expect(project.ogImage).not.toBe('');
    }
  });

  it('has placeholder facts for both games and a link for Good Luck Valley', () => {
    for (const project of projects) {
      expect(project.facts.map((f) => f.label)).toEqual(['Genre', 'Platforms', 'Release']);
    }
    const valley = projects.find((p) => p.slug === 'good-luck-valley')!;
    expect(valley.links[0].url).toMatch(/^https:\/\//);
  });

  it('resolves body images relative to a project folder', () => {
    expect(contentImage('projects/fast-frankie', './icon.png')).toMatch(/icon\.png/);
    expect(contentImage('projects/fast-frankie', './nope.png')).toBeUndefined();
  });

  it('has the Fast Frankie privacy policy, filled, held off the live site, in ten sections', () => {
    const frankie = projects.find((p) => p.slug === 'fast-frankie')!;
    const privacy = frankie.privacy!;
    expect(privacy.ready).toBe(false);
    expect(privacy.title).toBe('Privacy Policy');
    expect(privacy.effective).toBe('2026-12-02');
    expect(privacy.covers).toBe('iOS and Android app');
    expect(privacy.contact).toBe('madeinhousestudios@gmail.com');
    expect(privacy.lede).toMatch(
      /^Fast Frankie is a mobile game for kids made by Made In House, LLC/,
    );
    expect(privacy.sections.map((s) => s.text)).toEqual([
      'The Short Version',
      'What We Collect, And Why',
      'Ads',
      'Who Else Receives Information',
      'How Long We Keep It',
      'For Parents',
      'Security',
      'Where Information Is Processed',
      'Changes',
      'Contact',
    ]);
    expect(paths.privacy).toEqual(['/projects/fast-frankie/privacy']);
    expect(projects.find((p) => p.slug === 'good-luck-valley')!.privacy).toBeUndefined();
  });

  it('has the Fast Frankie account-deletion page, filled, beside its policy', () => {
    const frankie = projects.find((p) => p.slug === 'fast-frankie')!;
    const deletion = frankie.deletion!;
    expect(deletion.ready).toBe(true);
    expect(deletion.title).toBe('Delete Account');
    expect(deletion.covers).toBe('iOS and Android app');
    expect(deletion.contact).toBe('madeinhousestudios@gmail.com');
    expect(deletion.lede).toBe(
      'How to delete a Fast Frankie account, what that removes, and what we keep.',
    );
    expect(paths.deletion).toEqual(['/projects/fast-frankie/delete-account']);
    expect(projects.find((p) => p.slug === 'good-luck-valley')!.deletion).toBeUndefined();
  });

  it('lists a prerender path for every project and post', () => {
    expect(paths.projects).toEqual(projects.map((p) => `/projects/${p.slug}`));
    expect(paths.devlog).toEqual(devlog.map((p) => `/devlog/${p.slug}`));
  });

  it('has the studio vision, mission, and four values with their accents', () => {
    expect(studio.vision.startsWith('Blend genre and aesthetics')).toBe(true);
    expect(studio.values.map((v) => v.title)).toEqual([
      'Ambition',
      'Confidence',
      'Process',
      'Transparency',
    ]);
    expect(studio.values.map((v) => v.accent)).toEqual(['red', 'gold', 'green', 'blue']);
  });
});

describe('the Fast Frankie privacy policy source', () => {
  // Read the file itself: the hold must be the only thing keeping the policy off the live site, so
  // deleting that one line publishes it.
  const source = readFileSync(
    fileURLToPath(new URL('./projects/fast-frankie/privacy.mdx', import.meta.url)),
    'utf8',
  );
  const hold = /^# \[CHECK hold:.*\]\n/m;

  it('is held by one comment line, and ready without it', () => {
    expect(source).toMatch(hold);
    expect(isReady(source)).toBe(false);
    expect(isReady(source.replace(hold, ''))).toBe(true);
  });

  // The account-deletion page goes live with the policy: it has no hold of its own, and repeats
  // the policy's reply time and retention.
  const deletion = readFileSync(
    fileURLToPath(new URL('./projects/fast-frankie/delete-account.mdx', import.meta.url)),
    'utf8',
  );

  it("publishes the account-deletion page with it, the policy's hold being the one switch", () => {
    expect(isReady(deletion)).toBe(true);
  });

  it('agrees with the account-deletion page on the reply time and retention', () => {
    expect(source).toMatch(/We will answer within 14 days\./);
    expect(deletion).toMatch(/normally within 14 days/);
    expect(source).toMatch(/kept for 7 years as financial and fraud records/);
    expect(deletion).toMatch(/kept for 7 years/);
  });

  it('links to the account-deletion page site-relative, and it back', () => {
    expect(source).toContain(
      '[Delete a Fast Frankie account](/projects/fast-frankie/delete-account)',
    );
    expect(deletion).toContain('[privacy policy](/projects/fast-frankie/privacy)');
    expect(source).not.toContain('https://madeinhouse.dev/projects/fast-frankie/delete-account');
  });
});
