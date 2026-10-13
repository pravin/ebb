/* ================= UI ================= */
const $=id=>document.getElementById(id);
const S={hex:-1,unit:-1,hover:-1,moves:[],targets:[],confirm:0,dmsg:'',pop:false,sheet:''};
// fit: scale that shows the whole map; z: zoom on top of it; cx,cy: map point (in hex radii) at the view centre; lift: px the map is raised above a bottom-sheet popup.
const V={s:20,ox:0,oy:0,w:0,h:0,dpr:1,fit:20,z:1,cx:-1,cy:0,lift:0};
const SQ=Math.sqrt(3),MW=SQ*(W+0.5),MH=1.5*(H-1)+2;
const mobile=()=>window.matchMedia('(max-width:860px)').matches;
const C={bg:'#07121A',t1:'#5E5C3C',t2:'#857B4C',t3:'#B39A5C',t4:'#E6D9AE',shallow:'#0F3345',deep:'#081822',fog:'#0B1620',brass:'#E3B04B',tide:'#4FB7D6',danger:'#F0614A'};
const SAVE='ebb-save-v1';
let hatchCv=null,toastT=0;
const f1=n=>(Math.round(n*10)/10).toFixed(1);
const f0=n=>Math.round(n);
const pc=i=>G.players[i].col;

function save(){try{localStorage.setItem(SAVE,serialize());}catch(e){}}
function loadSave(){try{const s=localStorage.getItem(SAVE);if(!s)return null;const g=deserialize(s);return g&&g.turn?g:null;}catch(e){return null;}}
function toast(m){const t=$('toast');t.textContent=m;t.style.display='block';clearTimeout(toastT);toastT=setTimeout(()=>{t.style.display='none';},2600);}

