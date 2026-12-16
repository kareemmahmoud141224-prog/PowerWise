import assert from 'node:assert/strict'
import {demo,analyse} from './server.js'
const db=demo()
const before=analyse(db,{})
for(const row of db.readings)if(row.month>='2025-10')row.kwh+=100000
const after=analyse(db,{})
assert.deepEqual(after.results.map(x=>x.pred),before.results.map(x=>x.pred))
assert.ok(after.mae>before.mae)
