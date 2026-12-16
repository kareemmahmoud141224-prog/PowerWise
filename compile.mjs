import fs from 'node:fs'
const page=fs.readFileSync('index.html','utf8')
new Function(page.split('<script>')[1].split('</script>')[0])
fs.mkdirSync('worker',{recursive:true})
fs.writeFileSync('worker/index.js',fs.readFileSync('server.js','utf8')+'\nconst html='+JSON.stringify(page))
