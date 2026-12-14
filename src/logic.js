'use strict';
const W=20,H=14,N=W*H,TURNS=100,PN=4;
const DIRS=[[[1,0],[0,-1],[-1,-1],[-1,0],[-1,1],[0,1]],[[1,0],[1,-1],[0,-1],[-1,0],[0,1],[1,1]]];
const NB=[],DIST=new Uint8Array(N*N);
(function(){
  for(let i=0;i<N;i++){const q=i%W,r=(i/W)|0,a=[];for(const[dq,dr]of DIRS[r&1]){const nq=q+dq,nr=r+dr;if(nq>=0&&nq<W&&nr>=0&&nr<H)a.push(nr*W+nq);}NB.push(a);}
  const cube=i=>{const q=i%W,r=(i/W)|0,x=q-((r-(r&1))>>1);return[x,r,-x-r];};
  for(let a=0;a<N;a++){const A=cube(a);for(let b=0;b<N;b++){const B=cube(b);DIST[a*N+b]=Math.max(Math.abs(A[0]-B[0]),Math.abs(A[1]-B[1]),Math.abs(A[2]-B[2]));}}
})();
const dist=(a,b)=>DIST[a*N+b];
let G=null;

const UT={
  W:{n:'Warrior',str:4,mp:2,cost:24,land:1},
  C:{n:'Scout',str:1,mp:3,cost:16,land:1},
  T:{n:'Settler',str:1,mp:2,cost:45,land:1},
  R:{n:'Refugees',str:1,mp:2,land:1},
  K:{n:'Skiff',str:3,mp:3,cost:40,t:4,land:0},
  S:{n:'Warship',str:6,mp:3,cost:70,t:6,l:3,land:0}
};
const TECHS=[];
(function(){
  const add=(b,pre,list)=>list.forEach((x,k)=>TECHS.push({id:pre+(k+1),b,tier:k+1,n:x[0],d:x[1],fx:x[2],cost:[30,42,54,66,78,90][k]}));
  add('Walls','w',[['Embankments','Sea walls up to level 2',f=>f.wallCap=2],['Cofferdams','+0.2 m per wall level',f=>f.wallPer+=0.2],['Pumps','Wall upkeep -40%',f=>f.upk=0.6],['Tidal gates','Sea walls up to level 3',f=>f.wallCap=3],['Storm barriers','+0.3 m per wall level',f=>f.wallPer+=0.3],['Terracing','City centres +1 m',f=>f.terr=1]]);
  add('Ships','s',[['Reed skiffs','Build skiffs',f=>f.skiff=1],['Barges','Land units cross water, 2 moves a hex',f=>f.barge=1],['Navigation','Ships +1 move',f=>f.shipMove+=1],['Ironclads','Build warships',f=>f.warship=1],['Fisheries','Drowned hexes give 1 food',f=>f.fish=1],['Armada','Ships +2 strength',f=>f.shipStr+=2]]);
  add('Salvage','l',[['Diving bells','Drowned land gives salvage',f=>f.dive=1],['Cranes','+10% production',f=>f.crane=1],['Scrap alloys','Land units +2 strength',f=>f.str+=2],['Reclamation','Drowned hexes give stone',f=>f.reclaim=1],['Deep dredging','+1 salvage per drowned hex',f=>f.dredge=1],['Salvage works','+2 research per city',f=>f.rpc=2]]);
  add('Ark','a',[['Keel','Ark stage 1',f=>f.ark=1],['Ribs','Ark stage 2',f=>f.ark=2],['Hull','Ark stage 3',f=>f.ark=3],['Provisions','Ark stage 4',f=>f.ark=4],['Star charts','Ark stage 5',f=>f.ark=5],['Logistics','Ark costs -20%',f=>f.arkDisc=0.8]]);
})();
const TECH={};TECHS.forEach(t=>TECH[t.id]=t);
const PERS={
  Human:{col:'#E3B04B',walls:1,ark:1,war:.5,expand:1,tw:{Walls:2,Ships:1.5,Salvage:2,Ark:2}},
  Hoarder:{col:'#5FD3A5',walls:1.5,ark:.9,war:.2,expand:.8,tw:{Walls:3,Salvage:2,Ark:1.5,Ships:.5}},
  Zealot:{col:'#B48CFF',walls:1,ark:1.6,war:.6,expand:.9,tw:{Ark:3,Walls:2,Salvage:1,Ships:1}},
  Merchant:{col:'#F08A3C',walls:1.1,ark:.8,war:.15,expand:1.2,tw:{Ships:3,Salvage:2,Walls:1.5,Ark:1}},
  Raider:{col:'#E86FA8',walls:.8,ark:.7,war:1.4,expand:1,tw:{Ships:2.5,Salvage:2.5,Walls:1,Ark:.8}}
};
const POOL={Human:['Saltmere','Highwater','Marrow Quay','Cairnhold','Tidewatch','Greyfold','Ashmouth','Kelp End','Brineton','Stormrest','Dunlin','Harrow Ness'],
 Hoarder:['Vaultmoor','Hoardhill','Cask','Granary Cross','Ironstow','Deepstore','Lockhaven','Stoneholt'],
 Zealot:['Sanctum','Pilgrim Rest','Covenant','Ashgate','Vesper','Litany','Halo Point','Verity'],
 Merchant:['Marketside','Tollgate','Quayhaven','Silverdock','Barter','Counting House','Spice End','Ledgerwick'],
 Raider:['Gallow Bay','Redtide','Wreckhold','Drakemouth','Scourhaven','Reaver Rock','Blackwake','Cutwater']};
const ARKCOST=[80,110,140,170,200];
const CITY_CAPACITY=8;
const NEW_CITY_CAPACITY=5;

function rnd(){G.rs=(G.rs+0x6D2B79F5)|0;let t=Math.imul(G.rs^(G.rs>>>15),1|G.rs);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;}
const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function glog(m,c){G.log.push({t:G.turn,m,c:c||''});if(G.log.length>80)G.log.shift();}

const cityById=id=>G.cities.find(c=>c.id===id);
const unitById=id=>G.units.find(u=>u.id===id);
const citiesOf=p=>G.cities.filter(c=>c.owner===p.id);
const unitsOf=p=>G.units.filter(u=>u.o===p.id);
const atWar=(a,b)=>a!==b&&G.war[a*PN+b]===1;
const isWater=i=>G.elev[i]<G.SEA[G.turn];
const lastTurn=()=>G.scenario?.deadline??G.rescue?.deadline??TURNS;
const effElev=c=>{const p=G.players[c.owner];return G.elev[c.i]+c.wall*p.fx.wallPer+p.fx.terr;};
function floodTurn(e,from=G.turn){const end=lastTurn();for(let t=from;t<=end;t++)if(G.SEA[t]>e)return t;return end+1;}
const totalPop=p=>citiesOf(p).reduce((a,c)=>a+c.pop,0)+unitsOf(p).reduce((a,u)=>a+(u.k==='R'?u.pop:0),0);
const arkPopulation=p=>Math.ceil(0.6*Math.max(p.peak,totalPop(p)));
const hpMax=u=>(u.k==='R'||u.k==='T')?5:10;
const maxMp=u=>UT[u.k].mp+(UT[u.k].land?0:G.players[u.o].fx.shipMove);
const has=(p,id)=>p.techs.indexOf(id)>=0;
const techAvail=(p,t)=>!has(p,t.id)&&(t.tier===1||has(p,t.id[0]+(t.tier-1)));
function calcFx(p){const f={wallCap:1,wallPer:0.5,upk:1,terr:0,fish:0,dive:0,reclaim:0,dredge:0,barge:0,shipMove:0,shipStr:0,str:0,crane:0,rpc:0,ark:0,arkDisc:1,skiff:0,warship:0};for(const id of p.techs)TECH[id].fx(f);p.fx=f;}

const newRecap=()=>({resettled:0,evacuated:0,drowned:0,captured:0,lostAtSea:0,events:[]});
function recordEvent(kind,m,count=0){
  G.recap??=newRecap();
  if(kind==='evac')G.recap.evacuated++;
  if(kind==='flood')G.recap.drowned++;
  if(kind==='captured')G.recap.captured++;
  if(kind==='resettled')G.recap.resettled+=count;
  if(kind==='flood'||kind==='convoyLost')G.recap.lostAtSea+=count;
  G.recap.events.push({kind,m,count,t:G.turn});
}

