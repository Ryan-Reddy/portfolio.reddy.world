// Brings the keywords and descriptions Ryan wrote on the image desk
// (reddy.world/private/portfolio/, saved in his account; or an export of it)
// into the archive data, so the pages, the sitemap and JSON-LD carry them.
//
//   node scripts/import-image-keywords.mjs reddy-world-image-metadata.json [--dry-run]
//   npm run keywords:import -- reddy-world-image-metadata.json
//
// Per picture (matched on its project and its url):
// - description: Ryan's description, when he wrote one, becomes the picture's
//   `description` and its `alt` text.
// - keywords: the project's shared keywords plus the picture's own become `keywords`
//   (the page's ImageObject in JSON-LD). With no description, an alt text that is empty or
//   that no person wrote (a file name, or this importer's own) becomes the title, the
//   picture's place on the page and up to three keywords ("Merchandise, photo 3 — brand
//   activation, fun, shop"). A keyword that is a web address ("://") is left out, and listed.
// Per project: its shared keywords become the post's `keywords` (the page's JSON-LD),
// and the lead picture Ryan chose (`hero`, a picture url) becomes the post's `featured`
// picture: it heads the page and the card, and the reddy.world wall takes it from rss.xml.
// Credits: the photographer Ryan typed for a picture (`credit: { name, url }`), or else the
// one he typed for its whole project, becomes the picture's `credit` (its caption reads
// "Photo: <name>", and the page's ImageObject gets the photographer as its creator). The
// site goes in only when it is an http(s) address; a credit without a name is ignored.
//
// Only words from the export are written; nothing is made up. An empty field in the
// export never clears what the data already has. Running it twice changes nothing.
// Only projects Ryan marked done on the desk (projects[id].reviewed === true) are imported;
// the others are left alone: the export carries WordPress's own captions and the desk's
// guesses for those, not his words. A caption that is a file name (37737598_881…_o,
// IMG_6773, a UUID) or WordPress's "Enter a caption" never becomes alt text.
//
// The desk itself (the copy in Ryan's account, which .github/workflows/desk-to-site.yml
// fetches when he presses "Send to site") is read too, by applyDesk below:
//   node scripts/import-image-keywords.mjs desk.json [--dry-run]
// It holds only what he changed, so every project is read, done or not, and his value
// replaces the archive's; it also carries the short summary and the post's text.
import { fixedTitle } from '../src/lib/title-fixes.js';
import { readFileSync, writeFileSync, readdirSync, existsSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isFileNameCaption, isMachineAlt, fallbackAlt } from '../src/lib/alt-text.js';
import { httpUrl, storyHtml } from '../src/lib/safe-output.js';
import { segments, blankText } from '../src/lib/content.js';
import { curatedPost, isPublicArchivePost } from '../src/lib/archive-curation.js';
import { articleFiles, deskIdOf } from './desk-articles.mjs';
import { wallSettings } from '../src/lib/desk-wall.js';
import {craftOf, publicationDay} from '../src/lib/piece-fields.js';
import {appendProjectPictures} from '../src/lib/project-pictures.js';
import {pageLayout,bannerVideo,bannerFocus} from '../src/lib/page-layout.js';

export { isFileNameCaption };

const KEYS = ['rmaekers', 'rrproductions', 'vaguelyvulgar'];
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
// one of each word, ignoring case; the first spelling wins
const list = (xs) => {
  const seen = new Map();
  for (const x of (xs ?? []).map(clean).filter(Boolean)) if (!seen.has(x.toLowerCase())) seen.set(x.toLowerCase(), x);
  return [...seen.values()];
};
// the words of a tags field; web addresses are not keywords, they go to `dropped`
const tagsOf = (value, dropped = []) => list(Array.isArray(value) ? value : String(value ?? '').split(','))
  .filter((tag) => !tag.includes('://') || (dropped.includes(tag) || dropped.push(tag), false));
// the pictures a page shows, in order (src/lib/portfolios.js photos())
const shownOf = (post) => post.media.filter((m) => m.type === 'image' && m.duplicate_of === undefined);
// a photographer's credit from the export: the name as typed, the site only when it parses as http(s)
export const creditOf = (value) => {
  const name = clean(value?.name);
  if (!name) return undefined;
  const url = httpUrl(clean(value.url));
  return url ? { name, url } : { name };
};

