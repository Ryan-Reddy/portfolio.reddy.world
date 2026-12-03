import test from 'node:test';
import assert from 'node:assert/strict';
import {allDeskItems,findDeskItems,deskCategories} from '../src/lib/desk-items.js';
const data={projects:[{id:'rmaekers/sign',title:'Old title',content:'<figure data-media="0"></figure>',keywords:['signage'],portfolio:'RMaekers'}],
  wallArticles:[{id:'live',desk:'a1',title:'Published title',kind:'Story',href:'/portfolio/stories/live/'},{id:'manual',title:'Magazine clipping',text:'Amsterdam interview',tags:['press'],href:'/portfolio/writing/manual/'}],kinds:{story:{label:'Story'}}};
test('one overview includes every draft and published article without duplicating its saved copy',()=>{
  const state={projects:{'rmaekers/sign':{title:'New shop sign'}},articles:{a1:{title:'Revised story',status:'ready'},a2:{title:'Natto',summary:'Fermentation',content:'<p>Soybeans</p>',status:'draft'},a3:{title:'',content:''},a4:{title:'Deleted draft',deleted:true}}};
  const items=allDeskItems(data,state);
  assert.equal(items.length,5);
  assert.equal(items.filter(i=>i.id==='a1').length,1);
  assert.ok(items.some(i=>i.title==='New shop sign'));
  assert.ok(items.some(i=>i.title==='Untitled article'));
  assert.ok(!items.some(i=>i.title==='Deleted draft'));
  assert.deepEqual(findDeskItems(items,{type:'article',status:'draft',query:'soybeans'}).map(i=>i.id),['a2']);
  assert.deepEqual(findDeskItems(items,{query:'AMSTERDAM press'}).map(i=>i.id),['manual']);
  assert.deepEqual(findDeskItems(items,{type:'project',status:'no-text'}).map(i=>i.id),['rmaekers/sign']);
});
test('published pieces remain findable when no private saved copy exists',()=>{
  const items=allDeskItems(data,{articles:{a1:{deleted:true}}});
  const published=findDeskItems(items,{type:'article',status:'published'});
  assert.equal(published.length,2);
  assert.equal(published.find(i=>i.id==='a1').href,'/portfolio/stories/live/');
  assert.equal(published.find(i=>i.id==='a1').editable,false);
  assert.equal(findDeskItems(items,{query:'nothing matches'}).length,0);
});
test('a renamed project is found by its old name, address, category and picture words',()=>{
  const projects=[{id:'rmaekers/coupe-calorievrije-ijscobar',title:'NEEDS WRk (images no work yet) ---- KOUPE CALORIE NEUTRALE IJSBAR',portfolio:'RMaekers',
    wordpress:{categories:['SIGNING'],tags:['amsterdam']},images:[{alt:'White Koupe lettering',keywords:['lightbox']}],content:'<p>Our sign</p>'},
    {id:'rrproductions/chair',title:'Chair',portfolio:'RRproductions',images:[],content:''}];
  const items=allDeskItems({projects,kinds:{story:{label:'Story'},interview:{label:'Interview'}}},{articles:{s1:{title:'Natto',kind:'story',content:'<p>x</p>'},i1:{title:'Fenne',kind:'interview',pictures:{p1:{alt:'Fenne'}}}}});
  for (const q of ['koupe','ijsbar','coupe','signing','lightbox']) assert.deepEqual(findDeskItems(items,{query:q}).map(i=>i.id),['rmaekers/coupe-calorievrije-ijscobar'],q);
  assert.deepEqual(findDeskItems(items,{category:'Signing'}).map(i=>i.id),['rmaekers/coupe-calorievrije-ijscobar']);
  assert.deepEqual(findDeskItems(items,{category:'RRproductions'}).map(i=>i.id),['rrproductions/chair']);
  assert.deepEqual(findDeskItems(items,{kind:'interview'}).map(i=>i.id),['i1']);
  assert.deepEqual(findDeskItems(items,{kind:'archive-project',pictures:'none'}).map(i=>i.id),['rrproductions/chair']);
  assert.deepEqual(findDeskItems(items,{type:'article',pictures:'none'}).map(i=>i.id),['s1']);
  assert.deepEqual(deskCategories(items),['RMaekers','RRproductions','Signing']);
  const mixed=allDeskItems({projects:[{id:'a/x',title:'X',portfolio:'RMaekers',wordpress:{categories:['FURNITURE','Geen categorie']},images:[{}]},{id:'a/y',title:'Y',portfolio:'RMaekers',wordpress:{categories:['furniture']},images:[{}]}]},{});
  assert.deepEqual(deskCategories(mixed),['Furniture','RMaekers']);
  assert.equal(findDeskItems(mixed,{category:'Furniture'}).length,2);
});
test('each project says whether it is reviewed, has changes not on the site yet, or is off the wall',()=>{
  const projects=[{id:'rmaekers/peak',title:'PEAK MYSTIQUE 18-11',summary:'A lightbox',content:'<p>Text</p><figure data-media="0"></figure>',keywords:['lightbox'],images:[{}],done:true},
    {id:'rmaekers/koupe',title:'Koupe',summary:'',content:'<p>Sign</p>',keywords:[],images:[{}]}];
  const state={projects:{'rmaekers/peak':{title:'Peak Mystique 18-11',summary:'A lightbox',content:'<p>Text</p>\n<figure data-media="0"></figure>',tags:'lightbox'},
    'rmaekers/koupe':{title:'Koupe',content:'<p>Sign</p>',reviewed:false}},wall:{'p-koupe':{hidden:true}}};
  const items=allDeskItems({projects},state);
  const peak=items.find(i=>i.id==='rmaekers/peak'),koupe=items.find(i=>i.id==='rmaekers/koupe');
  assert.equal(peak.title,'Peak Mystique 18-11');
  assert.equal(peak.changed,true);
  assert.equal(koupe.changed,false,'same words and markers count as unchanged');
  assert.equal(koupe.hidden,true);
  assert.deepEqual(findDeskItems(items,{status:'changed'}).map(i=>i.id),['rmaekers/peak']);
  assert.deepEqual(findDeskItems(items,{status:'hidden'}).map(i=>i.id),['rmaekers/koupe']);
  assert.deepEqual(findDeskItems(items,{status:'todo'}).map(i=>i.id),['rmaekers/koupe']);
  assert.deepEqual(findDeskItems(items,{query:'peak mystique'}).map(i=>i.id),['rmaekers/peak']);
});
