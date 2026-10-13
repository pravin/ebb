// Concatenates src/head.html + src/logic.js + src/ui.js into index.html.
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),src=f=>fs.readFileSync(path.join(root,'src',f),'utf8');
const out=src('head.html')+src('logic.js')+src('ui.js')+'</script>\n</body>\n</html>\n';
fs.writeFileSync(path.join(root,'index.html'),out);
console.log('index.html',out.length,'bytes');