/* ---------- setup ---------- */
function newGame(seed){
  seed=(seed|0)||1;
  G={seed,rs:(Math.imul(seed,2654435761)>>>0)|0,turn:1,over:null,cities:[],units:[],log:[],recap:newRecap(),journeys:[],shelters:[],nid:1,pact:-1,war:new Uint8Array(PN*PN),trade:new Uint8Array(PN*PN),treaty:new Uint8Array(PN*PN),warStart:new Int16Array(PN*PN),peaceOffer:[0,0,0,0]};
  G.expo=1.3+rnd()*0.6;
  G.SEA=[0];for(let t=1;t<=TURNS+1;t++)G.SEA[t]=0.4+5.6*Math.pow(Math.min(t,TURNS)/TURNS,G.expo);
  genMap();makePlayers();
  computeOwner();for(const p of G.players)calcFx(p);
  for(const c of G.cities)calcCity(c);
  for(const p of G.players)p.inc=incomeFor(p,citiesOf(p));
  startTurn();updateFog();refreshFt();
  G.opening=openingSurvey();
  glog('The tide is turning. Find high ground.','');
  return G;
}
function newRescue(seed){
  newGame(seed);
  delete G.opening;
  const direction=(G.seed&1)?1:-1;
  const along=(step,row=7)=>row*W+9+direction*step;
  const origin=along(0),ridge=along(5);
  G.rescue={deadline:10,origin,ridge,arrived:0,goal:4};
  G.SEA=[0,0.4,0.65,0.9,1.2,1.5,1.85,2.15,2.4,2.65,2.9];
  G.elev.fill(0.15);
  for(let i=0;i<N;i++){
    const low=2.25-dist(i,origin)*0.75;
    const high=4.5-dist(i,ridge)*0.95;
    G.elev[i]=Math.max(G.elev[i],low,high);
  }
  G.elev[origin]=1.7;
  G.elev[along(1)]=1.75;
  G.elev[along(2)]=1.65;
  G.elev[along(3)]=2.25;
  G.elev[along(2,6)]=3.1;
  G.elev[along(3,6)]=3.45;
  for(let i=0;i<N;i++)G.wasLand[i]=Number(G.elev[i]>=G.SEA[1]);
  G.cities=[];G.units=[];G.log=[];G.nid=1;
  G.players=G.players.map((p,i)=>mkPlayer(i,p.pers,i===0));
  for(const p of G.players.slice(1))p.alive=false;
  const human=G.players[0],city=addCity(human,origin);
  city.pop=G.rescue.goal;human.peak=city.pop;
  spawn(human,'C',along(1));
  calcCity(city);human.inc=incomeFor(human,[city]);updateFog();refreshFt();
  glog('Scout the ridge, then bring Saltmere’s people to high ground.');
  return G;
}
function newLastRidge(seed,target=0){
  newGame(seed);
  delete G.opening;
  const deadline=25,rows=[3,7,11],flip=Boolean(G.seed&1),offset=ri(-1,1);
  const hex=(q,r)=>r*W+(flip?W-1-q:q);
  const origins=rows.map(r=>hex(5+offset,r)),ridge=rows.map(r=>hex(12+offset,r));
  G.scenario={deadline,origins,ridge,total:12,target};
  const slope=1.05+rnd()*.25;
  G.SEA=Array.from({length:deadline+1},(_,t)=>.4+4.2*Math.pow(t/deadline,slope));
  for(let i=0;i<N;i++){
    const crest=Math.max(...ridge.map(j=>6-dist(i,j)*.7));
    const shore=Math.max(...origins.map((j,n)=>2.1+n*.55-dist(i,j)*.57));
    G.elev[i]=Math.max(.12,crest,shore);
  }
  for(const [n,r] of rows.entries()){
    for(let q=6;q<12;q++){
      const i=hex(q+offset,r);
      G.elev[i]=Math.max(G.elev[i],2.65+n*.38+(q-6)*.28);
    }
    for(let dr=-1;dr<=1;dr++)G.elev[hex(13+offset,r+dr)]=2.9+n*.12+Math.abs(dr)*.15;
  }
  for(let i=0;i<N;i++)G.wasLand[i]=Number(G.elev[i]>=G.SEA[1]);
  G.cities=[];G.units=[];G.log=[];G.nid=1;
  G.players=G.players.map((p,i)=>mkPlayer(i,p.pers,i===0));
  for(const p of G.players.slice(1))p.alive=false;
  const human=G.players[0];
  origins.forEach((i,n)=>{
    const c=addCity(human,i);c.pop=4;c.residents=4;
    spawn(human,'C',hex(6+offset,rows[n]));
  });
  for(const c of G.cities)calcCity(c);
  human.peak=12;human.inc=incomeFor(human,G.cities);
  for(const i of ridge)human.explored[i]=1;
  startTurn();updateFog();refreshFt();
  glog('Bring the twelve original residents to settlements above the final tide.');
  return G;
}

function openingSurvey(){
  const p=G.players[0],home=citiesOf(p)[0];
  const R=reach({id:-1,o:0,k:'T',i:home.i},7);
  const sites=[];
  for(let i=0;i<N;i++){
    if(R.dist[i]<3||isWater(i)||G.cities.some(c=>dist(c.i,i)<3))continue;
    const y=tileY(i,p),near=NB[i].map(j=>tileY(j,p));
    sites.push({i,food:y.f+near.reduce((a,v)=>a+v.f,0),stone:y.s+near.reduce((a,v)=>a+v.s,0),flood:G.ft[i],distance:R.dist[i]});
  }
  const ridge=sites.slice().sort((a,b)=>b.flood-a.flood||b.stone-a.stone||a.distance-b.distance)[0];
  if(!ridge)return null;
  const basin=sites.filter(s=>s.i!==ridge.i&&s.flood<ridge.flood&&s.flood>=22)
    .sort((a,b)=>b.food-a.food||a.distance-b.distance||b.flood-a.flood)[0];
  if(!basin)return null;
  for(const site of [basin,ridge])p.explored[site.i]=1;
  return {basin,ridge,choice:'',settled:false};
}

