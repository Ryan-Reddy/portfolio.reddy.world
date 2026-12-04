// The WordPress exports are a source archive, not a promise that every old
// page belongs in Ryan's public portfolio. Keep the records intact, but only
// publish work that is ready to represent him.
//
// A hidden post keeps its data and pictures in the repo. Its old URL gets a
// no-index page that hands visitors to the wall ([...retired].astro), and it is
// left out of the sitemap, rss.xml, llms.txt and the wall.
const HIDDEN = {
  rrproductions: new Set([
    '1631', // unfinished mosquito proposal
    '1609', // unfinished giant-sofa proposal
    '1556', // moon-clock work in progress
    '631',  // unfinished graduation proposal
    '196', '394', '90', '88', '72', '62', '48', '46', '30', '1',
    // "SELECTED WORK" (79), "Materialenmix + integraal 9" (227) and "Georgies Wundergarten" (421) are back:
    // hidden from 2026-10-25 (PR #44) for having no words; Ryan gave them text on 2026-12-03 ("sure").
  ]),
  rmaekers: new Set([
    '2070', // "PROJECTS" at /portfolio-3/: an empty WordPress page, no pictures and no text (2026-10-26)
    // Leftover WordPress pages of the old ReddyMaekers site, never work (2026-12-03, Ryan: "yes start on the
    // blockers and fixes"). Their old addresses go to the page that does the job now (LEFT_FOR, below).
    '29',   // "Drop us a mail" at /contact-us/: a raw [contact-form] shortcode and the old reddymaekers.com addresses
    '446',  // "Clients" at /clients-rm/: the old ReddyMaekers about page, written as "we"
  ]),
  // Vaguely Vulgar is a modelling portfolio. The old performance, film and
  // business/about pages remain in the source archive but are not its public work.
  vaguelyvulgar: new Set(['72', '61', '1',
    '10', // "Sizes": the measurements now sit on the photographs' page (Ryan, 2026-10-25: "that can become one page right?")
  ]),
};

// Hidden posts whose words moved onto another post: their old address jumps there, not to the wall
export const MOVED = {
  vaguelyvulgar: { '10': 'photo-cv' },
};

// Hidden pages whose job a reddy.world page does now: their old address jumps there, not to the wall
export const LEFT_FOR = {
  rmaekers: { '29': 'https://reddy.world/contact', '446': 'https://reddy.world/friends' },
};

// Profiles of other artists that ReddyMaekers posted in March and April 2013 (Ryan, 2026-12-04: "move the
// 2013 artist profiles to friends"). They are not Ryan's work: their pages stay at the same addresses,
// marked as friends and "as of 2013", and the feed gives them the category FRIENDS_CATEGORY, which the
// wall on reddy.world leaves out (its /friends page lists them instead). One more profile is one more id.
export const FRIENDS = {
  rmaekers: new Set([
    '874', // Ewa Kielska
    '800', // Jelte Reinders
    '868', // Meghan Sile Catherina
    '939', // Ode to Heleen Blanken
    '855', // Doorgedraaid
  ]),
};
export const FRIENDS_CATEGORY = 'Friends';
export const isFriendsPost = (portfolio, post) => Boolean(FRIENDS[portfolio]?.has(String(post.id)));

// Posts whose text is in Dutch, though the page around it is English: their text is marked lang="nl"
// and the page says "In Dutch" (reddy.world#114: Dutch posts get Dutch pages first)
const DUTCH = {
  rmaekers: new Set(['855', '1140']), // Doorgedraaid, Carlito's
  rrproductions: new Set(['1719', '1430', '397']), // Water filtering, Orientatiefase Meesterstuk, the cabinet
};

/** The language of a post's text: 'nl' for the Dutch posts above, else 'en' */
export const textLang = (portfolio, post) => (DUTCH[portfolio]?.has(String(post.id)) ? 'nl' : 'en');

// A working note left in a title ("NEEDS WRk (images no work yet~~~~~)") must never reach a page:
// scripts/archive-curation.test.mjs and scripts/check-archive.mjs fail the build on one
export const WORKING_NOTE = /NEEDS|TODO|WRk|~~~/;

// Sources that are kept in the repo but never shown: not Ryan's work (Ryan, 2026-10-24:
// "lets drop maup de kleermaeker, thats not me so not my work"). No pages, no tab, no
// brand; old addresses go to https://reddy.world/.
export const KEPT_NOT_SHOWN = ['maup'];

export function isPublicArchivePost(portfolio, post) {
  if (KEPT_NOT_SHOWN.includes(portfolio)) return false;
  return !HIDDEN[portfolio]?.has(String(post.id));
}

export function publicArchivePosts(portfolio, posts) {
  return posts.filter((post) => isPublicArchivePost(portfolio, post));
}