/**
 * Applies a desk export to the archive data, in place.
 * @param {object} exported the parsed export (version 4: { projects, images })
 * @param {Record<string, object>} data the parsed src/data/<key>.json files, by key
 * @returns {{ pictures: number, projects: number, heroes: number, credits: number, skipped: number, unmatched: string[], dropped: string[], alts: {key: string, before: string, after: string}[] }}
 */
export function applyKeywords(exported, data) {
  if (!exported || typeof exported.images !== 'object') throw new Error('not an image desk export: no "images"');
  if (exported.version !== 4) throw new Error(`export version ${exported.version}; this importer reads version 4`);
  const report = { pictures: 0, projects: 0, heroes: 0, credits: 0, skipped: 0, unmatched: [], dropped: [], alts: [] };
  const postFor = (projectId) => {
    const [key, slug] = String(projectId).split('/');
    return data[key]?.posts.find((post) => post.slug === slug);
  };

  const done = Object.entries(exported.projects ?? {}).filter(([, project]) => project?.reviewed === true);
  for (const [projectId, project] of done) {
    const post = postFor(projectId);
    if (post && project?.hero) setLead(post, project.hero, projectId, report);
    const keywords = tagsOf(project?.tags, report.dropped);
    if (!post || !keywords.length) continue;
    const merged = tagsOf([...(post.keywords ?? []), ...keywords], report.dropped);
    if (JSON.stringify(merged) !== JSON.stringify(post.keywords ?? [])) report.projects++;
    post.keywords = merged;
  }

  const opened = new Set(done.map(([projectId]) => projectId));
  for (const [key, entry] of Object.entries(exported.images)) {
    const projectId = entry.projectId ?? key.split('::')[0];
    const url = entry.url ?? key.split('::')[1];
    if (!opened.has(projectId)) { report.skipped++; continue; }
    const post = postFor(projectId);
    const records = post ? [post.featured, ...post.media].filter((m) => m?.url === url) : [];
    if (!records.length) { report.unmatched.push(key); continue; }
    const description = isFileNameCaption(entry.description, url) ? '' : clean(entry.description);
    const keywords = tagsOf(entry.keywords?.length ? entry.keywords : [...(entry.projectKeywords ?? []), ...(entry.imageKeywords ?? [])], report.dropped);
    const shown = shownOf(post);
    const position = (shown.findIndex((m) => m.url === url) + 1) || (post.media.filter((m) => m.type === 'image').findIndex((m) => m.url === url) + 1) || 1;
    // the picture's own photographer, else the one for the whole project
    const credit = creditOf(entry.credit) ?? creditOf(exported.projects?.[projectId]?.credit);
    let changed = false;
    let credited = false;
    for (const media of records) {
      const before = JSON.stringify(media);
      if (description) {
        media.description = description;
        media.alt = description;
      } else if (clean(media.alt) ? isMachineAlt(media.alt, url, post.title) : keywords.length) {
        // (an empty alt with no keywords is left empty: the page says "Title, photo 3" itself)
        // the title, where the picture sits, and three of his words: alt text describes, it is not a keyword list
        media.alt = fallbackAlt(post.title, position, keywords);
      }
      if (keywords.length) media.keywords = tagsOf([...(media.keywords ?? []), ...keywords], report.dropped);
      const was = JSON.parse(before).alt ?? '';
      if (media.alt !== was && !report.alts.some((a) => a.key === key && a.after === media.alt)) report.alts.push({ key, before: was, after: media.alt });
      changed ||= JSON.stringify(media) !== before;
      // a credit alone counts as "credited", not as an updated picture
      if (credit && JSON.stringify(media.credit) !== JSON.stringify(credit)) {
        media.credit = credit;
        credited = true;
      }
    }
    if (changed) report.pictures++;
    if (credited) report.credits++;
  }
  return report;
}

// the lead picture Ryan chose becomes the post's `featured` picture (a copy of the media record)
function setLead(post, hero, projectId, report) {
  if (post.featured?.url === hero) return;
  const lead = post.media.find((m) => m.url === hero);
  if (!lead) return report.unmatched.push(`${projectId}::${hero} (lead picture)`);
  const { id, url, alt, caption, width, height, wp_url, credit } = lead;
  post.featured = Object.fromEntries(Object.entries({ id, url, alt, caption, width, height, wp_url, credit }).filter(([, v]) => v !== undefined));
  report.heroes++;
}

const filled = (value) => (typeof value === 'string' ? value.trim() !== '' : value !== undefined && value !== null);
const sameText = (a, b) => String(a ?? '').replace(/\s+/g, ' ').replace(/>\s+</g, '><').trim() === String(b ?? '').replace(/\s+/g, ' ').replace(/>\s+</g, '><').trim();