function ridgeScore(){
  return citiesOf(G.players[0]).filter(c=>effElev(c)>=G.SEA[lastTurn()]).reduce((sum,c)=>sum+(c.residents||0),0);
}
function genMap(){
  const pk=[];
  const place=(n,minD,hr,sr)=>{let tries=0,out=[];while(out.length<n&&tries<800){tries++;const q=ri(2,W-3),r=ri(2,H-3),i=r*W+q;if(pk.every(p=>dist(p.i,i)>=minD)){const pp={i,h:hr[0]+rnd()*(hr[1]-hr[0]),s:sr[0]+rnd()*(sr[1]-sr[0])};pk.push(pp);out.push(pp);}}return out;};
  let mains=[];for(let md=7;mains.length<4&&md>=3;md--)mains=mains.concat(place(4-mains.length,md,[6.2,7.8],[1.5,1.9]));
  place(4,4,[3.2,5.2],[1.2,1.5]);
  G.elev=new Float32Array(N);
  for(let i=0;i<N;i++){let e=0.55+(rnd()-0.5)*0.8;for(const p of pk){const d=dist(p.i,i);e+=p.h*Math.exp(-d*d/(2*p.s*p.s));}G.elev[i]=e;}
  G.mains=mains.map(m=>m.i);
  G.wasLand=new Uint8Array(N);for(let i=0;i<N;i++)G.wasLand[i]=G.elev[i]>=G.SEA[1]?1:0;
  G.ft=new Int16Array(N);
}
function mkPlayer(id,pers,human){
  const p={id,name:human?'You':pers,pers,col:PERS[pers].col,human:!!human,alive:true,res:{t:8,s:4,l:0},techs:[],cur:null,rp:0,mood:0,fx:{},peak:1,arkStage:0,arkCity:-1,named:0,stance:1,gift:0,inc:{f:0,t:0,s:0,l:0,rp:0,up:0},explored:new Uint8Array(N),vis:new Uint8Array(N)};
  calcFx(p);return p;
}
function makePlayers(){
  const names=['Hoarder','Zealot','Merchant','Raider'];
  for(let i=names.length-1;i>0;i--){const j=ri(0,i);[names[i],names[j]]=[names[j],names[i]];}
  G.players=[mkPlayer(0,'Human',true)];
  for(let k=0;k<3;k++){const p=mkPlayer(k+1,names[k],false);p.stance={Hoarder:1,Zealot:1,Merchant:2,Raider:0}[names[k]];G.players.push(p);}
  const mains=G.mains.slice();for(let i=mains.length-1;i>0;i--){const j=ri(0,i);[mains[i],mains[j]]=[mains[j],mains[i]];}
  G.players.forEach((p,k)=>{
    const m=mains[k%mains.length];const i=startSpot(m);
    const c=addCity(p,i);
    spawn(p,'W',i);
    if(p.human){const s=NB[i].find(j=>!isWater(j)&&G.cityAt[j]<0);spawn(p,'C',s!==undefined?s:i);}
  });
}
function startSpot(m){
  let best=-1,bd=1e9;
  for(const tol of [0,1]){
    for(let i=0;i<N;i++){
      if(G.elev[i]<G.SEA[1]+0.3)continue;const d=dist(m,i);
      if(d<2||d>3+tol)continue;if(G.cities.some(c=>dist(c.i,i)<5))continue;
      const e=G.elev[i];if(!tol&&(e<1.8||e>3.8))continue;
      const sc=Math.abs(e-2.6)+rnd()*0.3;if(sc<bd){bd=sc;best=i;}
    }
    if(best>=0)break;
  }
  return best>=0?best:m;
}
function addCity(p,i){
  const pool=POOL[p.pers];const nm=pool[p.named%pool.length]+(p.named>=pool.length?' II':'');p.named++;
  const c={id:G.nid++,owner:p.id,i,name:nm,pop:1,fb:0,wall:0,hp:18,build:null,y:{f:0,t:0,s:0,l:0},prod:0,sur:0,work:[]};
  G.cities.push(c);computeOwner();return c;
}
function spawn(p,k,i,pop){
  const u={id:G.nid++,o:p.id,k,i,hp:hpMax({k}),mp:0,pop:k==='R'?(pop||1):0,fort:0,goal:-1,mode:''};
  u.mp=maxMp(u);G.units.push(u);return u;
}
function computeOwner(){
  G.own=new Int8Array(N).fill(-1);G.ownCity=new Int16Array(N).fill(-1);G.cityAt=new Int16Array(N).fill(-1);
  for(const c of G.cities)G.cityAt[c.i]=c.id;
  for(let i=0;i<N;i++){let bd=9,bc=null;for(const c of G.cities){const d=dist(c.i,i);if(d<=2&&d<bd){bd=d;bc=c;}}if(bc){G.own[i]=bc.owner;G.ownCity[i]=bc.id;}}
}
function refreshFt(){for(let i=0;i<N;i++)G.ft[i]=floodTurn(G.elev[i],G.turn);}

/* ---------- economy ---------- */
function tileY(i,p){
  const h=G.elev[i]-G.SEA[G.turn];const y={f:0,t:0,s:0,l:0};
  if(h<0){if(!G.wasLand[i])return y;if(p.fx.fish)y.f=1;if(p.fx.dive)y.l=1+(p.fx.dredge?1:0);if(p.fx.reclaim)y.s=1;return y;}
  if(h<1.2){y.f=3;return y;}if(h<2.8){y.f=2;y.t=2;return y;}if(h<4.5){y.f=1;y.t=1;y.s=2;return y;}y.s=3;return y;
}
function calcCity(c){
  const p=G.players[c.owner];const tiles=[];
  for(let i=0;i<N;i++)if(G.ownCity[i]===c.id&&i!==c.i){const y=tileY(i,p);tiles.push({i,y,s:y.f*1.3+y.t+y.s*0.9+y.l*2});}
  tiles.sort((a,b)=>b.s-a.s);
  const y=tileY(c.i,p);const k=Math.min(tiles.length,c.pop+1);
  c.work=tiles.slice(0,k).map(t=>t.i);
  for(let j=0;j<k;j++){const t=tiles[j].y;y.f+=t.f;y.t+=t.t;y.s+=t.s;y.l+=t.l;}
  y.f+=1;c.y=y;c.sur=y.f-2*c.pop;
  const mm=1+0.1*clamp(p.mood,-3,2);
  c.prod=(1+c.pop*0.8+y.t*0.7+y.s*0.4)*mm*(p.fx.crane?1.1:1)*(p.human||p._sim?1:0.85);
}
function buildInfo(c,k){
  const p=G.players[c.owner],f=p.fx;let cost=0,need={},ok=true,why='';
  if(k==='wall'){cost=14*(c.wall+1);need.t=6*(c.wall+1);if(c.wall>=f.wallCap){ok=false;why='At wall cap';}}
  else if(k==='ark'){const s=p.arkStage+1;if(s>5){ok=false;why='Ark complete';}else{cost=Math.round(ARKCOST[s-1]*f.arkDisc);need.s=8*s;if(f.ark<s){ok=false;why='Needs Ark tech '+s;}else if(p.arkCity>=0&&p.arkCity!==c.id){ok=false;why='Ark is elsewhere';}else if(effElev(c)<4.8){ok=false;why='Needs 4.8 m elevation';}}}
  else if(UT[k]&&k!=='R'){const u=UT[k];cost=u.cost;if(u.t)need.t=u.t;if(u.l)need.l=u.l;
    if(k==='T'&&c.pop<2){ok=false;why='Needs pop 2';}
    if(k==='K'&&!f.skiff){ok=false;why='Needs Reed skiffs';}
    if(k==='S'&&!f.warship){ok=false;why='Needs Ironclads';}
    if((k==='K'||k==='S')&&ok&&!NB[c.i].some(j=>isWater(j))){ok=false;why='Needs a coast';}}
  else{ok=false;why='Unknown';}
  const afford=Object.keys(need).every(r=>p.res[r]>=need[r]);
  return{ok,cost,need,afford,why};
}
function setBuild(c,k){const i=buildInfo(c,k);if(!i.ok)return false;const keep=c.build?c.build.p:(c.carry||0);c.carry=0;c.build={k,p:keep};return true;}
function placeFor(c,k){
  const land=UT[k].land,cap=i=>G.units.filter(u=>u.i===i).length;
  if(land&&(k!=='R'||!isWater(c.i))&&cap(c.i)<2)return c.i;
  for(const j of NB[c.i]){if(!!land===!isWater(j)&&cap(j)===0&&G.cityAt[j]<0)return j;}
  return -1;
}
function completeBuild(c){
  const p=G.players[c.owner],b=c.build,info=buildInfo(c,b.k);
  if(!info.ok){if(b.k==='wall'||b.k==='ark')c.build=null;return;}
  if(b.p<info.cost||!info.afford)return;
  if(b.k==='wall'){c.wall++;if(p.human)glog(c.name+' raised sea wall level '+c.wall+'.','good');}
  else if(b.k==='ark'){p.arkStage++;p.arkCity=c.id;const m=(p.human?'Your':p.name+"'s")+' Ark reached stage '+p.arkStage+' of 5.';glog(m,p.human?'good':'');if(p.human)recordEvent('ark',m,p.arkStage);}
  else{const at=placeFor(c,b.k);if(at<0)return;if(b.k==='T'){if(c.pop<2)return;c.pop--;}spawn(p,b.k,at);if(p.human)glog(c.name+' built a '+UT[b.k].n.toLowerCase()+'.','');}
  for(const r in info.need)p.res[r]-=info.need[r];
  const left=b.p-info.cost;
  if(b.k==='wall'||b.k==='ark'||p.human){c.build=null;c.carry=Math.max(0,Math.min(left,info.cost));}else b.p=left;
}
function incomeFor(p,cs){
  const inc={f:0,t:0,s:0,l:0,rp:0,up:0};
  for(const c of cs){
    inc.rp+=Math.floor(c.pop*0.5)+1+p.fx.rpc;inc.f+=c.sur;
    inc.t+=c.y.t*0.5;inc.s+=c.y.s*0.5;inc.l+=c.y.l;
    inc.up+=c.wall*c.wall*0.6*p.fx.upk;
  }
  let partners=0;for(const q of G.players)if(q!==p&&q.alive&&G.trade[p.id*PN+q.id]&&!atWar(p.id,q.id))partners++;
  inc.t+=2*partners;inc.l+=partners;inc.rp+=inc.l;
  return inc;
}
function economy(p){
  const cs=citiesOf(p);
  for(const c of cs){
    calcCity(c);
    c.fb+=c.sur;if(c.fb>=8+4*c.pop){if(c.pop<CITY_CAPACITY-reservedBeds(c))c.pop++;c.fb=0;}else if(c.fb<-6){if(c.pop>1)c.pop--;c.fb=0;}
    if(c.residents>c.pop)c.residents=c.pop;
    if(c.build){c.build.p+=c.prod;completeBuild(c);}
  }
  const inc=incomeFor(p,cs);
  p.res.t+=inc.t;p.res.s+=inc.s-inc.up;p.res.l+=inc.l;
  if(p.res.s<0){let w=null;for(const c of cs)if(c.wall>0&&(!w||c.wall>w.wall))w=c;if(w){w.wall--;if(p.human)glog('Unpaid upkeep: '+w.name+"'s sea wall fell to level "+w.wall+'.','bad');}p.res.s=0;}
  p.inc=inc;p.rp+=inc.rp;
  if(p.cur){const t=TECH[p.cur];if(p.rp>=t.cost){p.rp-=t.cost;p.techs.push(t.id);calcFx(p);p.cur=null;if(p.human)glog('Researched '+t.n+'. '+t.d+'.','good');}}
  p.mood+=clamp(-p.mood,-0.25,0.25);
  p.peak=Math.max(p.peak,totalPop(p));
}

