// A desk PR that can't publish itself says why, naming the files (Ryan, 2026-12-03: it "skips silently")
import test from 'node:test';
import assert from 'node:assert/strict';
import {reasons, eligible, blockedComment} from '../.github/scripts/auto-publish-desk.mjs';
const repo = 'Ryan-Reddy/portfolio.reddy.world';
const pr = {state: 'open', draft: false, title: 'Your desk changes', user: {login: 'Ryan-Reddy'}, base: {ref: 'main'}, head: {repo: {full_name: repo}, ref: 'desk/to-site-check', sha: 'abc123'}, changed_files: 1};

test('a desk PR of data only has no reasons and publishes', () => {
  assert.deepEqual(reasons(pr, repo, ['src/data/wall.json']), []);
  assert.equal(eligible(pr, repo, ['src/data/wall.json']), true);
});

test('the files that stop it are named', () => {
  const why = reasons({...pr, changed_files: 3}, repo, ['src/data/wall.json', 'src/lib/desk-sync.js', 'public/images/rmaekers/x.jpg']);
  assert.equal(why.length, 1);
  assert.match(why[0], /src\/lib\/desk-sync\.js, public\/images\/rmaekers\/x\.jpg/);
  assert.match(why[0], /not desk data/);
});

test('every other reason is said in words, and the comment carries the version it is about', () => {
  const why = reasons({...pr, draft: true, base: {ref: 'dev'}, changed_files: 2}, repo, ['src/data/wall.json']);
  assert.ok(why.some((w) => /draft/.test(w)));
  assert.ok(why.some((w) => /goes into dev/.test(w)));
  assert.ok(why.some((w) => /counts 2 changed files, but 1/.test(w)));
  const comment = blockedComment(pr, why);
  assert.match(comment, /^<!-- desk-auto-publish:abc123 -->/);
  assert.match(comment, /not published automatically/);
  assert.match(blockedComment(pr, ['it is a draft']), /because it is a draft/);
});

test('a keyword refresh still publishes only its one file', () => {
  const kw = {...pr, title: 'Refresh keyword demand', head: {...pr.head, ref: 'desk/keyword-demand-1793636802637'}};
  assert.deepEqual(reasons(kw, repo, ['src/data/keyword-search.json']), []);
  assert.match(reasons({...kw, changed_files: 2}, repo, ['src/data/keyword-search.json', 'src/data/wall.json'])[0], /keyword-search\.json only/);
});
