// A page's text keeps its headings under the page's one h1 with no level skipped (reddy.world page audit,
// 2026-12-03: Lovenest's desk text used h3 for its sections and stopped the live deploy)
import test from 'node:test';
import assert from 'node:assert/strict';
import {levelHeadings, renderContent} from '../src/lib/content.js';
import rrproductions from '../src/data/rrproductions.json' with {type: 'json'};
const levels = (html) => [...html.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]));
const noSkip = (html) => { let prev = 1; for (const l of levels(html)) { assert.ok(l <= prev + 1, `h${l} after h${prev}`); prev = l; } };

test('Lovenest: its h3 sections become h2 and the page renders without a skipped level', () => {
  const post = rrproductions.posts.find((p) => p.slug === 'lovenest-first-year');
  assert.match(post.edited_content, /<h3>Inspiration<\/h3>/);
  const html = renderContent(post.edited_content, {title: post.title});
  assert.match(html, /<h2>Inspiration<\/h2>/);
  assert.match(html, /<h2>Where it ended<\/h2>/);
  assert.doesNotMatch(html, /<h3>/);
  noSkip(html);
});

test('levels shift together, close with the same level, and never skip', () => {
  assert.equal(levelHeadings('<h3>A</h3><h4>b</h4><h3>C</h3>'), '<h2>A</h2><h3>b</h3><h2>C</h2>');
  assert.equal(levelHeadings('<h2>A</h2><h4 id="x">b</h4>'), '<h2>A</h2><h3 id="x">b</h3>');
  assert.equal(levelHeadings('<h4>small first</h4><h2>Big</h2>'), '<h2>small first</h2><h2>Big</h2>');
  assert.equal(levelHeadings('<p>no headings</p>'), '<p>no headings</p>');
  noSkip(levelHeadings('<h4>a</h4><h3>b</h3><h2>c</h2><h4>d</h4>'));
});
