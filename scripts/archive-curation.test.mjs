// npm test  (node --test "scripts/**/*.test.mjs")
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { curatedPost, FRIENDS_CATEGORY, isFriendsPost, isPublicArchivePost, LEFT_FOR, textLang, WORKING_NOTE } from '../src/lib/archive-curation.js';
import { wallCraft } from '../src/lib/wall-craft.js';

const read = (key) => JSON.parse(readFileSync(new URL(`../src/data/${key}.json`, import.meta.url), 'utf-8'));

test('every text the curation cuts is still in its post, so it really goes', () => {
  const post = read('rrproductions').posts.find((p) => String(p.id) === '218');
  const curated = curatedPost('rrproductions', post);
  assert.ok(!/ryanvanlil/i.test(curated.content));
});

test('a cut that is not found stops the build instead of leaving the words on the page', () => {
  const post = read('rrproductions').posts.find((p) => String(p.id) === '218');
  assert.throws(() => curatedPost('rrproductions', { ...post, content: 'other words' }), /text to cut not found/);
});

test('post 868 is titled Meghan Sile Catherina; its address stays', () => {
  const post = read('rmaekers').posts.find((p) => String(p.id) === '868');
  const curated = curatedPost('rmaekers', post);
  assert.equal(curated.title, 'Meghan Sile Catherina');
  assert.equal(curated.slug, 'meghan-sile-catherina');
});

// 2026-12-03: "NEEDS WRk (images no work yet~~~~~ ~ ~~ ~~ ~~~) ---- KOUPE CALORIE NEUTRALE IJSBAR" was a
// live page title, <h1> and wall entry. A working note in any shown title now fails the tests.
test('no title a page shows carries a working note (NEEDS, TODO, WRk, ~~~)', () => {
  const notes = [];
  for (const key of ['rmaekers', 'rrproductions', 'vaguelyvulgar']) {
    for (const post of read(key).posts.filter((p) => isPublicArchivePost(key, p))) {
      const title = post.edited_title || curatedPost(key, post).title;
      if (WORKING_NOTE.test(title)) notes.push(`${key}/${post.slug}: ${title}`);
    }
  }
  assert.deepEqual(notes, []);
});

test('the working-note rule catches the notes it is for, and not ordinary titles', () => {
  for (const t of ['NEEDS WRk (images no work yet~~~~~)', 'TODO: photos', 'Lamp ~~~ draft']) assert.match(t, WORKING_NOTE);
  for (const t of ['Koupe: calorie-neutral ice-cream bar', 'Giant swings', 'Needs and wants']) assert.doesNotMatch(t, WORKING_NOTE);
});

// the wording is Ryan's to choose on the desk; what matters is that it names Koupe and has no working note left in it
test('the Koupe post has a real name, not a working note', () => {
  const post = read('rmaekers').posts.find((p) => p.slug === 'coupe-calorievrije-ijscobar');
  const title = String(post.edited_title || post.title).trim();
  assert.match(title, /koupe/i);
  assert.doesNotMatch(title, WORKING_NOTE);
});

test('the old ReddyMaekers contact and clients pages are not shown, and their addresses go to reddy.world', () => {
  const posts = read('rmaekers').posts;
  for (const [slug, target] of [['contact-us', 'https://reddy.world/contact'], ['clients-rm', 'https://reddy.world/friends']]) {
    const post = posts.find((p) => p.slug === slug);
    assert.equal(isPublicArchivePost('rmaekers', post), false, slug);
    assert.equal(LEFT_FOR.rmaekers[String(post.id)], target, slug);
  }
});

test('the Dutch posts are marked Dutch, an English one English', () => {
  const nl = { rmaekers: ['doorgedraaid-2', 'carlitos'], rrproductions: ['water-filtering', 'my-masterpiece', '397'] };
  for (const [key, slugs] of Object.entries(nl)) {
    for (const slug of slugs) assert.equal(textLang(key, read(key).posts.find((p) => p.slug === slug)), 'nl', slug);
  }
  assert.equal(textLang('rmaekers', read('rmaekers').posts.find((p) => p.slug === 'giant-swings')), 'en');
});

test('a project page names the craft the wall files it under', () => {
  const post = (key, slug) => read(key).posts.find((p) => p.slug === slug);
  assert.equal(wallCraft('rmaekers', post('rmaekers', 'coupe-calorievrije-ijscobar')), 'signs');
  assert.equal(wallCraft('rmaekers', post('rmaekers', 'giant-swings')), 'furniture');
  assert.equal(wallCraft('rmaekers', post('rmaekers', 'lanterns')), 'signs');
  assert.equal(wallCraft('vaguelyvulgar', post('vaguelyvulgar', 'photo-cv')), 'performance');
  assert.equal(wallCraft('rmaekers', { slug: 'x', title: 'X', categories: ['CLUBS'], craft: 'art' }), 'art');
});

// Ryan, 2026-12-04: "move the 2013 artist profiles to friends"
test('the five 2013 artist profiles are friends, and still published', () => {
  const slugs = ['ewa-kielska-2', 'jelte-reinders-2', 'meghan-sile-catherina', 'heleen-blanken', 'doorgedraaid-2'];
  const posts = read('rmaekers').posts;
  const friends = posts.filter((p) => isFriendsPost('rmaekers', p));
  assert.deepEqual(friends.map((p) => p.slug).sort(), [...slugs].sort());
  for (const post of friends) {
    assert.equal(isPublicArchivePost('rmaekers', post), true, post.slug);
    assert.equal(post.date.slice(0, 4), '2013', post.slug);
  }
  assert.equal(FRIENDS_CATEGORY, 'Friends');
});

test('Meghan\'s profile keeps its words but not the site and Tumblr links that carry the surname', () => {
  const post = read('rmaekers').posts.find((p) => String(p.id) === '868');
  const curated = curatedPost('rmaekers', post);
  assert.doesNotMatch(curated.content, /meghanvanlil/i);
  assert.doesNotMatch(curated.content, /tumblr/i);
  assert.match(curated.content, /studying photography/);
});