// Overrides for pages whose WordPress text was missing or unclear: data and Ryan's own
// words only, never text about the page or the work (its history, what the page is).
// Rule: "No meta copy on public pages" (Ryan, 2026-10-25).
const COPY = {
  rrproductions: {
    // The One and the NEPCO internship link each other (Ryan, 2026-10-25: "worked on via NEPCO"):
    // links on his own words only, no new sentence
    '566': {
      swap: [['worked with Nepco on the costumes', 'worked with <a href="/portfolio/rrproductions/internship-at-studio-nepco/">Nepco</a> on the costumes']],
    },
    '662': {
      swap: [['<a href="https://youtu.be/7w6ySPAXsDA" target="_blank">previous post</a>', '<a href="/portfolio/rrproductions/sander-kleinenberg-felix-leiter-the-one-official-music-video/">previous post</a>']],
    },
    // its text: "De opdracht was dus, om een kastje te creeeren met bewegend en/of sluitend deel."
    '397': { title: 'A cabinet with a moving part (school project, second year)' },
    // decision 2 in PR #44 (Ryan, 2026-10-25, option a): the materialenmix PDF carries his former
    // full name, so its link and the sentence that introduces it are dropped
    '218': {
      cut: [
        '<p style="text-align:center;">Here is a link to my material research, including bending bamboo, and soft robotics.</p>\n',
        '<p style="text-align:center;"><a href="https://ryanvanlil.wordpress.com/wp-content/uploads/2015/10/17-6-materialenmix-2.pdf" target="_blank">materialenmix onderzoek</a></p>\n',
      ],
    },
  },
  rmaekers: {
    // Ryan, 2026-10-25: "it was a own brand activation joke for reddymaekers and my first testshop live,
    // actually on reddymaekers.com/shop link to that bomber"
    '2012': {
      intro: '<p>An own brand activation joke for ReddyMaekers, and my first test shop live: <a href="https://reddymaekers.com/shop/">reddymaekers.com/shop</a></p>',
      swap: [['First up, ReddyMaekers Bomber Jackets!', 'First up, <a href="https://reddymaekers.com/shop/">ReddyMaekers Bomber Jackets</a>!']],
    },
    // Ryan, 2026-10-25: "Meghan Sile Catherina", not her surname; the address
    // /rmaekers/meghan-sile-catherina/ and its redirects stay as they are
    // Ryan, 2026-12-04: her site's and her Tumblr's addresses carry the surname #154 removed everywhere
    // else, so both links go ("remove the tumblr link too"); the rest of her profile stays
    '868': {
      title: 'Meghan Sile Catherina',
      cut: ['<p style="text-align:center;">Site:\u00a0<a href="http://www.meghanvanlil.com/" target="_blank">meghanvanlil.com</a></p>\n',
        '<p style="text-align:center;">TUMBLR: <a href="http://meghanvanlil.tumblr.com/" target="_blank">TUMBLR</a></p>'],
    },
  },
  vaguelyvulgar: {
    // one page: the photographs and the measurements (Ryan, 2026-10-25). The weight was
    // measured in October 2026; the rest is from his 2016 site, "pretty much right" still.
    // No words about the page or its history (Ryan, 2026-10-25: "this meta crap on the site
    // has to stop !!"): only the pictures and the measurements as plain data.
    '13': {
      excerpt: 'Height 1.81 m, bust 86.5 cm, waist 70 cm, hips 86 cm, weight 69 kg, long blonde hair, blue eyes.',
      // a comp card: the lead picture with the measurements beside it, the rest in a grid
      layout: 'comp-card',
      // the film page's videos, embedded here (Ryan, 2026-10-25: "lets embed the videos for now")
      films: 61,
      // age-restricted on YouTube, so it does not play embedded: its still links to YouTube instead
      filmsLinkOnly: ['7w6ySPAXsDA'],
      // the measurements are current: no year beside them (page date, descriptions)
      undated: true,
      measurements: [
        ['Height', '1.81 m'],
        ['Bust', '86.5 cm'],
        ['Waist', '70 cm'],
        ['Hips', '86 cm'],
        ['Weight', '69 kg'],
        ['Hair', 'Long, blonde'],
        ['Eyes', 'Blue'],
      ],
    },
  },
};

/** The post as the site shows it: the archive record with any reviewed words above */
export function curatedPost(portfolio, post) {
  const copy = COPY[portfolio]?.[String(post.id)];
  // the text Ryan edited on the image desk is the page's text as it stands: he edited it after the
  // intro, cuts and swaps below, so they are not made again (scripts/import-image-keywords.mjs)
  if (post.edited_content) {
    const { intro, cut, swap, content, ...fields } = copy ?? {};
    return { ...post, ...fields, content: post.edited_content };
  }
  if (!copy) return post;
  const { intro, cut = [], swap = [], ...fields } = copy;
  let content = fields.content ?? post.content;
  for (const text of cut) {
    // a cut that no longer matches would quietly put the words back on the page
    if (!content.includes(text)) throw new Error(`archive-curation: ${portfolio}/${post.id}: text to cut not found: ${text.slice(0, 120)}`);
    content = content.replace(text, '');
  }
  for (const [from, to] of swap) {
    if (!content.includes(from)) throw new Error(`archive-curation: ${portfolio} ${post.id} no longer has "${from.slice(0, 60)}"`);
    content = content.replace(from, to);
  }
  return { ...post, ...fields, content: intro ? `${intro}\n\n${content}` : content };
}
