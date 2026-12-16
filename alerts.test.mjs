import assert from 'node:assert/strict'
import {demo,alerts} from './server.js'
const db=demo()
db.forecasts=[{id:'A',month:'2025-10',pred:50},{id:'B',month:'2025-10',pred:60}]
db.limits={A:50,B:59,ALL:109}
alerts(db)
assert.deepEqual(db.alerts.map(a=>a.id),['B','ALL'])
assert.equal(db.alerts[1].pred,110)
