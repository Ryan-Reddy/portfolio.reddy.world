export const PICTURE_ID = /^p[a-z0-9]{1,60}$/;
export function projectPictureFolder(projectId) {
  if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(projectId)) throw new Error('Invalid project address');
  return 'project-uploads/' + projectId;
}
export function projectPictureUrl(projectId,id) {
  if (!PICTURE_ID.test(id)) throw new Error('Invalid picture id');
  return '/portfolio/images/' + projectPictureFolder(projectId) + '/' + id + '.webp';
}
export function appendProjectPictures(state,data,photos={}) {
  let count=0;
  for (const [projectId,record] of Object.entries(state.projects ?? {})) {
    const [portfolio,slug]=projectId.split('/');
    const post=data[portfolio]?.posts.find(p=>p.slug===slug);
    if (!post) continue;
    for (const [id,p] of Object.entries(record.pictures ?? {})) {
      if (!PICTURE_ID.test(id)) continue;
      const previous=post.media.find(m=>m.deskPicture===id);
      if(p.removed){if(previous)previous.duplicate_of=-1;if(post.featured?.deskPicture===id)delete post.featured;continue;}
      if(!photos[projectId]?.[id]) continue;
      if(previous)delete previous.duplicate_of;
      const made=photos[projectId][id], url=projectPictureUrl(projectId,id);
      const own=state.images?.[projectId+'::'+url] ?? {};
      // url stays the id's address (the desk's keys use it, and its file is kept); full and srcset are the readable files
      const seo={...(made.full?{full:made.full}:{}),...(p.caption?{caption:p.caption}:{}),title:p.title ?? ''};
      const media={type:'image',url,deskPicture:id,width:made.width,height:made.height,alt:own.description || p.alt || post.title+' — photo '+(post.media.filter(m=>m.type==='image').length+1),srcset:made.srcset,...seo};
      const found=post.media.find(m=>m.deskPicture===id);
      if (!found) {post.media.push(media);count++;}
      else {Object.assign(found,{width:made.width,height:made.height,srcset:made.srcset,...seo});if(!p.caption)delete found.caption;if(!made.full)delete found.full;}
    }
  }
  return count;
}
// What may stand between two photos and still leave them side by side: blank lines, &nbsp; and empty paragraphs
// (a cleared editor line is <p><br></p>). Any word, heading or video between them starts a new block.
const NO_TEXT = String.raw`(?:\s|&nbsp;|&#160;|<p>(?:\s|&nbsp;|&#160;|<br\s*\/?>)*<\/p>)*`;
const PHOTO = String.raw`<figure\s+data-(?:picture|media)="[a-z0-9,]+"\s*>\s*<\/figure>`;
const RUN = new RegExp(PHOTO + '(?:' + NO_TEXT + PHOTO + ')+', 'gi');

/**
 * The desk's picture markers (<figure data-picture="pabc"></figure>) as the page's picture blocks
 * (<figure data-media="3"></figure>, by the picture's index in the post's media). Photos with no text between
 * them become one block, <figure data-media="3,4,5"></figure>, which the page lays out in balanced rows of up to
 * three (src/pages/[portfolio]/[slug].astro). A run is joined only when it holds a picture added on the desk, so
 * the old WordPress posts keep their blocks as they were imported. A removed picture leaves nothing behind.
 */
export function resolveProjectPictures(content,media) {
  const indexOf=(id)=>media.findIndex(m=>m.deskPicture===id);
  const one=(figure)=>{
    const picture=/data-picture="([a-z0-9]+)"/i.exec(figure);
    if (!picture) return /data-media="([\d,]+)"/.exec(figure)?.[1].split(',') ?? [];
    const index=indexOf(picture[1]);
    return index<0 ? [] : [String(index)];
  };
  const block=(ids)=>ids.length ? '<figure data-media="'+ids.join(',')+'"></figure>' : '';
  return String(content ?? '')
    .replace(RUN,(run)=>{
      if (!/data-picture=/i.test(run)) return run;
      return block([...run.matchAll(new RegExp(PHOTO,'gi'))].flatMap(([figure])=>one(figure)));
    })
    .replace(/<figure\s+data-picture="([a-z0-9]+)"\s*>\s*<\/figure>/gi,(figure)=>block(one(figure)));
}

/** A picture block's rows: up to three a row, balanced (5 pictures: 3 + 2, 7: 3 + 2 + 2). */
export function pictureRows(ids) {
  const count=Math.ceil(ids.length/3), out=[];
  for (let r=0,start=0; r<count; r++) {
    const size=Math.ceil((ids.length-start)/(count-r));
    out.push(ids.slice(start,start+size));
    start+=size;
  }
  return out;
}
