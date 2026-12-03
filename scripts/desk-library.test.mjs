// npm test: one photo library across the desk (src/lib/desk-library.js) and its sync (src/lib/desk-store.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { libraryItems, libraryGroups, setLibraryField, searchLibrary, reusePicture, libraryPhoto, libraryEntry } from '../src/lib/desk-library.js';
import { mergeStates, stamp, snapshotOf, sameWork } from '../src/lib/desk-store.js';

const state = () => ({
  projects: {
    'rrproductions/lovenest': { content: '<p>A.</p><figure data-picture="pa"></figure>', pictures: {
      pa: { path: 'desk-uploads/a-frame.jpg', name: 'frame.jpg', hash: 'H1', alt: 'The welded frame' },
      pb: { path: 'desk-uploads/b-net.jpg', name: 'net.jpg', hash: 'H2', alt: '' },
      pc: { path: 'desk-uploads/c-old.jpg', name: 'old.jpg', hash: 'H3', removed: true },
    } },
  },
  articles: {
    a1: { content: '<figure data-picture="px"></figure>', pictures: { px: { path: 'desk-uploads/a-frame.jpg', name: 'frame.jpg', hash: 'H1', alt: 'Frame' } } },
    gone: { deleted: true, pictures: { py: { path: 'desk-uploads/z.jpg', hash: 'H9' } } },
  },
  library: { H1: { groups: ['Furniture', 'Welding'], keywords: ['steel'] }, H2: { groups: ['furniture'] } },
});
const titles = { 'project:rrproductions/lovenest': 'Lovenest', 'article:a1': 'How I weld' };

test('every photo is in the library once, with where it is used', () => {
  const items = libraryItems(state(), { titles });
  assert.deepEqual(items.map((i) => i.key).sort(), ['H1', 'H2']);
  const frame = items.find((i) => i.key === 'H1');
  assert.deepEqual(frame.uses.map((u) => [u.title, u.placed]), [['Lovenest', true], ['How I weld', true]]);
  assert.equal(items.find((i) => i.key === 'H2').uses[0].placed, false);
  // a photo stored before hashes were kept is listed by its path, or by the hash read for it
  const old = { projects: { p: { pictures: { pq: { path: 'desk-uploads/q.jpg' } } } } };
  assert.equal(libraryItems(old)[0].key, 'path:desk-uploads/q.jpg');
  assert.equal(libraryItems(old, { hashes: { 'desk-uploads/q.jpg': 'HQ' } })[0].key, 'HQ');
});

test('groups and keywords: listed once, searched, filtered', () => {
  const s = state();
  assert.deepEqual(libraryGroups(s), ['Furniture', 'Welding']);
  const items = libraryItems(s, { titles });
  assert.deepEqual(searchLibrary(items, s, { query: 'steel' }).map((i) => i.key), ['H1']);
  assert.deepEqual(searchLibrary(items, s, { query: 'weld lovenest' }).map((i) => i.key), ['H1']);
  assert.deepEqual(searchLibrary(items, s, { group: 'FURNITURE' }).map((i) => i.key).sort(), ['H1', 'H2']);
  assert.deepEqual(searchLibrary(items, s, { unplaced: true }).map((i) => i.key), ['H2']);
  assert.deepEqual(searchLibrary(items, s, { undescribed: true }).map((i) => i.key), ['H2']);
  assert.deepEqual(searchLibrary(items, s, { undescribed: true, describe: () => 'from the desk' }), []);
  const next = setLibraryField(s, 'H2', 'groups', ['Furniture', ' furniture ', '', 'Nets']);
  assert.deepEqual(libraryEntry(next, 'H2').groups, ['Furniture', 'Nets']);
  assert.deepEqual(libraryEntry(setLibraryField(next, 'H2', 'groups', []), 'H2'), {});
});

test('a library photo used on another page points to the same original, once', () => {
  const s = state();
  const source = libraryPhoto(s, 'H2');
  assert.equal(source.path, 'desk-uploads/b-net.jpg');
  const first = reusePicture({}, 'pn', source);
  assert.equal(first.added, true);
  assert.deepEqual(first.pictures.pn, { path: 'desk-uploads/b-net.jpg', name: 'net.jpg', hash: 'H2', alt: '', version: 1 });
  const again = reusePicture(first.pictures, 'pm', source);
  assert.deepEqual([again.added, again.id, Object.keys(again.pictures)], [false, 'pn', ['pn']]);
  assert.equal(libraryPhoto(s, 'H3'), null); // removed
  assert.equal(libraryPhoto(s, 'H9'), null); // only in a deleted article
});

test('library groups sync like the rest of the desk: stamped, newest wins, a change is work to save', () => {
  const local = { library: { H1: { groups: ['Furniture'] } } };
  const snap = snapshotOf({});
  stamp(local, snap, 100);
  assert.equal(local.library.H1.at, 100);
  const remote = { library: { H1: { groups: ['Old'], at: 50 }, H2: { keywords: ['net'], at: 60 } } };
  const merged = mergeStates(local, remote);
  assert.deepEqual(merged.library.H1.groups, ['Furniture']);
  assert.deepEqual(merged.library.H2.keywords, ['net']);
  assert.equal(sameWork(local, { library: {} }), false);
});
