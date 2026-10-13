// Concatenates src/head.html + src/logic.js + src/ui.js into index.html, and stamps src/sw.js into sw.js.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.join(__dirname,'..'),src=f=>fs.readFileSync(path.join(root,'src',f),'utf8');
const out=src('head.html')+src('logic.js')+src('ui.js')+'</script>\n</body>\n</html>\n';
fs.writeFileSync(path.join(root,'index.html'),out);
const h=crypto.createHash('sha1').update(out);
for(const f of ['manifest.webmanifest','icon.svg','icon-180.png','icon-192.png','icon-512.png'])h.update(fs.readFileSync(path.join(root,f)));
fs.writeFileSync(path.join(root,'sw.js'),src('sw.js').replace('__HASH__',h.digest('hex').slice(0,10)));
console.log('index.html',Buffer.byteLength(out),'bytes; sw.js stamped');
