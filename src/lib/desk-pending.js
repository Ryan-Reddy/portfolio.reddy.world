// What the desk holds that the site doesn't have yet (Ryan, 2026-12-03: "i am worried i will forget saving and
// publishing etc.. rather automise it as much as possible"). Pure functions: the desk (src/lib/desk-sync.js) and
// the tests use them.
//
// "Sent" is the version Publish changes last sent (the account's newest backup, desk-cloud.js versions()[0]).
// Compared entry by entry with what the desk has now, it names what is still waiting. Marking a project reviewed
// is desk bookkeeping, not a change to the site, so it doesn't count.
const KINDS = ['projects', 'images', 'articles', 'wall', 'library'];
const BOOKKEEPING = new Set(['at', 'doneAt', 'reviewed', 'reopenedAt']);
// one entry's content in a stable form: keys sorted all the way down, bookkeeping left out
function stable(value, top = true) {
  if (Array.isArray(value)) return value.map((v) => stable(v, false));
  if (!value || typeof value !== 'object') return value ?? null;
  return Object.fromEntries(Object.keys(value).filter((key) => !(top && BOOKKEEPING.has(key))).sort()
    .map((key) => [key, stable(value[key], false)]).filter(([, v]) => v !== null && v !== '' && !(Array.isArray(v) && !v.length)));
}
const same = (a, b) => JSON.stringify(stable(a ?? {})) === JSON.stringify(stable(b ?? {}));

/** The entries that differ between the desk now and the version last sent: [{kind, key}]. */
export function pendingEntries(now, sent) {
  const out = [];
  for (const kind of KINDS) {
    const a = now?.[kind] ?? {}, b = sent?.[kind] ?? {};
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      // an article draft never reaches the site, so it isn't waiting for a publish
      if (kind === 'articles' && (a[key]?.status ?? 'draft') !== 'ready' && (b[key]?.status ?? 'draft') !== 'ready') continue;
      if (!same(a[key], b[key])) out.push({kind, key});
    }
  }
  return out;
}

/**
 * The same, as the things Ryan knows by name: one per project or article (a picture's or wall tile's change
 * belongs to its project or article), the photo library as one. `names` maps a project id or article id to
 * its title; `wallKey(projectId)` gives a project's wall key.
 */
export function pendingItems(entries, {projects = [], articles = {}, wallKey = () => ''} = {}) {
  const byWall = new Map(projects.map((p) => [wallKey(p.id), p.id]));
  const items = new Map();
  const add = (id, type, title) => { if (!items.has(`${type}:${id}`)) items.set(`${type}:${id}`, {id, type, title}); };
  const project = (id) => add(id, 'project', projects.find((p) => p.id === id)?.title ?? id);
  const article = (id) => add(id, 'article', String(articles[id]?.title ?? '').trim() || 'Untitled article');
  for (const {kind, key} of entries) {
    if (kind === 'projects') project(key);
    else if (kind === 'images') project(key.split('::')[0]);
    else if (kind === 'articles') article(key);
    else if (kind === 'wall') { if (byWall.has(key)) project(byWall.get(key)); else if (key.startsWith('a-')) article(key.slice(2)); else add('wall', 'wall', 'The wall'); }
    else add('library', 'library', 'Photo library');
  }
  return [...items.values()];
}

/** When an automatic publish should go: `delay` after the last change, and never while nothing waits. */
export function autoPublishAt({pending, lastChange, delay = 10 * 60 * 1000, enabled = true}) {
  return enabled && pending > 0 && lastChange ? lastChange + delay : null;
}

/**
 * The newest "Your desk changes" PR, from GitHub's API (this repo is public), as one line for the desk.
 * `comments` are that PR's comments: an auto-publish comment (.github/scripts/auto-publish-desk.mjs) says why
 * it was not published. `checks` are the check runs of its newest version.
 */
export function lastPublish(prs = [], comments = [], checks = []) {
  const pr = prs.filter((p) => p.title === 'Your desk changes' && String(p.head?.ref ?? '').startsWith('desk/'))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
  if (!pr) return null;
  if (pr.merged_at) return {state: 'live', at: Date.parse(pr.merged_at), url: pr.html_url};
  if (pr.state === 'closed') return {state: 'closed', at: Date.parse(pr.closed_at), url: pr.html_url};
  const blocked = [...comments].reverse().find((c) => String(c.body).includes(`desk-auto-publish:${pr.head?.sha}`));
  if (blocked) return {state: 'blocked', at: Date.parse(blocked.created_at), url: pr.html_url,
    why: String(blocked.body).split('\n').slice(1).join(' ').replace(/^These desk changes were not published automatically, because\s*/, '').replace(/\s*The site stays as it is[\s\S]*$/, '').replace(/\s+/g, ' ').trim()};
  // a site check that failed (a test, the build): Koupe's title test stopped a publish this way on 2026-12-03
  const failed = checks.filter((c) => c.status === 'completed' && ['failure', 'timed_out', 'cancelled'].includes(c.conclusion));
  if (failed.length) return {state: 'blocked', at: Date.parse(pr.updated_at), url: pr.html_url,
    why: `the site checks failed (${failed.map((c) => c.name).join(', ')}): open it to see which`};
  return {state: 'checking', at: Date.parse(pr.updated_at), url: pr.html_url};
}