/* ---------- geometry ---------- */
function resize(){
  const wrap=$('mapwrap'),w=Math.max(200,wrap.clientWidth),h=Math.max(200,wrap.clientHeight),cv=$('map');
  V.dpr=window.devicePixelRatio||1;cv.width=Math.round(w*V.dpr);cv.height=Math.round(h*V.dpr);cv.style.width=w+'px';cv.style.height=h+'px';
  V.w=w;V.h=h;V.fit=Math.min(w/MW,h/MH);
  if(V.cx<0){V.z=defZoom();V.cx=MW/2;V.cy=MH/2;}
  layout();
  if(G){draw();drawTide();placePopup();}
}
// Hexes on a phone would be ~11 px across at fit; open zoomed so they are a comfortable tap target.
const zMax=()=>Math.max(1,52/V.fit);
const defZoom=()=>V.fit<20?Math.min(zMax(),24/V.fit):1;
function layout(){
  V.z=clamp(V.z,1,zMax());const s=V.s=V.fit*V.z,hx=V.w/(2*s),hy=V.h/(2*s);
  V.cx=MW<=2*hx?MW/2:clamp(V.cx,hx,MW-hx);
  V.cy=MH<=2*hy?MH/2:clamp(V.cy,hy,MH-hy);
  V.ox=V.w/2-V.cx*s+SQ*s/2;V.oy=V.h/2-V.cy*s+s-V.lift;
}
const hexW=i=>{const q=i%W,r=(i/W)|0;return{x:SQ*(q+0.5*(r&1))+SQ/2,y:1.5*r+1};};
// Zoom to z keeping map point (wx,wy) under screen point (px,py).
function zoomAt(z,wx,wy,px,py){V.z=clamp(z,1,zMax());const s=V.fit*V.z;V.cx=wx-(px-V.w/2)/s;V.cy=wy-(py+V.lift-V.h/2)/s;layout();}
const toW=(px,py)=>({x:(px-V.w/2)/V.s+V.cx,y:(py+V.lift-V.h/2)/V.s+V.cy});
function focusHex(i,force){
  if(i<0)return;const c=ctr(i),m=V.s*1.5;
  if(!force&&c.x>m&&c.x<V.w-m&&c.y>m&&c.y<V.h-m)return;
  const p=hexW(i);V.cx=p.x;V.cy=p.y;layout();
}
function ctr(i){const q=i%W,r=(i/W)|0;return{x:V.ox+SQ*V.s*(q+0.5*(r&1)),y:V.oy+1.5*V.s*r};}
function hexAt(px,py){
  const s=V.s,x=(px-V.ox)/s,y=(py-V.oy)/s;
  const qf=SQ/3*x-y/3,rf=2/3*y,sf=-qf-rf;
  let q=Math.round(qf),r=Math.round(rf),sr=Math.round(sf);
  const dq=Math.abs(q-qf),dr=Math.abs(r-rf),ds=Math.abs(sr-sf);
  if(dq>dr&&dq>ds)q=-r-sr;else if(dr>ds)r=-q-sr;
  const col=q+((r-(r&1))>>1);if(col<0||col>=W||r<0||r>=H)return -1;return r*W+col;
}
function hexPath(ctx,x,y,r){ctx.beginPath();for(let k=0;k<6;k++){const a=Math.PI/180*(60*k-30);const px=x+r*Math.cos(a),py=y+r*Math.sin(a);k?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();}
function tileCol(i){const h=G.elev[i]-G.SEA[G.turn];if(h<0)return(G.wasLand[i]||h>-1)?C.shallow:C.deep;if(h<1.2)return C.t1;if(h<2.8)return C.t2;if(h<4.5)return C.t3;return C.t4;}
function terrainName(i){const h=G.elev[i]-G.SEA[G.turn];if(h<0)return G.wasLand[i]?'Drowned land':'Open sea';if(h<1.2)return 'Shore';if(h<2.8)return 'Lowland';if(h<4.5)return 'Highland';return 'Peak';}

/* ---------- map drawing ---------- */
function getHatch(ctx){
  if(!hatchCv){hatchCv=document.createElement('canvas');hatchCv.width=hatchCv.height=8;const x=hatchCv.getContext('2d');x.fillStyle=C.t1;x.fillRect(0,0,8,8);x.strokeStyle='#2F7F9C';x.lineWidth=3;x.beginPath();x.moveTo(-2,10);x.lineTo(10,-2);x.stroke();}
  return ctx.createPattern(hatchCv,'repeat');
}
const UL={W:'W',C:'Sc',T:'Se',K:'Sk',S:'Sh'};
function draw(){
  if(!G)return;
  const cv=$('map'),ctx=cv.getContext('2d');ctx.setTransform(V.dpr,0,0,V.dpr,0,0);ctx.clearRect(0,0,V.w,V.h);
  const me=G.players[0],t=G.turn,s=V.s;
  const hp=getHatch(ctx);
  for(let i=0;i<N;i++){
    const c=ctr(i);
    if(!me.explored[i]){hexPath(ctx,c.x,c.y,s-1);ctx.fillStyle=C.fog;ctx.fill();continue;}
    hexPath(ctx,c.x,c.y,s-1);ctx.fillStyle=tileCol(i);ctx.fill();
    const land=G.elev[i]>=G.SEA[t];
    if(land){
      const left=G.ft[i]-t;
      if(left<=2&&hp){ctx.fillStyle=hp;ctx.fill();}
      else if(left<=6){ctx.fillStyle='rgba(240,97,74,.16)';ctx.fill();}
    }else if(G.wasLand[i]&&(i*37)%5===0){
      ctx.strokeStyle=C.tide;ctx.lineWidth=1.5;const d=s*0.16;ctx.beginPath();ctx.moveTo(c.x,c.y-d);ctx.lineTo(c.x+d,c.y);ctx.lineTo(c.x,c.y+d);ctx.lineTo(c.x-d,c.y);ctx.closePath();ctx.stroke();
    }
    if(!me.vis[i]){hexPath(ctx,c.x,c.y,s-1);ctx.fillStyle='rgba(7,18,26,.5)';ctx.fill();}
  }
  for(let i=0;i<N;i++){
    if(!me.explored[i]||G.own[i]<0||G.elev[i]<G.SEA[t])continue;
    const c=ctr(i);hexPath(ctx,c.x,c.y,s-2.6);ctx.strokeStyle=pc(G.own[i]);ctx.lineWidth=2.4;ctx.globalAlpha=me.vis[i]?0.95:0.55;ctx.stroke();ctx.globalAlpha=1;
  }
  for(const i of S.moves){const c=ctr(i);hexPath(ctx,c.x,c.y,s-1.5);ctx.fillStyle='rgba(79,183,214,.3)';ctx.fill();ctx.strokeStyle=C.tide;ctx.lineWidth=1.5;ctx.stroke();}
  for(const tg of S.targets){const c=ctr(tg.i);hexPath(ctx,c.x,c.y,s-1.5);ctx.fillStyle='rgba(240,97,74,.28)';ctx.fill();ctx.strokeStyle=C.danger;ctx.lineWidth=2.6;ctx.stroke();}
  if(S.hex>=0&&G.cityAt[S.hex]>=0){const sc=cityById(G.cityAt[S.hex]);if(sc.owner===0){for(let i=0;i<N;i++)if(G.ownCity[i]===sc.id){const c=ctr(i);hexPath(ctx,c.x,c.y,s-1);ctx.fillStyle='rgba(244,239,221,.09)';ctx.fill();}for(const j of sc.work){const c=ctr(j);ctx.beginPath();ctx.arc(c.x,c.y,Math.max(3,s*0.14),0,7);ctx.fillStyle=C.brass;ctx.fill();}}}
  ctx.textAlign='center';ctx.textBaseline='middle';
  for(const c of G.cities){
    if(!me.explored[c.i])continue;const p=ctr(c.i),col=pc(c.owner),k=s*0.8;
    ctx.fillStyle='#07121A';ctx.strokeStyle=col;ctx.lineWidth=2.4;
    ctx.beginPath();if(ctx.roundRect)ctx.roundRect(p.x-k/2,p.y-k/2-s*0.08,k,k,5);else ctx.rect(p.x-k/2,p.y-k/2-s*0.08,k,k);ctx.fill();ctx.stroke();
    ctx.fillStyle=col;ctx.font='700 '+Math.round(s*0.52)+'px IBM Plex Sans,sans-serif';ctx.fillText(c.pop,p.x,p.y-s*0.06);
    for(let w=0;w<c.wall;w++){ctx.fillStyle='#F4EFDD';ctx.fillRect(p.x-k/2+3+w*(s*0.26),p.y+k/2-s*0.08-5,s*0.2,3);}
    ctx.font='600 '+Math.max(10,Math.round(s*0.36))+'px IBM Plex Sans,sans-serif';ctx.lineWidth=3;ctx.strokeStyle='rgba(7,18,26,.9)';ctx.strokeText(c.name,p.x,p.y+k/2+s*0.2);ctx.fillStyle='#F4EFDD';ctx.fillText(c.name,p.x,p.y+k/2+s*0.2);
  }
  const stack={};
  for(const u of G.units){
    if(u.o!==0&&!me.vis[u.i])continue;
    const n=stack[u.i]=(stack[u.i]||0)+1;const p=ctr(u.i);const onCity=G.cityAt[u.i]>=0;
    let r=s*0.4,x=p.x,y=p.y;if(onCity){r=s*0.3;x+=s*0.52*(n===1?1:-1);y+=s*0.42;}else if(n>1){x+=s*0.3;y+=s*0.3;r=s*0.3;}
    ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fillStyle=pc(u.o);ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=u.id===S.unit?'#F4EFDD':'#07121A';ctx.stroke();
    ctx.fillStyle='#07121A';ctx.font='700 '+Math.round(r*0.95)+'px IBM Plex Sans,sans-serif';ctx.fillText(u.k==='R'?u.pop:UL[u.k],x,y+0.5);
    if(u.hp<hpMax(u)){ctx.fillStyle='#07121A';ctx.fillRect(x-r,y+r+1,r*2,3);ctx.fillStyle=u.hp<4?C.danger:'#5FD3A5';ctx.fillRect(x-r,y+r+1,r*2*u.hp/hpMax(u),3);}
    if(u.o===0&&u.mp>0&&!u.fort){ctx.beginPath();ctx.arc(x+r*0.8,y-r*0.8,3,0,7);ctx.fillStyle=C.brass;ctx.fill();}
  }
  if(S.hex>=0){const c=ctr(S.hex);hexPath(ctx,c.x,c.y,s-0.5);ctx.setLineDash([6,4]);ctx.strokeStyle='#F4EFDD';ctx.lineWidth=2.4;ctx.stroke();ctx.setLineDash([]);}
  if(S.hover>=0&&S.hover!==S.hex){const c=ctr(S.hover);hexPath(ctx,c.x,c.y,s-1);ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=1.5;ctx.stroke();}
}
function drawTide(){
  if(!G)return;const cv=$('tidec'),cw=cv.clientWidth,ch=cv.clientHeight;if(!cw||!ch)return;
  const dpr=window.devicePixelRatio||1;cv.width=cw*dpr;cv.height=ch*dpr;const ctx=cv.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cw,ch);
  const mx=6.2,bw=cw/TURNS,top=14,H2=ch-top;
  for(let t=1;t<=TURNS;t++){
    const h=Math.max(2,G.SEA[t]/mx*H2);ctx.globalAlpha=t>G.turn?0.3:1;ctx.fillStyle=t===G.turn?C.brass:C.tide;ctx.fillRect((t-1)*bw+0.5,ch-h,Math.max(1,bw-1),h);
  }
  ctx.globalAlpha=1;ctx.fillStyle=C.brass;ctx.font='600 11px IBM Plex Sans,sans-serif';ctx.textAlign='center';
  const nx=(G.turn-0.5)*bw;ctx.fillText('Turn '+G.turn,clamp(nx,26,cw-26),10);
  if(S.hex>=0&&G.players[0].explored[S.hex]){
    const e=G.elev[S.hex],y=ch-Math.min(e,mx)/mx*H2;ctx.strokeStyle=C.danger;ctx.setLineDash([5,4]);ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(cw,y);ctx.stroke();ctx.setLineDash([]);
    const ft=G.ft[S.hex];ctx.fillStyle='#FF8A76';ctx.textAlign='left';
    ctx.fillText(G.elev[S.hex]<G.SEA[G.turn]?'Selected tile is under water':(ft>TURNS?'Selected tile survives':'Selected tile floods turn '+ft),6,Math.max(24,y-4));
  }
}

