// npm test: crop and rotate on the desk (src/lib/photo-edit.js) and in the published copies (scripts/desk-pictures.mjs)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { RATIOS, normalizeEdit, cropPixels, fitRatio, applyEdit, undoEdit, editKey } from '../src/lib/photo-edit.js';
import { makePictures } from './desk-pictures.mjs';

test('an edit is cleaned: turns in quarters, a crop inside the photo, nothing when it changes nothing', () => {
  assert.equal(normalizeEdit({ rotate: 0, crop: { x: 0, y: 0, w: 1, h: 1 } }), null);
  assert.deepEqual(normalizeEdit({ rotate: -90 }), { rotate: 270 });
  assert.deepEqual(normalizeEdit({ rotate: 450, crop: { x: 0.5, y: -1, w: 2, h: 0.5 } }), { rotate: 90, crop: { x: 0.5, y: 0, w: 0.5, h: 0.5 } });
});

test('ratios fit inside the crop, and the crop in pixels follows the turn', () => {
  // a 4000 x 3000 photo, turned a quarter: 3000 x 4000
  const square = fitRatio(undefined, RATIOS['1:1'], 3000, 4000);
  assert.deepEqual(cropPixels({ rotate: 90, crop: square }, 4000, 3000), { left: 0, top: 500, width: 3000, height: 3000 });
  const wide = fitRatio(undefined, RATIOS['16:9'], 4000, 3000);
  const px = cropPixels({ crop: wide }, 4000, 3000);
  assert.equal(px.width, 4000);
  assert.ok(Math.abs(px.width / px.height - 16 / 9) < 0.01);
  assert.equal(fitRatio({ x: 0.1, y: 0.1, w: 0.5, h: 0.5 }, null, 10, 10).x, 0.1);
});

test('each edit is a new version of the same record, and undo steps back to the original', () => {
  const picture = { path: 'desk-uploads/a.jpg', alt: 'Sofa', version: 1 };
  const turned = applyEdit(picture, { rotate: 90 }, 1);
  assert.deepEqual([turned.edit, turned.version, turned.path, turned.alt], [{ rotate: 90 }, 2, 'desk-uploads/a.jpg', 'Sofa']);
  const cropped = applyEdit(turned, { rotate: 90, crop: { x: 0.25, y: 0, w: 0.5, h: 1 } }, 2);
  assert.equal(cropped.version, 3);
  assert.equal(applyEdit(cropped, cropped.edit), cropped); // the same edit again changes nothing
  assert.notEqual(editKey(cropped), editKey(turned));
  const back = undoEdit(cropped, 3);
  assert.deepEqual(back.edit, { rotate: 90 });
  const original = undoEdit(back, 4);
  assert.equal(original.edit, undefined);
  assert.equal(editKey(original), 'desk-uploads/a.jpg');
  assert.equal(undoEdit(original), original);
  // back to the original, kept as a step that can be undone too
  assert.equal(applyEdit(cropped, null).edit, undefined);
  assert.deepEqual(undoEdit(applyEdit(cropped, null)).edit, cropped.edit);
});

test('Send to site turns and crops the published copy, and makes it again when the edit changes', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'photo-edit-'));
  try {
    const originals = path.join(root, 'originals'), publicDir = path.join(root, 'public');
    mkdirSync(originals, { recursive: true });
    await sharp({ create: { width: 1600, height: 1000, channels: 3, background: '#887766' } }).jpeg().toFile(path.join(originals, 'aaaaaaaaaaaaaaaa-sofa.jpg'));
    const picture = { path: 'desk-uploads/aaaaaaaaaaaaaaaa-sofa.jpg', name: 'sofa.jpg', alt: 'Sofa' };
    const state = (edit) => ({ projects: { 'rrproductions/lovenest': { pictures: { pa: { ...picture, ...(edit ? { edit } : {}) } } } } });
    const plain = await makePictures(state(null), {}, originals, publicDir);
    assert.deepEqual([plain.projects['rrproductions/lovenest'].pa.width, plain.projects['rrproductions/lovenest'].pa.height], [1600, 1000]);
    const turned = await makePictures(state({ rotate: 90, crop: { x: 0, y: 0.25, w: 1, h: 0.5 } }), {}, originals, publicDir);
    // turned: 1000 x 1600; cropped to half its height: 1000 x 800
    assert.deepEqual([turned.projects['rrproductions/lovenest'].pa.width, turned.projects['rrproductions/lovenest'].pa.height], [1000, 800]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
