// npm test: one photo, one record on the desk (src/lib/desk-picture-records.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as records from '../src/lib/desk-picture-records.js';
const { pictureHash, putPicture, duplicateCopies, removeCopies } = records;
import { appendProjectPictures } from '../src/lib/project-pictures.js';

const photo = (text) => new Blob([text], { type: 'image/jpeg' });

test('the same photo sent twice is one record, with a higher version', async () => {
  const hash = await pictureHash(photo('lovenest-1'));
  assert.equal(hash, await pictureHash(photo('lovenest-1')));
  assert.notEqual(hash, await pictureHash(photo('lovenest-2')));
  const first = putPicture({}, 'pa', { path: 'desk-uploads/a-love.jpg', name: 'love.jpg', hash }, 1);
  assert.equal(first.added, true);
  const again = putPicture(first.pictures, 'pb', { path: 'desk-uploads/b-love.jpg', name: 'love (1).jpg', hash }, 2);
  assert.equal(again.added, false);
  assert.equal(again.id, 'pa');
  assert.deepEqual(Object.keys(again.pictures), ['pa']);
  assert.equal(again.pictures.pa.version, 2);
  assert.equal(again.pictures.pa.path, 'desk-uploads/a-love.jpg');
  // a different photo is its own record; a removed one does not catch a new upload
  assert.equal(putPicture(again.pictures, 'pc', { path: 'c', name: 'other.jpg', hash: 'other' }).added, true);
  assert.equal(putPicture({ pa: { ...again.pictures.pa, removed: true } }, 'pd', { path: 'd', name: 'love.jpg', hash }).added, true);
  // sending to the site twice gives one picture on the page too
  const data = { rrproductions: { posts: [{ slug: 'lovenest', title: 'Lovenest', media: [] }] } };
  const state = { projects: { 'rrproductions/lovenest': { pictures: again.pictures } } };
  const photos = { 'rrproductions/lovenest': { pa: { width: 10, height: 10, srcset: '' } } };
  appendProjectPictures(state, data, photos);
  appendProjectPictures(state, data, photos);
  assert.equal(data.rrproductions.posts[0].media.length, 1);
});

test('photos stored three times keep one copy; the text and lead point to it', () => {
  const id = 'rrproductions/lovenest';
  const url = (pid) => `/portfolio/images/project-uploads/${id}/${pid}.webp`;
  const pictures = {
    pa1: { path: 'a1', name: 'a.jpg', alt: '' }, pb1: { path: 'b1', name: 'b.jpg', alt: '' },
    pa2: { path: 'a2', name: 'a.jpg', alt: 'The frame' }, pb2: { path: 'b2', name: 'b.jpg', alt: '' },
    pa3: { path: 'a3', name: 'a.jpg', alt: '' }, pb3: { path: 'b3', name: 'b.jpg', alt: '' },
  };
  const hashes = { pa1: 'A', pa2: 'A', pa3: 'A', pb1: 'B', pb2: 'B', pb3: 'B' };
  const content = '<p>One.</p><figure data-picture="pb3"></figure><figure data-picture="pa1"></figure><p>Two.</p><figure data-picture="pb1"></figure>';
  const keepOf = duplicateCopies(pictures, hashes, content);
  // in the text beats a description, which beats the first uploaded
  assert.deepEqual(keepOf, { pa2: 'pa1', pa3: 'pa1', pb3: 'pb1', pb2: 'pb1' });
  const state = { projects: { [id]: { pictures, content, hero: url('pa3') } }, images: { [`${id}::${url('pb2')}`]: { description: 'Sewing the net' } } };
  const next = removeCopies(state, id, keepOf, hashes);
  const record = next.projects[id];
  assert.deepEqual(Object.entries(record.pictures).filter(([, p]) => !p.removed).map(([pid]) => pid).sort(), ['pa1', 'pb1']);
  assert.equal(record.pictures.pa2.removed, true);
  assert.equal(record.pictures.pa1.alt, 'The frame');
  assert.equal(record.pictures.pa1.hash, 'A');
  assert.equal(record.content, '<p>One.</p><figure data-picture="pb1"></figure><figure data-picture="pa1"></figure><p>Two.</p>');
  assert.equal(record.hero, url('pa1'));
  assert.deepEqual(next.images[`${id}::${url('pb1')}`], { description: 'Sewing the net' });
  // nothing in the text, lead or pictures still points to a removed copy
  for (const pid of ['pa2', 'pa3', 'pb2', 'pb3']) {
    assert.ok(!record.content.includes(pid));
    assert.notEqual(record.hero, url(pid));
  }
  // nothing to remove: the state is left as it was
  assert.equal(removeCopies(state, id, {}), state);
});

