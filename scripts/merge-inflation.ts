import {execFileSync} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'

type Candidate={repo:string,base:string,baseSha:string,branch:string,sha:string,number:string}
type Pull={head:{sha:string,ref:string,repo:{full_name:string}},base:{sha:string,ref:string},
  state:string,draft:boolean,changed_files:number,mergeable_state:string}
type Run={id:number,head_sha:string,head_branch:string,status:string,conclusion:string|null}
type Job={name:string,conclusion:string|null}

function api(path:string,...args:string[]):unknown{
  return JSON.parse(execFileSync('gh',['api',path,...args],{encoding:'utf8',timeout:30000,maxBuffer:4000000}))
}

export async function mergeVerified(c:Candidate,request=api,pause=()=>sleep(15000)){
  const root='repos/'+c.repo
  const pr=root+'/pulls/'+c.number
  function inspect(){
    const p=request(pr) as Pull
    if(p.head.sha!==c.sha || p.head.ref!==c.branch || p.head.repo.full_name!==c.repo ||
       p.base.sha!==c.baseSha || p.base.ref!==c.base || p.state!=='open' || p.draft || p.changed_files!==1)
      throw Error('PR or base changed. Review manually.')
    return p
  }
  for(let attempt=0;attempt<80;attempt++){
    if(attempt) await pause()
    inspect()
    const result=request(root+'/actions/workflows/checks.yml/runs?event=pull_request&head_sha='+c.sha) as {workflow_runs:Run[]}
    const run=result.workflow_runs.find(r=>r.head_sha===c.sha && r.head_branch===c.branch)
    if(!run || run.status!=='completed') continue
    if(run.conclusion!=='success') throw Error('Checks failed or cancelled. Review manually.')
    const {jobs}=request(root+'/actions/runs/'+run.id+'/jobs') as {jobs:Job[]}
    if(!jobs.some(j=>j.name==='verify' && j.conclusion==='success')) throw Error('Missing successful verify job')
    if(inspect().mergeable_state!=='clean') continue
    const resultMerge=request(pr+'/merge','--method','PUT','-f','sha='+c.sha,'-f','merge_method=squash') as {merged:boolean}
    if(!resultMerge.merged) throw Error('GitHub refused the protected merge')
    return
  }
  throw Error('Timed out waiting for verify and branch rules. Inspect the open PR.')
}

if(import.meta.main){
  const env=process.env
  await mergeVerified({repo:env.GITHUB_REPOSITORY!,base:env.GITHUB_REF_NAME!,baseSha:env.GITHUB_SHA!,
    branch:env.CANDIDATE_BRANCH!,sha:env.CANDIDATE_SHA!,number:env.PR_NUMBER!})
}