/* ---------- top, side ---------- */
function phaseIdx(){return Math.min(3,Math.floor((G.turn-1)/25));}
const PH=['Dry age','First loss','Archipelago','Last peaks'];
function renderTop(){
  const me=G.players[0],ic=me.inc,rise=G.SEA[Math.min(TURNS,G.turn+1)]-G.SEA[G.turn];
  const st=(l,v,d,cls)=>'<div class="stat"><small>'+l+'</small><span>'+v+(d?' <em class="'+(cls||'')+'">'+d+'</em>':'')+'</span></div>';
  const sgn=n=>(n>=0?'+':'')+f1(n);
  $('top').innerHTML='<div class="brand"><svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M3 12c4-4 7-4 10 0s6 4 10 0 5-3 6-2M3 20c4-4 7-4 10 0s6 4 10 0 5-3 6-2" stroke="#E3B04B" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg><b>EBB</b></div>'
    +'<div class="stat" style="min-width:150px"><small>Turn '+G.turn+' of '+TURNS+'</small><div class="bar" style="margin-top:6px"><i style="width:'+G.turn+'%"></i></div></div>'
    +'<span class="chip">'+PH[phaseIdx()]+'</span><div class="sp"></div>'
    +st('Food',sgn(ic.f),'',ic.f>=0?'pos':'neg')+st('Timber',f0(me.res.t),sgn(ic.t),'pos')+st('Stone',f0(me.res.s),sgn(ic.s-ic.up),(ic.s-ic.up)>=0?'pos':'neg')+st('Salvage',f0(me.res.l),sgn(ic.l),'pos')+st('Research','+'+f0(ic.rp),'/turn','')
    +'<div class="stat" style="min-width:120px"><small>Sea level</small><span class="tideC">+'+f1(G.SEA[G.turn])+' m <em>+'+f1(rise)+'/turn</em></span></div>'
    +'<button class="btn" data-act="help">How to play</button>';
  const ph=$('phases').children;for(let k=0;k<4;k++)ph[k].className=k===phaseIdx()?'on':'';
  $('tidesub').textContent='Seed '+G.seed+' · the tide follows a fixed schedule';
}
function cityChip(c){const l=floodTurn(effElev(c))-G.turn;return l>TURNS?'<span class="tag ok">Safe</span>':'<span class="tag '+(l<=6?'bad':l<=20?'mid':'ok')+'">Floods in '+l+'</span>';}
function stanceTag(p){if(atWar(0,p.id))return '<span class="tag bad">At war</span>';if(G.pact===p.id)return '<span class="tag ok">Pact</span>';return '<span class="tag '+(p.stance>=2?'ok':p.stance===1?'mid':'bad')+'">'+['Hostile','Wary','Friendly'][p.stance]+'</span>';}
function renderSide(){
  const me=G.players[0],cs=citiesOf(me);const idle=cs.filter(c=>!c.build).length;
  const cur=me.cur?TECH[me.cur]:null;
  let h='<div class="card"><div class="row"><b style="font-size:14px">Research</b><button class="btn" data-act="tech" style="padding:4px 10px">'+(cur?'Change':'Choose')+'</button></div>';
  h+=cur?'<div style="margin-top:6px;font-size:13px"><b>'+cur.n+'</b> <span class="sub">'+cur.d+'</span></div><div class="bar" style="margin-top:6px"><i style="width:'+clamp(me.rp/cur.cost*100,0,100)+'%"></i></div><div class="sub" style="margin-top:4px">'+f0(me.rp)+' of '+cur.cost+' · +'+f0(me.inc.rp)+' a turn</div>':'<div class="sub warn" style="margin-top:6px">Nothing in progress. Research is banked until you choose.</div>';
  h+='</div><div><h4>Your cities</h4>';
  if(!cs.length)h+='<div class="sub">No cities. Move refugees or settlers to found one.</div>';
  for(const c of cs)h+='<button class="lrow" data-act="selcity" data-a="'+c.id+'"><b style="flex:1">'+c.name+'</b><span class="sub">pop '+c.pop+(c.build?'':' · idle')+'</span>'+cityChip(c)+'</button>';
  h+='</div><div><h4>Rivals</h4>';
  for(const p of G.players)if(!p.human){
    const known=citiesOf(p).filter(c=>me.explored[c.i]),m=met(p);
    h+='<div class="lrow" style="align-items:flex-start;'+(p.alive?'':'opacity:.4')+'"><span class="dot" style="background:'+(m?p.col:'#2B4558')+'">'+(m?p.name[0]:'?')+'</span><span style="flex:1"><b>'+(m?p.name:'Unknown power')+'</b><br><span class="sub">'+(!p.alive?'Gone':!m?'Not found yet. Scout other islands.':known.slice(0,4).map(c=>c.name).join(', ')+(known.length>4?' +'+(known.length-4)+' more':'')+(known.length?'':'Met, no cities seen')+(p.arkStage&&known.length?' · Ark '+p.arkStage+'/5':''))+'</span></span>'+(p.alive&&m?stanceTag(p):'')+'</div>';}
  h+='<button class="btn" data-act="diplo" style="margin-top:8px;width:100%">Diplomacy'+(G.peaceOffer.some(x=>x)?' (peace offered)':'')+'</button></div>';
  h+='<div><h4>Events</h4><div id="log">'+G.log.slice(-7).reverse().map(l=>'<div class="'+l.c+'"><span style="opacity:.6">T'+l.t+'</span> '+l.m+'</div>').join('')+'</div></div>';
  const rise=G.SEA[Math.min(TURNS,G.turn+1)]-G.SEA[G.turn];
  const soon=G.cities.filter(c=>c.owner===0&&floodTurn(effElev(c))-G.turn<=2).length;
  const endL='<b>'+(G.turn>=TURNS?'Finish the game':'End turn '+G.turn)+'</b><span>Tide +'+f1(rise)+' m'+(idle?' · '+idle+' idle':'')+(soon?' · '+soon+' flooding':'')+'</span>';
  h+='<button id="endt" data-act="end">'+endL+'</button>';
  $('side').innerHTML=h;
  const sb=(k,l)=>'<button class="btn'+(S.sheet===k?' on':'')+'" data-act="sheet" data-a="'+k+'" aria-expanded="'+(S.sheet===k)+'">'+l+'</button>';
  $('dock').innerHTML=sb('side','Empire'+(idle||!cur?' <span class="warn">•</span>':''))+sb('tide','Tide')+'<button class="btn" data-act="help" aria-label="How to play">?</button><button id="endm" data-act="end">'+endL+'</button>';
}
function caption(){
  if(!G)return;const i=S.hover>=0?S.hover:S.hex;const el=$('cap');if(i<0){el.style.display='none';return;}
  const me=G.players[0];el.style.display='block';
  const hint=(S.hover<0&&S.hex>=0&&!S.pop)?' · tap again or hold for details':'';
  if(!me.explored[i]){el.textContent='Unsurveyed. Move a unit nearby to reveal it.'+hint;return;}
  const land=G.elev[i]>=G.SEA[G.turn];
  el.textContent=terrainName(i)+' · '+f1(G.elev[i]-G.SEA[G.turn])+' m '+(land?'above':'below')+' the tide'+(land?(G.ft[i]>TURNS?' · survives to the end':' · floods turn '+G.ft[i]):'')+(G.own[i]>=0&&land?' · '+(G.own[i]===0?'yours':G.players[G.own[i]].name):'')+hint;
}

