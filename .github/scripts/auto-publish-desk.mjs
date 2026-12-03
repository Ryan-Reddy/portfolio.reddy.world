import {AUTOMATIC_DESK_PUBLISHING} from '../../src/lib/publishing-policy.js';
// Only the owner's data-only desk PRs may publish after their exact head passes Preview. A photo's <id>.source
// (scripts/desk-pictures.mjs: which original its copies were made from) is data too.
import {readFileSync,appendFileSync} from 'node:fs';
// a line in the run's summary page on GitHub (Actions → the run)
const summary=(text)=>{if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,text+'\n');};
import {pathToFileURL} from 'node:url';
// the files a desk PR may carry: data, article text, the desk's own photo and video uploads
const DESK_FILE=/^(public\/videos\/[a-z0-9]{12,40}\.(?:mp4|webm)|src\/data\/.*\.json|src\/content\/articles\/.*\.md|public\/images\/(articles|project-uploads)\/.*\.(webp|png|jpe?g|gif)|public\/images\/(articles|project-uploads)\/[a-z0-9-]+(?:\/[a-z0-9-]+)?\/p[a-z0-9]{1,60}\.source)$/i;
/** Why this PR can't publish itself, in words Ryan reads on the PR; [] when it can. */
export function reasons(pr,repo,files) {
 if(pr.title==='Refresh keyword demand'){
  const ok=pr.state==='open' && !pr.draft && pr.user?.login==='Ryan-Reddy' && pr.base?.ref==='main' && pr.head?.repo?.full_name===repo && /^desk\/keyword-demand-\d+$/.test(pr.head.ref) && pr.changed_files===1 && files.length===1 && files[0]==='src/data/keyword-search.json';
  return ok?[]:['a keyword refresh may change src/data/keyword-search.json only'+(files.length?` (it changes ${files.join(', ')})`:'')];
 }
 const out=[];
 if(pr.state!=='open')out.push('it is not open');
 if(pr.draft)out.push('it is a draft');
 if(pr.title!=='Your desk changes')out.push(`its title is "${pr.title}", not "Your desk changes"`);
 if(pr.user?.login!=='Ryan-Reddy')out.push(`it was opened by ${pr.user?.login ?? 'someone else'}, not by the desk`);
 if(pr.base?.ref!=='main')out.push(`it goes into ${pr.base?.ref}, not main`);
 if(pr.head?.repo?.full_name!==repo)out.push('it comes from another repository');
 if(!String(pr.head?.ref ?? '').startsWith('desk/'))out.push('its branch is not a desk/ branch');
 if(!files.length)out.push('it changes no files');
 else if(files.length!==pr.changed_files)out.push(`GitHub counts ${pr.changed_files} changed files, but ${files.length} could be listed`);
 const other=files.filter(file=>file.includes('..') || !DESK_FILE.test(file));
 if(other.length)out.push(`${other.length===1?'this file is':'these files are'} not desk data, so a person has to review ${other.length===1?'it':'them'}: ${other.join(', ')}`);
 return out;
}
export const eligible=(pr,repo,files)=>reasons(pr,repo,files).length===0;
// a desk PR that can't publish says why: in the run's summary and once per version as a PR comment
// (Ryan, 2026-12-03: it "skips silently")
export function blockedComment(pr,why){
 return `<!-- desk-auto-publish:${pr.head.sha} -->\nThese desk changes were not published automatically, because ${why.length===1?why[0]:'\n'+why.map(w=>'- '+w).join('\n')}\n\nThe site stays as it is until this is fixed and the checks run again, or someone reviews and merges this PR by hand.`;
}

async function main() {
 if(!AUTOMATIC_DESK_PUBLISHING){console.log('Automatic desk publishing is disabled.');return;}
 const repo=process.env.GITHUB_REPOSITORY,event=JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));
 const api=async(path,method='GET',body)=>{const response=await fetch('https://api.github.com/repos/'+repo+path,{method,headers:{Authorization:'Bearer '+process.env.GH_TOKEN,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},body:body?JSON.stringify(body):undefined});if(!response.ok)throw new Error(method+' '+path+': HTTP '+response.status);return response.json();};
 if(event.workflow_run && (event.workflow_run.conclusion!=='success' || event.workflow_run.head_repository?.full_name!==repo))return;
 const number=String(event.inputs?.number ?? '');
 const prs=/^\d+$/.test(number)?[await api('/pulls/'+number)]:await api('/commits/'+event.workflow_run.head_sha+'/pulls');
 for(const summary of prs){
  const pr=typeof summary.changed_files==='number'?summary:await api('/pulls/'+summary.number);
  const files=[];for(let page=1;;page++){const batch=await api('/pulls/'+pr.number+'/files?per_page=100&page='+page);files.push(...batch.map(file=>file.filename));if(batch.length<100)break;}
  const why=reasons(pr,repo,files);
  if(why.length){
   // only the desk's own PRs: a code PR that ran Preview is not meant to publish itself
   if(!String(pr.head?.ref ?? '').startsWith('desk/'))continue;
   const text=blockedComment(pr,why);
   console.log(`Desk changes #${pr.number} were not published: ${why.join('; ')}`);
   summary(`### Desk changes #${pr.number} not published\n\n${text.split('\n').slice(1).join('\n')}\n`);
   try{
    const comments=await api('/issues/'+pr.number+'/comments?per_page=100');
    if(!comments.some(c=>String(c.body).includes(`desk-auto-publish:${pr.head.sha}`)))await api('/issues/'+pr.number+'/comments','POST',{body:text});
   }catch(error){console.log('Could not comment on the PR: '+error.message);}
   continue;
  }
  const runs=await api('/commits/'+pr.head.sha+'/check-runs?per_page=100');
  const preview=runs.check_runs.filter(run=>run.name==='preview').sort((a,b)=>Date.parse(b.started_at)-Date.parse(a.started_at))[0];
  if(preview?.status!=='completed' || preview.conclusion!=='success'){console.log('Waiting for this version of the desk changes to pass Preview.');summary(`Desk changes #${pr.number}: waiting for this version to pass Preview.\n`);continue;}
  const result=await api('/pulls/'+pr.number+'/merge','PUT',{sha:pr.head.sha,merge_method:'squash',commit_title:'Publish desk changes (#'+pr.number+')'});
  if(!result.merged)throw new Error('Desk changes were not merged');
  console.log('Published checked desk changes #'+pr.number+'; the live site rebuild follows.');
  summary(`Published desk changes #${pr.number}; the live site rebuild follows.\n`);
 }
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)await main();
