// ALL CAPS titles in normal case (Ryan, 2026-12-03), and a desk that still holds the old CAPS title can't bring it back
import test from 'node:test';
import assert from 'node:assert/strict';
import {TITLE_FIXES, fixedTitle, fixStateTitles} from '../src/lib/title-fixes.js';
import {applyDesk} from './import-image-keywords.mjs';
import rmaekers from '../src/data/rmaekers.json' with {type: 'json'};
import rrproductions from '../src/data/rrproductions.json' with {type: 'json'};
const data = {rmaekers, rrproductions};
const post = (id) => { const [site, slug] = id.split('/'); return data[site].posts.find((p) => p.slug === slug); };

test('every fixed title is in the data, and WordPress\'s own title is kept for "Use original title"', () => {
  for (const [id, fix] of Object.entries(TITLE_FIXES)) {
    const p = post(id);
    assert.ok(p, id);
    assert.equal(p.edited_title, fix.to, id);
    assert.ok(String(p.title).trim(), `${id} keeps its original title`);
    assert.notEqual(fix.to, fix.to.toUpperCase(), `${id} is no longer all caps`);
  }
});

test('a desk title still in old CAPS becomes the fixed one; one Ryan typed stays', () => {
  assert.equal(fixedTitle('rmaekers/peak-mystique-18-11', ' PEAK MYSTIQUE 18-11 '), 'Peak Mystique 18-11');
  assert.equal(fixedTitle('rmaekers/peak-mystique-18-11', 'Peak Mystique, November'), 'Peak Mystique, November');
  assert.equal(fixedTitle('rmaekers/not-in-the-list', 'SHOUT'), 'SHOUT');
  const state = {projects: {'rmaekers/vbx-bret': {title: 'VBX @ BRET', reviewed: true}, 'rmaekers/11-11': {title: 'Eleven eleven'}}};
  fixStateTitles(state);
  assert.equal(state.projects['rmaekers/vbx-bret'].title, 'VBX @ Bret');
  assert.equal(state.projects['rmaekers/vbx-bret'].reviewed, true);
  assert.equal(state.projects['rmaekers/11-11'].title, 'Eleven eleven');
});

test('sending a desk that still holds the CAPS title keeps the fixed one on the site', () => {
  const copy = structuredClone(data);
  applyDesk({projects: {'rmaekers/vbx-bret': {title: 'VBX @ BRET'}}, images: {}}, copy);
  assert.equal(copy.rmaekers.posts.find((p) => p.slug === 'vbx-bret').edited_title, 'VBX @ Bret');
});