/**
 * The text Send to site writes for a post from the desk's text, or null when the site keeps the one it has.
 * The desk keeps every piece of the text Ryan didn't change as it stands in the site's text (src/lib/content.js
 * segments), so such a piece stays as it is: its classes, its link targets, its own markup. Every other piece is
 * cleaned to the tags the pages allow (storyHtml). A text with no words and no pictures (a cleared editor) or one
 * that only differs in spacing from the site's is not written.
 */
export function deskText(content, siteText) {
  const site = new Set(segments(siteText));
  const text = segments(content).map((piece) => (site.has(piece) ? piece : storyHtml(piece).trim())).filter(Boolean).join('\n\n');
  return blankText(text) || sameText(text, siteText) ? null : text;
}

/**
 * Applies the desk itself to the archive data, in place: the state the desk keeps in Ryan's account
 * ({ projects: {id: {tags, hero, credit, summary, content, reviewed}}, images: {key: {description, tags, credit}} }).
 * The desk opens on the archive's own values and writes a record only once Ryan changes one, so every
 * project is read, done or not, and a value he gave replaces the archive's (a keyword he removed goes).
 * A blank value means "not changed" (the desk writes blanks by merely showing a project) and changes nothing.
 * The post's text (deskText: what Ryan changed cleaned to the tags the pages allow, the rest as the site has it) is
 * kept as `edited_content`, which src/lib/archive-curation.js shows as it stands. Running it twice changes nothing.
 * @returns {{ pictures: number, projects: number, heroes: number, credits: number, summaries: number, texts: number, unmatched: string[], dropped: string[], alts: {key: string, before: string, after: string}[] }}
 */