/* ---------- popup ---------- */
function tileLine(i){
  const land=G.elev[i]>=G.SEA[G.turn];
  if(!land)return '<p>Under water. '+(G.wasLand[i]?'Ruins here yield salvage with Diving bells.':'Only ships can cross.')+'</p>';
  const left=G.ft[i]-G.turn;
  return '<p>'+f1(G.elev[i]-G.SEA[G.turn])+' m above the tide. '+(G.ft[i]>TURNS?'Survives to turn '+TURNS+'.':'<span class="warn">Floods in '+left+' turn'+(left===1?'':'s')+' (turn '+G.ft[i]+').</span>')+'</p>';
}
const eta=(c,cost,prog)=>Math.max(1,Math.ceil(Math.max(0,cost-prog)/Math.max(0.1,c.prod)));
function foundWhy(u){if(u.k==='R'&&u.pop<2)return 'Refugees need 2 or more people to found a city.';if(isWater(u.i))return 'This hex is under water.';if(G.cities.some(c=>dist(c.i,u.i)<3))return 'Too close to another city. Cities need 3 or more hexes between them.';return '';}
function met(p){const me=G.players[0];return citiesOf(p).some(c=>me.explored[c.i])||G.units.some(x=>x.o===p.id&&me.vis[x.i]);}
function renderPopup(){
  const el=$('pop');if(!G||S.hex<0||!S.pop){el.style.display='none';setLift(0);return;}
  const i=S.hex,me=G.players[0];let h='<button class="x" data-act="close" aria-label="Close">×</button>';
  if(!me.explored[i]){h+='<h3>Unsurveyed</h3><p>Move a scout or any unit near here to reveal its elevation.</p>';el.innerHTML=h;el.style.display='block';placePopup();return;}
  const city=G.cityAt[i]>=0?cityById(G.cityAt[i]):null;
  h+='<h3>'+(city?city.name:terrainName(i))+'</h3>';
  if(!city){const y=tileY(i,me);h+=tileLine(i);if(G.elev[i]>=G.SEA[G.turn])h+='<div class="sub">Yields food '+y.f+' · timber '+y.t+' · stone '+y.s+(G.own[i]>=0?' · '+(G.own[i]===0?'yours':G.players[G.own[i]].name):' · unclaimed')+'</div>';}
  if(city&&city.owner===0){
    const fT=floodTurn(effElev(city)),l=fT-G.turn;
    h+='<div class="row sub" style="margin-top:4px"><span>Pop '+city.pop+' · food '+(city.sur>=0?'+':'')+city.sur+' · production '+f1(city.prod)+'</span></div>';
    h+='<p>'+(l>TURNS?'<b style="color:var(--good)">Safe through turn '+TURNS+'.</b>':'<span class="warn">Drowns in '+l+' turn'+(l===1?'':'s')+' (turn '+fT+').</span>')+' '+(city.wall?'Sea wall level '+city.wall+' adds '+f1(city.wall*me.fx.wallPer)+' m.':'No sea wall.')+'</p>';
    h+='<div class="sec"><h4>Production'+(city.build?'':' <span class="warn">(idle)</span>')+'</h4>';
    if(city.build){const b=city.build,inf=buildInfo(city,b.k);h+='<div class="bar"><i style="width:'+clamp(b.p/Math.max(1,inf.cost)*100,0,100)+'%"></i></div><div class="sub" style="margin:4px 0">'+(b.k==='wall'?'Sea wall '+(city.wall+1):b.k==='ark'?'Ark stage '+(me.arkStage+1):UT[b.k].n)+': '+f0(b.p)+' of '+inf.cost+(inf.afford?' · about '+eta(city,inf.cost,b.p)+' turns left':' · short on '+Object.keys(inf.need).filter(r=>me.res[r]<inf.need[r]).map(r=>({t:'timber',s:'stone',l:'salvage'}[r])).join(', '))+'</div>';}
    const items=[['W','Warrior'],['C','Scout'],['T','Settler'],['K','Skiff'],['S','Warship'],['wall','Sea wall'],['ark','Ark stage']];
    for(const[k,n]of items){const inf=buildInfo(city,k);const need=Object.keys(inf.need).map(r=>inf.need[r]+' '+{t:'timber',s:'stone',l:'salvage'}[r]).join(', ');
      h+='<button class="build'+(city.build&&city.build.k===k?' on':'')+'" data-act="build" data-a="'+city.id+'" data-b="'+k+'" '+(inf.ok?'':'disabled')+'><span>'+(k==='wall'?'Sea wall '+(city.wall+1):k==='ark'?'Ark stage '+(me.arkStage+1):n)+'<br><small>'+(inf.ok?inf.cost+' production'+(need?' + '+need:'')+' · about '+eta(city,inf.cost,(city.build&&city.build.k===k)?city.build.p:(city.build?city.build.p:(city.carry||0)))+' turns':inf.why)+'</small></span></button>';}
    h+='</div><div class="sec"><button class="btn dng" data-act="evac" data-a="'+city.id+'" style="width:100%">'+(S.confirm===city.id?'Confirm: evacuate '+city.pop+' people':'Evacuate city')+'</button><p class="sub">Turns the people into refugees and abandons the city. They can found or join another city.</p></div>';
  }else if(city){
    const o=G.players[city.owner];h+='<p>'+o.name+' city · pop '+city.pop+' · wall '+city.wall+' · '+(atWar(0,o.id)?'<span class="warn">at war</span>':'at peace')+'</p>';
  }
  const us=G.units.filter(u=>u.i===i&&(u.o===0||me.vis[i]));
  if(us.length){
    h+='<div class="sec"><h4>Units</h4>';
    for(const u of us){
      const own=u.o===0,sel=u.id===S.unit;
      h+='<div class="row" style="padding:4px 0"><span style="font-size:13px"><b>'+UT[u.k].n+(u.k==='R'?' ('+u.pop+')':'')+'</b> <span class="sub">'+(own?'':G.players[u.o].name+' · ')+'hp '+u.hp+'/'+hpMax(u)+(own?' · moves '+u.mp:'')+'</span></span>'+(own?'<button class="btn" data-act="selunit" data-a="'+u.id+'" style="padding:4px 10px">'+(sel?'Selected':'Select')+'</button>':'')+'</div>';
      if(own&&sel){
        h+='<div class="dbtns">';
        if(foundOk(u))h+='<button class="btn pri" data-act="found" data-a="'+u.id+'">Found city here</button>';
        const cc=G.cityAt[u.i]>=0?cityById(G.cityAt[u.i]):null;
        if(u.k==='R'&&cc&&(cc.owner===0||G.treaty[cc.owner]))h+='<button class="btn pri" data-act="join" data-a="'+u.id+'">Join '+cc.name+'</button>';
        if(!foundOk(u)&&(u.k==='T'||u.k==='R'))h+='<div class="sub" style="width:100%">'+foundWhy(u)+'</div>';
        h+='<button class="btn" data-act="fort" data-a="'+u.id+'">Hold</button><button class="btn" data-act="disband" data-a="'+u.id+'">Disband</button></div>';
        h+='<p class="sub">'+(u.k==='R'?'Tap a blue hex to move. Refugees can found a city with 2+ people.':u.k==='T'?'Tap a blue hex to move, then found a city on safe high ground.':'Blue hexes are moves, red are attacks.')+'</p>';
      }
    }
    h+='</div>';
  }
  el.innerHTML=h;el.style.display='block';placePopup();
}
function setLift(l){l=Math.max(0,Math.round(l));if(l===V.lift)return;V.lift=l;layout();draw();}
function placePopup(){
  const el=$('pop');if(!G||S.hex<0||el.style.display==='none')return;
  if(mobile()){const y=ctr(S.hex).y+V.lift,free=V.h-el.offsetHeight;setLift(y<=free-V.s*1.2?0:y-Math.max(V.s*1.2,free/2));return;}
  setLift(0);
  const c=ctr(S.hex),pw=el.offsetWidth||330,ph=el.offsetHeight||300;
  let left=c.x+V.s*1.1;if(left+pw+8>V.w)left=c.x-V.s*1.1-pw;left=clamp(left,8,Math.max(8,V.w-pw-8));
  el.style.left=left+'px';el.style.top=clamp(c.y-ph/2,8,Math.max(8,V.h-ph-8))+'px';
}

