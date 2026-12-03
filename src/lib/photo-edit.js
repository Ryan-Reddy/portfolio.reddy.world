// Crop and rotate on the desk (Ryan, 2026-12-03: "cropping is a simple good one we need"). The original in the
// account is never changed: a picture record keeps {edit: {rotate, crop}}, the edits before it (for undo) and a
// version one higher per change. Send to site makes the web copies from the original with the edit applied
// (scripts/desk-pictures.mjs); the desk shows the same edit drawn on a canvas.
//
// rotate: 0, 90, 180 or 270 degrees clockwise, after the camera's own turn (EXIF).
// crop: {x, y, w, h} as fractions of the rotated photo, so it holds at any size.

export const RATIOS = {free: null, '1:1': 1, '4:3': 4 / 3, '3:2': 3 / 2, '16:9': 16 / 9};
const FULL = {x: 0, y: 0, w: 1, h: 1};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** A clean edit, or null when it changes nothing (no turn, the whole photo) */
export function normalizeEdit(edit) {
  if (!edit) return null;
  const rotate = ((Math.round(Number(edit.rotate) / 90) * 90) % 360 + 360) % 360 || 0;
  let crop = edit.crop ? {...edit.crop} : FULL;
  const x = clamp(Number(crop.x) || 0, 0, 0.98), y = clamp(Number(crop.y) || 0, 0, 0.98);
  crop = {x, y, w: clamp(Number(crop.w) || 1, 0.02, 1 - x), h: clamp(Number(crop.h) || 1, 0.02, 1 - y)};
  const round = (v) => Math.round(v * 10000) / 10000;
  crop = {x: round(crop.x), y: round(crop.y), w: round(crop.w), h: round(crop.h)};
  const whole = crop.x === 0 && crop.y === 0 && crop.w === 1 && crop.h === 1;
  if (!rotate && whole) return null;
  return {rotate, ...(whole ? {} : {crop})};
}

/** The photo's size once turned */
export const rotatedSize = (width, height, rotate = 0) => (rotate % 180 ? {width: height, height: width} : {width, height});

/** The crop in pixels of the turned photo: {left, top, width, height}, whole pixels inside it */
export function cropPixels(edit, width, height) {
  const size = rotatedSize(width, height, edit?.rotate ?? 0);
  const crop = edit?.crop ?? FULL;
  const left = clamp(Math.round(crop.x * size.width), 0, size.width - 1);
  const top = clamp(Math.round(crop.y * size.height), 0, size.height - 1);
  return {left, top, width: clamp(Math.round(crop.w * size.width), 1, size.width - left), height: clamp(Math.round(crop.h * size.height), 1, size.height - top)};
}

/** The largest crop of this ratio (width / height) inside `crop`, centred on it; the turned photo is width x height */
export function fitRatio(crop = FULL, ratio, width, height) {
  if (!ratio) return crop;
  const pw = crop.w * width, ph = crop.h * height;
  const w = Math.min(pw, ph * ratio), h = w / ratio;
  const cx = (crop.x + crop.w / 2) * width, cy = (crop.y + crop.h / 2) * height;
  return {x: (cx - w / 2) / width, y: (cy - h / 2) / height, w: w / width, h: h / height};
}

/** A record with this edit (null: back to the original); the edit before it is kept for undo */
export function applyEdit(picture, edit, now = Date.now()) {
  const next = normalizeEdit(edit);
  if (JSON.stringify(next) === JSON.stringify(picture.edit ?? null)) return picture;
  const {edit: before, ...rest} = picture;
  return {...rest, ...(next ? {edit: next} : {}), edits: [...(picture.edits ?? []), before ?? null].slice(-20), version: (picture.version ?? 1) + 1, updated: now};
}

/** The record with its last edit undone (the one before it back), or as it is when there is nothing to undo */
export function undoEdit(picture, now = Date.now()) {
  if (!picture.edits?.length) return picture;
  const edits = picture.edits.slice(0, -1);
  const previous = picture.edits.at(-1);
  const {edit, ...rest} = picture;
  return {...rest, ...(previous ? {edit: previous} : {}), edits, version: (picture.version ?? 1) + 1, updated: now};
}

/** What a picture's web copies are made from: its original and its edit */
export const editKey = (picture) => (picture?.path ?? '') + (picture?.edit ? '#' + JSON.stringify(picture.edit) : '');
