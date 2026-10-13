// Renders the brass wave mark (same path as the top-bar logo) into PNG app icons. Run once: node scripts/icons.js
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const BG=[0x0B,0x1A,0x26],FG=[0xE3,0xB0,0x4B];
// "M3 12c4-4 7-4 10 0s6 4 10 0 5-3 6-2" in a 32-unit box, drawn twice (y and y+8).
const CURVES=[[[3,12],[7,8],[10,8],[13,12]],[[13,12],[16,16],[19,16],[23,12]],[[23,12],[27,8],[28,9],[29,10]]];
const pts=[];
for(const dy of [0,8]){const line=[];for(const[a,b,c,d]of CURVES)for(let k=0;k<=40;k++){const t=k/40,u=1-t;line.push([u*u*u*a[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t*t*t*d[0],u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*d[1]+dy]);}pts.push(line);}
function segDist(px,py,[ax,ay],[bx,by]){const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/l)):0;return Math.hypot(px-ax-t*dx,py-ay-t*dy);}
function render(size){
  // Mark spans 62% of the icon so it sits inside the maskable safe zone.
  const k=size*0.62/26,ox=size/2-16*k,oy=size/2-16*k,half=1.2*k;
  const raw=Buffer.alloc((size*3+1)*size);
  for(let y=0;y<size;y++){raw[y*(size*3+1)]=0;for(let x=0;x<size;x++){
    const px=(x+0.5-ox)/k,py=(y+0.5-oy)/k;let d=1e9;
    for(const line of pts)for(let j=1;j<line.length;j++){d=Math.min(d,segDist(px,py,line[j-1],line[j]));}
    const a=Math.max(0,Math.min(1,half-d*k+0.5)),o=y*(size*3+1)+1+x*3;
    for(let c=0;c<3;c++)raw[o+c]=Math.round(BG[c]+(FG[c]-BG[c])*a);
  }}
  const crc=b=>{let c=~0;for(const v of b){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^(0xEDB88320&-(c&1));}return(~c)>>>0;};
  const chunk=(t,d)=>{const len=Buffer.alloc(4);len.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(t),d]);const c=Buffer.alloc(4);c.writeUInt32BE(crc(td));return Buffer.concat([len,td,c]);};
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(size,0);ihdr.writeUInt32BE(size,4);ihdr[8]=8;ihdr[9]=2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
const root=path.join(__dirname,'..');
for(const n of [180,192,512])fs.writeFileSync(path.join(root,'icon-'+n+'.png'),render(n));
fs.writeFileSync(path.join(root,'icon.svg'),'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#0B1A26"/><path d="M3 12c4-4 7-4 10 0s6 4 10 0 5-3 6-2M3 20c4-4 7-4 10 0s6 4 10 0 5-3 6-2" stroke="#E3B04B" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>\n');
console.log('icons written');