/* ---------- actions ---------- */
function selectUnit(u){
  S.unit=u.id;S.hex=u.i;S.confirm=0;
  if(u.mp>0){const o=moveOptions(u);S.moves=o.set;S.targets=attackTargets(u,o.R).filter(t=>G.players[0].vis[t.i]);}else{S.moves=[];S.targets=[];}
}
function clearSel(){S.unit=-1;S.moves=[];S.targets=[];}
function after(){
  updateFog();checkEnd();
  const u=S.unit>=0?unitById(S.unit):null;
  if(u&&u.o===0)selectUnit(u);else clearSel();
  save();renderAll();if(G.over)showOver();
}
function onTile(i,long){
  if(!G||G.over)return;
  if(i<0){if(S.sheet){S.sheet='';renderAll();}return;}
  S.sheet='';
  const u=S.unit>=0?unitById(S.unit):null;
  if(!long&&u&&u.o===0){
    if(S.moves.includes(i)){moveUnit(u,i);after();return;}
    const tg=S.targets.find(x=>x.i===i);
    if(tg){if(u.i!==tg.from){const R=reach(u,u.mp);if(R.dist[tg.from]>0&&R.dist[tg.from]<=u.mp-1&&canEnd(u,tg.from)){u.mp-=R.dist[tg.from];u.i=tg.from;}else return;}attackHex(u,tg.i);after();return;}
  }
  if(i===S.hex||long){if(i!==S.hex){S.hex=i;clearSel();}S.pop=true;S.confirm=0;renderAll();return;}
  S.hex=i;S.confirm=0;S.pop=false;clearSel();
  const own=G.units.filter(x=>x.i===i&&x.o===0&&UT[x.k].land!==undefined);
  if(own.length===1&&G.cityAt[i]<0)selectUnit(own[0]);
  renderAll();
}
function act(a,x,y){
  const me=G?G.players[0]:null;
  switch(a){
    case 'close':S.pop=false;renderAll();break;
    case 'build':{const c=cityById(+x);if(c&&setBuild(c,y)){save();renderAll();}break;}
    case 'evac':{const c=cityById(+x);if(!c)break;if(S.confirm!==c.id){S.confirm=c.id;renderPopup();break;}S.confirm=0;const u=evacuate(c);if(!u)toast('No room to evacuate. Clear the hex first.');else{S.hex=u.i;selectUnit(u);S.pop=false;}after();break;}
    case 'selunit':{const u=unitById(+x);if(u){selectUnit(u);S.pop=false;renderAll();}break;}
    case 'found':{const u=unitById(+x);if(u&&foundCity(u)){clearSel();after();}break;}
    case 'join':{const u=unitById(+x);if(u&&joinCity(u)){clearSel();after();}break;}
    case 'fort':{const u=unitById(+x);if(u){u.mp=0;u.fort=1;clearSel();after();}break;}
    case 'disband':{const u=unitById(+x);if(u){G.units=G.units.filter(z=>z!==u);clearSel();after();}break;}
    case 'selcity':{const c=cityById(+x);if(c){S.hex=c.i;S.confirm=0;S.pop=true;S.sheet='';clearSel();focusHex(c.i);renderAll();}break;}
    case 'sheet':S.sheet=S.sheet===x?'':x;if(S.sheet)S.pop=false;renderAll();break;
    case 'zoom':{if(!G)break;if(+x){const s=V.w/2,t=V.h/2,p=toW(s,t);zoomAt(V.z*(+x>0?1.4:1/1.4),p.x,p.y,s,t);}else focusHex(S.hex>=0?S.hex:home(),true);draw();placePopup();break;}
    case 'tech':showTech();break;
    case 'pick':{const t=TECH[x];if(t&&techAvail(me,t)){me.cur=t.id;if(me.rp>=t.cost){me.rp-=t.cost;me.techs.push(t.id);calcFx(me);me.cur=null;glog('Researched '+t.n+'. '+t.d+'.','good');}hideModal();save();renderAll();}break;}
    case 'diplo':S.dmsg='';showDiplo();break;
    case 'dip':{S.dmsg=dip(x,+y);save();showDiplo();renderAll();break;}
    case 'help':showHelp(false);break;
    case 'end':endTurn();break;
    case 'new':startNew(+($('seedin')?$('seedin').value:0)||Math.floor(Math.random()*9000+1000));break;
    case 'same':startNew(G.seed);break;
    case 'cont':{const g=loadSave();if(g){G=g;hideModal();S.hex=-1;clearSel();V.cx=-1;resize();focusHex(home(),true);renderAll();}break;}
    case 'hide':hideModal();break;
  }
}
function endTurn(){
  if(!G||G.over)return;
  const idle=citiesOf(G.players[0]).filter(c=>!c.build).length;
  const before=G.log.length;
  nextTurn();clearSel();S.confirm=0;
  if(S.hex>=0){const u=G.units.find(x=>x.i===S.hex&&x.o===0);if(!G.cityAt[S.hex]&&u)selectUnit(u);}
  save();renderAll();
  const bad=G.log.slice(-8).filter(l=>l.t===G.turn&&l.c==='bad').pop();
  if(bad)toast(bad.m);else if(idle)toast(idle+' city idle. Pick production.');
  if(G.over)showOver();
}
function home(){const c=G.cities.find(x=>x.owner===0);if(c)return c.i;const u=G.units.find(x=>x.o===0);return u?u.i:-1;}
function startNew(seed){
  newGame(seed);S.hex=-1;clearSel();hideModal();
  const c=G.cities.find(x=>x.owner===0);S.hex=c.i;S.pop=true;
  try{history.replaceState(null,'','#seed='+seed);}catch(e){}
  save();V.cx=-1;resize();focusHex(c.i,true);renderAll();toast('Your goal: be on high ground when the sea stops.');
}

