import {DatabaseSync} from 'node:sqlite'
import http from 'node:http'
import worker from './worker/index.js'
export function database(file){
 const db=new DatabaseSync(file)
 return {DB:{prepare(sql){
  const stmt=db.prepare(sql)
  let params=[]
  return {bind(...args){params=args;return this},first(){return stmt.get(...params)},run(){return {meta:stmt.run(...params)}}}
 }}}
}
if(process.argv[1].endsWith('local.mjs')){
 const env=database('powerwise.sqlite')
 http.createServer(async(req,res)=>{
  const parts=[]
  for await (const p of req)parts.push(p)
  const r=await worker.fetch(new Request('http://localhost:3000'+req.url,{method:req.method,headers:req.headers,body:req.method==='POST'?Buffer.concat(parts):undefined}),env)
  res.writeHead(r.status,Object.fromEntries(r.headers))
  res.end(await r.text())
 }).listen(Number(process.env.PORT||3000),process.env.PORT?'0.0.0.0':'127.0.0.1',()=>console.log('http://127.0.0.1:3000'))
}
