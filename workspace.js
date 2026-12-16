const keyPrefix=proto?'prototype.':'application.'
let ar=localStorage.getItem('locale')==='ar', visibleMonths=[],exportBook=[],chosen=[],first='',last='',sortBy='total',zoom=false
const dialog=document.createElement('dialog')
document.body.append(dialog)
const btn=(label,action)=>`<button type="button" class="ghost" onclick="${action}">${label}</button>`
function modal(title,body){
 dialog.innerHTML='<div class="flex spread"><h2>'+title+'</h2>'+btn('×','dialog.close()')+'</div>'+body
 if(!dialog.open)dialog.showModal()
 translateUI(dialog)
}
function command(){
 const items=[...pages[d.role].map(p=>[p,"dialog.close();location.hash='"+p+"'"]),...(d.summary||[]).map(x=>[x.site+' · '+x.id,"dialog.close();chosen=[];first=last=chosenYear=focusMonth='';id='"+x.id+"';location.hash='"+(d.role==='manager'?'Dashboard':'Explorer')+"';render()"])]
 modal('Search','<input type="search" id="query" placeholder="Search" autocomplete="off">'+items.map(([title,act])=>btn(esc(title),act)).join(''))
 $('#query').oninput=e=>dialog.querySelectorAll(':scope > button').forEach(b=>b.hidden=!b.textContent.toLowerCase().includes(e.target.value.toLowerCase()))
 $('#query').focus()
}
function theme(){const on=document.documentElement.classList.toggle('night');localStorage.setItem('theme',on?'dark':'light')}
document.documentElement.classList.toggle('night',localStorage.getItem('theme')==='dark')
function language(){ar=!ar;localStorage.setItem('locale',ar?'ar':'en');render()}
function controls(){
 document.documentElement.lang=ar?'ar':'en';document.documentElement.dir=ar?'rtl':'ltr'
 let bar=$('#actions')
 if(!bar){bar=document.createElement('div');bar.id='actions';$('main').before(bar)}
 bar.innerHTML=(d.role?btn('☰',"document.documentElement.classList.toggle('fold')")+btn('Search   Ctrl K','command()')+(d.role==='admin'?'':btn('Ask PowerWise','assistant()')):'')+btn(ar?'English':'العربية','language()')+btn('◐','theme()')+(d.role?btn('⛶','expandPage()')+btn('Print / PDF','print()'):'')
 bar.querySelectorAll('button').forEach(x=>{x.title=({'☰':'Sidebar','◐':'Theme','⛶':'Fullscreen'})[x.innerText]||x.innerText})
}
function expandPage(){if(document.fullscreenElement)document.exitFullscreen();else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>document.documentElement.classList.toggle('fold'));else document.documentElement.classList.toggle('fold')}
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&d?.role){e.preventDefault();command()}})
function filtersDialog(){
 const months=d.months.filter(m=>m.startsWith(chosenYear))
 modal('Filter consumption',`<form id="group">${select('From','start',months,first)}${select('To','end',months,last||months.at(-1))}${select('Sort','sort',['total','name','peak'],sortBy)}<p>Leave all sites unchecked to include everyone.</p><div class="options">${d.summary.filter(x=>d.readings.some(r=>r.month.startsWith(chosenYear)&&r.id===x.id)).map(x=>`<label><input type="checkbox" name="site" value="${x.id}" ${chosen.includes(x.id)?'checked':''}>${esc(x.site)} · ${x.id}</label>`).join('')}</div><button>Apply</button>${btn('Reset',"chosen=[];first=last='';sortBy='total';dialog.close();overview()")}</form>`)
 $('#group').onsubmit=e=>{
 e.preventDefault();e.stopPropagation();const f=new FormData(e.target),next=f.getAll('site')
 if(!d.readings.some(x=>x.month>=f.get('start')&&x.month<=f.get('end')&&(!next.length||next.includes(x.id))))return alert(ar?'لا توجد قراءات':'No readings in this selection')
 first=f.get('start');last=f.get('end');chosen=next;sortBy=f.get('sort');dialog.close();stop();overview()
 }
}
function overviewTools(sites,months,total,totals){
 const daily=total/months.reduce((n,m)=>n+new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).getUTCDate(),0)
 const delta=totals.at(-2)?(totals.at(-1)/totals.at(-2)-1)*100:null
 exportBook=[['ID','Site',...months],...sites.map(x=>[x.id,x.site,...x.vals])]
 visibleMonths=months
 localStorage.setItem(keyPrefix+'filters',JSON.stringify({chosen,first,last,chosenYear,sortBy}))
 const rank=[...sites].sort((a,b)=>b.total-a.total),top=rank[0]
 return `<section class="ribbon"><div class="flex spread"><div class="flex">${btn('Filters · '+sites.length,'filtersDialog()')}<small>${monthLabel(months[0])} – ${monthLabel(months.at(-1))}</small></div><div class="flex">${btn('CSV',"exportRows(exportBook,'PowerWise')")}${btn('Excel',"exportRows(exportBook,'PowerWise','xlsx')")}${btn(zoom?'− Zoom':'+ Zoom','zoom=!zoom;overview()')}</div></div><div class="insight">${icon('bolt')}<div><b>${esc(top.site)}</b> · ${total?num(100*top.total/total)+'%':'—'} of selected demand &nbsp; / &nbsp; ${unit(daily)} kWh/day &nbsp; / &nbsp; ${delta==null?'—':(delta>0?'+':'')+num(delta)+'%'} latest vs previous month &nbsp; / &nbsp; ${d.alerts.length} alerts across workspace</div></div></section>`
}
function assistant(){
 modal('Ask PowerWise','<p>Rule-based answers · all records in this workspace</p><input id="ask" placeholder="Ask about consumption">'+btn('Ask','answer()')+'<div class="row">'+['Top 5','Peak month','Alerts','MAE','Save 15%','July vs August'].map(v=>btn(v,"$('#ask').value='"+v+"';answer()")).join('')+'</div><div id="reply"></div>')
 $('#ask').onkeydown=e=>{if(e.key==='Enter')answer()}
}
function answer(){
 const q=$('#ask').value.toLowerCase(),group={}
 for(const x of d.readings)group[x.month]=(group[x.month]||0)+x.kwh
 const sum=Object.values(group).reduce((s,v)=>s+v,0),peak=Object.keys(group).sort((a,b)=>group[b]-group[a])[0]
 let res=ar?'جرّب أحد الأسئلة المقترحة':'Try one of the suggested questions.'
 if(/peak|highest month|ذروة|أعلى شهر/.test(q))res=monthLabel(peak)+' · '+num(group[peak])+' kWh'
 else if(/top|most|highest|أعلى|اكتر|أكثر/.test(q))res=d.summary.map(x=>[x.site,d.readings.filter(r=>r.id===x.id).reduce((s,v)=>s+v.kwh,0)]).sort((a,b)=>b[1]-a[1]).slice(0,5).map(x=>x[0]+' · '+num(x[1])+' kWh').join('\n')
 else if(/alert|threshold|تنبيه|تنبيهات/.test(q))res=d.alerts.map(x=>x.id+' · '+x.month+' · '+num(x.pred-x.limit)+' kWh').join('\n')||'0'
 else if(/mae|accuracy|دقة/.test(q))res=(d.results[0]?.id||'')+' · MAE '+num(d.mae)+' kWh · '+(ar?'الأقل أفضل':'Lower is better')
 else if(/sav|reduc|وفر|توفير/.test(q)){const n=Number(q.match(/\d+(\.\d+)?/)?.[0]||15);if(n<=100)res=n+'% · '+num(sum*n/100)+' kWh'}
 else if(/july|august|يوليو|أغسطس/.test(q))res=Object.entries(group).filter(([m])=>/-0[78]$/.test(m)).sort().map(([m,v])=>monthLabel(m)+' · '+num(v)+' kWh').join('\n')||'—'
 $('#reply').textContent=res
}
function auditPanel(){
 return box('Activity log',table('Time (UTC)|Action|Role|Target',d.audit.map(x=>[x.at,x.action,x.role,x.target])))+box('Import history',table('File|Accepted|Rejected',d.imports.map(x=>[x.file,x.accepted,x.rejected])))
}
function notifications(){
 return box('Alert history',`<div class="row"><input placeholder="Search" type="search" oninput="findAlerts(this.value)">${btn('Unread',"findAlerts('',true)")}${btn('All',"findAlerts('')")}</div><div id="events">${d.events.map(x=>{
 const ratio=(x.pred/x.limit-1)*100
 return `<article data-unread="${!x.ack&&!x.closed}"><div class="flex spread"><b>${esc(x.id)} · ${x.month} · +${num(ratio)}%</b><span class="pill">${x.closed?'Closed':x.ack?'Acknowledged':ratio>=20?'High':'Watch'}</span></div><p>${num(x.pred)} / ${num(x.limit)} kWh · ${x.at.slice(0,10)}</p><small>Review load schedules and inspect the largest consumers.</small> ${x.ack||x.closed?'':btn('Acknowledge',"run('ack',{key:'"+x.key+"'})")}</article>`
 }).join('')||'<p>No alerts</p>'}</div>`)
}
function findAlerts(term,unread=false){document.querySelectorAll('#events article').forEach(x=>x.hidden=!x.innerText.toLowerCase().includes(term.toLowerCase())||(unread&&x.dataset.unread==='false'))}
function reportPanel(){
 const interval=x=>x.month>=from&&x.month<=to
 const all=[['ID','Site','Month','kWh'],...d.readings.filter(interval).map(x=>[x.id,x.site,x.month,x.kwh])]
 const selectRows=(keys,items)=>[keys,...items.map(x=>keys.map(k=>x[k]))]
 window.books={Monthly:report,Comparison:all,Forecast:selectRows(['id','month','pred','start','at'],d.forecasts.filter(interval)),Scenarios:selectRows(['id','month','name','mode','base','value','difference'],d.scenarios.filter(interval)),Alerts:selectRows(['id','month','pred','limit','at','ack','closed'],d.events.filter(interval))}
 return box('Report center',`<div class="flex spread"><div class="flex">${select('Report','book',Object.keys(books))}${btn('CSV',"exportRows(books[$('[name=book]').value],'PowerWise')")}${btn('Excel',"exportRows(books[$('[name=book]').value],'PowerWise','xlsx')")}${btn('Print / PDF','print()')}</div></div><p>PowerWise · ${from} – ${to} · Monthly uses the selected site. Other reports cover all sites.</p><div id="bookview"></div>`)
}
function showReport(){
 const [head,...rows]=books[$('[name=book]').value]
 $('#bookview').innerHTML=(head===report[0]?'<p>'+esc(id)+' · '+num(rows.reduce((s,r)=>s+r[4],0))+' kWh</p>'+chart(rows.map(r=>({month:r[3]+'-'+r[2],kwh:r[4],pred:r[9]}))):'')+table(head.join('|'),rows)
 chartButtons();translateUI($('#bookview'))
}
function plot(rows){
 const points=rows.filter(r=>d.weather[r.month]),temps=points.map(r=>d.weather[r.month].temp)
 if(points.length<2)return ''
 const min=Math.min(...temps),max=Math.max(...temps),hi=Math.max(...points.map(r=>r.kwh),1)
 const mx=temps.reduce((a,v)=>a+v,0)/points.length,my=points.reduce((a,r)=>a+r.kwh,0)/points.length
 let xy=0,xx=0,yy=0
 points.forEach((r,i)=>{const x=temps[i]-mx,y=r.kwh-my;xy+=x*y;xx+=x*x;yy+=y*y})
 return box('Temperature and consumption',`<p>Pearson r · ${xx&&yy?num(xy/Math.sqrt(xx*yy)):'—'} · Correlation does not imply causation.</p><svg viewBox="0 0 630 225"><path d="M68 12V190H608" fill="none" stroke="#91aaa9"/><g fill="currentColor" font-size="12"><text x="2" y="22">${unit(hi)}</text><text x="10" y="44">kWh</text><text x="70" y="213">${num(min)} °C</text><text x="550" y="213">${num(max)} °C</text></g>${points.map((r,i)=>`<circle fill="#14ae92" opacity=".8" cx="${80+510*(temps[i]-min)/(max-min||1)}" cy="${184-r.kwh/hi*160}" r="7"><title>${r.month} · ${temps[i]} °C · ${num(r.kwh)} kWh</title></circle>`).join('')}</svg>`)
}
function chartButtons(){
 for(const el of document.querySelectorAll('main section svg:not(.ico):not(.spark):not(.scene)')){
  if(el.nextElementSibling?.classList.contains('chartBtns')||el.querySelector('.building'))continue
  const controls=document.createElement('div');controls.className='chartBtns flex'
  controls.innerHTML=btn('SVG','')+btn('⛶','')
  controls.firstChild.onclick=()=>{const clone=el.cloneNode(true);clone.setAttribute('xmlns','http://www.w3.org/2000/svg');clone.querySelectorAll('*').forEach(n=>{for(const a of n.getAttributeNames())if(a.startsWith('on'))n.removeAttribute(a)});saveBlob(new Blob([clone.outerHTML],{type:'image/svg+xml'}),'PowerWise.svg')}
  controls.lastChild.onclick=()=>el.parentElement.classList.toggle('focusChart')
  if(el.querySelector('rect[fill="#b0d855"]')){
  for(const [color,name] of [['#24a882','Teal'],['#b0d855','Lime']]){
   const toggle=document.createElement('button');toggle.className='ghost';toggle.textContent=name;toggle.setAttribute('aria-pressed','true')
   toggle.onclick=()=>{const shown=toggle.getAttribute('aria-pressed')==='true';toggle.setAttribute('aria-pressed',String(!shown));el.querySelectorAll('rect[fill="'+color+'"]').forEach(v=>v.style.opacity=shown?'0.08':'1')}
   controls.append(toggle)
  }}
  el.after(controls)
 }
}
function enrich(){
 controls()
 if(!d.role){
 const input=$('input[type=password]')
 input.parentNode.insertAdjacentHTML('afterend','<label class="show"><input type="checkbox" onchange="document.querySelector(\'[name=password]\').type=this.checked?\'text\':\'password\'">Show password</label>')
 }else{
 if(page==='Weather')weatherStation()
 if(page==='Reports'){$('[name=book]').onchange=showReport;showReport()}
 if(page==='Users'){
 const forms=[...document.querySelectorAll('form[data-a=role]')]
 if(forms.length){const section=forms[0].parentNode,search=document.createElement('input');search.type='search';search.placeholder='Search';section.querySelector('h2').after(search);const pager=document.createElement('div');pager.className='row';section.append(pager)
 let offset=0
 function paginate(){
 const matching=forms.filter(f=>f.elements.email.value.includes(search.value.toLowerCase()))
 const visible=new Set(matching.slice(offset,offset+8))
 forms.forEach(f=>f.hidden=f.previousElementSibling.hidden=!visible.has(f))
 pager.replaceChildren()
 for(let i=0;i<matching.length;i+=8){const b=document.createElement('button');b.textContent=1+i/8;b.disabled=i===offset;b.onclick=()=>{offset=i;paginate()};pager.append(b)}
 }
 search.oninput=()=>{offset=0;paginate()};paginate()}
 }
 if(page==='Weather'||page==='Imports'){pendingRows=null;document.querySelectorAll('form[data-a=import],form[data-a=geo]').forEach(attachImport)}
 chartButtons()
 }
 translateUI(document.body)
}
function approveChange(message){
 modal('PowerWise','<p>'+esc(message)+'</p>'+btn(ar?'إلغاء':'Cancel',"dialog.close('no')")+' <button onclick="dialog.close(\'yes\')">'+(ar?'تأكيد':'Confirm')+'</button>')
 dialog.returnValue=''
 return new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.returnValue==='yes'),{once:true}))
}
