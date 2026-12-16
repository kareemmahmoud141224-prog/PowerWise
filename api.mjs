import {database} from './local.mjs'
import app from './worker/index.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const env=database(':memory:')
let cookie=''
async function call(action,data={},status=200,path='/api'){
 const res=await app.fetch(new Request('https://example.org'+path,{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({action,...data})}),env)
 const v=await res.json()
 assert.equal(res.status,status,JSON.stringify(v.error))
 if(res.ok)cookie=res.headers.get('set-cookie').split(';')[0]
 return v
}
const login=role=>call('login',{email:role+'@powerwise.test',password:'Power2025'})
await call('forecast',{},403)
await login('analyst')
await call('limit',{},403)
if(process.argv[2])for(const [type,file] of [['readings','electricity.csv'],['weather','weather.csv']]){
 const x=await call('import',{type,file,csv:fs.readFileSync(process.argv[2]+'/'+file,'utf8'),replace:true,confirm:true})
 assert.equal(x.imports[0].rejected,0)
}
const id=(await call('read')).readings[0].id
const b={id,month:'2025-10',horizon:3}
await call('scenario',{...b,mode:'Heatwave',name:'Heat',level:'Normal',delta:4,horizon:1})
const test=await call('scenario',{...b,mode:'Savings',goal:15,name:'Plan',level:'Normal',delta:0,horizon:1})
assert.equal(test.scenarios[0].value,Math.round(test.scenarios[0].base*.85*100)/100)
assert.ok(test.rmse>=0&&test.baselineMAE>=0)
await call('geo',{points:[{id,lat:99,lon:10}]},400)
assert.equal((await call('geo',{points:[{id,lat:30,lon:10}]})).geo[id].lat,30)
await call('logout')
await login('manager')
const v=await call('forecast',b)
assert.equal(v.saved.forecasts,3)
assert.equal(v.scenarios.length,2)
assert.equal(v.runs.length,3)
await call('limit',{scope:id,limit:1})
assert.equal((await call('read')).alerts.length,3)
const current=(await call('read')).events[0]
assert.ok((await call('ack',{key:current.key})).events[0].ack)
assert.ok((await call('limit',{scope:id,limit:1e10})).events.every(x=>x.closed))
await call('geo',{points:[]},403)
await call('create',{},403)
assert.ok((await login('admin')).audit.length>0)
const user={email:'example@example.org',role:'manager',password:'Test-4212'}
assert.equal((await call('create',user)).saved.accounts,1)
await call('role',{...user,role:'analyst'})
assert.equal((await call('login',user)).role,'analyst')
await login('admin')
await call('disable',user)
await call('logout')
await call('login',user,401)
assert.equal((await call('read',{},200,'/prototype/api')).role,undefined)
console.log('SQLite API tests passed')
