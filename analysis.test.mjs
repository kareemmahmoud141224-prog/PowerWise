import assert from 'node:assert/strict'
import {demo,analyse} from './server.js'
const db=demo()
const {summary}=analyse(db,{from:'2025-06',to:'2025-06'})
assert.equal(summary.length,8)
for(const [i,row] of summary.entries()){
 assert.equal(row.total,db.readings.find(r=>r.id===row.id&&r.month==='2025-06').kwh)
 if(i)assert.ok(summary[i-1].total>=row.total)
}
