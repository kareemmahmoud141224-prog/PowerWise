// XLSX exchange for simple tabular sheets. No macros, external links or formula execution.
const enc=new TextEncoder(),bytes=s=>enc.encode(s),decoder=new TextDecoder()
function archive(files){
 const data=[],index=[];let offset=0
 function header(n,values){const arr=new Uint8Array(n),v=new DataView(arr.buffer);for(const [p,x,w=2] of values)w===4?v.setUint32(p,x,true):v.setUint16(p,x,true);return arr}
 for(const [path,text] of Object.entries(files)){
  const file=bytes(text),name=bytes(path),size=file.length
  let crc=-1
  for(const b of file){crc^=b;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  const info=[[4,20],[12,33],[14,~crc,4],[18,size,4],[22,size,4],[26,name.length]]
  data.push(header(30,[[0,0x04034b50,4],...info]),name,file)
  index.push(header(46,[[0,0x02014b50,4],[4,20],...info.map(([p,x,w])=>[p+2,x,w]),[42,offset,4]]),name)
  offset+=30+size+name.length
 }
 const n=index.length/2
 return new Blob([...data,...index,header(22,[[0,0x06054b50,4],[8,n],[10,n],[12,index.reduce((a,b)=>a+b.length,0),4],[16,offset,4]])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}
function excel(rows){
 const ns='http://schemas.openxmlformats.org/',link=ns+'officeDocument/2006/relationships',sheet=ns+'spreadsheetml/2006/main'
 const rel=(name,path)=>`<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="r1" Type="${link}/${name}" Target="${path}"/></Relationships>`
 return archive({'[Content_Types].xml':`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
 '_rels/.rels':rel('officeDocument','xl/workbook.xml'),'xl/_rels/workbook.xml.rels':rel('worksheet','worksheets/sheet1.xml'),
 'xl/workbook.xml':`<workbook xmlns="${sheet}" xmlns:r="${link}"><sheets><sheet name="PowerWise" sheetId="1" r:id="r1"/></sheets></workbook>`,
 'xl/worksheets/sheet1.xml':`<worksheet xmlns="${sheet}"><cols><col min="1" max="24" width="23" customWidth="1"/></cols><sheetData>${rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((x,j)=>{const ref=String.fromCharCode(65+j)+(i+1);return typeof x==='number'?`<c r="${ref}"><v>${x}</v></c>`:`<c r="${ref}" t="inlineStr"><is><t>${esc(x)}</t></is></c>`}).join('')+'</row>').join('')}</sheetData></worksheet>`})
}
function saveBlob(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6000)}
function toCSV(rows,protect=false){return rows.map(row=>Array.from(row,x=>{let v=String(x??'');if(protect&&typeof x==='string'&&/^\s*[+=@-]/.test(v))v="'"+v;return '"'+v.replaceAll('"','""')+'"'}).join(',')).join('\r\n')}
function exportRows(rows,name,format='csv'){
 if(!rows?.length)return
 saveBlob(format==='csv'?new Blob(['\ufeff'+toCSV(rows,true)],{type:'text/csv'}):excel(rows),name+'.'+format)
}
async function workbook(file){
 const buf=await file.arrayBuffer(),v=new DataView(buf),u=(p)=>v.getUint16(p,true),l=p=>v.getUint32(p,true)
 let end=buf.byteLength-22
 while(end>=0&&l(end)!==0x06054b50)end--
 if(end<0||u(end+10)>400)throw Error('Invalid workbook')
 const files=new Map()
 for(let n=u(end+10),p=l(end+16);n>0;n--){
  const path=decoder.decode(buf.slice(p+46,p+46+u(p+28))),start=l(p+42),pos=start+30+u(start+26)+u(start+28)
  files.set(path,[pos,l(p+20),u(p+10)]);p+=46+u(p+28)+u(p+30)+u(p+32)
 }
 async function xml(path){
  const [pos,len,method]=files.get(path),blob=new Blob([buf.slice(pos,pos+len)])
  const stream=method===0?blob.stream():blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const reader=stream.getReader(),chunks=[];let n=0
  for(;;){const {value,done}=await reader.read();if(done)break;n+=value.length;if(n>8000000){reader.cancel();throw Error('Sheet too large')}chunks.push(value)}
  const text=await new Blob(chunks).text()
  if(/<!DOCTYPE/i.test(text))throw Error('Invalid workbook')
  return new DOMParser().parseFromString(text,'application/xml')
 }
 const shared=files.has('xl/sharedStrings.xml')?[...(await xml('xl/sharedStrings.xml')).getElementsByTagNameNS('*','si')].map(x=>x.textContent):[]
 const book=await xml('xl/workbook.xml')
 const target=[...book.getElementsByTagNameNS('*','sheet')].findIndex(x=>/original electricity/i.test(x.getAttribute('name')))
 const doc=await xml('xl/worksheets/sheet'+(target<0?1:target+1)+'.xml')
 const rows=[...doc.getElementsByTagNameNS('*','row')].map(r=>{
  const row=[]
  for(const cell of r.children){
   const letters=(cell.getAttribute('r')||'').replace(/\d/g,''),i=[...letters].reduce((a,c)=>a*26+c.charCodeAt(0)-64,0)-1
   if(i<0||i>100)continue
   let val=cell.getElementsByTagNameNS('*','v')[0]?.textContent??cell.getElementsByTagNameNS('*','is')[0]?.textContent??''
   row[i]=cell.getAttribute('t')==='s'?shared[+val]:val
  }return row
 })
 const header=rows.findIndex(r=>/^(January|يناير)$/i.test(r[3]))
 if(header<0)return rows
 const year=$('#yearOfSheet')?.value||'2025'
 if(!/^20\d\d$/.test(year))throw Error('Invalid year')
 const valid=rows.slice(header+1).filter(r=>r[2]&&r.slice(3,15).some(x=>x!==''&&isFinite(x)))
 return [['id','site','month','kwh'],...valid.flatMap((r,i)=>Array.from({length:12},(_,j)=>['REC-'+String(i+1).padStart(3,'0'),r[2],year+'-'+String(j+1).padStart(2,'0'),r[j+3]]))]
}
function readCSV(s){
 let q=false,r=[],a=[],v=''
 s=s.replace(/^\uFEFF/,'').replaceAll('\r','')+'\n'
 for(let i=0;i<s.length;i++){
  let c=s[i]
  if(c==='"'){if(q&&s[i+1]==='"'){i++;v+='"'}else q=!q}
  else if(!q&&(c===','||c==='\n')){r.push(v.trim());v='';if(c==='\n'){if(r.some(Boolean))a.push(r);r=[]}}else v+=c
 }
 if(q)throw Error('Unclosed CSV quote')
 return a
}
let pendingRows=null
const columns={readings:['id','site','month','kwh'],weather:['date','temp','humidity','rain'],geo:['id','lat','lon']}
async function previewFile(f,file){
 const type=f.elements.type.value,area=f.parentNode.querySelector('.preview')
 pendingRows=null;area.textContent='Reading…'
 try{
 if(!file||file.size>4000000)throw Error('Choose a file under 4 MB')
 const rows=/\.xlsx$/i.test(file.name)?await workbook(file):readCSV(await file.text())
 if(rows.length<2||rows.length>10010)throw Error('Check file length')
 const start=type==='weather'?rows.findIndex(x=>x[0]==='time'&&x[1]?.startsWith('temperature_2m_mean')):-1
 if(start>=0)rows.splice(0,start)
 const head=rows.shift(),fields=columns[type]
 if(head.length>100)throw Error('Too many columns')
 pendingRows={file:file.name,rows,type,fields}
 area.innerHTML='<p>'+esc(file.name)+' · '+rows.length+' rows</p><div class="row">'+fields.map((key,j)=>{
 const ix=start>=0?[0,1,4,5][j]:head.findIndex(x=>x?.trim().toLowerCase()===key)
 return '<label>'+key+'<select>'+head.map((h,i)=>'<option value="'+i+'" '+(i===(ix<0?j:ix)?'selected':'')+'>'+esc(h)+'</option>').join('')+'</select></label>'
 }).join('')+'</div>'+table(head.join('|'),rows.slice(0,3))
 }catch(e){area.textContent=e.message}
}
function mapped(f,b){
 const item=pendingRows
 if(!item||item.type!==b.type)throw Error('Select a file first')
 const ix=Array.from(f.parentNode.querySelectorAll('.preview select'),x=>+x.value)
 if(new Set(ix).size!==item.fields.length)throw Error('Choose one column per field')
 const rows=item.rows.map(row=>ix.map(i=>row[i]??''))
 if(b.type==='geo')return {points:rows.map(([id,lat,lon])=>({id,lat:lat.trim()?+lat:null,lon:lon.trim()?+lon:null}))}
 return {...b,file:item.file,csv:toCSV([item.fields,...rows]),replace:b.replace==='yes'}
}
function attachImport(f){
 const type=f.elements.type.value,input=f.elements.file
 input.accept='.csv,.xlsx';input.required=false
 if(type==='readings'){
  f.insertAdjacentHTML('afterbegin','<label>Excel year<input id="yearOfSheet" type="number" min="2000" max="2099" value="2025"></label>')
  $('#yearOfSheet').onchange=()=>{pendingRows=null;input.value='';f.parentNode.querySelector('.preview').textContent=''}
 }
 f.classList.add('drop')
 f.insertAdjacentHTML('afterend','<div class="preview"></div><button class="ghost" type="button" onclick="exportRows([columns[\''+type+'\']],\''+type+'-template\')">CSV template</button>')
 input.onchange=()=>previewFile(f,input.files[0])
 f.ondragover=e=>{e.preventDefault();f.classList.add('over')}
 f.ondragleave=()=>f.classList.remove('over')
 f.ondrop=e=>{e.preventDefault();f.classList.remove('over');input.value='';previewFile(f,e.dataTransfer.files[0])}
}
function weatherStation(){
 const f=$('form[data-a=import]')
 f.parentNode.insertAdjacentHTML('beforebegin',box('Open-Meteo · Historical weather',`<form id="station">${field('Latitude','lat','number','min="-90" max="90" step="any"') }${field('Longitude','lon','number','min="-180" max="180" step="any"')}${field('From','start','date') }${field('To','end','date')}<button>Preview weather</button></form><p>Only coordinates and dates are sent to <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>. Daily means use local time. Review before importing.</p><span id="stationMsg"></span>`))
 $('#station').onsubmit=async e=>{
  e.preventDefault();e.stopPropagation()
  const el=$('#stationMsg'),b=Object.fromEntries(new FormData(e.target)),n=(Date.parse(b.end)-Date.parse(b.start))/86400000
  el.textContent='Loading…'
  try{
   if(n<0||n>365)throw Error()
   const url=new URL('https://archive-api.open-meteo.com/v1/archive')
   url.search=new URLSearchParams({latitude:b.lat,longitude:b.lon,start_date:b.start,end_date:b.end,hourly:'temperature_2m,relative_humidity_2m,precipitation',timezone:'auto'})
   const res=await fetch(url,{signal:AbortSignal.timeout(18000)})
   if(!res.ok)throw Error()
   const {hourly:h}=await res.json(),days={}
   h.time.forEach((time,i)=>{
    const k=time.slice(0,10),a=days[k]??=[0,0,0,0],values=[h.temperature_2m[i],h.relative_humidity_2m[i],h.precipitation[i]]
    if(values.every(Number.isFinite)){values.forEach((v,j)=>a[j]+=v);a[3]++}
   })
   const rows=Object.entries(days).map(([k,[t,r,p,count]])=>count>=23?[k,(t/count).toFixed(2),(r/count).toFixed(2),p.toFixed(2)]:[k,'','',''])
   if(!rows.length)throw Error()
   f.elements.file.value=''
   await previewFile(f,new File([toCSV([columns.weather,...rows])],'Open-Meteo.csv'))
   el.textContent=rows.length+' days'
  }catch{el.textContent=ar?'تعذر تحميل الطقس. راجع التاريخ أو استورد ملفًا.':'Check dates and connectivity or import a weather file.'}
 }
}
