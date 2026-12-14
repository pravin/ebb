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
const tap=i=>{const {x,y}=E.ctr(i);ptr('pointerdown',x,y);ptr('pointerup',x,y);};
w.document.getElementById('seedin').value='4417';click(btn('[data-act="new"]'));
let G=E.G;if(!G)throw new Error('no game after new');
const assert=(c,m)=>{if(!c){console.log('FAIL',m);process.exitCode=1;}};
// Phone width opens zoomed in, centred on the capital.
const V=E.V,cap=G.cities.find(x=>x.owner===0).i;
assert(V.z>1.5,'phone opens zoomed, z='+V.z);
assert(V.s>=20,'hex radius at least 20 px, got '+V.s);
const cp=E.ctr(cap);assert(cp.x>0&&cp.x<V.w,'capital on screen');
assert(btn('#pop').textContent.includes('Buys 8 turns'),'city shows the new wall deadline');
assert(btn('#pop').textContent.includes('First worked tile floods on turn 44'),'city shows earlier loss of farmland');
assert(!btn('#pop [data-b="ark"]'),'production list starts collapsed');
click(btn('#pop [data-a="production"]'));
assert(btn('#pop [data-b="ark"]').disabled,'production still shows unlock requirements');
click(btn('#pop [data-a="production"]'));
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
const forecast=btn('#tide-range');forecast.value='60';forecast.dispatchEvent(new w.Event('input',{bubbles:true}));
assert(E.S.forecast===60&&E.G.turn===1&&!btn('#forecast').hidden,'forecast changes the preview without advancing time');
tap(cap);assert(!w.document.body.className.includes('sheet-'),'map tap closes the tide sheet while previewing');
click(btn('#forecast'));assert(!E.S.forecast&&btn('#forecast').hidden,'return button restores the present');
tap(cap);assert(E.S.hex===cap&&btn('#pop h3').textContent==='Saltmere','one tap opens city actions');
let turns=0;
while(!E.G.over&&turns<120){
  G=E.G;
  // Open the first own city and give it a production order if idle.
  const c=G.cities.find(x=>x.owner===0);
  if(c&&!c.build){
    click(btn('#side [data-act="selcity"]'));click(btn('#pop [data-a="production"]'));
    const b=btn('#pop [data-act="build"]:not([disabled])');if(b)click(b);
  }
  // Select a unit and take the first move it offers.
  const u=G.units.find(x=>x.o===0&&x.mp>0);
  if(u){E.act('selunit',String(u.id));const m=E.S.moves[0];if(m!=null){const p=E.ctr(m);ptr('pointerdown',p.x,p.y);ptr('pointerup',p.x,p.y);}}
  click(btn(turns%2?'#endt':'#endm'));turns++;
}
for(const a of ['tech','diplo','help'])if(!E.G.over){E.act(a);E.act('hide');}
assert(E.G.over&&btn('.recap'),'campaign ends with a recap');
console.log('campaign turns',turns,'result',E.G.over?.kind);

// Complete the rescue using the same taps and buttons available to a player.
click(btn('#modal [data-act="hide"]'));click(btn('#dock [data-act="help"]'));click(btn('#modal [data-act="rescue"]'));
G=E.G;
const {origin,ridge}=G.rescue,scout=G.units.find(u=>u.k==='C');
assert(!G.players[0].explored[ridge],'ridge starts outside of sight');
tap(scout.i);tap(ridge-1);
assert(E.S.unit===scout.id&&G.players[0].explored[ridge],'single tap selects the scout and movement reveals the ridge');
click(btn('#side [data-act="selcity"]'));click(btn('#pop [data-a="routes"]'));
assert(btn('.route-option[aria-pressed="true"]').textContent.includes('Highwater Ridge'),'evacuation route leads to the ridge');
click(btn('[data-act="evac"]'));click(btn('[data-act="evac"]'));
const convoy=G.units.find(u=>u.k==='R');
for(let i=0;i<6&&convoy.i!==ridge;i++){
  const route=E.S.routes.find(r=>r.i===ridge);
  assert(route,'a route is plotted as the convoy travels');
  const next=route.path.findLast(i=>E.S.moves.includes(i));
  if(next!==undefined)tap(next);
  if(convoy.i!==ridge)click(btn('#endm'));
}
click(btn('#pop [data-act="found"]'));
assert(G.over?.kind==='rescue'&&G.rescue.arrived===4,'all four people reached the ridge and won the rescue');
assert(G.cityAt[origin]<0&&G.recap.evacuated===1&&G.recap.resettled===4,'recap reflects evacuation and arrival');
assert(w.localStorage.getItem('ebb-save-v1')&&w.localStorage.getItem('ebb-rescue-v1'),'rescue uses a separate save');
console.log('rescue completed on turn',G.turn);

