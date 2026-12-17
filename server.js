const roles=['manager','analyst','admin'], allowed={manager:['forecast','limit','review','ack'],analyst:['import','scenario','geo'],admin:['create','role','disable']}
const check=(condition,message,status=400)=>{if(!condition)throw {message,status}}
const stamp=()=>new Date().toISOString()
const round=x=>Math.round(x*100)/100
const days=m=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).getUTCDate()
async function hash(pass,salt){
 const raw=s=>new TextEncoder().encode(s)
 const k=await crypto.subtle.importKey('raw',raw(pass),'PBKDF2',false,['deriveBits'])
 return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:raw(salt),iterations:100000,hash:'SHA-256'},k,256))))
}
function demo(){
 const readings=[],weather=[]
 for(let j=1;j<=12;j++){
  const month='2025-'+String(j).padStart(2,'0'),t=21-8*Math.cos((j-1)*Math.PI/6)
  for(let i=1;i<=8;i++) readings.push({id:'DEMO-0'+i,site:['North campus','Marina','West offices','Sports centre','East campus','Main library','Market hall','South campus'][i-1],month,kwh:Math.round((3800+760*i)*(1+Math.max(0,t-18)*.044)+150*Math.sin(j*i))})
  for(let k=1;k<=days(month);k++)weather.push({date:month+'-'+String(k).padStart(2,'0'),temp:round(t),humidity:65,rain:0})
 }
 return {readings,weather,imports:[],users:[],scenarios:[],limits:{},reviewed:[],forecasts:[],alerts:[],sample:true,weatherDemo:true}
}
function parseCSV(s){
 const rows=[];let row=[],field='',quoted=false
 s=s.replace(/^\uFEFF/,'').replace(/\r/g,'')+'\n'
 for(let i=0;i<s.length;i++){
  let c=s[i]
  if(c==='"'){if(quoted&&s[i+1]==='"'){field+='"';i++}else quoted=!quoted}
  else if(!quoted&&(c===','||c==='\n')){row.push(field.trim());field='';if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}}
  else field+=c
 }
 check(!quoted,'Unclosed CSV quote')
 return rows
}
function ingest(db,b){
 const power=b.type==='readings',rows=parseCSV(b.csv)
 check(power||b.type==='weather','Choose a data type')
 if(power)check(b.confirm,'Confirm kWh first')
 const start=rows.findIndex(r=>power?r.join(',')==='id,site,month,kwh':['date','time'].includes(r[0]))
 check(start>=0,'Check CSV headers')
 const head=rows[start],wide=head[0]==='time'
 if(!power)check(wide?head.length===6&&head[1].startsWith('temperature_2m_mean')&&head[4].startsWith('relative_humidity')&&head[5].startsWith('precipitation'):head.join(',')==='date,temp,humidity,rain','Check weather headers')
 let data=b.replace?[]:db[b.type].slice(),seen=new Set(data.map(x=>power?x.id+x.month:x.date)),errors=[],count=0
 const names=new Map(data.map(x=>[x.id,x.site]))
 for(let i=start+1;i<rows.length;i++){
  const r=rows[i], [a,c,e,v]=wide?[r[0],r[1],r[4],r[5]]:r,key=power?a+e:a
  let error=r.length!==head.length||r.some(x=>!x)?'Missing or extra fields':seen.has(key)?'Duplicate':null
  if(!error&&power&&(!/^[\w-]{1,32}$/.test(a)||a==="ALL"||Object.hasOwn(Object.prototype,a)||!/^20\d\d-(0[1-9]|1[0-2])$/.test(e)||!(+v>=0&&+v<1e12)||c.length>150||names.has(a)&&names.get(a)!==c))error='Invalid ID, site, month or kWh'
  if(!error&&!power&&(!/^20\d\d-\d\d-\d\d$/.test(a)||!Number.isFinite(Date.parse(a))||new Date(a).toISOString().slice(0,10)!==a||!(+c>=-60&&+c<=60&&+e>=0&&+e<=100&&+v>=0&&+v<3000)))error='Invalid date, temperature, humidity or rain'
  if(error){errors.push('Row '+(i+1)+' · '+error);continue}
  seen.add(key);names.set(a,c);count++
  data.push(power?{id:a,site:c,month:e,kwh:+v}:{date:a,temp:+c,humidity:+e,rain:+v})
 }
 check(data.length<=10000&&rows.length>start+1,'Upload 1–10,000 rows')
 if(count){db[b.type]=data;db[power?'sample':'weatherDemo']=false;db.forecasts=[];db.alerts=[];db.scenarios=[];db.reviewed=[];if(power&&b.replace){db.limits={};db.geo={}}}
 db.imports=[{file:b.file,at:stamp(),accepted:count,rejected:errors.length,errors:errors.slice(0,50)},...db.imports].slice(0,10)
}
function climate(db){
 const months={}
 for(let x of db.weather){let m=x.date.slice(0,7),a=months[m]??={temp:0,n:0,rain:0,humidity:0};a.temp+=x.temp;a.humidity+=x.humidity;a.rain+=x.rain;a.n++}
 for(let a of Object.values(months)){a.temp=round(a.temp/a.n);a.humidity=round(a.humidity/a.n);a.rain=round(a.rain)}
 return months
}
// Fit daily demand against monthly temperature. Only months before the target enter the fit.
function predict(rows,month,weather,delta=0){
 const history=rows.filter(r=>r.month<month&&weather[r.month]?.n===days(r.month))
 const target=weather[month]
 if(history.length<4||!target||target.n!==days(month))return null
 const mean=fn=>history.reduce((s,r)=>s+fn(r),0)/history.length
 const x=r=>weather[r.month].temp,y=r=>r.kwh/days(r.month),mx=mean(x),my=mean(y)
 const slope=mean(r=>(x(r)-mx)*(y(r)-my))/(mean(r=>(x(r)-mx)**2)||1)
 return round(Math.max(0,my+slope*(target.temp+delta-mx))*days(month))
}
function analyse(db,b){
 const weather=climate(db),by={},months=[...new Set(db.readings.map(x=>x.month))].sort()
 for(let row of db.readings)(by[row.id]??=[]).push(row)
 const id=b.id||Object.keys(by)[0],rows=by[id];check(Array.isArray(rows),'Unknown record')
 const holdout=months.slice(Math.max(4,months.length-3))
 const train=rows.filter(r=>r.month<holdout[0]).sort((a,b)=>a.month.localeCompare(b.month))
 const previous=train.at(-1)
 const results=rows.filter(r=>holdout.includes(r.month)).map(r=>({...r,baseline:previous?round(previous.kwh/days(previous.month)*days(r.month)):null,pred:predict(train,r.month,weather)})).filter(x=>x.pred!==null)
 const mae=results.length?round(results.reduce((s,x)=>s+Math.abs(x.kwh-x.pred),0)/results.length):null
 if(b.action==='forecast'||b.action==='scenario'){
  let targets=Object.keys(weather).sort().slice(Object.keys(weather).sort().indexOf(b.month),Object.keys(weather).sort().indexOf(b.month)+Number(b.horizon||1))
  check(Object.hasOwn(weather,b.month)&&[1,2,3].includes(+b.horizon||1)&&targets.length===Number(b.horizon||1),'Select a supported month and horizon')
  const points=targets.map((month,i)=>{
   check(new Date(Date.UTC(+b.month.slice(0,4),+b.month.slice(5)-1+i,1)).toISOString().slice(0,7)===month,'Weather gap in forecast period')
   let pred=predict(rows.filter(r=>r.month<b.month),month,weather)
   check(pred!==null,'Need four earlier valid months and complete weather for the target.')
   return {id,month,pred,at:stamp(),start:b.month}
  })
  if(b.action==='forecast'){db.runs=[...points,...(db.runs||[])].slice(0,100);db.forecasts=[...points,...db.forecasts.filter(x=>!points.some(y=>y.id===x.id&&y.month===x.month))].slice(0,10000)}
  else{
   check(typeof b.name==='string'&&b.name.length<=80&&b.name.trim()&&!db.scenarios.some(s=>s.name.toLowerCase()===b.name.trim().toLowerCase()),'Choose a unique scenario name')
   const factor={Normal:1,Busy:1.1,Crowded:1.25}[b.level],base=points[0].pred
   check(['Normal','Heatwave','Weekend','Savings'].includes(b.mode)&&Number.isFinite(factor)&&+b.delta>=0&&+b.delta<=10,'Temperature increase must be 0–10°C')
   if(b.mode==='Savings')check(+b.goal>=0&&+b.goal<=40,'Select 0–40%')
   const value=b.mode==='Savings'?round(base*(1-b.goal/100)):b.mode==='Heatwave'?predict(rows,b.month,weather,+b.delta):round(base*(b.mode==='Weekend'?factor:1))
   db.scenarios.unshift({goal:b.mode==='Savings'?+b.goal:0,name:b.name.trim(),id,month:b.month,mode:b.mode,delta:+b.delta,level:b.level,base,value,difference:round(value-base)})
  }
 }
 const summary=Object.entries(by).map(([id,rs])=>{
  const selected=rs.filter(x=>(!b.from||x.month>=b.from)&&(!b.to||x.month<=b.to))
  return {id,site:rs[0].site,total:round(selected.reduce((s,x)=>s+x.kwh,0)),mean:round(rs.reduce((s,x)=>s+x.kwh,0)/rs.length),count:selected.length}
 }).sort((x,y)=>y.total-x.total)
 const score=(key,root=false)=>results.length?round((results.reduce((s,r)=>s+Math.abs(r[key]-r.kwh)**(root?2:1),0)/results.length)**(root?.5:1)):null
 return {weather,months,summary,mae,results,rmse:score('pred',true),baselineMAE:score('baseline')}
}
function alerts(db){
 const totals={};db.alerts=[]
 for(let x of db.forecasts){
  totals[x.month]=round((totals[x.month]||0)+x.pred)
  if(x.pred>db.limits[x.id])db.alerts.push({...x,limit:db.limits[x.id]})
 }
 for(let [month,pred] of Object.entries(totals))if(pred>db.limits.ALL)db.alerts.push({id:'ALL',pred,month,limit:db.limits.ALL})
}
export {demo, ingest, analyse, alerts}

