import assert from 'node:assert/strict'
import {database} from './local.mjs'
import app from './worker/index.js'
const env=database(':memory:')
const post=(action,cookie='',path='/api')=>app.fetch(new Request('https://example.org'+path,{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({action,email:'manager@powerwise.test',password:'Power2025'})}),env)
const res=await post('login')
const cookie=res.headers.get('set-cookie').split(';')[0]
assert.equal((await res.json()).role,'manager')
assert.equal((await post('create',cookie)).status,403)
assert.equal((await (await post('read',cookie,'/prototype/api')).json()).role,undefined)
await post('logout',cookie)
assert.equal((await post('limit',cookie)).status,403)