/* ---------- movement and combat ---------- */
function canEnd(u,j,turn=G.turn,draft=null){
  const land=UT[u.k].land;if(!!land===(G.elev[j]<G.SEA[turn]))return false;
  const others=G.units.filter(x=>x.i===j&&x.id!==u.id);
  const city=G.cityAt[j]>=0?cityById(G.cityAt[j]):null;
  const host=city&&joinRoom(u,city,turn,draft)>0?city.owner:u.o;
  if(others.some(x=>x.o!==u.o&&x.o!==host))return false;
  const cap=G.cityAt[j]>=0?2:1;return others.length<cap;
}
function reach(u,limit,{turn=G.turn,known=null,abandoned=-1,draft=null}={}){
  limit=limit===undefined?99:limit;
  const p=G.players[u.o],land=UT[u.k].land;
  const dist_=new Int16Array(N).fill(-1),prev=new Int16Array(N).fill(-1),done=new Uint8Array(N);
  const occ=new Array(N);for(const x of G.units)(occ[x.i]||(occ[x.i]=[])).push(x);
  dist_[u.i]=0;const open=[u.i];
  while(open.length){
    let bi=0;for(let k=1;k<open.length;k++)if(dist_[open[k]]<dist_[open[bi]])bi=k;
    const a=open.splice(bi,1)[0];if(done[a])continue;done[a]=1;
    const city=a===u.i||a===abandoned||G.cityAt[a]<0?null:cityById(G.cityAt[a]);
    if(city&&city.owner!==u.o)continue; // Visiting refugees can end here.
    for(const j of NB[a]){
      if(done[j]||(known&&!known[j]))continue;
      const w=G.elev[j]<G.SEA[turn];let cost=1;
      if(land){if(w){if(!p.fx.barge)continue;cost=2;}}else if(!w)continue;
      const nd=dist_[a]+cost;if(nd>limit)continue;
      const dest=j===abandoned||G.cityAt[j]<0?null:cityById(G.cityAt[j]);
      const visiting=dest&&dest.owner!==u.o&&joinRoom(u,dest,turn,draft)>0;
      if(dest&&dest.owner!==u.o&&!visiting)continue;
      if(occ[j]?.some(x=>x.o!==u.o&&!(visiting&&x.o===dest.owner)))continue;
      if(dist_[j]<0||nd<dist_[j]){dist_[j]=nd;prev[j]=a;open.push(j);}
    }
  }
  return{dist:dist_,prev};
}
function moveOptions(u){
  const R=reach(u,u.mp);const set=[];
  for(let j=0;j<N;j++)if(j!==u.i&&R.dist[j]>0&&R.dist[j]<=u.mp&&canEnd(u,j))set.push(j);
  return{R,set};
}
function enemyAt(u,i){
  const land=UT[u.k].land;
  const us=G.units.filter(x=>x.i===i&&x.o!==u.o&&atWar(u.o,x.o)&&(!land||UT[x.k].land));
  const c=G.cityAt[i]>=0?cityById(G.cityAt[i]):null;
  return{units:us,city:c&&c.owner!==u.o&&atWar(u.o,c.owner)?c:null};
}
function attackTargets(u,R){
  const out=[];if(u.mp<1||UT[u.k].str<2)return out;
  const seen={};
  const cand=[];for(let j=0;j<N;j++)if(j===u.i||(R.dist[j]>=0&&R.dist[j]<=u.mp-1&&canEnd(u,j)))cand.push(j);
  for(const j of cand)for(const e of NB[j]){if(seen[e])continue;const t=enemyAt(u,e);if(t.units.length||t.city){seen[e]=1;out.push({i:e,from:j});}}
  return out;
}
function ustr(u){const f=G.players[u.o].fx;return UT[u.k].str+(UT[u.k].land?(UT[u.k].str>=2?f.str:0):f.shipStr);}
function defStr(u,i){
  let s=ustr(u);const h=G.elev[i]-G.SEA[G.turn];if(h>=2.8)s*=1.25;
  if(G.cityAt[i]>=0){const c=cityById(G.cityAt[i]);if(c.owner===u.o)s+=3+2*c.wall;}
  return s*(0.5+0.5*u.hp/hpMax(u));
}
function attackHex(a,i){
  const t=enemyAt(a,i);if(!t.units.length&&!t.city)return false;
  if(!NB[a.i].includes(i))return false;
  const A=ustr(a)*(0.5+0.5*a.hp/hpMax(a));
  let d=null,D=0;
  for(const x of t.units){const s=defStr(x,i);if(s>D||!d){D=s;d=x;}}
  const roll=()=>0.75+0.5*rnd();
  if(d){
    const r=A/(A+D);const dd=Math.max(1,Math.round(8*r*roll())),da=Math.round(8*(1-r)*roll());
    d.hp-=dd;a.hp-=da;a.mp=0;a.fort=0;
    if(d.hp<=0){G.units=G.units.filter(x=>x!==d);noteLoss(d,a);if(UT[a.k].land&&a.hp>0&&!enemyAt(a,i).units.length&&!enemyAt(a,i).city&&canEnd(a,i)){a.i=i;}}
    if(a.hp<=0){G.units=G.units.filter(x=>x!==a);noteLoss(a,d);}
  }else{
    const c=t.city;D=4+2*c.wall;const r=A/(A+D);
    const dd=Math.max(1,Math.round(9*r*roll())),da=Math.round(5*(1-r)*roll());
    c.hp-=dd;a.hp-=da;a.mp=0;a.fort=0;
    if(a.hp<=0){G.units=G.units.filter(x=>x!==a);noteLoss(a,null);}
    else if(c.hp<=0){if(UT[a.k].land&&canEnd(a,i)){captureCity(a,c);}else c.hp=1;}
  }
  return true;
}
function noteLoss(dead,by){
  const p=G.players[dead.o];if(p.human||(by&&by.o===0))glog((p.human?'Your ':p.name+' ')+UT[dead.k].n.toLowerCase()+' was lost in battle.',p.human?'bad':'good');
  if(dead.k==='R'||dead.k==='T')checkEnd();
}
function captureCity(a,c){
  const old=G.players[c.owner],nw=G.players[a.o];
  glog(nw.name==='You'?'You captured '+c.name+'.':nw.name+' captured '+c.name+'.',(nw.human?'good':(old.human?'bad':'')));
  if(old.human)recordEvent('captured',nw.name+' captured '+c.name+'.');
  c.owner=a.o;c.pop=Math.max(1,c.pop-1);c.wall=0;c.hp=6;c.build=null;c.fb=0;
  if(old.arkCity===c.id){old.arkCity=-1;old.arkStage=0;}
  a.i=c.i;computeOwner();checkEnd();
}
function foundOk(u){
  if(u.k!=='T'&&!(u.k==='R'&&u.pop>=2))return false;
  if(isWater(u.i))return false;
  return !G.cities.some(c=>dist(c.i,u.i)<3);
}
function foundCity(u,carryName=false){
  if(!foundOk(u))return false;const p=G.players[u.o];
  const c=addCity(p,u.i);
  if(u.k==='R'){
    if(carryName&&u.originName){
      const name='New '+u.originName.replace(/^New /,'');
      c.name=G.cities.some(other=>other!==c&&other.name===name)?name+' '+c.id:name;
    }
    c.pop=Math.min(NEW_CITY_CAPACITY,u.pop);
    resettle(u,c,c.pop,' founded ');
  }else G.units=G.units.filter(x=>x!==u);
  calcCity(c);
  if(p.human&&G.opening&&!G.opening.settled){
    G.opening.settled=true;
    if(G.opening.choice&&G.opening[G.opening.choice].i===c.i)recordEvent('opening',c.name+' was founded on your surveyed '+G.opening.choice+'.');
  }
  glog((p.human?'You':p.name)+' founded '+c.name+'.',p.human?'good':'');return true;
}
function joinRoom(u,c,turn=G.turn,draft=null){
  if(!c||u.k!=='R')return 0;
  const deal=activeShelters(c,turn).find(s=>s.guest===u.o)||(draft?.city===c.id&&draft.guest===u.o&&draft.expires>=turn?draft:null);
  const remaining=deal?.remaining||0;
  const free=Math.max(0,CITY_CAPACITY-c.pop-reservedBeds(c,turn)+ (deal&&deal===draft?0:remaining));
  return c.owner===u.o||G.treaty[u.o*PN+c.owner]?free:Math.min(free,remaining);
}
function resettle(u,c,count,action){
  const residents=Math.min(u.residents||0,count);
  if(residents){c.residents=(c.residents||0)+residents;u.residents-=residents;}
  u.pop-=count;
  if(u.journey){
    const journey=G.journeys.find(j=>j.id===u.journey);
    if(journey){
      const prior=journey.arrivals.find(a=>a.city===c.id);
      if(prior)prior.count+=count;
      else journey.arrivals.push({city:c.id,i:c.i,name:c.name,count,turn:G.turn});
    }
  }
  if(!u.pop)G.units=G.units.filter(x=>x!==u);
  if(u.o===0){
    recordEvent('resettled',count+' refugees'+action+c.name+'.',count);
    if(G.rescue&&c.i===G.rescue.ridge)G.rescue.arrived+=count;
  }
}
function joinCity(u){
  const c=G.cityAt[u.i]>=0?cityById(G.cityAt[u.i]):null;if(!c||u.k!=='R')return false;
  const count=Math.min(u.pop,joinRoom(u,c));if(!count)return false;
  const rp=G.players[u.o],cp=G.players[c.owner];
  const deal=activeShelters(c).find(s=>s.guest===u.o);
  if(deal){
    const used=Math.min(count,deal.remaining);
    deal.remaining-=used;cp.res.s+=used*deal.rate;
    if(!deal.remaining)deal.status='fulfilled';
  }
  c.pop+=count;cp.mood=Math.max(-3,cp.mood-0.25*count);
  resettle(u,c,count,' joined ');calcCity(c);
  if(rp.human||cp.human)glog(count+' refugees joined '+c.name+'.'+(u.pop?' '+u.pop+' still travelling.':'')+(cp.human?' Unrest rises.':''));
  return true;
}
function evacuate(c){
  const p=G.players[c.owner];
  const at=placeFor(c,'R');
  if(at<0)return null;
  const u=spawn(p,'R',at,c.pop);u.mp=UT.R.mp;
  u.residents=c.residents||0;
  if(p.human){
    u.journey=c.id;u.originName=c.name;
    G.journeys.push({id:c.id,i:c.i,name:c.name,turn:G.turn,arrivals:[]});
  }
  G.cities=G.cities.filter(x=>x!==c);
  if(p.arkCity===c.id){p.arkCity=-1;p.arkStage=0;}
  computeOwner();
  if(p.human)recordEvent('evac',c.name+' was evacuated with '+u.pop+' people.',u.pop);
  glog((p.human?'You':p.name)+' evacuated '+c.name+' ('+u.pop+' people).',p.human?'':'');
  return u;
}
function moveUnit(u,j){
  const R=reach(u,u.mp);if(!(R.dist[j]>0&&R.dist[j]<=u.mp&&canEnd(u,j)))return false;
  u.mp-=R.dist[j];u.i=j;u.fort=0;delete u.order;return true;
}
function stepToward(u,target,R){
  R=R||reach(u,99);if(R.dist[target]<0)return false;
  const path=[];let k=target;while(k!==u.i){path.push(k);k=R.prev[k];if(k<0)return false;}
  path.reverse();let best=-1;
  for(const j of path){if(R.dist[j]<=u.mp){if(canEnd(u,j))best=j;}else break;}
  if(best<0)return false;u.mp-=R.dist[best];u.i=best;return true;
}

