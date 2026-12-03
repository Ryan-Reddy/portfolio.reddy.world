// One searchable index of published work and private article drafts.
const plain = value => String(value ?? '').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const searchText = values => values.flat(2).map(plain).join(' ').toLocaleLowerCase();
const list = value => Array.isArray(value) ? value : String(value ?? '').split(',').map(word => word.trim()).filter(Boolean);
// the words in an address ("coupe-calorievrije-ijscobar"), so an old name finds its project too
const slugWords = id => String(id ?? '').split('/').pop().replace(/[-_]+/g,' ');
// a project's brand and its old WordPress categories, one spelling each ("furniture" and "FURNITURE" are one),
// without WordPress's "no category"
const NO_CATEGORY = /^(geen categorie|uncategori[sz]ed)$/i;
const tidyCategory = (name) => { const text = plain(name); const word = text === text.toUpperCase() && text.length > 3 ? text.charAt(0) + text.slice(1).toLowerCase() : text; return word.charAt(0).toUpperCase() + word.slice(1); };
const categoriesOf = (names) => [...new Map(names.map(tidyCategory).filter(name => name && !NO_CATEGORY.test(name)).map(name => [name.toLowerCase(), name])).values()];
// what "Kind" filters on: an article's kind (story, interview…), or "project" for an archive project
export const PROJECT_KIND = 'archive-project';
// the wall's key for a project (the desk's setPiece and the wall organiser use the same)
export const wallKey = (projectId) => `p-${String(projectId).split('/').slice(1).join('/')}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const same = (a, b) => plain(a) === plain(b);
// a desk edit the site does not have yet: a title, summary, text or keywords Ryan saved that differ from the published
// data (Publish changes puts them live, and the data then matches again)
export function projectChanged(project, record = {}) {
  if (record.title !== undefined && !same(record.title, project.title)) return true;
  if (record.summary !== undefined && !same(record.summary, project.summary)) return true;
  // the words and the places of pictures, not the markup around them (the desk and the import write it slightly differently)
  const text = html => plain(html) + '|' + [...String(html ?? '').matchAll(/data-(?:media|picture|video)="([^"]+)"/g)].map(m => m[1]).join(',');
  if (record.content !== undefined && text(record.content) !== text(project.content)) return true;
  const words = value => list(value).map(word => plain(word).toLowerCase()).sort().join(',');
  return record.tags !== undefined && words(record.tags) !== words(project.keywords ?? []);
}
export function allDeskItems(data, state) {
  const wall = {...(data.wall ?? {}), ...(state.wall ?? {})};
  const projects = (data.projects ?? []).map((project,index) => {
    const record = state.projects?.[project.id] ?? {};
    const content = record.content ?? project.content ?? '';
    const title = plain(record.title ?? project.title) || 'Untitled project';
    // the page has already added the desk's own uploads to project.images and taken removed ones out
    const pictures = (project.images ?? []).length;
    return {type:'project',id:project.id,index,title,href:project.href,editable:true,kind:PROJECT_KIND,
      categories:categoriesOf([project.portfolio,...(project.wordpress?.categories ?? [])]),
      status:(record.reviewed ?? project.done) ? 'reviewed' : 'todo',hasText:Boolean(plain(content)),hasPictures:pictures>0,
      changed:projectChanged(project, record),hidden:wall[wallKey(project.id)]?.hidden === true,
      detail:project.portfolio ?? '',
      search:searchText([title,project.title,slugWords(project.id),record.summary ?? project.summary,content,record.tags ?? project.keywords,project.portfolio,
        project.wordpress?.categories ?? [],project.wordpress?.tags ?? [],project.kinds ?? [],(project.images ?? []).map(i => [i.alt,i.keywords ?? []])])};
  });
  const published = data.wallArticles ?? [];
  const articles = Object.entries(state.articles ?? {}).filter(([,a])=>a && !a.deleted).map(([id,article]) => {
    const live = published.find(p=>p.desk===id);
    const title = plain(article.title) || 'Untitled article';
    const kind = article.kind ?? 'story';
    return {type:'article',id,title,editable:true,href:live?.href,kind,categories:[],
      status:article.status==='ready' ? (live ? 'published' : 'ready') : 'draft',hasText:Boolean(plain(article.content)),
      hasPictures:Object.values(article.pictures ?? {}).some(p => p && !p.removed) || /<figure\b/i.test(String(article.content ?? '')),
      detail:data.kinds?.[kind]?.label ?? 'Article',at:article.at ?? article.created ?? 0,
      search:searchText([title,article.summary,article.content,list(article.tags),list(article.keywords),kind,data.kinds?.[kind]?.label])};
  });
  for (const live of published) {
    // A private draft of a published piece is the one editable entry, not a second row.
    if (live.desk && state.articles?.[live.desk] && !state.articles[live.desk].deleted) continue;
    articles.push({type:'article',id:live.desk ?? live.id,title:plain(live.title)||'Untitled article',href:live.href,kind:live.kindId ?? '',categories:[],
      editable:false,status:'published',hasText:live.hasText !== false,hasPictures:live.hasPictures !== false,detail:live.kind ?? 'Article',at:live.at ?? 0,
      search:searchText([live.title,live.summary,live.text,live.kind,live.tags])});
  }
  return [...articles.sort((a,b)=>b.at-a.at||a.title.localeCompare(b.title)),...projects];
}
// every category the projects use, A to Z, for the Category filter
export const deskCategories = items => [...new Map(items.flatMap(item => item.categories ?? []).map(name => [name.toLowerCase(), name])).values()].sort((a,b)=>a.localeCompare(b));
export function findDeskItems(items,{query='',type='all',status='all',kind='all',category='all',pictures='all'}={}) {
  const words = plain(query).toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return items.filter(item => (type==='all'||item.type===type)
    && (status==='all'||(status==='no-text'?!item.hasText:status==='changed'?item.changed:status==='hidden'?item.hidden:item.status===status))
    && (kind==='all'||item.kind===kind)
    && (category==='all'||(item.categories ?? []).some(name => name.toLowerCase()===category.toLowerCase()))
    && (pictures==='all'||(pictures==='none'?!item.hasPictures:item.hasPictures))
    && words.every(word=>item.search.includes(word)));
}
