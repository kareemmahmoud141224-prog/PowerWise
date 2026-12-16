import assert from 'node:assert/strict'
import {demo,ingest} from './server.js'
const db=demo()
const csv='id,site,month,kwh\nA,North,2025-01,15\nA,North,2025-01,20\nB,East,2025-02,-1'
ingest(db,{file:'test.csv',csv,type:'readings',replace:true,confirm:true})
assert.equal(db.imports[0].rejected,2)
assert.equal(db.readings.length,1)
assert.equal(db.readings[0].kwh,15)
