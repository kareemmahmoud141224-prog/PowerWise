import {demo, ingest, analyse, alerts} from './server.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const db=demo()
if(process.argv[2]){
 for(const [type,file,n] of [['readings','electricity.csv',660],['weather','weather.csv',365]]){
  const csv=readFileSync(process.argv[2]+'/'+file,'utf8')
  ingest(db,{type,file,confirm:true,replace:true,csv})
  assert.equal(db.imports[0].accepted,n)
  assert.equal(db.imports[0].rejected,0)
  ingest(db,{type,file,confirm:true,replace:false,csv})
  assert.equal(db.imports[0].rejected,n)
 }
}
const {summary}=analyse(db,{})
let errors=[]
for(const {id} of summary){
 const {results}=analyse(db,{id,action:'forecast',month:'2025-10',horizon:3})
 assert.equal(results.length,3)
 errors.push(...results.map(x=>Math.abs(x.pred-x.kwh)))
}
console.log(summary.length,errors.length,errors.reduce((a,b)=>a+b)/errors.length)
const {id,pred}=db.forecasts[0]
db.limits[id]=pred
alerts(db)
assert(!db.alerts.some(x=>x.id===id&&x.pred===pred))
assert.throws(()=>analyse(db,{action:'forecast',month:'2025-01',id}))
assert.throws(()=>analyse(db,{action:'scenario',month:'2025-10',id,mode:'Heatwave',delta:11,name:'Test',level:'Normal'}))
console.log('OK')