/* ---------- modals ---------- */
function showModal(h){const m=$('modal');m.innerHTML='<div class="box">'+h+'</div>';m.style.display='flex';}
function hideModal(){$('modal').style.display='none';$('modal').innerHTML='';}
function showTech(){
  const me=G.players[0];let h='<button class="x" data-act="hide" aria-label="Close">×</button><h2>Research</h2><p>One tech at a time. Cost shows research points; you earn about '+f0(me.inc.rp)+' a turn.</p><div class="tgrid">';
  for(const b of ['Walls','Ships','Salvage','Ark']){
    h+='<div class="tcol"><h4>'+b+'</h4>';
    for(const t of TECHS.filter(x=>x.b===b)){
      const done=has(me,t.id),av=techAvail(me,t),cur=me.cur===t.id;
      h+='<button class="tech '+(done?'done':cur?'cur':av?'':'lock')+'" '+(av?'data-act="pick" data-a="'+t.id+'"':'disabled')+'><b>'+t.n+'</b><small>'+t.d+'</small><small>'+(done?' Researched':cur?' In progress':' '+t.cost+' points')+'</small></button>';
    }
    h+='</div>';
  }
  showModal(h+'</div>');
}
const BLURB={Hoarder:'Stockpiles, builds sea walls, rarely fights.',Zealot:'Races for the Ark and attacks anyone close to finishing one.',Merchant:'Trades freely and fights only when pushed.',Raider:'Hunts weak neighbours early and betrays pacts late.'};
function showDiplo(){
  const al=G.players.filter(p=>p.alive).length;
  let h='<button class="x" data-act="hide" aria-label="Close">×</button><h2>Diplomacy</h2><p>Gifts cost 8 stone. Trade deals give both sides +2 timber and +1 salvage a turn. A refugee treaty lets refugees settle in each other\'s cities, at the cost of some unrest. If only two powers survive, you can seal a pact and win together at turn 100.</p><div class="dgrid">';
  for(const p of G.players){if(p.human)continue;
    const war=atWar(0,p.id);
    if(p.alive&&!met(p)){h+='<div class="card"><div class="row"><b style="font-size:16px"><span class="dot" style="background:#2B4558;margin-right:6px">?</span>Unknown power</b></div><div class="sub" style="margin-top:6px">You have not found their land. Send scouts across the water, or research Barges.</div></div>';continue;}
    h+='<div class="card"><div class="row"><b style="font-size:16px"><span class="dot" style="background:'+p.col+';margin-right:6px">'+p.name[0]+'</span>'+p.name+'</b>'+(p.alive?stanceTag(p):'<span class="tag mut">Gone</span>')+'</div><div class="sub" style="margin-top:6px">'+BLURB[p.pers]+'</div>';
    if(p.alive){
      h+='<div class="sub" style="margin-top:4px">'+citiesOf(p).filter(c=>G.players[0].explored[c.i]).length+' cities known · Ark '+p.arkStage+'/5'+(G.trade[p.id]?' · trade':'')+(G.treaty[p.id]?' · refugee treaty':'')+'</div><div class="dbtns">';
      if(war)h+='<button class="btn pri" data-act="dip" data-a="peace" data-b="'+p.id+'">'+(G.peaceOffer[p.id]?'Accept peace':'Ask for peace')+'</button>';
      else h+='<button class="btn" data-act="dip" data-a="gift" data-b="'+p.id+'">Gift 8 stone</button><button class="btn" data-act="dip" data-a="trade" data-b="'+p.id+'">Trade deal</button><button class="btn" data-act="dip" data-a="treaty" data-b="'+p.id+'">Refugee treaty</button>'+(al===2?'<button class="btn pri" data-act="dip" data-a="pact" data-b="'+p.id+'">Seal pact</button>':'')+'<button class="btn dng" data-act="dip" data-a="war" data-b="'+p.id+'">Declare war</button>';
      h+='</div>';
    }
    h+='</div>';
  }
  showModal(h+'</div><div class="dmsg" role="status">'+S.dmsg+'</div>');
}
function showHelp(first){
  const sv=loadSave();
  showModal((first?'':'<button class="x" data-act="hide" aria-label="Close">×</button>')+'<h2>EBB</h2><p>The sea rises every turn along a schedule you can read in the tide chart. Land drowns from the bottom up. After 100 turns only a few peaks remain.</p>'
  +'<ul><li><b>Tap a tile</b> to see its elevation and when it floods. Hatched hexes flood within 2 turns.</li><li><b>Cities</b> work the best tiles around them (select a city to see them marked with dots). Food grows population, production builds things. Low land is food-rich but drowns; peaks give stone and starve.</li><li><b>Found new cities</b> by building a settler in a city with 2+ pop (it costs 1 pop). Walk it to dry land at least 3 hexes from any city, tap it twice, and choose Found city here. Refugees of 2+ can do the same.</li><li>Sea walls buy turns, warriors defend, Ark stages win.</li><li><b>Evacuate</b> a doomed city before it drowns. The people become refugees. Walk them to a safe city to join it, or found a new city with 2 or more.</li><li><b>Select a unit</b> to see moves (blue) and attacks (red). Scouts reveal elevation across the fog.</li><li><b>Research</b> across Walls, Ships, Salvage and Ark. <b>Diplomacy</b> unlocks trade, treaties and a last-two pact.</li><li><b>Win</b> by launching the Ark with 60% of your peak population aboard, by holding most of the last land at turn 100, by a pact with the last rival, or by outliving everyone.</li></ul>'
  +'<div class="row" style="justify-content:flex-start;gap:10px;flex-wrap:wrap"><label class="sub" for="seedin">Seed</label><input id="seedin" type="number" value="'+(G?G.seed:Math.floor(Math.random()*9000+1000))+'">'+(first&&sv?'<button class="btn" data-act="cont">Continue turn '+sv.turn+'</button>':'')+(first?'':'<button class="btn" data-act="hide">Back to game</button>')+'<button class="btn pri" data-act="new">'+(first?'Start new game':'New game with this seed')+'</button></div>');
}
function showOver(){
  const o=G.over;const T={ark:'The Ark sails',dominion:'Dominion',pact:'The pact holds',survivor:'You outlasted the sea',defeat:'The tide wins'}[o.kind];
  const sh=o.share;const rows=G.players.map(p=>'<div class="lrow"><span class="dot" style="background:'+p.col+'">'+(p.human?'Y':p.name[0])+'</span><b style="flex:1">'+p.name+'</b><span class="sub">'+(p.alive?'':'gone · ')+'land '+sh.tot[p.id]+' of '+sh.land+' · Ark '+p.arkStage+'/5</span></div>').join('');
  showModal('<h2>'+T+'</h2><p>'+o.msg+' Turn '+o.turn+' of '+TURNS+'.</p>'+rows+'<div class="row" style="justify-content:flex-start;gap:10px;margin-top:14px"><button class="btn pri" data-act="new">New game</button><button class="btn" data-act="same">Replay seed '+G.seed+'</button><button class="btn" data-act="hide">View map</button></div><input id="seedin" type="hidden" value="">');
}
function renderAll(){if(!G)return;const b=document.body.classList;b.toggle('sheet-side',S.sheet==='side');b.toggle('sheet-tide',S.sheet==='tide');renderTop();renderSide();draw();drawTide();renderPopup();caption();}