// Simulate movement on each turn's shoreline using explored terrain and current occupancy.
function evacuationRoutes(unit,city,draft=null){
  const origin=city?placeFor(city,'R'):unit.i;
  if(origin<0)return [];
  const u=unit||{id:-1,k:'R',o:city.owner,i:origin,mp:UT.R.mp,pop:city.pop};
  const known=u.o===0?G.players[u.o].explored:null;
  const end=lastTurn(), arrivals=new Map([[origin,{turn:G.turn,path:[origin],legs:[]}]]);
  let frontier=[origin];
  for(let turn=G.turn;turn<=end&&frontier.length;turn++){
    const next=[];
    for(const from of frontier){
      if(turn>G.turn&&G.elev[from]<G.SEA[turn])continue;
      const moves=turn===G.turn?u.mp:maxMp(u);
      const R=reach({...u,i:from},moves,{turn,known,abandoned:city?.i,draft});
      for(let i=0;i<N;i++){
        if(R.dist[i]<1||arrivals.has(i)||!canEnd(u,i,turn,draft))continue;
        const path=[];
        for(let j=i;j!==from;j=R.prev[j])path.push(j);
        path.reverse();
        const prior=arrivals.get(from);
        arrivals.set(i,{turn,path:prior.path.concat(path),legs:prior.legs.concat({turn,from,path})});
        const dest=cityById(G.cityAt[i]);
        if(!dest||dest.owner===u.o)next.push(i);
      }
    }
    if(turn===G.turn&&u.mp<maxMp(u))next.push(origin);
    frontier=next;
  }
  const routes=[];
  const ridgeSite=i=>i===G.rescue?.ridge?'Highwater Ridge':G.scenario?.ridge.includes(i)?'Ridge site '+(G.scenario.ridge.indexOf(i)+1):'';
  for(const [i,arrival] of arrivals){
    const dest=cityById(G.cityAt[i]);
    if(dest&&dest!==city){
      const room=joinRoom(u,dest,arrival.turn,draft);
      if(room&&floodTurn(effElev(dest))>arrival.turn)routes.push({...arrival,i,name:dest.name,room,flood:floodTurn(effElev(dest))});
    }else if(u.pop>=2&&G.cities.every(c=>c===city||dist(c.i,i)>=3)){
      const flood=floodTurn(G.elev[i]);
      if(flood>end||flood>arrival.turn+6)routes.push({...arrival,i,name:ridgeSite(i)||(flood>end?'Found a city on high ground':'Found a temporary settlement'),room:NEW_CITY_CAPACITY,flood});
    }
  }
  return routes.sort((a,b)=>Number(b.room>=u.pop)-Number(a.room>=u.pop)||Number(Boolean(ridgeSite(b.i)))-Number(Boolean(ridgeSite(a.i)))||b.flood-a.flood||a.turn-b.turn||b.room-a.room);
}

