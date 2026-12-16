// Orthographic projection of a small 3D district, in world coordinates.
let yaw=34,tilt=33,mag=1,night=true,shiftX=0,shiftY=0,geoScale=1,hot=true
function model(items,maximum){
 const a=yaw*Math.PI/180,b=tilt*Math.PI/180,s=Math.sin(a),c=Math.cos(a),z=Math.sin(b),q=Math.cos(b)
 const project=([x,y,h=0])=>[360+mag*(c*x-s*y),260+mag*((s*x+c*y)*z-h*q)]
 const poly=(ps,color,edge='none')=>`<polygon points="${ps.map(p=>project(p).join(',')).join(' ')}" fill="${color}" stroke="${edge}" stroke-width=".75"/>`
 const rect=(x,y,w,l,h=0)=>[[x-w,y-l,h],[x+w,y-l,h],[x+w,y+l,h],[x-w,y+l,h]]
 const road=(ps,col,width,dash='')=>`<polyline points="${ps.map(p=>project(p).join(',')).join(' ')}" fill="none" stroke="${col}" stroke-width="${width}" ${dash}/>`
 const block=(x,y,w,l,h,t,col)=>{const p=rect(x,y,w,l,h),r=rect(x,y,w,l,t)
 return p.map((v,j)=>{const k=(j+1)%4;if([-c,s,c,-s][j]<=0)return ''
 return poly([p[j],p[k],r[k],r[j]],col[j%2],'#44888a')}).join('')+poly(r,col[2])}
 let base=poly(rect(0,0,255,134),night?'#174248':'#6dafa2','#70b7b9')
 for(let i=-3;i<=3;i++)base+=road([[-280,155+i*5],[250,155+i*5]],'#6ccee4',1,'stroke-dasharray="15 35" opacity=".5" class="flow"')
 for(const line of [[[-260,0],[260,0]],...[-120,0,120].map(x=>[[x,-134],[x,134]])]){
  base+=road(line,night?'#132c37':'#517383',15)+road(line,'#d0f5ae',1,'stroke-dasharray="6 8"')+road(line,'#96fff0',3,'stroke-dasharray="13 107" class="flow"')
 }
 const towers=items.map((r,i)=>({r,i,x:(i%4-1.5)*120,y:i<4?-63:63})).sort((v,w)=>s*(v.x-w.x)+c*(v.y-w.y))
 return `<svg class="scene" viewBox="0 0 720 455" style="background:${night?'#072733':'#9adaec'}" aria-label="Illustrative 3D district">${base}${towers.map(({r,i,x,y})=>{
 const t=r.kwh==null?0:r.kwh/Math.max(maximum,1),h=12+t*137,col=r.kwh==null?'#a8b4bd':t>.8?'#ffc267':t>.5?'#74ecc4':'#7bd9ff',sel=r.id===id,w=i%3===0?33:27,l=i%2?27:33
 let parts=poly(rect(x,y,47,48),sel?'#d5f992':night?'#266067':'#b7dfac')+block(x,y,w,l,0,h,night?['#135561','#0b374a',col]:['#699d9e','#40808b',col])
 for(let j=5;j<h-2;j+=9){
 const strip=rect(x,y,w,l,j)
 for(let k=0;k<4;k++)if([-c,s,c,-s][k]>0)parts+=road([strip[k],strip[(k+1)%4]],col,3,'stroke-dasharray="5 3" opacity="'+((i+j)%4===1?.89:.47)+'"')
 }
 parts+=block(x,y,w*.58,l*.58,h,h+6,['#326d73','#225060','#32647c'])
 for(const dx of [-39,39]){
 const [tx,ty]=project([x+dx,y+33])
 parts+=`<path stroke="#54735b" stroke-width="3" d="M${tx} ${ty}v-12"/><circle cx="${tx}" cy="${ty-12}" r="7" fill="#32b894"/>`
 }
 const [u,v]=project([x,y,h+12])
 return `<g class="building" role="button" tabindex="0" aria-label="${esc(r.site)} · ${num(r.kwh)} kWh" onclick="pick('${r.id}','${focusMonth}')" onkeydown="if(event.key==='Enter')pick('${r.id}','${focusMonth}')"><title>${esc(r.site)} · ${num(r.kwh)} kWh</title>${parts}<circle cx="${u}" cy="${v-15}" r="12" fill="${sel?'#d6fa87':'#082e36'}" stroke="white"/><text x="${u}" y="${v-10}" font-size="14" font-weight="700" fill="${sel?'#143027':'white'}" text-anchor="middle">${i+1}</text></g>`
 }).join('')}</svg>`
}
function tools3d(){
 return `<div class="flex spread camera"><button class="ghost" onclick="yaw=(yaw+45)%360;overview()">Rotate</button><button class="ghost" onclick="tilt=tilt===33?88:33;overview()">${tilt===33?'Top view':'Isometric'}</button><button class="ghost" onclick="night=!night;overview()">${night?'Day':'Night'}</button><button class="ghost" onclick="mag=Math.max(.6,mag-.15);overview()">−</button><button class="ghost" onclick="mag=Math.min(1.7,mag+.15);overview()">+</button><button class="ghost" onclick="yaw=34;tilt=33;mag=1;overview()">Reset</button></div>`
}
function geoView(sites,lookup,peak,idx,months){
 const found=sites.filter(x=>d.geo?.[x.id])
 if(!found.length)return `<h2>Geographic view</h2><p>No verified site coordinates in this dataset. Import a CSV with id, lat and lon as an analyst.</p><button onclick="mode='City';overview()">Explore illustrative city</button>`
 const lat=found.map(x=>d.geo[x.id].lat),lon=found.map(x=>d.geo[x.id].lon)
 const mid=a=>(Math.max(...a)+Math.min(...a))/2,cos=Math.max(.01,Math.cos(mid(lat)*Math.PI/180)),scale=Math.min(560/((Math.max(...lon)-Math.min(...lon))*cos||.001),300/(Math.max(...lat)-Math.min(...lat)||.001))*geoScale
 const coord=d.geo[id],pins=found.map((r,i)=>{const x=320+(lon[i]-mid(lon))*scale*cos+shiftX,y=184-(lat[i]-mid(lat))*scale+shiftY,v=lookup(r.id,focusMonth),ratio=v/Math.max(1,peak)
 return `<g onclick="pick('${r.id}','${focusMonth}')" class="building"><title>${esc(r.site)} · ${num(v)} kWh</title><circle cx="${x}" cy="${y}" r="${hot?30:9}" fill="${v==null?'#899':ratio>.75?'#fda84f':'#46d5bd'}" opacity=".35"/><circle cx="${x}" cy="${y}" r="${id===r.id?10:6}" fill="${id===r.id?'#d3ff77':'#fff'}"/><text x="${x}" y="${y-14}" font-size="12" text-anchor="middle" fill="white">${r.id}</text></g>`}).join('')
 return `<h2>Geographic view · ${monthLabel(focusMonth)}</h2><p>${found.length} / ${sites.length} · User coordinates · North up · Orange above 75% of peak</p><svg viewBox="0 0 640 365" style="background:#103847;border-radius:12px"><defs><pattern id="gridmap" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M0 40V0H40" fill="none" stroke="#286071"/></pattern></defs><rect width="640" height="365" fill="url(#gridmap)"/>${pins}</svg><div class="flex spread camera">${[['+', 'geoScale*=1.4'],['−','geoScale/=1.4'],['←','shiftX-=40'],['→','shiftX+=40'],['↑','shiftY-=40'],['↓','shiftY+=40'],['Layer','hot=!hot'],['Reset','shiftX=shiftY=0;geoScale=1']].map(([k,v])=>`<button class="ghost" onclick="${v};overview()">${k}</button>`).join('')}</div><div class="flex"><button onclick="togglePlay()">${playing?'Pause':'Play'}</button><input type="range" class="slider" min="0" max="${months.length-1}" value="${idx}" aria-label="Month" onchange="stop();focusMonth=visibleMonths[this.value];overview()"></div><select aria-label="Location" onchange="pick(this.value,focusMonth)"><option value="" disabled selected>Select site</option>${found.map(x=>`<option value="${x.id}">${esc(x.site)} · ${x.id}</option>`).join('')}</select> ${coord?`<a target="_blank" rel="noreferrer" href="https://www.openstreetmap.org/?mlat=${coord.lat}&mlon=${coord.lon}#map=15/${coord.lat}/${coord.lon}">OpenStreetMap · ${coord.lat}, ${coord.lon}</a>`:''}`
}
