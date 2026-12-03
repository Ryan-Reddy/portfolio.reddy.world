// npm test: readable file names, captions and titles for photos uploaded on the desk
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slugify, readableName, uniqueNames } from '../src/lib/photo-seo.js';
import { appendProjectPictures } from '../src/lib/project-pictures.js';

test('a photo is named from its file name field, else what it shows, never a camera name', () => {
  assert.equal(slugify('Ryan’s hanging sofa-bed — Lovenest, 2016!'), 'ryans-hanging-sofa-bed-lovenest-2016');
  assert.equal(slugify('Café & Bar'), 'cafe-and-bar');
  assert.ok(slugify('word '.repeat(30)).length <= 60);
  assert.equal(readableName({ seoName: 'lovenest-frame', alt: 'The frame' }), 'lovenest-frame');
  assert.equal(readableName({ alt: '' }, 'The frame, welded'), 'the-frame-welded');
  assert.equal(readableName({ name: 'IMG_1234.JPG' }), '');
  assert.equal(readableName({ name: 'DSC01234.jpg', alt: 'Sewing the net' }), 'sewing-the-net');
  assert.equal(readableName({ name: 'lovenest-sketch.png' }), 'lovenest-sketch');
  assert.deepEqual(uniqueNames({ pa: 'sofa', pb: 'sofa', pc: '', pd: 'pabc' }), { pa: 'sofa', pb: 'sofa-2', pd: 'pabc-photo' });
});

test('the page shows the readable file, with its caption and title; the id address stays the key', () => {
  const data = { rrproductions: { posts: [{ slug: 'lovenest', title: 'Lovenest', media: [] }] } };
  const state = { projects: { 'rrproductions/lovenest': { pictures: { pa: { name: 'a.jpg', caption: 'Week one', title: 'The frame' } } } }, images: {} };
  const made = { width: 2000, height: 1500, src: '/portfolio/images/project-uploads/rrproductions/lovenest/the-frame-1200w.webp', full: '/portfolio/images/project-uploads/rrproductions/lovenest/the-frame.webp', srcset: 'x 2000w' };
  appendProjectPictures(state, data, { 'rrproductions/lovenest': { pa: made } });
  const m = data.rrproductions.posts[0].media[0];
  assert.equal(m.url, '/portfolio/images/project-uploads/rrproductions/lovenest/pa.webp');
  assert.deepEqual([m.full, m.caption, m.title], [made.full, 'Week one', 'The frame']);
  // the caption taken away on the desk goes from the page too
  delete state.projects['rrproductions/lovenest'].pictures.pa.caption;
  appendProjectPictures(state, data, { 'rrproductions/lovenest': { pa: made } });
  assert.equal(m.caption, undefined);
});
