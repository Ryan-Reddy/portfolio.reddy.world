// What the desk holds that the site doesn't have yet, and the last publish (src/lib/desk-pending.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import {pendingEntries, pendingItems, autoPublishAt, lastPublish} from '../src/lib/desk-pending.js';

const sent = {projects: {'rmaekers/koupe': {title: 'Koupe', tags: 'a, b', at: 1, reviewed: false}}, images: {'rmaekers/koupe::/x.jpg': {description: 'Sign'}},
  articles: {a1: {title: 'Natto', status: 'ready', content: '<p>x</p>'}, a2: {title: 'Draft', status: 'draft'}}, wall: {}};

test('nothing waits when only stamps, review marks or key order differ', () => {
  const now = structuredClone(sent);
  now.projects['rmaekers/koupe'] = {reviewed: true, at: 99, tags: 'a, b', title: 'Koupe'};
  now.articles.a2.title = 'Draft, renamed'; // a draft never goes to the site
  assert.deepEqual(pendingEntries(now, sent), []);
});

test('a changed title, picture, ready article or wall tile waits, named by project or article', () => {
  const now = structuredClone(sent);
  now.projects['rmaekers/koupe'].title = 'Koupe calorie-neutrale ijsco bar';
  now.images['rmaekers/peak::/y.jpg'] = {description: 'New'};
  now.articles.a1.content = '<p>more</p>';
  now.wall['p-lovenest'] = {hidden: true};
  const entries = pendingEntries(now, sent);
  assert.equal(entries.length, 4);
  const items = pendingItems(entries, {projects: [{id: 'rmaekers/koupe', title: 'Koupe calorie-neutrale ijsco bar'}, {id: 'rmaekers/peak', title: 'Peak'}, {id: 'rrproductions/lovenest', title: 'Lovenest'}],
    articles: now.articles, wallKey: (id) => `p-${id.split('/')[1]}`});
  assert.deepEqual(items.map((i) => i.title).sort(), ['Koupe calorie-neutrale ijsco bar', 'Lovenest', 'Natto', 'Peak']);
});

test('auto-publish goes ten minutes after the last change, only when something waits and it is on', () => {
  assert.equal(autoPublishAt({pending: 2, lastChange: 1000}), 1000 + 600000);
  assert.equal(autoPublishAt({pending: 0, lastChange: 1000}), null);
  assert.equal(autoPublishAt({pending: 2, lastChange: 1000, enabled: false}), null);
});

test('the last publish: live, still checking, or blocked with the reason', () => {
  const pr = {title: 'Your desk changes', head: {ref: 'desk/to-site-1', sha: 's1'}, created_at: '2026-12-03T18:00:00Z', updated_at: '2026-12-03T18:05:00Z', html_url: 'u', state: 'open'};
  assert.equal(lastPublish([{...pr, merged_at: '2026-12-03T18:10:00Z', state: 'closed'}]).state, 'live');
  assert.equal(lastPublish([pr]).state, 'checking');
  const blocked = lastPublish([pr], [{body: '<!-- desk-auto-publish:s1 -->\nThese desk changes were not published automatically, because it is a draft\n\nThe site stays as it is until …', created_at: '2026-12-03T18:06:00Z'}]);
  assert.equal(blocked.state, 'blocked');
  assert.equal(blocked.why, 'it is a draft');
  const failed = lastPublish([pr], [], [{name: 'preview', status: 'completed', conclusion: 'failure'}]);
  assert.equal(failed.state, 'blocked');
  assert.match(failed.why, /preview/);
  assert.equal(lastPublish([{...pr, title: 'Something else'}]), null);
});