export function applyDesk(state, data) {
  if (!state || typeof state.projects !== 'object' || typeof state.images !== 'object') throw new Error('not an image desk: no "projects" and "images"');
  const report = { pictures: 0, projects: 0, heroes: 0, credits: 0, summaries: 0, texts: 0, unmatched: [], dropped: [], alts: [] };
  const postFor = (projectId) => {
    const [key, slug] = String(projectId).split('/');
    return data[key]?.posts.find((post) => post.slug === slug);
  };
  // a field Ryan emptied on purpose is named in the record's `cleared` (the desk's rule)
  const isCleared = (record, field) => Array.isArray(record?.cleared) && record.cleared.includes(field);
  // the records per project; a picture saved by an early desk under its url alone belongs to every public
  // project that shows that picture, as on the desk (never to a hidden post that happens to hold it too)
  const work = new Map(Object.entries(state.projects).map(([id, record]) => [id, { record: record ?? {}, images: new Map() }]));
  const addImage = (projectId, url, record) => {
    if (!work.has(projectId)) work.set(projectId, { record: {}, images: new Map() });
    work.get(projectId).images.set(url, record ?? {});
  };
  for (const [key, record] of Object.entries(state.images)) {
    if (key.includes('::')) { const [projectId, url] = key.split('::'); addImage(projectId, url, record); continue; }
    const owners = KEYS.flatMap((k) => data[k].posts.filter((post) => isPublicArchivePost(k, post) && post.media.some((m) => m.url === key)).map((post) => `${k}/${post.slug}`));
    if (!owners.length) { report.unmatched.push(key); continue; }
    // a record under the full key wins over the early url-only one
    for (const projectId of owners) if (!state.images[`${projectId}::${key}`]) addImage(projectId, key, record);
  }

  for (const [projectId, { record, images }] of work) {
    const post = postFor(projectId);
    if (!post) { if (!Object.values(record).every((v) => !filled(v) || v === false)) report.unmatched.push(projectId); continue; }
    const portfolio = projectId.split('/')[0];
    const before = JSON.stringify(post);
    // a title the desk still holds in old CAPS becomes its fixed one (src/lib/title-fixes.js)
    if (filled(record.title)) post.edited_title = clean(fixedTitle(projectId, record.title));
    if (Object.hasOwn(record,'pageLayout')) post.pageLayout=pageLayout(record.pageLayout);
    if (Object.hasOwn(record,'bannerVideo')) post.bannerVideo=bannerVideo(record.bannerVideo);
    if (Object.hasOwn(record,'bannerFocus')) post.bannerFocus=bannerFocus(record.bannerFocus);
    if (Object.hasOwn(record, 'craft')) {
      if (craftOf(record.craft)) post.craft = record.craft;
      else if (record.craft === '') delete post.craft;
    }
    const published = publicationDay(record.published);
    if (published) {post.published = `${published}T00:00:00Z`; post.date = `${published} 00:00:00`;}
    const archiveWords = post.keywords ?? [];
    const projectWords = isCleared(record, 'tags') ? [] : filled(record.tags) ? tagsOf(record.tags, report.dropped) : null;
    if (projectWords) post.keywords = projectWords;
    if (isCleared(record, 'summary')) {
      if (post.summary !== undefined) { delete post.summary; report.summaries++; }
    } else if (filled(record.summary)) {
      const summary = clean(record.summary);
      if (summary !== post.summary) { post.summary = summary; report.summaries++; }
    }
    if (isCleared(record,'content')) post.edited_content='';
    else if (filled(record.content)) {
      const text = deskText(record.content, curatedPost(portfolio, post).content);
      if (text) { post.edited_content = text; report.texts++; }
    }
    if (isCleared(record,'hero')) delete post.featured;
    else if (filled(record.hero)) setLead(post, record.hero, projectId, report);
    if (JSON.stringify(post) !== before) report.projects++;

    const sharedWords = post.keywords ?? [];
    const shown = shownOf(post);
    const urls = [...new Set(post.media.filter((m) => m.type === 'image').map((m) => m.url))];
    for (const url of images.keys()) if (!urls.includes(url)) report.unmatched.push(`${projectId}::${url}`);
    for (const url of urls) {
      const own = images.get(url) ?? {};
      // the picture as the post keeps it (not its featured copy, which carries no words of its own)
      const base = post.media.find((m) => m.url === url && m.type === 'image');
      const credit = creditOf(own.credit) ?? creditOf(record.credit);
      const ownWords = isCleared(own, 'tags') ? [] : filled(own.tags) ? tagsOf(own.tags, report.dropped) : null;
      // a description that is only what the post already says (an early desk saved the WordPress caption
      // just by showing the picture) is not Ryan's word and changes nothing
      const already = [base.description, base.caption, base.alt].map(clean).filter(Boolean);
      const typed = filled(own.description) && !isFileNameCaption(own.description, url) ? clean(own.description) : '';
      const description = typed && !already.includes(typed) ? typed : '';
      const clearDescription = isCleared(own, 'description') && Boolean(clean(base.description));
      if (!projectWords && !ownWords && !description && !clearDescription && !credit) continue;
      const records = [post.featured, ...post.media].filter((m) => m?.url === url);
      const position = (shown.findIndex((m) => m.url === url) + 1) || (urls.indexOf(url) + 1);
      // the picture's own words: Ryan's, else the ones it had beyond the project's (old) keywords
      const mine = ownWords ?? (base.keywords ?? []).filter((word) => !archiveWords.some((shared) => shared.toLowerCase() === word.toLowerCase()));
      const keywords = tagsOf([...sharedWords, ...mine], report.dropped);
      let changed = false;
      let credited = false;
      for (const media of records) {
        const was = JSON.stringify(media);
        if (projectWords || ownWords) {
          if (keywords.length) media.keywords = keywords;
          else delete media.keywords;
        }
        if (description) {
          media.description = description;
          media.alt = description;
        } else if (clearDescription) {
          delete media.description;
          media.alt = fallbackAlt(post.title, position, keywords);
        } else if (clean(media.alt) ? isMachineAlt(media.alt, url, post.title) : keywords.length) {
          media.alt = fallbackAlt(post.title, position, keywords);
        }
        const altBefore = JSON.parse(was).alt ?? '';
        if (media.alt !== altBefore && !report.alts.some((a) => a.key === `${projectId}::${url}` && a.after === media.alt)) report.alts.push({ key: `${projectId}::${url}`, before: altBefore, after: media.alt });
        changed ||= JSON.stringify(media) !== was;
        if (credit && JSON.stringify(media.credit) !== JSON.stringify(credit)) {
          media.credit = credit;
          credited = true;
        }
      }
      if (changed) report.pictures++;
      if (credited) report.credits++;
    }
  }
  return report;
}

