import fs from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const page=fs.readFileSync('./dist/index.html','utf8')
const html=JSON.parse(page.match(/const atlasDocument=(.*)\n/)[1])
import {createHash} from 'node:crypto'
assert.deepEqual([...html.matchAll(/data:image\/jpeg;base64,([^"]+)/g)].map(m=>createHash('sha256').update(Buffer.from(m[1],'base64')).digest('hex')),["f0a46c6dfc8dd4174be7b7532d43931e52ea86d68b45f58692ee2185474d764c", "89518ef07cab7b16a4a2ae4eed3a86d5d5b1a9f5c78c21f676f80d00f0a7c2e5", "2e43930fbabf28a3634cd8d786660b9591f8c27262906651a1c4b5f795844ffe", "e2bcc3e2539ac1d97b0ce652d2a6d0c55bf64dd8aa51f1dacdcdda849c9111bf", "2c60f9e946970a8228dc1b265bbdc163633260f4130f251c3ca27bbab6d09e4d","52e9c2dff758bc31b562a4b40c64bb4bae7b57859cd049829a4de21cddb3222c","064b47b11da88b3538190e07cadbe9a8d3accc0f99c1a233c0c92fe0ccfbcb55"])
console.log('7 JPG files match original')
const noop=()=>{},context=new Proxy({measureText:()=>({width:100})},{get:(o,k)=>o[k]||(()=>context)})
const elements=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,{dataset:{},style:{},classList:{add:noop,remove:noop,toggle:noop},value:1,checked:true,getBoundingClientRect:()=>({width:1400,height:800}),getContext:()=>context,addEventListener:noop,replaceChildren:noop,setAttribute:noop}]))
const sandbox={document:{getElementById:id=>elements[id],querySelectorAll:()=>[]},devicePixelRatio:1,innerWidth:1400,matchMedia:()=>({matches:false}),window:{addEventListener:noop},ResizeObserver:class{observe(){}},Image:class{width=1440;height=860;naturalWidth=1440;naturalHeight=860;complete=true;set src(v){if(v.startsWith("https"))this.naturalWidth=0}decode(){return Promise.resolve()}addEventListener(){}},Option:class{},performance,requestAnimationFrame:noop,setTimeout,clearTimeout}
vm.createContext(sandbox)
vm.runInContext(html.split('<script>')[1].split('</script>')[0],sandbox)
await sandbox.window.ready
for(const [t,num] of [[0,1],[6,2],[15,3],[19,4],[30,5],[39,6],[49,8],[66,10],[90,13],[97,2]]){sandbox.tourUpdate(t);assert.equal(elements.sceneTag.textContent.slice(0,2),String(num).padStart(2,'0'))}
sandbox.stopTour()
for(let i=0;i<13;i++){sandbox.setScene(i);sandbox.render(i*5000+100);assert.ok(elements.sceneTag.textContent.startsWith(String([1,3,4,6,12,5,11,8,2,7,9,10,13][i]).padStart(2,'0')));console.log(elements.sceneTag.textContent)}
elements.reset.onclick();elements.heatwave.onclick()
assert.equal(elements.tempTop.textContent,'42°C')
sandbox.setScene(3);elements.zones.onchange({target:{value:'1'}})
console.log(elements.place.textContent,elements.change.textContent)
elements.sat.onclick();sandbox.render(22000);console.log(elements.sceneTag.textContent)
elements.reset.onclick();assert.equal(elements.tempTop.textContent,'32°C')

sandbox.setScene(5)
elements.heatwave.onclick()
elements.peakTime.onclick()
assert.match(elements.total.innerHTML,/^62.5 /)
assert.equal(elements.stress.textContent,'OVER CAPACITY')
assert.equal(elements.hourOut.textContent,'18:00')
assert.ok(html.includes('data:video/webm;base64,GkX'))
console.log('Heatwave peak and embedded shot verified')
let compact=false
elements.stage.classList={toggle:(_,on)=>compact=on,contains:()=>compact}
for(const control of ['explore','play']){
 sandbox.setScene(6)
 sandbox.startTour()
 sandbox.render(70000)
 elements.clean.onclick()
 assert.equal(compact,false)
 const before=vm.runInContext('[flight,scene,selected,temp,hour].join()',sandbox)
 elements[control].onclick()
 assert.equal(compact,true)
 assert.equal(elements.clean.textContent,'Analyze')
 assert.equal(vm.runInContext('[flight,scene,selected,temp,hour].join()',sandbox),before)
}
console.log('Both resume actions restore cinema with state preserved')