async function api(req,env,path){
 check(req.method==='POST'&&req.headers.get('content-type')==='application/json'&&req.headers.get('sec-fetch-site')!=='cross-site','Invalid request',403)
 const raw=await req.text()
 check(raw.length<950000,'File too large')
 const b=JSON.parse(raw),a=b.action,key=path==='/prototype/api'?'pwproto':'pwapp'
 const token=(req.headers.get('cookie')||'').match(new RegExp('(?:^|; *)'+key+'=([a-f0-9-]{36})'))?.[1]
 const headers=sid=>({'cache-control':'no-store','set-cookie':key+'='+sid+'; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800'+(req.url.startsWith('https:')?'; Secure':'')})
 if(!token&&a==='read')return Response.json({saved:null},{headers:headers(crypto.randomUUID())})
 const sql=q=>env.DB.prepare(q)
 await sql('CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, version INTEGER, data TEXT)').run()
 const row=token&&await sql('SELECT * FROM workspaces WHERE id=?').bind(key+token).first()
 const sid=row?token:crypto.randomUUID(),db=row?JSON.parse(row.data):demo()
 db.audit??=[];db.geo??={};db.events??=[]
 const email=String(b.email||'').trim().toLowerCase()
 if(a==='login'){check(typeof b.password==='string'&&b.password.length<257,'Invalid credentials',401);
  const member=db.users.find(u=>u.email===email)
  const builtin=roles.find(r=>email===r+'@powerwise.test')
  check(builtin?b.password==='Power2025':member&&!member.disabled&&member.hash===await hash(b.password,member.salt),'Invalid credentials or disabled account',401)
  db.session={role:builtin||member.role,email,expires:Date.now()+3600000}
 }else if(a==='logout'||db.session?.expires<Date.now())db.session=null
 const role=db.session?.role
 if(!['login','logout','read'].includes(a))check(allowed[role]?.includes(a),'Access denied',403)
 if(a==='create'){
  check(typeof b.password==='string'&&b.password.length<=256&&email.length<=200&&roles.includes(b.role)&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)&&!email.endsWith('@powerwise.test')&&!db.users.some(u=>u.email===email)&&b.password?.length>=8,'Use a unique email outside the demo domain and 8+ password characters')
  const salt=crypto.randomUUID()
  db.users.push({email,role:b.role,salt,hash:await hash(b.password,salt),disabled:false})
 }
 if(a==='role'||a==='disable'){
  const u=db.users.find(u=>u.email===email)
  check(u&&email!==db.session.email&&roles.includes(b.role),'Choose another valid account')
  if(a==='role')u.role=b.role
  else u.disabled=!u.disabled
 }
 if(a==='geo'){
  check(Array.isArray(b.points)&&b.points.length&&b.points.length<=1000,'Supply coordinates')
  const ids=new Set(db.readings.map(x=>x.id)),unique=new Set()
  for(const p of b.points){
   check(ids.has(p.id)&&!unique.has(p.id)&&Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lon)&&Math.abs(p.lon)<=180,'Unknown ID, duplicate or invalid coordinates')
   unique.add(p.id);db.geo[p.id]={lat:p.lat,lon:p.lon}
  }
 }
 if(a==='ack'){
  const item=db.events.find(x=>x.key===b.key)
  check(item,'Alert unavailable')
  item.ack=stamp()
 }
 if(a==='import'){check(typeof b.replace==='boolean'&&b.file?.length<=255&&typeof b.file==='string'&&typeof b.csv==='string','Choose a CSV file');ingest(db,b)}
 if(a==='limit'){check(typeof b.scope==='string','Invalid scope');
  check((b.scope==='ALL'||db.readings.some(r=>r.id===b.scope))&&b.limit!==''&&+b.limit>0&&Number.isFinite(+b.limit),'Enter a positive limit')
  db.limits[b.scope]=+b.limit
 }
 if(a==='review'&&!db.reviewed.includes(b.id))db.reviewed.push(b.id)
 if(b.id)check(typeof b.id==='string','Invalid record');const stats=role&&role!=='admin'?analyse(db,a==='import'||a==='login'?{}:b):{}
 alerts(db)
 if(a!=='read'){
  const active=new Set()
  for(const item of db.alerts){
   const key=[item.id,item.month,item.pred,item.limit].join(':')
   active.add(key)
   if(!db.events.some(x=>x.key===key&&!x.closed))db.events.unshift({...item,key,at:stamp()})
  }
  for(const event of db.events)if(!event.closed&&!active.has(event.key))event.closed=stamp()
  db.events=db.events.slice(0,500)
  db.audit.unshift({at:stamp(),action:a,role:role||'session',target:['role','create','disable'].includes(a)?email:b.scope||b.id||''})
  db.audit=db.audit.slice(0,150)
 }
 if(!row||a!=='read'){
  const data=JSON.stringify(db)
  check(new TextEncoder().encode(data).length<1800000,'Workspace full')
  if(row){
   const saved=await sql('UPDATE workspaces SET data=?,version=version+1 WHERE id=? AND version=?').bind(data,key+sid,row.version).run()
   check(saved.meta.changes===1,'Refresh and retry',409)
  }else await sql('INSERT INTO workspaces VALUES (?,1,?)').bind(key+sid,data).run()
 }
   const saved={version:(row?.version||0)+Number(!row||a!=='read'),limits:JSON.stringify(db.limits),accounts:db.users.length,readings:db.readings.length,forecasts:db.forecasts.length}
 const {users,session,weather,audit,...rest}=db
 const out=role==='admin'?{audit,imports:db.imports.map(({file,at,accepted,rejected})=>({file,at,accepted,rejected})),users:users.map(({email,role,disabled})=>({email,role,disabled}))}:role?{...rest,...stats}:{}
 return Response.json({...out,role,saved:role?saved:null},{headers:headers(sid)})
}
export default {async fetch(req,env){
 const path=new URL(req.url).pathname
 if(path==="/city3d")return new Response(city,{headers:{"content-type":"text/html;charset=utf-8"}})
 if(['/','/prototype','/prototype/'].includes(path))return new Response(html,{headers:{'content-type':'text/html;charset=utf-8','X-Content-Type-Options':'nosniff'}})
 if(!['/api','/prototype/api'].includes(path))return new Response('Not found',{status:404})
 try{return await api(req,env,path)}catch(e){if(!e.status)console.error(e.message);return Response.json({error:e.status?e.message:'Cannot process request'},{status:e.status||400})}
}}