function orderConvoy(u,route){
  if(!route.legs.length)return false;
  u.order={target:route.i, name:route.name, city:G.cityAt[route.i],legs:route.legs};
  followConvoy(u);
  return true;
}
function convoyLegCost(u,leg,turn,mp){
  if(leg.turn!==turn||leg.from!==u.i||G.elev[u.i]<G.SEA[turn])return -1;
  const target=leg.path.at(-1),known=new Uint8Array(N);
  for(const i of leg.path)known[i]=1;
  const R=reach(u,mp,{known,turn});
  let i=target;
  for(const step of leg.path.slice().reverse()){
    if(i!==step)return -1;
    i=R.prev[i];
  }
  return i===u.i&&canEnd(u,target,turn)?R.dist[target]:-1;
}
function followConvoy(u){
  const order=u.order,leg=order?.legs[0];
  if(!leg)return;
  const dest=cityById(order.city);
  const lostShelter=order.city>=0&&(!dest||!joinRoom(u,dest));
  if(!lostShelter&&leg.turn>G.turn)return;
  const stop=()=>{delete u.order;if(u.o===0)glog('Convoy stopped. Review the route to '+order.name+'.','bad');};
  const cost=lostShelter?-1:convoyLegCost(u,leg,G.turn,u.mp);
  if(cost<1)return stop();
  u.mp-=cost;u.i=leg.path.at(-1);u.fort=0;order.legs.shift();
  if(order.legs.length)return;
  delete u.order;
  if(u.o===0)glog('Convoy arrived at '+order.name+'. Choose where to settle.','good');
  else if(dest)joinCity(u);
}

/* ---------- turn flow ---------- */
function startTurn(){
  for(const u of G.units){u.mp=maxMp(u);const heal=(G.cityAt[u.i]>=0?4:2);u.hp=Math.min(hpMax(u),u.hp+heal);}
  for(const c of G.cities)c.hp=Math.min(18,c.hp+3);
}
function applyTide(){
  const sea=G.SEA[G.turn];
  for(const c of G.cities.slice()){
    if(effElev(c)<sea){
      const p=G.players[c.owner];
      glog(c.name+' drowned'+(p.human?'. '+c.pop+' people were lost.':'.'),p.human?'bad':'');
      if(p.human)recordEvent('flood',c.name+' flooded with '+c.pop+' people still there.',c.pop);
      if(p.human)p.mood=Math.max(-3,p.mood-2);
      if(p.arkCity===c.id){p.arkCity=-1;p.arkStage=0;}
      G.cities=G.cities.filter(x=>x!==c);
    }
  }
  computeOwner();
  for(const u of G.units.slice()){
    if(UT[u.k].land&&isWater(u.i)){
      const s=NB[u.i].find(j=>!isWater(j)&&G.units.filter(x=>x.i===j).length===0&&(G.cityAt[j]<0||cityById(G.cityAt[j]).owner===u.o));
      if(s!==undefined)u.i=s;
      else{
        G.units=G.units.filter(x=>x!==u);
        if(u.o===0){
          if(u.k==='R')recordEvent('convoyLost',u.pop+' refugees were lost at sea.',u.pop);
          glog(u.k==='R'?u.pop+' refugees were lost at sea.':'A '+UT[u.k].n.toLowerCase()+' drowned.','bad');
        }
      }
    }
  }
}
function updateFog(){
  const p=G.players[0];p.vis.fill(0);
  const mark=(i,r)=>{for(let j=0;j<N;j++)if(dist(i,j)<=r){p.vis[j]=1;p.explored[j]=1;}};
  for(const c of G.cities)if(c.owner===0)mark(c.i,3);
  for(const u of G.units)if(u.o===0)mark(u.i,u.k==='C'?3:(UT[u.k].land?2:3+(p.fx.shipMove?1:0)));
}
function nextTurn(){
  if(G.over)return;
  for(const p of G.players)if(p.alive&&!p.human)aiTurn(p);
  for(const p of G.players)if(p.alive)economy(p);
  if(G.turn>=lastTurn()){
    if(G.scenario){const score=ridgeScore();endAs('ridge',score+' of '+G.scenario.total+' original residents reached lasting shelter.');G.over.score=score;}
    else if(G.rescue)endAs('defeat','The rescue deadline passed before everyone reached Highwater Ridge.');
    else endGame();
    return;
  }
  G.turn++;
  applyTide();refreshFt();refreshShelters();startTurn();
  for(const u of G.units.slice())if(u.order)followConvoy(u);
  updateFog();checkEnd();
  if(!G.over)proposeShelter();
}
function landShare(){
  const sea=G.SEA[lastTurn()],tot=[0,0,0,0];let land=0;
  for(let i=0;i<N;i++)if(G.elev[i]>=sea){land++;if(G.own[i]>=0)tot[G.own[i]]++;}
  return{land,tot};
}
function endAs(kind,msg){if(G.over)return;const s=landShare();G.over={kind,msg,turn:G.turn,share:s,win:kind==='ridge'?ridgeScore()===G.scenario.total:kind!=='defeat'};glog(msg,G.over.win?'good':'bad');}
function checkEnd(){
  if(G.over)return;
  if(G.scenario)return;
  if(G.rescue){
    const {arrived,goal}=G.rescue;
    if(arrived>=goal)endAs('rescue',arrived+' people reached Highwater Ridge.');
    else if(!citiesOf(G.players[0]).length&&!unitsOf(G.players[0]).some(u=>u.k==='R'))endAs('defeat','Saltmere’s people did not all reach Highwater Ridge.');
    return;
  }
  for(const p of G.players){
    const wasAlive=p.alive;
    p.alive=G.cities.some(c=>c.owner===p.id)||G.units.some(u=>u.o===p.id&&(u.k==='T'||u.k==='R'));
    if(!p.alive){G.units=G.units.filter(u=>u.o!==p.id);if(wasAlive&&!p.human)glog(p.name+' is gone.','');}
  }
  const h=G.players[0];
  if(!h.alive)return endAs('defeat','Your people are gone. The sea took everything.');
  for(const p of G.players)if(p.alive&&p.arkStage>=5&&totalPop(p)>=arkPopulation(p)){
    return p.human?endAs('ark','The Ark launched with '+totalPop(p)+' people aboard.'):endAs('defeat',p.name+' launched their Ark and left you behind.');
  }
  if(!G.players.some(p=>p.alive&&!p.human))endAs('dominion','No rival remains.');
}
function endGame(){
  computeOwner();const s=landShare();const h=G.players[0];
  if(!h.alive)return endAs('defeat','Your people are gone.');
  if(G.pact>=0&&G.players[G.pact].alive&&!atWar(0,G.pact))return endAs('pact','You and '+G.players[G.pact].name+' outlasted the sea together.');
  const mx=Math.max(...s.tot);
  if(s.tot[0]*2>s.land)return endAs('dominion','You hold '+s.tot[0]+' of the last '+s.land+' hexes of land.');
  if(s.tot[0]===mx&&s.tot[0]>0)return endAs('survivor','You hold the most high ground, but not a majority.');
  return endAs('defeat','Another power holds more of the last land.');
}

