import {appendFileSync,existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {changed,download,reviewReasons,verifyUnchanged} from './inflation.ts'
import {snapshot} from '../src/domain/inflation.ts'

const file='src/content/inflation.json'
const old=existsSync(file)?snapshot.parse(JSON.parse(readFileSync(file,'utf8'))):undefined
const next=await download(new Date().toISOString().slice(0,10))
console.table(next.rows)
const testMode=process.env.INFLATION_TEST_MODE==='true'
if(testMode || changed(next,old)){
  const candidate=testMode?verifyUnchanged(next,old,new Date()):next
  const reasons=reviewReasons(candidate,old)
  const report=reasons.length?reasons.join('\n'):testMode?'Automation test: all rates unchanged. Verified at '+candidate.verifiedAt:'Routine numerical update'
  console.log(report)
  if(process.env.GITHUB_OUTPUT && process.env.GITHUB_STEP_SUMMARY){
    appendFileSync(process.env.GITHUB_STEP_SUMMARY,report+'\n')
    appendFileSync(process.env.GITHUB_OUTPUT,'routine='+(reasons.length===0)+'\n')
  }
  writeFileSync(file+'.tmp',JSON.stringify(candidate,null,2)+'\n')
  renameSync(file+'.tmp',file)
  console.log('Updated public inflation snapshot')
}else console.log('No changes')
