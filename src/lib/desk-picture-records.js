// One photo, one record (Ryan, 2026-12-03: "ensure object in memory is also singleton so it doesnt double but
// just updates with versioning"). The desk reads each photo's bytes before it uploads: a photo already on the
// project or article (the same SHA-256) is not uploaded again; its record is updated and its version goes up.
// Photos stored twice before this existed (Lovenest: 23 photos uploaded three times) are found the same way,
// and "Remove extra copies" keeps one of each: the extra copies are marked removed (kept in the account, as the
// desk's Remove does), and the text, lead picture and descriptions point to the copy that stays.
import {projectPictureUrl} from './project-pictures.js';

/** A photo's content hash (SHA-256, hex): the same bytes give the same hash, whatever the file is called */
export async function pictureHash(blob) {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

const live = (pictures = {}) => Object.entries(pictures).filter(([, picture]) => picture && !picture.removed);

/** The id of the live picture with this hash, or null */
export function findPicture(pictures, hash) {
  if (!hash) return null;
  return live(pictures).find(([, picture]) => picture.hash === hash)?.[0] ?? null;
}

/**
 * An uploaded photo into `pictures`: a new record under `id`, or, when the same photo is already there,
 * that record updated (its name, a version one higher). Returns the pictures, the record's id and whether it is new.
 */
export function putPicture(pictures = {}, id, {path, name, hash}, now = Date.now()) {
  const same = findPicture(pictures, hash);
  if (same) {
    const old = pictures[same];
    return {id: same, added: false, pictures: {...pictures, [same]: {...old, name: name ?? old.name, version: (old.version ?? 1) + 1, updated: now}}};
  }
  return {id, added: true, pictures: {...pictures, [id]: {path, name, alt: '', ...(hash ? {hash} : {}), version: 1}}};
}

/**
 * Photos stored more than once: {extra id: id kept}. `hashes` gives a hash for pictures stored without one.
 * Kept: the copy the text shows, else one with a description (its alt, or `described(id)`: the desk's own
 * description of it), else the first uploaded (ids start with the time).
 */
export function duplicateCopies(pictures = {}, hashes = {}, content = '', described = () => false) {
  const placed = new Set([...String(content ?? '').matchAll(/data-picture="([a-z0-9]+)"/gi)].map((match) => match[1]));
  const groups = new Map();
  for (const [id, picture] of live(pictures)) {
    const hash = picture.hash ?? hashes[id];
    if (!hash) continue;
    if (!groups.has(hash)) groups.set(hash, []);
    groups.get(hash).push(id);
  }
  const rank = (id) => (placed.has(id) ? 0 : 2) + (String(pictures[id].alt ?? '').trim() || described(id) ? 0 : 1);
  const keepOf = {};
  for (const ids of groups.values()) {
    if (ids.length < 2) continue;
    ids.sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1));
    for (const id of ids.slice(1)) keepOf[id] = ids[0];
  }
  return keepOf;
}

/**
 * The desk state with a project's extra copies removed (`keepOf` from duplicateCopies). Every copy kept
 * gets its hash, so later uploads of it update it. A photo the text would then show twice keeps its first place.
 * `baseContent` is the text the desk shows when the project has none of its own (the site's): when it places a
 * copy being removed, the rewritten text is saved on the project.
 * The descriptions, tags and credits (state.images) move field by field: what the kept copy has, also an emptied
 * field, stays; what only a removed copy has moves over.
 */
export function removeCopies(state, projectId, keepOf, hashes = {}, baseContent) {
  const record = state.projects?.[projectId];
  if (!record || !Object.keys(keepOf).length) return state;
  const pictures = {...record.pictures};
  const images = {...state.images};
  const keyOf = (id) => projectId + '::' + projectPictureUrl(projectId, id);
  for (const [id, keep] of Object.entries(keepOf)) {
    const kept = pictures[keep], extra = pictures[id];
    pictures[keep] = {...kept, hash: kept.hash ?? hashes[keep] ?? extra.hash ?? hashes[id], alt: String(kept.alt ?? '').trim() ? kept.alt : (extra.alt ?? kept.alt ?? '')};
    pictures[id] = {...extra, removed: true, copyOf: keep};
    const from = images[keyOf(id)];
    if (from) {
      const to = {...images[keyOf(keep)]};
      for (const [field, value] of Object.entries(from)) if (!(field in to)) to[field] = value;
      images[keyOf(keep)] = to;
    }
  }
  const merged = new Set([...Object.keys(keepOf), ...Object.values(keepOf)]);
  const seen = new Set();
  const text = record.content ?? baseContent;
  const content = text == null ? text : String(text).replace(/<figure\s+data-picture="([a-z0-9]+)"\s*>\s*<\/figure>/gi, (figure, id) => {
    const to = keepOf[id] ?? id;
    if (merged.has(to) && seen.has(to)) return '';
    seen.add(to);
    return `<figure data-picture="${to}"></figure>`;
  });
  const urlOf = Object.fromEntries(Object.entries(keepOf).map(([id, keep]) => [projectPictureUrl(projectId, id), projectPictureUrl(projectId, keep)]));
  const next = {...record, pictures, ...(record.content != null || (text != null && content !== String(text)) ? {content} : {})};
  if (urlOf[record.hero]) next.hero = urlOf[record.hero];
  return {...state, images, projects: {...state.projects, [projectId]: next}};
}
