import fs from 'node:fs'
const read=file=>fs.readFileSync(''+file,'utf8')
const modules=['files.js','atlas.js','workspace.js','locale.js'].map(read).join('\n')
const page=read('index.html').replace('/*EXTRA*/',()=>read('theme.css')).replace('// MODULES',()=>modules)
new Function(page.split('<script>')[1].split('</script>')[0])
fs.mkdirSync('worker',{recursive:true})
fs.writeFileSync('worker/index.js',read('server.js')+'\nconst html='+JSON.stringify(page))
