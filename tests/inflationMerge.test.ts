import {expect,test,vi} from 'vitest'
import {mergeVerified} from '../scripts/merge-inflation'

const c={repo:'owner/test',base:'main',baseSha:'original',branch:'codex/inflation-1',sha:'tested',number:'42'}
function fixture(){
  const pull={head:{sha:c.sha,ref:c.branch,repo:{full_name:c.repo}},base:{ref:c.base,sha:c.baseSha},
    state:'open',draft:false,changed_files:1,mergeable_state:'clean'}
  const run={id:1,head_sha:c.sha,head_branch:c.branch,status:'completed',conclusion:'success'}
  const jobs=[{name:'verify',conclusion:'success'}]
  const merge=vi.fn((...args:string[])=>({merged:args.includes('sha=tested')}))
  const request=(path:string,...args:string[])=>{
    if(path.endsWith('/pulls/42')) return pull
    if(path.endsWith('/checks.yml/runs?event=pull_request&head_sha=tested')) return {workflow_runs:[run]}
    if(path.endsWith('/runs/1/jobs')) return {jobs}
    if(path.endsWith('/pulls/42/merge')) return merge(...args)
    throw Error('Unexpected request')
  }
  return {pull,run,jobs,merge,request}
}
test('wait for verify and GitHub rules before a SHA-bound squash',async()=>{
  const f=fixture()
  f.run.status='queued'
  f.pull.mergeable_state='blocked'
  const pause=vi.fn(async()=>{
    expect(f.merge).not.toHaveBeenCalled()
    if(f.run.status==='queued') f.run.status='completed'
    else f.pull.mergeable_state='clean'
  })
  await mergeVerified(c,f.request,pause)
  expect(pause).toHaveBeenCalledTimes(2)
  expect(f.merge).toHaveBeenCalledWith('--method','PUT','-f','sha=tested','-f','merge_method=squash')
})
test('leave unsafe, stale, failed and unverified candidates open',async()=>{
  for(const change of [
    {head:{sha:'edited'}},{base:{sha:'advanced'}},{changed_files:2},{draft:true},
    {mergeable_state:'blocked'},{state:'closed'}
  ]){
    const f=fixture()
    Object.assign(f.pull,change)
    await expect(mergeVerified(c,f.request,async()=>{})).rejects.toThrow()
    expect(f.merge).not.toHaveBeenCalled()
  }
  for(const mode of ['failed','skipped','wrong commit']){
    const f=fixture()
    if(mode==='failed') f.run.conclusion='failure'
    if(mode==='skipped') f.jobs[0].conclusion='skipped'
    if(mode==='wrong commit') f.run.head_sha='other'
    await expect(mergeVerified(c,f.request,async()=>{})).rejects.toThrow()
    expect(f.merge).not.toHaveBeenCalled()
  }
})