E.newGame(4417);
w.eval(`
  const testCity=citiesOf(G.players[0])[0];
  testCity.pop=7;
  const testConvoy=spawn(G.players[0],'R',testCity.i,4);
  act('selunit',testConvoy.id);
`);
click(btn('#pop [data-act="join"]'));
assert(E.G.cities[0].pop===8&&E.G.units.find(u=>u.k==='R').pop===3,'joining a nearly full city preserves the overflow');
assert(w.eval(`
  (()=>{
    const ally=G.cities.find(c=>c.owner===1);
    const from=NB[ally.i].find(i=>!isWater(i)&&G.cityAt[i]<0);
    const convoy=spawn(G.players[0],'R',from,3);
    ally.pop=7;
    const refused=!moveOptions(convoy).set.includes(ally.i);
    G.treaty[1]=G.treaty[PN]=1;
    return refused&&moveUnit(convoy,ally.i)&&joinCity(convoy)&&ally.pop===8&&convoy.pop===2;
  })();
`),'a treaty admits a convoy to an allied garrisoned city and preserves the overflow');
w.eval(`
  const testCity=citiesOf(G.players[0])[0];
  G.elev[testCity.i]=G.SEA[TURNS]+1;
  G.turn=TURNS;
  act('selcity',testCity.id);
`);
assert(btn('#pop').textContent.includes('Safe through turn 100')&&!btn('#endt').textContent.includes('at risk'),'safe cities stay safe in the last turn');

E.newGame(4417);
click(btn('#pop [data-act="survey"]'));
assert(btn('#modal').textContent.includes('Fertile basin')&&btn('#modal').textContent.includes('Higher ridge'),'opening compares two sites');
click(btn('#modal [data-a="ridge"]'));
assert(E.G.opening.choice==='ridge'&&E.S.hex===E.G.opening.ridge.i,'chosen site is saved and centered on the map');
click(btn('#side [data-act="selcity"]'));
click(btn('#pop [data-a="production"]'));
click(btn('#pop [data-b="C"]'));
click(btn('#advance'));
assert(E.G.turn===4&&E.G.units.filter(u=>u.o===0&&u.k==='C').length===2&&btn('#toast').textContent.includes('production order'),'advance stops when production completes');

