// One photo library across the desk (Ryan, 2026-12-03: "one shared photo library that projects point to").
// A photo is one original in the account, known by its content hash. Projects and articles point to it from
// their own picture records (path + hash); using it on another page adds a pointer, never a new upload.
// The library keeps what belongs to the photo itself, wherever it is used: groups and keywords
// (state.library[hash], stamped and merged like the desk's other entries).

const live = (pictures = {}) => Object.entries(pictures).filter(([, picture]) => picture && !picture.removed && picture.path);
const words = (text) => String(text ?? '').toLowerCase();
// a list without blanks and repeats (in any letter case), the first spelling kept
const clean = (list) => {
  const seen = new Map();
  for (const value of (list ?? []).map((v) => String(v ?? '').trim()).filter(Boolean)) if (!seen.has(value.toLowerCase())) seen.set(value.toLowerCase(), value);
  return [...seen.values()];
};

/** The library key of a picture: its content hash, else (not read yet) its path */
export const libraryKey = (picture, hashes = {}) => picture.hash ?? hashes[picture.path] ?? 'path:' + picture.path;

/**
 * Every photo on the desk, once: [{key, picture, uses: [{kind, id, pid, title, placed}]}], newest first.
 * `titles` names projects and articles; `hashes` (path → hash) covers photos stored before hashes were kept.
 */
export function libraryItems(state, {titles = {}, hashes = {}, projectTexts = {}} = {}) {
  const items = new Map();
  const add = (kind, id, record, text) => {
    for (const [pid, picture] of live(record?.pictures)) {
      const key = libraryKey(picture, hashes);
      if (!items.has(key)) items.set(key, {key, picture, pid, uses: []});
      const item = items.get(key);
      const placed = String(text ?? '').includes(`data-picture="${pid}"`) || record.hero === pid || String(record.hero ?? '').endsWith(`/${pid}.webp`);
      item.uses.push({kind, id, pid, title: titles[`${kind}:${id}`] ?? id, placed});
      // the first uploaded is the photo's own record (its description, name)
      if (pid < item.pid) Object.assign(item, {picture, pid});
    }
  };
  for (const [id, record] of Object.entries(state.projects ?? {})) add('project', id, record, record.content ?? projectTexts[id]);
  for (const [id, record] of Object.entries(state.articles ?? {})) if (!record?.deleted) add('article', id, record, record.content);
  return [...items.values()].sort((a, b) => (a.pid < b.pid ? 1 : -1));
}

/** A photo's groups and keywords */
export const libraryEntry = (state, key) => state.library?.[key] ?? {};

/** All group names in use, A–Z */
export function libraryGroups(state) {
  return clean(Object.values(state.library ?? {}).flatMap((entry) => entry?.groups ?? [])).sort((a, b) => a.localeCompare(b));
}

/** The state with a photo's groups or keywords set (a list; duplicates and blanks dropped) */
export function setLibraryField(state, key, field, list) {
  const entry = {...state.library?.[key], [field]: clean(list)};
  if (!entry[field].length) delete entry[field];
  return {...state, library: {...state.library, [key]: entry}};
}

/**
 * The photos matching a search: words in its name, description, caption, title, keywords, groups and the
 * pages it is on (all words must match); `group` keeps one group; `unplaced` only photos on no page's text
 * or lead; `undescribed` only photos without a description.
 */
export function searchLibrary(items, state, {query = '', group = '', unplaced = false, undescribed = false, describe = () => ''} = {}) {
  const terms = words(query).split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    const entry = libraryEntry(state, item.key);
    const alt = item.picture.alt || describe(item);
    if (group && !(entry.groups ?? []).some((g) => g.toLowerCase() === group.toLowerCase())) return false;
    if (unplaced && item.uses.some((use) => use.placed)) return false;
    if (undescribed && String(alt ?? '').trim()) return false;
    const haystack = words([item.picture.name, alt, item.picture.caption, item.picture.title, item.picture.seoName, ...(entry.keywords ?? []), ...(entry.groups ?? []), ...item.uses.map((use) => use.title)].join(' '));
    return terms.every((term) => haystack.includes(term));
  });
}

/** A library photo added to a page's pictures: a pointer to the same original (no upload), with its words */
export function reusePicture(pictures = {}, id, source) {
  const same = live(pictures).find(([, picture]) => (source.hash && picture.hash === source.hash) || picture.path === source.path);
  if (same) return {id: same[0], added: false, pictures};
  const {path, name, hash, phash, alt, caption, title, seoName, edit} = source;
  const copy = Object.fromEntries(Object.entries({path, name, hash, phash, alt: alt ?? '', caption, title, seoName, edit}).filter(([, v]) => v !== undefined));
  return {id, added: true, pictures: {...pictures, [id]: {...copy, version: 1}}};
}

/** The photo with this hash anywhere on the desk (to reuse its original instead of uploading again), or null */
export function libraryPhoto(state, hash) {
  if (!hash) return null;
  for (const kind of ['projects', 'articles']) for (const record of Object.values(state[kind] ?? {})) {
    if (record?.deleted) continue;
    const found = live(record?.pictures).find(([, picture]) => picture.hash === hash);
    if (found) return found[1];
  }
  return null;
}
