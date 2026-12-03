// The craft the wall on reddy.world files an archive project under, so a project page can link to
// that craft alone (https://reddy.world/?craft=signs). A copy of reddy.world's own rule:
// branchOfProject in src/data/branches.ts, PROJECT_TYPES in src/data/projectTypes.ts and the series
// crafts in src/data/series.ts. When those change, change this too.
import { craftOf } from './piece-fields.js';

// projectTypes.ts: the types the rule asks about, by the archive's categories, a title or a slug
const TYPES = {
  festivals: { tags: ['festivals'], titles: /festival/i, slugs: ['lentekabinet-2016', 'solstice-2014', 'georgies-wundergarten', 'ballenbak', 'the-return-of-the-church'] },
  clubs: { tags: ['clubs'] },
  signs: { tags: ['signing'] },
  rentals: { tags: ['rentals'] },
  furniture: { tags: ['furniture'], titles: /\bchair\b/i },
  artists: { tags: ['collaborating artists'] },
};
// series.ts: series whose parts the archive files under different crafts
const SERIES = {
  'designing-a-chair': 'furniture', 'designing-a-chair-part-2': 'furniture', 'chair-part-iii-final': 'furniture',
  'giant-swings': 'furniture', 'giant-15-person-swings': 'furniture',
};
const LIGHT = /\blight|lamp|licht|lantern|neon/i;

const inType = (id, { slug, title, tags }) => {
  const type = TYPES[id];
  return tags.some((t) => type.tags.includes(String(t).trim().toLowerCase()))
    || Boolean(type.titles?.test(title)) || Boolean(type.slugs?.includes(slug));
};

/** The wall's craft id for an archive post of a portfolio (its id: rmaekers, rrproductions, vaguelyvulgar) */
export function wallCraft(portfolio, post) {
  const set = craftOf(post.craft) ?? SERIES[post.slug];
  if (set) return set;
  // the wall reads the feed's categories: the post's own, then its keywords (src/pages/rss.xml.js)
  const p = { slug: post.slug, title: post.title, tags: [...(post.categories ?? []), ...(post.keywords ?? [])] };
  if (inType('signs', p) || LIGHT.test(p.title)) return 'signs';
  if (inType('furniture', p)) return 'furniture';
  if (portfolio === 'vaguelyvulgar') return 'performance';
  if (portfolio === 'rmaekers' || ['festivals', 'clubs', 'rentals', 'artists'].some((id) => inType(id, p))) return 'decor';
  return 'art';
}