// Use a known reachable coast and neighboring host to test the full offer flow.
E.newGame(4417);
w.eval(`
  G.cities=[];G.units=[];
  for(const p of G.players.slice(2))p.alive=false;
  G.elev.fill(5);
  G.elev[140]=G.SEA[9];
  const h=G.players[0],ally=G.players[1];
  h.res.s=12;h.explored.fill(1);ally.stance=2;
  const origin=addCity(h,140),host=addCity(ally,144);
  origin.pop=4;host.pop=4;host.fb=100;
  spawn(ally,'W',host.i);calcCity(origin);calcCity(host);refreshFt();
  proposeShelter();renderAll();
`);
click(btn('#advance'));
assert(E.G.turn===1&&btn('#toast').textContent.includes('shelter offer'),'advance pauses for an unanswered shelter offer');
click(btn('#side [data-act="diplo"]'));
assert(btn('#modal').textContent.includes('Pay 6 stone to reserve 3 beds'),'offer states its cost and capacity');
click(btn('#modal [data-b="accept"]'));
assert(E.G.shelters[0].status==='accepted'&&E.G.players[0].res.s===6,'accepting charges the guest once');
click(btn('#modal [data-act="hide"]'));
assert(w.eval(`
  (()=>{
    const deal=G.shelters[0],host=cityById(deal.city),guest=G.players[0];
    const convoy=evacuate(citiesOf(guest)[0]);
    const route=evacuationRoutes(convoy,null).find(r=>r.i===host.i);
    if(!route||!orderConvoy(convoy,route))return false;
    for(let i=0;i<5&&convoy.order;i++)nextTurn();
    return convoy.i===host.i&&joinCity(convoy)&&convoy.pop===1&&deal.status==='fulfilled'&&deal.remaining===0;
  })();
`),'a paid convoy travels to a garrisoned host and uses exactly its reserved beds');
assert(E.G.journeys[0].arrivals[0].count===3,'the migration records arrivals at the host city');
assert(w.eval(`
  (()=>{
    const deal=G.shelters[0],ally=G.players[deal.host],human=G.players[0];
    G.turn=deal.accepted+8;
    const source=addCity(ally,153),shelter=addCity(human,156);
    source.pop=3;shelter.pop=4;
    G.elev[source.i]=G.SEA[G.turn+8];
    ally.res.s=50;refreshFt();proposeShelter();
    const request=G.shelters.find(s=>s.host===0&&s.status==='pending');
    if(!request)return false;
    answerShelter(request.id,true);
    for(let i=0;i<4&&request.remaining;i++)nextTurn();
    return request.status==='fulfilled'&&request.remaining===0&&G.log.some(e=>e.m.startsWith('3 refugees joined '+shelter.name));
  })();
`),'the same rival later requests beds and sends a real convoy when accepted');

E.act('help');click(btn('#modal [data-act="ridge"]'));
G=E.G;
const distance=w.eval('dist');
assert(G.scenario.deadline===25&&G.cities.length===3,'short scenario opens with three towns and a 25-turn deadline');
for(const [index,unit] of G.units.slice().entries()){
  E.act('selunit',unit.id);
  const target=G.scenario.ridge[index];
  E.onTile(E.S.moves.slice().sort((a,b)=>distance(a,target)-distance(b,target))[0]);
}
for(const [index,origin] of G.scenario.origins.entries()){
  const city=G.cities.find(c=>c.i===origin);
  E.act('selcity',city.id);click(btn('#pop [data-a="routes"]'));
  click(btn('#pop [data-act="evac"]'));click(btn('#pop [data-act="evac"]'));
  const site=G.scenario.ridge[index];
  click(btn('#pop [data-act="route"][data-a="'+site+'"]'));
  click(btn('#pop [data-act="order"]'));
}
const ordered=G.units.find(u=>u.order?.legs[0].turn===2);
const crossing=ordered.order.legs[0].path[0],originalHeight=G.elev[crossing];
G.elev[crossing]=(G.SEA[1]+G.SEA[2])/2;
click(btn('#advance'));
assert(G.turn===1&&btn('#toast').textContent.includes('about to be blocked'),'advance pauses before an approved route floods');
G.elev[crossing]=originalHeight;
click(btn('#advance'));
assert(G.turn<10&&btn('#toast').textContent.includes('Convoy arrived'),'advance stops for a convoy arrival');
for(let turn=0;turn<25&&!G.over;turn++){
  for(const convoy of G.units.filter(u=>u.k==='R'&&!u.order)){
    E.act('selunit',convoy.id);
    const found=btn('#pop [data-act="found"][data-b="legacy"]');
    if(found)click(found);
  }
  click(btn('#endm'));
}
assert(G.over?.kind==='ridge'&&G.over.score===12&&G.turn===25,'Last Ridge scores the 12 original residents at turn 25');
assert(G.cities.some(c=>c.name==='New Saltmere'),'a convoy can carry its city name to the new settlement');
assert(w.localStorage.getItem('ebb-ridge-v1')&&w.localStorage.getItem('ebb-ridge-best-v1-4417')==='12','ridge saves and seed-specific best scores persist');
click(btn('#modal [data-act="share"]'));
assert(btn('#share-url').value.endsWith('#ridge=4417&score=12'),'the share link carries the scenario seed and score to beat');
console.log('Last Ridge score',G.over?.score);
if(errors.length){console.log(errors.join('\n'));process.exit(1);}
console.log('no window errors');