test('cleanup keeps every description, and fixes the site\'s text when the project has none of its own', () => {
  const id = 'rrproductions/lovenest';
  const key = (pid) => `${id}::/portfolio/images/project-uploads/${id}/${pid}.webp`;
  const pictures = { pa1: { path: 'a1', alt: '' }, pa2: { path: 'a2', alt: '' } };
  const hashes = { pa1: 'A', pa2: 'A' };
  // a copy with the desk's own description is kept over an earlier blank one
  assert.deepEqual(duplicateCopies(pictures, hashes, '', (pid) => pid === 'pa2'), { pa1: 'pa2' });
  // fields move one by one: the kept copy's own (also an emptied one) stay, the rest come over
  const state = { projects: { [id]: { pictures } }, images: { [key('pa1')]: { tags: ['net'], credit: '' }, [key('pa2')]: { description: 'The frame', credit: 'Ryan', tags: ['old'] } } };
  const site = '<p>Site.</p><figure data-picture="pa2"></figure>';
  const next = removeCopies(state, id, { pa2: 'pa1' }, hashes, site);
  assert.deepEqual(next.images[key('pa1')], { tags: ['net'], credit: '', description: 'The frame' });
  assert.equal(next.projects[id].content, '<p>Site.</p><figure data-picture="pa1"></figure>');
  // the site's text without a removed copy stays the site's: no text of its own is made
  assert.equal('content' in removeCopies(state, id, { pa2: 'pa1' }, hashes, '<p>No photos.</p>').projects[id], false);
});

test('a resized or re-saved copy is found by how it looks; a different photo is not', () => {
  const { differenceHash, hashDistance, similarPicture, replacePicture } = records;
  // a gradient with a bright spot, the same scene a little darker and noisier, and an unrelated scene
  const scene = Array.from({ length: 72 }, (_, i) => (i % 9) * 20 + (i === 30 ? 200 : 0));
  const resaved = scene.map((v, i) => v * 0.9 + (i % 5 === 0 ? 3 : 0));
  const other = Array.from({ length: 72 }, (_, i) => ((i * 37) % 71) * 3);
  const a = differenceHash(scene), b = differenceHash(resaved), c = differenceHash(other);
  assert.match(a, /^[0-9a-f]{16}$/);
  assert.ok(hashDistance(a, b) <= 6, `re-saved copy distance ${hashDistance(a, b)}`);
  assert.ok(hashDistance(a, c) > 6, `other photo distance ${hashDistance(a, c)}`);
  const pictures = { pa: { path: 'a', name: 'sofa.jpg', alt: 'The sofa bed', phash: a, hash: 'x' }, pc: { path: 'c', phash: c } };
  assert.deepEqual(similarPicture(pictures, b), { id: 'pa', distance: hashDistance(a, b) });
  assert.equal(similarPicture({ pc: pictures.pc }, b), null);
  assert.equal(similarPicture({ pa: { ...pictures.pa, removed: true } }, b), null);
  // replace: same id, description and place; the new photo, one version up
  const replaced = replacePicture(pictures, 'pa', { path: 'a2', name: 'sofa-big.jpg', hash: 'y', phash: b }, 5);
  assert.deepEqual(replaced.pa, { path: 'a2', name: 'sofa-big.jpg', alt: 'The sofa bed', phash: b, hash: 'y', version: 2, updated: 5 });
});