/* ---------- diplomacy ---------- */
function activeShelters(c,turn=G.turn){
  return G.shelters.filter(s=>s.city===c.id&&s.host===c.owner&&s.status==='accepted'&&s.expires>=turn&&!atWar(s.guest,s.host));
}
function reservedBeds(c,turn=G.turn){
  return activeShelters(c,turn).reduce((sum,s)=>sum+s.remaining,0);
}
function refreshShelters(){
  for(const s of G.shelters){
    if(s.status!=='pending'&&s.status!=='accepted')continue;
    const c=cityById(s.city);
    const broken=!c||c.owner!==s.host||atWar(s.host,s.guest);
    if(!broken&&G.turn<=s.expires&&(s.status!=='pending'||G.turn<=s.reply))continue;
    if(s.status==='accepted'){
      const payee=broken?s.guest:s.host;
      G.players[payee].res.s+=s.remaining*s.rate;
      glog(broken?'The shelter agreement for '+s.name+' ended. Unused payments were returned.':'The reserved beds in '+s.name+' expired.','bad');
    }
    s.status='closed';
  }
}
function proposeShelter(){
  if(G.rescue||G.scenario||G.shelters.some(s=>s.status==='pending'))return;
  const human=G.players[0];
  for(const rival of G.players.slice(1)){
    if(!rival.alive||rival.stance<1||atWar(0,rival.id))continue;
    const offered=G.shelters.find(s=>s.host===rival.id);
    const incoming=Boolean(offered&&offered.remaining<offered.places&&G.turn>=offered.accepted+8);
    if((offered&&!incoming)||G.shelters.some(s=>s.guest===rival.id))continue;
    const host=incoming?human:rival,guest=incoming?rival:human;
    if(G.treaty[guest.id*PN+host.id])continue;
    const sources=citiesOf(guest).filter(c=>floodTurn(effElev(c))<=Math.min(lastTurn(),G.turn+15)&&c.pop>=2&&(guest.id===0||human.explored[c.i]));
    const convoys=incoming?[]:unitsOf(human).filter(u=>u.k==='R'&&!u.order);
    if(!sources.length&&!convoys.length)continue;
    const destinations=citiesOf(host).filter(c=>human.explored[c.i]&&c.pop<CITY_CAPACITY&&!reservedBeds(c));
    for(const c of destinations){
      const expires=Math.min(lastTurn(),G.turn+15,floodTurn(effElev(c))-1);
      const draft={city:c.id,name:c.name,host:host.id,guest:guest.id,remaining:Math.min(3,CITY_CAPACITY-c.pop),expires};
      draft.rate=2;draft.reply=Math.min(expires,G.turn+3);
      if(expires<G.turn+3)continue;
      const candidates=convoys.map(u=>({u})).concat(sources.map(city=>({city})));
      for(const {u,city} of candidates){
        if(dist(u?.i??city.i,c.i)>18)continue;
        const route=evacuationRoutes(u,city,draft).find(r=>r.i===c.i);
        if(!route||route.turn+2>expires)continue;
        const places=Math.min(draft.remaining,u?.pop??city.pop);
        if(incoming&&guest.res.s<places*draft.rate)continue;
        G.shelters.push({...draft,id:G.nid++,source:city?.id,places,remaining:places,status:'pending'});
        glog(incoming?rival.name+' asks for shelter in '+c.name+'.':rival.name+' offers shelter in '+c.name+'.','good');
        return;
      }
    }
  }
}
function answerShelter(id,accept){
  refreshShelters();
  const s=G.shelters.find(o=>o.id===id&&o.status==='pending');
  if(!s)return 'This offer has closed.';
  if(!accept){s.status='declined';return 'Offer declined.';}
  const host=cityById(s.city),guest=G.players[s.guest],cost=s.places*s.rate;
  if(host.pop+reservedBeds(host)+s.places>CITY_CAPACITY)return 'The city no longer has enough space.';
  if(guest.res.s<cost)return guest.human?'You need '+cost+' stone.':'The rival can no longer afford the payment.';
  const source=cityById(s.source);
  const route=s.guest!==0&&source?.owner===s.guest?evacuationRoutes(null,source,s).find(r=>r.i===host.i):null;
  if(s.guest!==0&&(!route||route.turn>s.expires))return 'The rival’s convoy can no longer reach this city in time.';
  guest.res.s-=cost;s.status='accepted';s.accepted=G.turn;
  if(route){const convoy=evacuate(source);if(route.legs.length)orderConvoy(convoy,route);else joinCity(convoy);}
  recordEvent('shelter',s.places+' beds reserved in '+host.name+' through turn '+s.expires+'.');
  return s.places+' beds reserved in '+host.name+' through turn '+s.expires+'.';
}
function declareWar(a,b){
  if(atWar(a,b))return;
  G.war[a*PN+b]=G.war[b*PN+a]=1;G.warStart[a*PN+b]=G.warStart[b*PN+a]=G.turn;
  G.trade[a*PN+b]=G.trade[b*PN+a]=0;G.treaty[a*PN+b]=G.treaty[b*PN+a]=0;
  refreshShelters();
  if(G.pact===a||G.pact===b)G.pact=-1;
  const pa=G.players[a],pb=G.players[b];
  if(a===0)pb.stance=0;else if(b===0)pa.stance=0;
  glog((pa.human?'You declared':pa.name+' declared')+' war on '+(pb.human?'you':pb.name)+'.',(pa.human||pb.human)?'bad':'');
}
function makePeace(a,b){
  G.war[a*PN+b]=G.war[b*PN+a]=0;G.peaceOffer[a]=G.peaceOffer[b]=0;
  const pa=G.players[a],pb=G.players[b];if(a===0)pb.stance=1;else if(b===0)pa.stance=1;
  glog('Peace between '+(pa.human?'you':pa.name)+' and '+(pb.human?'you':pb.name)+'.',(pa.human||pb.human)?'good':'');
}
function dip(act,q){
  const h=G.players[0],o=G.players[q];if(!o.alive)return 'They are gone.';
  if(act==='gift'){if(h.res.s<8)return 'Needs 8 stone.';if(o.stance>=2)return 'Already friendly.';if(atWar(0,q))return 'You are at war.';h.res.s-=8;o.stance=Math.min(2,o.stance+1);return o.name+' warms to you.';}
  if(act==='trade'){if(atWar(0,q))return 'You are at war.';if(o.stance<1)return o.name+' will not trade yet.';G.trade[q]=G.trade[q*PN]=1;return 'Trade deal signed: +2 timber and +1 salvage a turn.';}
  if(act==='treaty'){if(atWar(0,q))return 'You are at war.';if(o.stance<2)return o.name+' needs to be friendly first.';G.treaty[q]=G.treaty[q*PN]=1;return 'Refugee treaty signed. Refugees can resettle in each other\'s cities.';}
  if(act==='war'){declareWar(0,q);return 'War declared.';}
  if(act==='peace'){if(!atWar(0,q))return 'Not at war.';if(G.peaceOffer[q]||(G.turn-G.warStart[q]>=5&&(o.pers==='Merchant'||rnd()<0.5))){makePeace(0,q);return 'Peace agreed.';}return o.name+' refuses for now.';}
  if(act==='pact'){const al=G.players.filter(p=>p.alive);if(al.length!==2)return 'A pact needs exactly two survivors.';if(o.stance<2)return o.name+' needs to be friendly first.';if(atWar(0,q))return 'You are at war.';if(G.pact!==q)recordEvent('pact','You sealed a pact with '+o.name+'.');G.pact=q;return 'Pact sealed. Hold peace until turn 100 and you both win. Betrayal stays possible.';}
  return '';
}

