// Photos added on the desk with no text between them become one picture block, laid out in balanced rows
// (src/lib/project-pictures.js); text between them splits them into separate blocks.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveProjectPictures,pictureRows} from '../src/lib/project-pictures.js';

const media=[{type:'image',url:'old.jpg'},...['pa','pb','pc','pd','pe'].map(id=>({type:'image',url:id+'.webp',deskPicture:id}))];
const pic=(id)=>`<figure data-picture="${id}"></figure>`;

test('photos with no text between them become one block',()=>{
  assert.equal(resolveProjectPictures([pic('pa'),pic('pb'),pic('pc')].join('\n\n'),media),'<figure data-media="1,2,3"></figure>');
  // blank lines, &nbsp; and empty paragraphs are no text
  assert.equal(resolveProjectPictures(pic('pa')+'\n\n<p><br></p>\n\n&nbsp;\n\n<p></p>'+pic('pb'),media),'<figure data-media="1,2"></figure>');
  // a picture already on the page next to a desk photo joins its block
  assert.equal(resolveProjectPictures('<figure data-media="0"></figure>\n\n'+pic('pa'),media),'<figure data-media="0,1"></figure>');
  // a removed picture leaves nothing, and its neighbours still join
  assert.equal(resolveProjectPictures(pic('pa')+'\n\n'+pic('gone')+'\n\n'+pic('pb'),media),'<figure data-media="1,2"></figure>');
});

test('text between photos splits them into separate blocks',()=>{
  const content=[pic('pa'),pic('pb'),'<p>How it was made.</p>',pic('pc'),'<h2>Detail</h2>',pic('pd'),pic('pe')].join('\n\n');
  assert.equal(resolveProjectPictures(content,media),['<figure data-media="1,2"></figure>','<p>How it was made.</p>','<figure data-media="3"></figure>','<h2>Detail</h2>','<figure data-media="4,5"></figure>'].join('\n\n'));
  // a video between photos is not a photo either
  assert.equal(resolveProjectPictures(pic('pa')+'\n\n<figure data-video="yt"></figure>\n\n'+pic('pb'),media),'<figure data-media="1"></figure>\n\n<figure data-video="yt"></figure>\n\n<figure data-media="2"></figure>');
});

test('old WordPress blocks with no desk photo stay as they were imported',()=>{
  const content='<figure data-media="0"></figure>\n\n<figure data-media="1,2"></figure>';
  assert.equal(resolveProjectPictures(content,media),content);
});

test('5 photos become one block of 3 + 2',()=>{
  const block=resolveProjectPictures(['pa','pb','pc','pd','pe'].map(pic).join('\n\n'),media);
  assert.equal(block,'<figure data-media="1,2,3,4,5"></figure>');
  const ids=/data-media="([\d,]+)"/.exec(block)[1].split(',').map(Number);
  assert.deepEqual(pictureRows(ids),[[1,2,3],[4,5]]);
  assert.deepEqual(pictureRows([1,2,3,4,5,6,7]).map(r=>r.length),[3,2,2]);
  assert.deepEqual(pictureRows([1]).map(r=>r.length),[1]);
  // 23 photos in one run: 8 rows of 3 or 2
  assert.deepEqual(pictureRows([...Array(23).keys()]).map(r=>r.length),[3,3,3,3,3,3,3,2]);
});
