import assert from 'node:assert/strict'
import {demo,analyse} from './server.js'
const db=demo()
const data={action:'scenario',mode:'Weekend',level:'Crowded',name:'Holiday',month:'2025-09',delta:0}
analyse(db,data)
const s=db.scenarios[0]
assert.equal(s.value,Math.round(s.base*1.25*100)/100)
assert.throws(()=>analyse(db,data))
assert.equal(db.scenarios.length,1)