/* ---------- boot ---------- */
(function boot(){
  const mw=$('mapwrap'),cv=$('map');
  // One finger: tap, 500 ms long-press, or drag to pan. Two fingers: pinch to zoom. Wheel/trackpad zooms at the cursor.
  const P=new Map();let g=null;
  const loc=e=>{const r=cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};};
  const stop=()=>{if(g)clearTimeout(g.t);};
  const panFrom=pt=>({mode:'pan',x:pt.x,y:pt.y,cx:V.cx,cy:V.cy});
  const pinchFrom=()=>{const[a,b]=[...P.values()],m={x:(a.x+b.x)/2,y:(a.y+b.y)/2};return{mode:'pinch',d:Math.hypot(a.x-b.x,a.y-b.y)||1,z:V.z,w:toW(m.x,m.y)};};
  const redraw=()=>{if(G){draw();placePopup();}};
  cv.addEventListener('pointerdown',e=>{
    try{cv.setPointerCapture(e.pointerId);}catch(_){}
    const pt=loc(e);P.set(e.pointerId,pt);stop();
    if(P.size===1){g={mode:'tap',x:pt.x,y:pt.y,i:hexAt(pt.x,pt.y),cx:V.cx,cy:V.cy,long:false};g.t=setTimeout(()=>{if(g&&g.mode==='tap'){g.long=true;onTile(g.i,true);}},500);}
    else if(P.size===2)g=pinchFrom();
  });
  cv.addEventListener('pointermove',e=>{
    if(P.has(e.pointerId)&&g){
      const pt=loc(e);P.set(e.pointerId,pt);
      if(g.mode==='tap'&&Math.abs(pt.x-g.x)+Math.abs(pt.y-g.y)>10){stop();g.mode='pan';}
      if(g.mode==='pan'){V.cx=g.cx-(pt.x-g.x)/V.s;V.cy=g.cy-(pt.y-g.y)/V.s;layout();redraw();}
      else if(g.mode==='pinch'&&P.size>=2){const[a,b]=[...P.values()];zoomAt(g.z*Math.hypot(a.x-b.x,a.y-b.y)/g.d,g.w.x,g.w.y,(a.x+b.x)/2,(a.y+b.y)/2);redraw();}
      return;
    }
    if(e.pointerType&&e.pointerType!=='mouse')return;const pt=loc(e);const i=hexAt(pt.x,pt.y);if(i!==S.hover){S.hover=i;if(G){draw();caption();}}
  });
  const up=(e,cancel)=>{
    if(!P.has(e.pointerId))return;P.delete(e.pointerId);
    if(g&&g.mode==='tap'){stop();if(!g.long&&!cancel)onTile(g.i);g=null;}
    else if(P.size===1)g=panFrom([...P.values()][0]);
    else if(!P.size)g=null;
  };
  cv.addEventListener('pointerup',e=>up(e,false));
  cv.addEventListener('pointercancel',e=>up(e,true));
  cv.addEventListener('contextmenu',e=>e.preventDefault());
  cv.addEventListener('wheel',e=>{if(!G)return;e.preventDefault();const pt=loc(e),w=toW(pt.x,pt.y);zoomAt(V.z*Math.exp(-e.deltaY*(e.ctrlKey?0.01:0.0015)),w.x,w.y,pt.x,pt.y);redraw();},{passive:false});
  cv.addEventListener('pointerleave',()=>{S.hover=-1;if(G){draw();caption();}});
  document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-act]');if(!b||b.disabled)return;act(b.dataset.act,b.dataset.a,b.dataset.b);});
  document.addEventListener('keydown',e=>{if(!G||G.over||$('modal').style.display==='flex')return;if(e.key==='+'||e.key==='=')act('zoom','1');else if(e.key==='-')act('zoom','-1');else if(e.key==='Escape'){if(S.sheet)S.sheet='';else if(S.pop)S.pop=false;else{S.hex=-1;clearSel();}renderAll();}else if(e.key==='Enter'&&!(e.target&&/input|button/i.test(e.target.tagName))){endTurn();}});
  if(typeof ResizeObserver!=='undefined'){new ResizeObserver(()=>resize()).observe(mw);}else window.addEventListener('resize',resize);
  window.addEventListener('resize',resize);
  let seed=0;try{const m=/seed=(\d+)/.exec(location.hash);if(m)seed=+m[1];}catch(e){}
  if(seed)G=null;
  showHelp(true);
  if(seed&&$('seedin'))$('seedin').value=seed;
  const t=$('top');t.innerHTML='<div class="brand"><b>EBB</b></div>';
  if('serviceWorker' in navigator&&(location.protocol==='https:'||/^(localhost|127\.0\.0\.1)$/.test(location.hostname)))navigator.serviceWorker.register('sw.js').catch(()=>{});
  try{navigator.storage.persist().catch(()=>{});}catch(e){}
  window.__ebb={get G(){return G},newGame:startNew,act,endTurn,onTile,S,hexAt,ctr,V};
})();

