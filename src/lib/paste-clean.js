// Text pasted into the article editor from Word or Google Docs (Ryan, 2026-12-03: "cant edit formatting").
// Tiptap already reads bold and italic from Docs' styled spans and drops Docs' <b id="docs-internal-guid…">
// wrapper; what it can't read is fixed here before it parses: Word's lists (paragraphs with mso-list and a typed
// "·" or "1." in front), Office's own tags and conditional comments, and headings the site has no level for
// (h1 becomes h2, h5 and h6 become h4: the levels storyHtml() keeps, src/lib/safe-output.js).
const WORD_LIST = /mso-list\s*:\s*l\d+\s+level(\d)/i;
const ORDERED_MARK = /^\s*(\d+|[a-z]|[ivxlc]+)[.)]\s*$/i;

/** Pasted HTML, tidied for the editor. `doc` is the document to parse in (the page's, or jsdom's in tests). */
export function cleanPastedHtml(html, doc = globalThis.document) {
  const source = String(html ?? '')
    .replace(/<!--\[if[\s\S]*?<!\[endif\]-->/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\/?(o|w|v|m):[^>]*>/gi, '')
    .replace(/<(style|xml|title)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(meta|link)\b[^>]*>/gi, '');
  const template = doc.createElement('template');
  template.innerHTML = source;
  const root = template.content;
  for (const [from, to] of [['h1', 'h2'], ['h5', 'h4'], ['h6', 'h4']]) {
    for (const node of root.querySelectorAll(from)) rename(node, to, doc);
  }
  // Word's title style is a heading on the page
  for (const node of root.querySelectorAll('p.MsoTitle')) rename(node, 'h2', doc);
  for (const node of root.querySelectorAll('p.MsoSubtitle')) rename(node, 'h3', doc);
  wordLists(root, doc);
  return template.innerHTML;
}

function rename(node, tag, doc) {
  const next = doc.createElement(tag);
  next.append(...node.childNodes);
  node.replaceWith(next);
  return next;
}

// Word writes a list as paragraphs: <p class=MsoListParagraphCxSpFirst style='mso-list:l0 level1 lfo1'>
// <span style='mso-list:Ignore'>·<span> </span></span>Text</p>. Runs of them become one <ul> or <ol>.
function wordLists(root, doc) {
  const isItem = (node) => node?.nodeType === 1 && node.tagName === 'P'
    && (WORD_LIST.test(node.getAttribute('style') ?? '') || /^MsoListParagraph/i.test(node.className ?? ''));
  const blank = (node) => node?.nodeType === 3 && !node.textContent.trim();
  for (const first of [...root.querySelectorAll('p')]) {
    if (!root.contains(first)) continue;
    if (!isItem(first) || isItem(previousElement(first, blank))) continue;
    const items = [];
    for (let at = first; isItem(at); at = nextElement(at, blank)) items.push(at);
    const marker = items[0].querySelector('[style*="mso-list"]');
    const ordered = ORDERED_MARK.test(marker?.textContent?.replace(/ /g, ' ') ?? '');
    const list = doc.createElement(ordered ? 'ol' : 'ul');
    first.before(list);
    for (const item of items) {
      for (const mark of item.querySelectorAll('[style*="mso-list"]')) if (/ignore/i.test(mark.getAttribute('style'))) mark.remove();
      const li = doc.createElement('li');
      li.append(...item.childNodes);
      // a typed bullet Word left as text ("· ", "o ", "§ ")
      const lead = li.firstChild;
      if (lead?.nodeType === 3) lead.textContent = lead.textContent.replace(/^[\s ]*[·•o§▪-][\s ]+/, '');
      list.append(li);
      item.remove();
    }
  }
}
function nextElement(node, skip) { let at = node.nextSibling; while (at && skip(at)) at = at.nextSibling; return at; }
function previousElement(node, skip) { let at = node.previousSibling; while (at && skip(at)) at = at.previousSibling; return at; }
