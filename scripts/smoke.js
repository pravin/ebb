// Loads index.html in jsdom with a stubbed canvas and plays a full game through the UI handlers.
const fs=require('fs'),path=require('path'),{JSDOM,VirtualConsole}=require('jsdom');
const errors=[];
const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',e=>errors.push(String(e)));
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://example.test/ebb/',virtualConsole:vc,
  beforeParse(w){
    const ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:(k==='measureText'?()=>({width:10}):k==='createPattern'||k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}),set:(t,k,v)=>(t[k]=v,true)});
    w.matchMedia=q=>({matches:/max-width/.test(q),addEventListener(){},removeEventListener(){}});
    w.HTMLCanvasElement.prototype.getContext=()=>ctx;
    w.addEventListener('error',e=>errors.push(e.message));
    for(const k of ['clientWidth','clientHeight'])Object.defineProperty(w.HTMLElement.prototype,k,{get(){return k==='clientWidth'?390:600;}});
  }});
const w=dom.window,E=w.__ebb;
if(!E)throw new Error('boot did not expose __ebb');
const click=el=>el.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
const btn=sel=>w.document.querySelector(sel);
const ptr=(type,x,y,id=1)=>{const e=new w.MouseEvent(type,{bubbles:true,clientX:x,clientY:y});Object.defineProperty(e,'pointerId',{value:id});Object.defineProperty(e,'pointerType',{value:'touch'});w.document.getElementById('map').dispatchEvent(e);};
click(btn('[data-act="new"]'));
let G=E.G;if(!G)throw new Error('no game after new');
let turns=0;
while(!E.G.over&&turns<120){
  G=E.G;
  // Tap the first own city twice to open its popup, then queue a build if idle.
  const c=G.cities.find(x=>x.owner===0);
  if(c){const p=E.ctr(c.i);ptr('pointerdown',p.x,p.y);ptr('pointerup',p.x,p.y);ptr('pointerdown',p.x,p.y);ptr('pointerup',p.x,p.y);
    const b=btn('#pop [data-act="build"]:not([disabled])');if(b&&!c.build)click(b);}
  // Select a unit and take the first move it offers.
  const u=G.units.find(x=>x.o===0&&x.mp>0);
  if(u){E.act('selunit',String(u.id));const m=E.S.moves[0];if(m!=null){const p=E.ctr(m);ptr('pointerdown',p.x,p.y);ptr('pointerup',p.x,p.y);}}
  click(btn('#endt'));turns++;
}
for(const a of ['tech','diplo','help'])if(!E.G.over){E.act(a);E.act('hide');}
console.log('turns',turns,'over',E.G.over&&E.G.over.kind);
if(errors.length){console.log(errors.join('\n'));process.exit(1);}
console.log('no window errors');
