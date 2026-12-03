// Readable file names for published photos (Ryan, 2026-12-03: SEO names for old photos too, old addresses kept).
// A photo uploaded on the desk is published as <readable-name>.webp (and its sizes), named from its file name
// field on the desk, else what it shows, else its own file name. The copies under its id (p….webp) are written
// too, byte for byte the same (git keeps one copy), so every address already out there keeps working.

const MAX = 60;

/** A file-name slug: lower case a–z, 0–9 and hyphens, at most 60 characters, cut at a word */
export function slugify(text) {
  let slug = String(text ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/['’‘`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (slug.length > MAX) slug = slug.slice(0, MAX).replace(/-[^-]*$/, '') || slug.slice(0, MAX);
  return slug;
}

const stem = (name) => String(name ?? '').replace(/\.[a-z0-9]+$/i, '');
// camera names say nothing: IMG_1234, DSC01234, PXL_2024…, 20240102_101010
const CAMERA = /^(img|dsc|dscn|dcim|pxl|mvimg|photo|image|screenshot)?[-_ ]?\d[\d_ -]*$/i;

/** The name a photo is published under (without .webp), or '' when nothing readable is known */
export function readableName(picture, description = '') {
  for (const source of [picture?.seoName, description, picture?.alt, picture?.title, stem(picture?.name)]) {
    const text = String(source ?? '').trim();
    if (!text || CAMERA.test(stem(text))) continue;
    const slug = slugify(text);
    if (slug) return slug;
  }
  return '';
}

/** Names that are unique in one folder: the second "sofa" becomes "sofa-2"; never an id-shaped name */
export function uniqueNames(wanted) {
  const taken = new Set(), out = {};
  for (const [id, name] of Object.entries(wanted)) {
    if (!name) continue;
    let base = /^p[a-z0-9]{1,60}$/.test(name) ? name + '-photo' : name, next = base;
    for (let n = 2; taken.has(next); n++) next = `${base}-${n}`;
    taken.add(next);
    out[id] = next;
  }
  return out;
}