// Command line: read the export (or the desk itself), apply it to src/data/*.json and say what changed
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const file = args.find((arg, i) => !arg.startsWith('--') && args[i - 1] !== '--pictures');
  const flag = args.includes('--dry-run') ? '--dry-run' : undefined;
  // the web copies of the articles' pictures (scripts/desk-pictures.mjs), when Send to site made them
  const picturesFile = args[args.indexOf('--pictures') + 1];
  const photos = args.includes('--pictures') && picturesFile ? JSON.parse(readFileSync(picturesFile, 'utf-8')) : {};
  if (!file) {
    console.error('usage: node scripts/import-image-keywords.mjs <reddy-world-image-metadata.json | desk.json> [--dry-run]');
    process.exit(2);
  }
  const path = (key) => new URL(`../src/data/${key}.json`, import.meta.url);
  const data = Object.fromEntries(KEYS.map((key) => [key, JSON.parse(readFileSync(path(key), 'utf-8'))]));
  const input = JSON.parse(readFileSync(file, 'utf-8'));
  const fromDesk = input.version === undefined;
  if (input.wall) {
    const wallFile = new URL('../src/data/wall.json', import.meta.url);
    const previous = existsSync(wallFile) ? JSON.parse(readFileSync(wallFile, 'utf8')) : {};
    const next = wallSettings({...previous, ...input.wall});
    const changed = Object.keys(next).filter(key => JSON.stringify(next[key]) !== JSON.stringify(previous[key])).length;
    if (flag !== '--dry-run') writeFileSync(wallFile, `${JSON.stringify(next, null, 2)}\n`);
    console.log(`wall: ${changed} tile placements updated${flag === '--dry-run' ? ' (dry run, nothing written)' : ''}`);
  }
  if (fromDesk) appendProjectPictures(input,data,photos.projects);
  const report = fromDesk ? applyDesk(input, data) : applyKeywords(input, data);
  if (flag !== '--dry-run') for (const key of KEYS) writeFileSync(path(key), `${JSON.stringify(data[key], null, 2)}\n`);
  // the desk's published articles as files of the articles collection (scripts/desk-articles.mjs)
  if (fromDesk) {
    const ARTICLES = new URL('../src/content/articles/', import.meta.url);
    const SOFTWARE = new URL('../src/content/software/', import.meta.url);
    const existing = existsSync(ARTICLES) ? Object.fromEntries(readdirSync(ARTICLES).filter((f) => f.endsWith('.md')).map((f) => {
      const text = readFileSync(new URL(f, ARTICLES), 'utf-8').replace(/\r\n/g, '\n');
      return [f.replace(/\.md$/, ''), { text, desk: deskIdOf(text) }];
    })) : {};
    const software = readdirSync(SOFTWARE).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, ''));
    const { write, remove, waiting } = articleFiles(input, existing, { software, photos });
    if (flag !== '--dry-run') {
      for (const { slug, text } of write) writeFileSync(new URL(`${slug}.md`, ARTICLES), text);
      for (const slug of remove) unlinkSync(new URL(`${slug}.md`, ARTICLES));
    }
    console.log(`articles: ${write.length} written${write.length ? ` (${write.map((w) => w.slug).join(', ')})` : ''}, ${remove.length} taken off the site${remove.length ? ` (${remove.join(', ')})` : ''}`);
    for (const { title, missing } of waiting) console.log(`  "${title}" is ready on the desk but needs ${missing.join(', ')}: not sent`);
  }
  if (fromDesk) console.log(`import-image-keywords (the desk): ${report.projects} projects (${report.summaries} summaries, ${report.texts} texts), ${report.pictures} pictures and ${report.heroes} lead pictures updated, ${report.credits} pictures credited${flag === '--dry-run' ? ' (dry run, nothing written)' : ''}`);
  else console.log(`import-image-keywords: ${report.pictures} pictures, ${report.projects} projects and ${report.heroes} lead pictures updated, ${report.credits} pictures credited; ${report.skipped} pictures of projects not marked done on the desk left alone${flag === '--dry-run' ? ' (dry run, nothing written)' : ''}`);
  for (const { key, before, after } of report.alts) console.log(`alt ${key}
  before: ${before}
  after:  ${after}`);
  if (report.dropped.length) console.log(`${report.dropped.length} keywords left out, they are web addresses: ${report.dropped.join(' | ')}`);
  // from the desk, a picture or project that left the archive is listed and the rest still goes through
  // (desk-to-site.yml shows the list in its pull request); an export with one stops, as before
  if (report.unmatched.length && fromDesk) console.log(`${report.unmatched.length} records on the desk are not in the archive (renamed or hidden since), left out:\n${report.unmatched.join('\n')}`);
  else if (report.unmatched.length) {
    console.error(`${report.unmatched.length} pictures in the export are not in the archive data (renamed or hidden since the export):\n${report.unmatched.join('\n')}`);
    process.exit(1);
  }
}
