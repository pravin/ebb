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
w.document.getElementById('seedin').value='4417';click(btn('[data-act="new"]'));
let G=E.G;if(!G)throw new Error('no game after new');
const assert=(c,m)=>{if(!c){console.log('FAIL',m);process.exitCode=1;}};
// Phone width opens zoomed in, centred on the capital.
const V=E.V,cap=G.cities.find(x=>x.owner===0).i;
assert(V.z>1.5,'phone opens zoomed, z='+V.z);
assert(V.s>=20,'hex radius at least 20 px, got '+V.s);
const cp=E.ctr(cap);assert(cp.x>0&&cp.x<V.w,'capital on screen');
// Drag pans and does not select.
E.act('close');const hex0=E.S.hex,cx0=V.cx;
ptr('pointerdown',200,300);ptr('pointermove',120,300);ptr('pointerup',120,300);const moved=V.cx!==cx0;
ptr('pointerdown',120,300);ptr('pointermove',300,300);ptr('pointerup',300,300);
assert(moved||V.cx!==cx0,'drag pans');assert(E.S.hex===hex0,'drag does not select');
// Pinch zooms out about the midpoint.
const z0=V.z;ptr('pointerdown',150,300,1);ptr('pointerdown',250,300,2);ptr('pointermove',180,300,1);ptr('pointermove',220,300,2);ptr('pointerup',180,300,1);ptr('pointerup',220,300,2);
assert(V.z<z0,'pinch zooms out');assert(E.S.hex===hex0,'pinch does not select');
// Wheel zooms in; buttons zoom and recentre.
const z1=V.z;w.document.getElementById('map').dispatchEvent(new w.WheelEvent('wheel',{deltaY:-200,clientX:200,clientY:300,bubbles:true,cancelable:true}));
assert(V.z>z1,'wheel zooms in');
click(btn('[data-act="zoom"][data-a="-1"]'));click(btn('[data-act="zoom"][data-a="0"]'));
// Sheets toggle from the dock and close on a map tap.
click(btn('#dock [data-a="side"]'));assert(w.document.body.classList.contains('sheet-side'),'empire sheet opens');
click(btn('#dock [data-a="tide"]'));assert(w.document.body.classList.contains('sheet-tide')&&!w.document.body.classList.contains('sheet-side'),'tide sheet swaps in');
const cq=E.ctr(cap);ptr('pointerdown',cq.x,cq.y);ptr('pointerup',cq.x,cq.y);assert(E.S.hex===cap,'tap selects capital');assert(!w.document.body.className.includes('sheet-'),'map tap closes sheet');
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
  click(btn(turns%2?'#endt':'#endm'));turns++;
}
for(const a of ['tech','diplo','help'])if(!E.G.over){E.act(a);E.act('hide');}
console.log('turns',turns,'over',E.G.over&&E.G.over.kind);
if(errors.length){console.log(errors.join('\n'));process.exit(1);}
console.log('no window errors');