/* ---------- AI ---------- */
function milCount(p){return unitsOf(p).filter(u=>u.k==='W'||u.k==='K'||u.k==='S').length;}
function nearestCityDist(p,q){let b=99;for(const a of citiesOf(p))for(const c of citiesOf(q))b=Math.min(b,dist(a.i,c.i));return b;}
function aiTurn(p){
  const pers=PERS[p.pers];
  if(!p.cur){let best=null,bs=-1;for(const t of TECHS){if(!techAvail(p,t))continue;const s=(pers.tw[t.b]||1)*10-t.tier+rnd();if(s>bs){bs=s;best=t;}}if(best)p.cur=best.id;}
  aiDiplomacy(p,pers);
  p._spots=settleSpots(p);
  for(const c of citiesOf(p).slice())if(G.cities.includes(c))aiCity(c,p,pers);
  for(const u of unitsOf(p).slice())if(G.units.includes(u))aiUnit(u,p);
}
function aiDiplomacy(p,pers){
  for(const q of G.players){
    if(q===p||!q.alive)continue;
    if(atWar(p.id,q.id)){
      if(G.turn-G.warStart[p.id*PN+q.id]>=8&&rnd()<0.12){if(q.human)G.peaceOffer[p.id]=1;else makePeace(p.id,q.id);}
      continue;
    }
    const d=nearestCityDist(p,q);if(d>9)continue;
    const my=milCount(p),th=milCount(q);let go=false;
    if(p.pers==='Raider'&&G.turn>=15&&my>=th*0.8&&rnd()<0.1)go=true;
    if(p.pers==='Zealot'&&G.turn>=35&&q.arkStage>=2&&rnd()<0.25)go=true;
    if(G.turn>=70&&my>th*1.5&&rnd()<0.08)go=true;
    if(G.pact>=0&&((p.human&&G.pact===q.id)||(q.human&&G.pact===p.id))&&!(p.pers==='Raider'&&G.turn>=80&&rnd()<0.1))go=false;
    if(go)declareWar(p.id,q.id);
  }
}
function settleSpots(p){
  const own=citiesOf(p);if(!own.length)return[];const out=[];
  for(let i=0;i<N;i++){
    if(isWater(i)||G.own[i]>=0)continue;if(G.ft[i]-G.turn<30)continue;
    if(G.cities.some(c=>dist(c.i,i)<3))continue;
    const d=Math.min(...own.map(c=>dist(c.i,i)));if(d>8)continue;
    let nl=0;for(let j=0;j<N;j++)if(dist(i,j)<=2&&!isWater(j))nl++;
    out.push({i,s:(G.ft[i]-G.turn)*0.4+G.elev[i]-d*1.2+nl*0.2});
  }
  out.sort((a,b)=>b.s-a.s);return out.slice(0,6).map(x=>x.i);
}
function aiCity(c,p,pers){
  const e=effElev(c),fT=floodTurn(e),left=fT-G.turn;
  const wallInfo=buildInfo(c,'wall');
  const ext=wallInfo.ok?floodTurn(e+p.fx.wallPer)-fT:0;
  if(left<=2){
    const b=c.build;
    if(b&&b.k==='wall'&&wallInfo.ok&&b.p+c.prod*left>=wallInfo.cost&&wallInfo.afford&&ext>=3)return;
    if(c.wall<p.fx.wallCap&&ext>=4&&p.arkCity===c.id)return;
    aiEvac(c,p);return;
  }
  const cs=citiesOf(p),mil=milCount(p),war=G.players.some(q=>q!==p&&q.alive&&atWar(p.id,q.id));
  const garrison=G.units.some(u=>u.o===p.id&&u.i===c.i&&u.k==='W');
  const settlers=unitsOf(p).filter(u=>u.k==='T').length;
  const sc={};
  if(left<=18&&wallInfo.ok&&ext>=3&&(c.pop>=2||p.arkCity===c.id))sc.wall=10*pers.walls;
  const ark=buildInfo(c,'ark');if(ark.ok&&(pers.ark>1?G.turn>30:G.turn>50))sc.ark=7*pers.ark;
  const stg=buildInfo(c,'T');if(stg.ok&&settlers<1&&p._spots.length&&cs.length<6&&G.turn<70)sc.T=6*pers.expand;
  if(!garrison)sc.W=8;else if(war&&mil<cs.length*2)sc.W=5*(1+pers.war);else if(mil<cs.length*1.5)sc.W=2;
  if(war&&p.fx.skiff&&rnd()<0.2)sc[buildInfo(c,'S').ok?'S':'K']=4;
  if(!Object.keys(sc).length)sc.W=1;
  let bk=null,bs=-1;for(const k in sc)if(sc[k]>bs&&buildInfo(c,k).ok){bs=sc[k];bk=k;}
  if(!bk)return;
  if(!c.build||(c.build.k!==bk&&(bk==='wall'||bk==='ark'||c.build.p<3)))setBuild(c,bk);
}
function refugeDest(p,from,pop){
  const tmp={id:-1,o:p.id,k:'R',i:from,mp:2,hp:5,pop};
  const R=reach(tmp,99);let best=null,bs=1e9;
  for(const c of G.cities){
    if(c.i===from||R.dist[c.i]<0||!canEnd(tmp,c.i)||!joinRoom(tmp,c))continue;
    const own=c.owner===p.id;
    if(floodTurn(effElev(c))-G.turn<12)continue;
    const s=R.dist[c.i]+(own?0:3);if(s<bs){bs=s;best={i:c.i,mode:'join'};}
  }
  if(pop>=2&&p._spots)for(const s of p._spots){if(R.dist[s]<0)continue;const sc=R.dist[s]+2;if(sc<bs){bs=sc;best={i:s,mode:'found'};}}
  return best;
}
function aiEvac(c,p){
  const dest=refugeDest(p,c.i,c.pop);if(!dest)return false;
  const u=evacuate(c);if(u){u.goal=dest.i;u.mode=dest.mode;}return !!u;
}
function aiUnit(u,p){
  if(u.mp<=0||u.order)return;
  if(u.k==='R'){
    if(u.goal<0||(u.mode==='join'&&!joinRoom(u,cityById(G.cityAt[u.goal])))){
      const d=refugeDest(p,u.i,u.pop);
      if(!d)return;
      u.goal=d.i;u.mode=d.mode;
    }
    if(u.i!==u.goal)stepToward(u,u.goal);
    if(u.i===u.goal){
      if(u.mode==='join')joinCity(u);
      else if(!foundCity(u))u.goal=-1;
    }
    return;
  }
  if(u.k==='T'){
    if(foundOk(u)&&p._spots.includes(u.i)){foundCity(u);return;}
    const R=reach(u,99);let best=-1,bd=99;
    for(const s of p._spots)if(R.dist[s]>=0&&R.dist[s]<bd){bd=R.dist[s];best=s;}
    if(best<0){const c=G.cityAt[u.i]>=0?cityById(G.cityAt[u.i]):null;if(c&&c.owner===u.o){c.pop=Math.min(8,c.pop+1);G.units=G.units.filter(x=>x!==u);}return;}
    stepToward(u,best,R);if(u.i===best&&foundOk(u))foundCity(u);return;
  }
  if(u.k==='C')return;
  const land=UT[u.k].land;
  const R=reach(u,99);const enemies=[];
  for(const x of G.units)if(x.o!==p.id&&atWar(p.id,x.o)&&(UT[x.k].land||!land))enemies.push({i:x.i,w:1});
  for(const c of G.cities)if(c.owner!==p.id&&atWar(p.id,c.owner))enemies.push({i:c.i,w:2});
  let best=null,bs=1e9;
  for(const e of enemies)for(const n of NB[e.i]){
    const d=n===u.i?0:R.dist[n];if(d<0||(n!==u.i&&!canEnd(u,n)))continue;
    const s=d-e.w*2;if(s<bs){bs=s;best={e,n};}
  }
  if(best&&bs<14&&u.hp>=5){
    if(u.i!==best.n)stepToward(u,best.n,R);
    if(u.mp>=1&&NB[u.i].includes(best.e.i))attackHex(u,best.e.i);
    return;
  }
  if(land){
    const here=G.cityAt[u.i]>=0&&cityById(G.cityAt[u.i]).owner===p.id;
    let tgt=-1,bd=99;
    for(const c of citiesOf(p)){const g=G.units.some(x=>x!==u&&x.o===p.id&&x.i===c.i&&x.k==='W');if(!g){const d=R.dist[c.i];if(d>=0&&d<bd){bd=d;tgt=c.i;}}}
    if(tgt>=0&&(!here||G.units.filter(x=>x.o===p.id&&x.i===u.i&&x.k==='W').length>1||true)&&tgt!==u.i)stepToward(u,tgt,R);
    else if(!here){let b2=-1,d2=99;for(const c of citiesOf(p)){const d=R.dist[c.i];if(d>=0&&d<d2){d2=d;b2=c.i;}}if(b2>=0)stepToward(u,b2,R);}
  }
}
function serialize(){return JSON.stringify(G,(k,v)=>ArrayBuffer.isView(v)?{__ta:v.constructor.name,d:Array.from(v)}:v);}
function deserialize(s){
  const g=JSON.parse(s,(k,v)=>v&&v.__ta?new (typeof globalThis!=='undefined'?globalThis:window)[v.__ta](v.d):v);
  if(g){g.recap={...newRecap(),...(g.recap??{trackedFrom:g.turn})};g.journeys??=[];g.shelters??=[];}
  return g;
}

