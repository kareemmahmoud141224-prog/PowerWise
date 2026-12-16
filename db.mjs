import { DatabaseSync } from 'node:sqlite'
const db = new DatabaseSync('powerwise.sqlite', {readOnly:true})
console.table(db.prepare(`SELECT rowid, version, json_array_length(data,'$.users') accounts,
json_array_length(data,'$.forecasts') forecasts,json_extract(data,'$.limits') limits
FROM workspaces`).all())
