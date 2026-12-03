// The live preview beside an article's editor (Ryan, 2026-12-03: "no styling or themes"): a real article page
// of the site in a frame, its title, summary, lead picture and text swapped for the draft's as he types. So the
// preview is the site's own article style (src/components/Article.astro, global.css), not a copy of it.
// The text goes through the same storyHtml() the site's build uses (scripts/desk-articles.mjs), so what the
// preview shows is what the page will keep: anything the site would drop is dropped here too.
import {storyHtml} from './safe-output.js';
import {videoFigure} from './article-video.js';

/** The draft's text as the article page writes it: sanitised, pictures as empty slots for the frame to fill. */
export function previewBody(html) {
  return storyHtml(html).trim()
    .replace(/<figure data-picture="([a-z0-9]+)"><\/figure>/gi, (_, id) => `<figure class="article-figure" data-preview-picture="${id}"></figure>`)
    .replace(/<figure data-video="([^"]+)"><\/figure>/g, (_, key) => videoFigure(key));
}

if (typeof window !== 'undefined') {
  let frame = null;
  let ready = false;
  let pending = null;
  function draw(view) {
    const doc = frame?.contentDocument;
    if (!doc?.querySelector('.story')) return false;
    const head = doc.querySelector('.case-head');
    if (head) {
      const eyebrow = head.querySelector('.eyebrow');
      if (eyebrow) eyebrow.textContent = view.eyebrow;
      const h1 = head.querySelector('h1');
      if (h1) h1.textContent = view.title || 'The article\'s title';
      for (const dek of head.querySelectorAll('.dek')) dek.remove();
      if (view.summary) { const dek = doc.createElement('p'); dek.className = 'dek'; dek.textContent = view.summary; head.append(dek); }
    }
    for (const node of doc.querySelectorAll('.case-hero, .intro, .breadcrumb, .doors')) node.remove();
    if (view.lead) {
      const figure = doc.createElement('figure');
      figure.className = 'case-hero';
      figure.append(doc.adoptNode(view.lead));
      doc.querySelector('.case-head')?.after(figure);
    }
    const story = doc.querySelector('.story');
    const template = doc.createElement('template');
    template.innerHTML = previewBody(view.html);
    for (const slot of template.content.querySelectorAll('[data-preview-picture]')) {
      const img = view.picture(slot.dataset.previewPicture);
      if (img) slot.append(doc.adoptNode(img)); else slot.remove();
    }
    story.replaceChildren(template.content);
    const page = doc.querySelector('article');
    page?.setAttribute('data-page-layout', view.layout || 'cover');
    page?.setAttribute('data-has-banner', String(Boolean(view.lead)));
    return true;
  }
  window.deskPreview = {
    // the frame to draw in, and the address of a published article page to borrow the look from
    attach(element, href) {
      frame = element;
      ready = false;
      frame.addEventListener('load', () => {
        ready = true;
        const doc = frame.contentDocument;
        // a click in the preview never leaves it
        doc?.addEventListener('click', (event) => { if (event.target.closest?.('a, button')) event.preventDefault(); }, true);
        // nobody edits the preview itself: the owner's edit bar the site shows on its pages stays out
        const style = doc?.createElement('style');
        if (style) { style.textContent = '#desk-edit-bar{display:none!important}'; doc.head.append(style); }
        if (pending) draw(pending);
      });
      frame.src = href;
    },
    update(view) { pending = view; if (ready) draw(view); },
  };
  document.dispatchEvent(new Event('desk-preview-ready'));
}
