/* ================= UI ================= */
const $=id=>document.getElementById(id);
const S={hex:-1,unit:-1,hover:-1,moves:[],targets:[],confirm:0,dmsg:'',pop:false,sheet:'',detail:'',route:-1,routes:[],forecast:0};
// fit: scale that shows the whole map; z: zoom on top of it; cx,cy: map point (in hex radii) at the view centre; lift: px the map is raised above a bottom-sheet popup.
const V={s:20,ox:0,oy:0,w:0,h:0,dpr:1,fit:20,z:1,cx:-1,cy:0,lift:0};
const SQ=Math.sqrt(3),MW=SQ*(W+0.5),MH=1.5*(H-1)+2;
const mobile=()=>window.matchMedia('(max-width:860px)').matches;
const C={bg:'#07121A',t1:'#5E5C3C',t2:'#857B4C',t3:'#B39A5C',t4:'#E6D9AE',shallow:'#0F3345',deep:'#081822',fog:'#0B1620',brass:'#E3B04B',tide:'#4FB7D6',danger:'#F0614A'};
const SAVE='ebb-save-v1';
const RESCUE_SAVE='ebb-rescue-v1';
const RIDGE_SAVE='ebb-ridge-v1',RIDGE_BEST='ebb-ridge-best-v1';
const CHALLENGES=[{seed:4417,name:'Saltmere Basin',goal:'Build inland before Saltmere loses its best farmland.'},{seed:7328,name:'The Ark Race',goal:'Find a safe launch site and finish all five Ark stages.'}];
let hatchCv=null,toastT=0;
const f1=n=>(Math.round(n*10)/10).toFixed(1);
const f0=n=>Math.round(n);
const pc=i=>G.players[i].col;

const modeOf=g=>g?.scenario?'ridge':g?.rescue?'rescue':'seed';
const saveKey=mode=>mode==='ridge'?RIDGE_SAVE:mode==='rescue'?RESCUE_SAVE:SAVE;
function save(){try{localStorage.setItem(saveKey(modeOf(G)),serialize());}catch(e){}}
function loadSave(mode){try{const s=localStorage.getItem(saveKey(mode));if(!s)return null;const g=deserialize(s);return g&&g.turn?g:null;}catch(e){return null;}}
function bestRidge(seed,score){
  try{
    const key=RIDGE_BEST+'-'+seed,previous=Number(localStorage.getItem(key))||0;
    if(score>previous)localStorage.setItem(key,score);
    return Math.max(previous,score||0);
  }catch(e){return score||0;}
}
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
function focusRoute(){
  const route=S.routes.find(r=>r.i===S.route);
  if(!route)return;
  const points=route.path.map(hexW),xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  const height=V.h-(mobile()?$('pop').offsetHeight:0);
  V.z=Math.min(V.z,V.w/(V.fit*(right-left+4)),height/(V.fit*(bottom-top+4)));
  V.cx=(left+right)/2;V.cy=(top+bottom)/2;
  layout();placePopup();draw();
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
function tileCol(i,turn){const h=G.elev[i]-G.SEA[turn];if(h<0)return(G.wasLand[i]||h>-1)?C.shallow:C.deep;if(h<1.2)return C.t1;if(h<2.8)return C.t2;if(h<4.5)return C.t3;return C.t4;}
function terrainName(i){const h=G.elev[i]-G.SEA[G.turn];if(h<0)return G.wasLand[i]?'Drowned land':'Open sea';if(h<1.2)return 'Shore';if(h<2.8)return 'Lowland';if(h<4.5)return 'Highland';return 'Peak';}

/* ---------- map drawing ---------- */
function getHatch(ctx){
  if(!hatchCv){hatchCv=document.createElement('canvas');hatchCv.width=hatchCv.height=8;const x=hatchCv.getContext('2d');x.strokeStyle='rgba(255,138,118,.8)';x.lineWidth=2;x.beginPath();x.moveTo(-2,2);x.lineTo(2,-2);x.moveTo(-2,10);x.lineTo(10,-2);x.moveTo(6,10);x.lineTo(10,6);x.stroke();}
  return ctx.createPattern(hatchCv,'repeat');
}
const UNIT_SHAPES={
  W:[[0,-8],[7,-5],[6,2],[3,6],[0,8],[-3,6],[-6,2],[-7,-5]],
  C:[[-7,1],[-4,-6],[4,-6],[7,1],[7,5],[2,5],[0,2],[-2,5],[-7,5]],
  T:[[-8,6],[-1,-7],[1,-7],[8,6],[2,6],[0,1],[-2,6]],
  K:[[-8,3],[-1,3],[-1,-7],[1,-6],[7,1],[1,1],[1,3],[8,3],[5,7],[-5,7]],
  S:[[-9,2],[-5,2],[-5,-2],[-1,-2],[-1,-5],[2,-5],[2,-2],[6,-2],[6,2],[9,2],[6,7],[-6,7]]
};
function unitIcon(ctx,k,x,y,r){
  const points=UNIT_SHAPES[k],scale=r/11;
  ctx.beginPath();
  points.forEach(([dx,dy],i)=>{if(i)ctx.lineTo(x+dx*scale,y+dy*scale);else ctx.moveTo(x+dx*scale,y+dy*scale);});
  ctx.closePath();ctx.fill();
}
function draw(){
  if(!G)return;
  const cv=$('map'),ctx=cv.getContext('2d');ctx.setTransform(V.dpr,0,0,V.dpr,0,0);ctx.clearRect(0,0,V.w,V.h);
  const me=G.players[0],t=S.forecast||G.turn,preview=t>G.turn,s=V.s;
  const hp=getHatch(ctx);
  for(let i=0;i<N;i++){
    const c=ctr(i);
    if(!me.explored[i]){hexPath(ctx,c.x,c.y,s-1);ctx.fillStyle=C.fog;ctx.fill();continue;}
    hexPath(ctx,c.x,c.y,s-1);ctx.fillStyle=tileCol(i,t);ctx.fill();
    const land=G.elev[i]>=G.SEA[t],flood=G.ft[i];
    if(land){
      const left=flood-t;
      if(!preview&&flood<=lastTurn()&&left<=2&&hp){ctx.fillStyle=hp;ctx.fill();}
      else if(!preview&&flood<=lastTurn()&&left<=6){ctx.fillStyle='rgba(240,97,74,.16)';ctx.fill();}
    }else if(preview&&!isWater(i)){
      ctx.fillStyle='rgba(79,183,214,.35)';ctx.fill();ctx.strokeStyle=C.tide;ctx.lineWidth=1;ctx.stroke();
    }else if(G.wasLand[i]&&(i*37)%5===0){
      ctx.strokeStyle=C.tide;ctx.lineWidth=1.5;const d=s*0.16;ctx.beginPath();ctx.moveTo(c.x,c.y-d);ctx.lineTo(c.x+d,c.y);ctx.lineTo(c.x,c.y+d);ctx.lineTo(c.x-d,c.y);ctx.closePath();ctx.stroke();
    }
    if(!me.vis[i]){hexPath(ctx,c.x,c.y,s-1);ctx.fillStyle='rgba(7,18,26,.5)';ctx.fill();}
  }
  for(let i=0;i<N;i++){
    if(!me.explored[i]||G.own[i]<0||G.elev[i]<G.SEA[t])continue;
    const c=ctr(i);hexPath(ctx,c.x,c.y,s-2.6);ctx.strokeStyle=pc(G.own[i]);ctx.lineWidth=2.4;ctx.globalAlpha=me.vis[i]?0.95:0.55;ctx.stroke();ctx.globalAlpha=1;
  }
  if(!preview){
    for(const i of S.moves){const c=ctr(i);hexPath(ctx,c.x,c.y,s-1.5);ctx.fillStyle='rgba(79,183,214,.3)';ctx.fill();ctx.strokeStyle=C.tide;ctx.lineWidth=1.5;ctx.stroke();}
    for(const tg of S.targets){const c=ctr(tg.i);hexPath(ctx,c.x,c.y,s-1.5);ctx.fillStyle='rgba(240,97,74,.28)';ctx.fill();ctx.strokeStyle=C.danger;ctx.lineWidth=2.6;ctx.stroke();}
    if(S.hex>=0&&G.cityAt[S.hex]>=0){const sc=cityById(G.cityAt[S.hex]);if(sc.owner===0){for(let i=0;i<N;i++)if(G.ownCity[i]===sc.id){const c=ctr(i);hexPath(ctx,c.x,c.y,s-1);ctx.fillStyle='rgba(244,239,221,.09)';ctx.fill();}for(const j of sc.work){const c=ctr(j);ctx.beginPath();ctx.arc(c.x,c.y,Math.max(3,s*0.14),0,7);ctx.fillStyle=C.brass;ctx.fill();}}}
  }
  ctx.textAlign='center';ctx.textBaseline='middle';
  const survey=G.opening;
  if(!preview&&survey&&!survey.settled){
    for(const [label,site] of [['basin',survey.basin],['ridge',survey.ridge]]){
      if(G.cityAt[site.i]>=0||isWater(site.i))continue;
      const p=ctr(site.i);hexPath(ctx,p.x,p.y,s-3);ctx.setLineDash(survey.choice===label?[]:[3,3]);ctx.lineWidth=2;ctx.strokeStyle=label==='basin'?'#AFE4A2':C.brass;ctx.stroke();ctx.setLineDash([]);
      if(s>=15){ctx.font='700 11px IBM Plex Sans,sans-serif';ctx.strokeStyle=C.bg;ctx.lineWidth=3;ctx.strokeText(label,p.x,p.y);ctx.fillStyle=label==='basin'?'#AFE4A2':C.brass;ctx.fillText(label,p.x,p.y);}
    }
  }
  if(G.scenario){
    for(const i of G.scenario.ridge){
      const p=ctr(i);hexPath(ctx,p.x,p.y,s-3);ctx.lineWidth=2;ctx.strokeStyle=C.brass;ctx.stroke();
      if(G.cityAt[i]<0){ctx.font='700 11px IBM Plex Sans,sans-serif';ctx.fillStyle=C.brass;ctx.fillText('Ridge',p.x,p.y);}
    }
  }
  if(!preview)drawJourneys(ctx,s);
  if(!preview&&s>=17){
    ctx.font='700 11px IBM Plex Sans,sans-serif';
    for(let i=0;i<N;i++){
      const flood=G.ft[i];
      if(!me.explored[i]||G.cityAt[i]>=0||isWater(i)||flood>lastTurn()||flood-t>2)continue;
      const p=ctr(i);ctx.lineWidth=3;ctx.strokeStyle=C.bg;ctx.strokeText(flood-t+'t',p.x,p.y+1);ctx.fillStyle='#FFD6CC';ctx.fillText(flood-t+'t',p.x,p.y+1);
    }
  }
  if(G.rescue&&me.explored[G.rescue.ridge]){
    const p=ctr(G.rescue.ridge);hexPath(ctx,p.x,p.y,s-2);ctx.lineWidth=2.5;ctx.strokeStyle=C.brass;ctx.stroke();
    if(G.cityAt[G.rescue.ridge]<0){ctx.font='700 11px IBM Plex Sans,sans-serif';ctx.lineWidth=3;ctx.strokeStyle=C.bg;ctx.strokeText('Highwater Ridge',p.x,p.y-s*.6);ctx.fillStyle=C.brass;ctx.fillText('Highwater Ridge',p.x,p.y-s*.6);}
  }
  const route=!preview&&S.routes.find(r=>r.i===S.route),ordered=unitById(S.unit);
  const planned=route?.path||(!preview&&ordered?.order?[ordered.i,...ordered.order.legs.flatMap(leg=>leg.path)]:null);
  if(planned){
    traceMapPath(ctx,planned);
    ctx.lineWidth=5;ctx.strokeStyle=C.bg;ctx.stroke();ctx.lineWidth=2.5;ctx.strokeStyle='#9BE6F8';ctx.stroke();
    const p=ctr(planned.at(-1));hexPath(ctx,p.x,p.y,s-2);ctx.stroke();
  }
  for(const c of G.cities){
    if(!me.explored[c.i])continue;const p=ctr(c.i),col=pc(c.owner),k=s*0.8;
    const flood=floodTurn(effElev(c));
    if(preview&&flood<=t)ctx.globalAlpha=.35;
    ctx.fillStyle='#07121A';ctx.strokeStyle=col;ctx.lineWidth=2.4;
    ctx.beginPath();if(ctx.roundRect)ctx.roundRect(p.x-k/2,p.y-k/2-s*0.08,k,k,5);else ctx.rect(p.x-k/2,p.y-k/2-s*0.08,k,k);ctx.fill();ctx.stroke();
    ctx.fillStyle=col;ctx.font='700 '+Math.round(s*0.52)+'px IBM Plex Sans,sans-serif';ctx.fillText(c.pop,p.x,p.y-s*0.06);
    for(let w=0;w<c.wall;w++){ctx.fillStyle='#F4EFDD';ctx.fillRect(p.x-k/2+3+w*(s*0.26),p.y+k/2-s*0.08-5,s*0.2,3);}
    ctx.font='600 '+Math.max(10,Math.round(s*0.36))+'px IBM Plex Sans,sans-serif';ctx.lineWidth=3;ctx.strokeStyle='rgba(7,18,26,.9)';ctx.strokeText(c.name,p.x,p.y+k/2+s*0.2);ctx.fillStyle='#F4EFDD';ctx.fillText(c.name,p.x,p.y+k/2+s*0.2);
    if(!preview&&c.owner===0&&flood<=lastTurn()&&flood-t<=6){ctx.font='700 11px IBM Plex Sans,sans-serif';ctx.strokeText((flood-t)+'t',p.x,p.y-k/2-8);ctx.fillStyle='#FFD6CC';ctx.fillText((flood-t)+'t',p.x,p.y-k/2-8);}
    ctx.globalAlpha=1;
  }
  const stack={};
  for(const u of G.units){
    if(preview||(u.o!==0&&!me.vis[u.i]))continue;
    const n=stack[u.i]=(stack[u.i]||0)+1;const p=ctr(u.i);const onCity=G.cityAt[u.i]>=0;
    let r=s*0.4,x=p.x,y=p.y;if(onCity){r=s*0.3;x+=s*0.56*(n===1?1:-1);y-=s*0.45;}else if(n>1){x+=s*0.3;y+=s*0.3;r=s*0.3;}
    ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fillStyle=pc(u.o);ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=u.id===S.unit?'#F4EFDD':'#07121A';ctx.stroke();
    ctx.fillStyle='#07121A';
    if(u.k==='R'){ctx.font='700 '+Math.max(8,Math.round(r*1.1))+'px IBM Plex Sans,sans-serif';ctx.fillText(u.pop,x,y+0.5);}
    else unitIcon(ctx,u.k,x,y,r);
    if(u.hp<hpMax(u)){ctx.fillStyle='#07121A';ctx.fillRect(x-r,y+r+1,r*2,3);ctx.fillStyle=u.hp<4?C.danger:'#5FD3A5';ctx.fillRect(x-r,y+r+1,r*2*u.hp/hpMax(u),3);}
    if(u.o===0&&u.mp>0&&!u.fort){ctx.beginPath();ctx.arc(x+r*0.8,y-r*0.8,3,0,7);ctx.fillStyle=C.brass;ctx.fill();}
  }
  if(S.hex>=0){const c=ctr(S.hex);hexPath(ctx,c.x,c.y,s-0.5);ctx.setLineDash([6,4]);ctx.strokeStyle='#F4EFDD';ctx.lineWidth=2.4;ctx.stroke();ctx.setLineDash([]);}
  if(S.hover>=0&&S.hover!==S.hex){const c=ctr(S.hover);hexPath(ctx,c.x,c.y,s-1);ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=1.5;ctx.stroke();}
}
function traceMapPath(ctx,path){
  ctx.beginPath();
  path.forEach((i,j)=>{const p=ctr(i);if(j)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);});
}
function drawJourneys(ctx,s){
  const marker=(i,d)=>{
    const p=ctr(i);
    ctx.beginPath();ctx.moveTo(p.x,p.y-d);ctx.lineTo(p.x+d,p.y);ctx.lineTo(p.x,p.y+d);ctx.lineTo(p.x-d,p.y);ctx.closePath();
    ctx.fillStyle=C.bg;ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle=C.brass;ctx.stroke();
  };
  for(const journey of G.journeys){
    for(const a of journey.arrivals){
      if(G.cityAt[a.i]<0)marker(a.i,Math.max(3,s*.15));
      if(S.hex!==journey.i&&S.hex!==a.i)continue;
      traceMapPath(ctx,[journey.i,a.i]);ctx.setLineDash([4,5]);ctx.lineWidth=2;ctx.strokeStyle=C.brass;ctx.stroke();ctx.setLineDash([]);
    }
    marker(journey.i,Math.max(4,s*.2));
  }
}
function drawTide(){
  if(!G)return;const cv=$('tidec'),cw=cv.clientWidth,ch=cv.clientHeight;if(!cw||!ch)return;
  const dpr=window.devicePixelRatio||1;cv.width=cw*dpr;cv.height=ch*dpr;const ctx=cv.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cw,ch);
  const end=lastTurn(),mx=G.SEA[end]+.25,bw=cw/(end-G.turn+1),top=14,H2=ch-top;
  for(let t=G.turn;t<=end;t++){
    const h=Math.max(2,G.SEA[t]/mx*H2);ctx.globalAlpha=t>G.turn&&t!==S.forecast?0.3:1;ctx.fillStyle=t===G.turn?C.brass:C.tide;ctx.fillRect((t-G.turn)*bw+0.5,ch-h,Math.max(1,bw-1),h);
  }
  ctx.globalAlpha=1;ctx.fillStyle=C.brass;ctx.font='600 11px IBM Plex Sans,sans-serif';ctx.textAlign='center';
  const shown=S.forecast||G.turn,nx=(shown-G.turn+0.5)*bw;ctx.fillText('Turn '+shown,clamp(nx,28,cw-28),10);
  if(S.hex>=0&&G.players[0].explored[S.hex]){
    const city=cityById(G.cityAt[S.hex]);
    const defended=city&&city.owner===0,e=defended?effElev(city):G.elev[S.hex],y=ch-Math.min(e,mx)/mx*H2;
    ctx.strokeStyle=C.danger;ctx.setLineDash([5,4]);ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(cw,y);ctx.stroke();ctx.setLineDash([]);
    const ft=floodTurn(e),label=defended?city.name:'Selected tile';ctx.fillStyle='#FF8A76';ctx.textAlign='left';
    ctx.fillText(label+(e<G.SEA[G.turn]?' is under water':ft>end?' survives':' floods turn '+ft),6,Math.max(24,y-4));
  }
}
function renderForecast(){
  const turn=S.forecast||G.turn,range=$('tide-range');
  range.min=G.turn;range.max=lastTurn();range.value=turn;range.disabled=G.turn>=lastTurn();
  range.setAttribute('aria-valuetext','Turn '+turn+' of '+lastTurn());
  $('tide-status').textContent=(S.forecast?'Preview · ':'')+'Turn '+turn+' · '+f1(G.SEA[turn])+' m';
  $('tide-start').textContent='Now · Turn '+G.turn;
  $('tide-end').textContent='Final turn · '+lastTurn();
  $('forecast').hidden=!S.forecast;
  $('forecast').textContent='Turn '+turn+' preview · Return to game';
}
function setForecast(turn){
  S.forecast=turn>G.turn?clamp(turn,G.turn,lastTurn()):0;
  renderForecast();draw();drawTide();renderPopup();caption();
}

/* ---------- top, side ---------- */
function phaseIdx(){return Math.min(3,Math.floor((G.turn-1)/25));}
const PH=['Dry age','First loss','Archipelago','Last peaks'];
function renderTop(){
  const me=G.players[0],ic=me.inc,end=lastTurn(),rise=G.SEA[Math.min(end,G.turn+1)]-G.SEA[G.turn];
  const st=(l,v,d,cls)=>'<div class="stat"><small>'+l+'</small><span>'+v+(d?' <em class="'+(cls||'')+'">'+d+'</em>':'')+'</span></div>';
  const sgn=n=>(n>=0?'+':'')+f1(n);
  $('top').innerHTML='<div class="brand"><svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M3 12c4-4 7-4 10 0s6 4 10 0 5-3 6-2M3 20c4-4 7-4 10 0s6 4 10 0 5-3 6-2" stroke="#E3B04B" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg><b>EBB</b></div>'
    +'<div class="stat" style="min-width:110px"><small>Turn '+G.turn+' of '+end+'</small><div class="bar" style="margin-top:6px"><i style="width:'+G.turn/end*100+'%"></i></div></div>'
    +'<span class="chip">'+(G.scenario?'The Last Ridge':G.rescue?'Saltmere Rescue':PH[phaseIdx()])+'</span><div class="sp"></div>'
    +st('Food',sgn(ic.f),'',ic.f>=0?'pos':'neg')+st('Timber',f0(me.res.t),sgn(ic.t),'pos')+st('Stone',f0(me.res.s),sgn(ic.s-ic.up),(ic.s-ic.up)>=0?'pos':'neg')+st('Salvage',f0(me.res.l),sgn(ic.l),'pos')+st('Research','+'+f0(ic.rp),'/turn','')
    +'<div class="stat sea-stat" style="min-width:120px"><small>Sea level</small><span class="tideC">'+f1(G.SEA[G.turn])+' m <em>+'+rise.toFixed(rise<.05&&rise>0?3:1)+'/turn</em></span></div>'
    +'<button class="btn" data-act="help">How to play</button>';
}
function cityChip(c){const flood=floodTurn(effElev(c)),left=flood-G.turn;return flood>lastTurn()?'<span class="tag ok">Safe through turn '+lastTurn()+'</span>':'<span class="tag '+(left<=6?'bad':left<=20?'mid':'ok')+'">Floods in '+left+'</span>';}
function stanceTag(p){if(atWar(0,p.id))return '<span class="tag bad">At war</span>';if(G.pact===p.id)return '<span class="tag ok">Pact</span>';return '<span class="tag '+(p.stance>=2?'ok':p.stance===1?'mid':'bad')+'">'+['Hostile','Wary','Friendly'][p.stance]+'</span>';}
function victoryStatus(){
  if(G.scenario){
    const r=G.scenario,score=ridgeScore(),best=bestRidge(G.seed);
    return '<div class="card"><b>The Last Ridge</b><div class="victory-line"><span>'+score+' / '+r.total+' original residents in lasting shelter</span><span class="sub">Settle above the final tide by turn '+r.deadline+'. Travelling convoys count once they settle.</span>'+(best?'<span class="sub">Personal best '+best+' / '+r.total+'</span>':'')+(r.target?'<span class="sub">Shared score to beat '+r.target+' / '+r.total+'</span>':'')+'</div><button class="btn" data-act="inspect" data-a="'+r.ridge[1]+'" style="margin-top:8px">Show ridge</button></div>';
  }
  if(G.rescue){
    const r=G.rescue;
    const guide=r.arrived>=r.goal?'The convoy reached the ridge.':!G.players[0].explored[r.ridge]?'Move the scout '+((G.seed&1)?'east':'west')+' toward the rising land.':G.cityAt[r.origin]>=0?'Compare the sea wall and evacuation route in Saltmere.':'Move the convoy to the marked ridge and found a city there.';
    return '<div class="card"><b>Saltmere Rescue</b><div class="victory-line"><span>'+r.arrived+' / '+r.goal+' people at Highwater Ridge</span><span class="sub">'+guide+'</span></div>'+(G.players[0].explored[r.ridge]?'<button class="btn" data-act="look" data-a="'+r.ridge+'" style="margin-top:8px">Show ridge</button>':'')+'</div>';
  }
  const p=G.players[0],share=landShare(),rivals=G.players.filter(q=>q.id!==0&&q.alive),rival=rivals[0],majority=Math.floor(share.land/2)+1;
  const rivalLand=Math.max(...share.tot.slice(1));
  const arkCity=cityById(p.arkCity);
  const ark=arkCity?' · '+arkCity.name:p.fx.ark?' · Needs a city at 4.8 m effective elevation':' · Research Keel to start';
  let pact=rivals.length===1?'Contact the final rival to negotiate.':rivals.length+' rivals remain · Pact opens with one rival left';
  if(p.alive&&rivals.length===1&&met(rival)){
    if(G.pact===rival.id)pact='Pact with '+rival.name+' · Keep the peace through turn '+TURNS;
    else if(atWar(0,rival.id))pact='Make peace with '+rival.name+' to open a pact.';
    else pact=rival.stance>=2?'Ready to seal a pact with '+rival.name:'Reach Friendly with '+rival.name+' to seal a pact.';
  }
  return '<div class="card"><b>Victory progress</b>'
    +'<div class="victory-line"><span><b>Ark</b> · '+p.arkStage+' / 5 stages</span><span class="sub">'+totalPop(p)+' / '+arkPopulation(p)+' people needed'+ark+'</span></div>'
    +'<div class="victory-line"><span><b>High ground</b> · '+share.tot[0]+' / '+share.land+' final hexes claimed now</span><span class="sub">Majority at '+majority+' · Largest rival claim '+rivalLand+'</span></div>'
    +'<div class="victory-line"><span><b>Pact</b></span><span class="sub">'+pact+'</span></div>'
    +'<div class="victory-line"><span><b>Last survivor</b> · '+rivals.length+' rivals left</span></div></div>';
}
function renderSide(){
  const me=G.players[0],cs=citiesOf(me);const idle=cs.filter(c=>!c.build).length;
  const cur=me.cur?TECH[me.cur]:null;
  const pending=G.shelters.find(s=>s.status==='pending');
  const plan=G.opening;
  let h=pending?'<div class="card"><b>'+(pending.host===0?'A rival asks for shelter':'Shelter offer')+'</b><p class="sub">'+pending.places+' places in '+pending.name+' · Reply by turn '+pending.reply+'</p><button class="btn pri" data-act="diplo">Review offer</button></div>':'';
  if(!G.over&&plan&&!plan.settled)h+='<div class="card"><b>Your first settlement</b><p class="sub">'+(plan.choice?'Build a settler and move it to the outlined '+plan.choice+'.':'Choose between a food-rich basin and a higher site.')+'</p><button class="btn" data-act="survey">Compare sites</button></div>';
  h+=victoryStatus();
  if(!G.rescue&&!G.scenario){h+='<div class="card"><div class="row"><b style="font-size:14px">Research</b><button class="btn" data-act="tech" style="padding:4px 10px">'+(cur?'Change':'Choose')+'</button></div>';
  h+=cur?'<div style="margin-top:6px;font-size:13px"><b>'+cur.n+'</b> <span class="sub">'+cur.d+'</span></div><div class="bar" style="margin-top:6px"><i style="width:'+clamp(me.rp/cur.cost*100,0,100)+'%"></i></div><div class="sub" style="margin-top:4px">'+f0(me.rp)+' of '+cur.cost+' · +'+f0(me.inc.rp)+' a turn</div>':'<div class="sub warn" style="margin-top:6px">Nothing in progress. Research is banked until you choose.</div>';
  h+='</div>';}
  h+='<div><h4>Your cities</h4>';
  if(!cs.length)h+='<div class="sub">No cities. Move refugees or settlers to found one.</div>';
  for(const c of cs)h+='<button class="lrow" data-act="selcity" data-a="'+c.id+'"><b style="flex:1">'+c.name+'</b><span class="sub">pop '+c.pop+(c.build?'':' · idle')+'</span>'+cityChip(c)+'</button>';
  h+='</div>';
  if(!G.rescue&&!G.scenario){h+='<div><h4>Rivals</h4>';
  for(const p of G.players)if(!p.human){
    const known=citiesOf(p).filter(c=>me.explored[c.i]),m=met(p);
    h+='<div class="lrow" style="align-items:flex-start;'+(p.alive?'':'opacity:.4')+'"><span class="dot" style="background:'+(m?p.col:'#2B4558')+'">'+(m?p.name[0]:'?')+'</span><span style="flex:1"><b>'+(m?p.name:'Unknown power')+'</b><br><span class="sub">'+(!p.alive?'Gone':!m?'Not found yet. Scout other islands.':known.slice(0,4).map(c=>c.name).join(', ')+(known.length>4?' +'+(known.length-4)+' more':'')+(known.length?'':'Met, no cities seen')+(p.arkStage&&known.length?' · Ark '+p.arkStage+'/5':''))+'</span></span>'+(p.alive&&m?stanceTag(p):'')+'</div>';}
  h+='<button class="btn" data-act="diplo" style="margin-top:8px;width:100%">Diplomacy'+(G.peaceOffer.some(x=>x)?' (peace offered)':'')+'</button></div>';}
  h+='<div><h4>Events</h4><div id="log">'+G.log.slice(-7).reverse().map(l=>'<div class="'+l.c+'"><span style="opacity:.6">T'+l.t+'</span> '+l.m+'</div>').join('')+'</div></div>';
  if(G.journeys.length)h+='<div><h4>City histories</h4>'+G.journeys.slice(-3).reverse().map(j=>'<button class="lrow" data-act="inspect" data-a="'+j.i+'">'+j.name+' <span class="sub">Evacuated T'+j.turn+'</span></button>').join('')+'</div>';
  const end=lastTurn(),rise=G.SEA[Math.min(end,G.turn+1)]-G.SEA[G.turn];
  const soon=cs.filter(c=>{const flood=floodTurn(effElev(c));return flood<=end&&flood<=G.turn+2;}).length;
  const hint=soon?' · '+soon+' at risk':G.scenario?' · '+ridgeScore()+'/'+G.scenario.total+' sheltered':idle&&!G.rescue?' · '+idle+' idle':'';
  const endL='<b>'+(G.turn>=end?'Finish game':'End turn '+G.turn)+'</b><span>'+(G.turn<end?'Tide +'+rise.toFixed(rise<.05?3:1)+' m':'Final turn')+hint+'</span>';
  $('side').innerHTML=h;
  $('endt').hidden=false;
  $('endt').innerHTML=endL;
  $('advance').hidden=Boolean(G.over);
  const sb=(k,l)=>'<button class="btn'+(S.sheet===k?' on':'')+'" data-act="sheet" data-a="'+k+'" aria-expanded="'+(S.sheet===k)+'">'+l+'</button>';
  $('dock').innerHTML=sb('side',pending?'Offer •':G.scenario?'Ridge':G.rescue?'Rescue':'Empire'+(idle||!cur?' <span class="warn">•</span>':''))+sb('tide','Tide')+'<button class="btn" data-act="help" aria-label="How to play">?</button><button id="endm" data-act="end">'+endL+'</button>';
}
function caption(){
  if(!G)return;const i=S.hover>=0?S.hover:S.hex;const el=$('cap');if(i<0){el.style.display='none';return;}
  const me=G.players[0];el.style.display='block';
  if(!me.explored[i]){el.textContent='Unsurveyed. Move a unit nearby to reveal it.';return;}
  if(S.forecast){el.textContent=(G.elev[i]<G.SEA[S.forecast]?'Under water':'Dry land')+' at turn '+S.forecast;return;}
  const land=G.elev[i]>=G.SEA[G.turn];
  el.textContent=terrainName(i)+' · '+f1(Math.abs(G.elev[i]-G.SEA[G.turn]))+' m '+(land?'above':'below')+' the tide'+(land?(G.ft[i]>lastTurn()?' · survives to the end':' · floods turn '+G.ft[i]):'')+(G.own[i]>=0&&land?' · '+(G.own[i]===0?'yours':G.players[G.own[i]].name):'');
}

/* ---------- popup ---------- */
function deadlineText(flood){
  const end=lastTurn();
  const left=flood-G.turn;
  return flood>end?'Safe through turn '+end+'.':'Floods on turn '+flood+' · '+left+' turn'+(left===1?'':'s')+' left';
}
function tileLine(i){
  if(isWater(i))return '<p>Under water. '+(G.wasLand[i]?'Ruins here yield salvage with Diving bells.':'Ships can cross this hex.')+'</p>';
  return '<p>'+f1(G.elev[i]-G.SEA[G.turn])+' m above the tide · '+deadlineText(G.ft[i])+'</p>';
}
const eta=(c,cost,prog)=>Math.max(1,Math.ceil(Math.max(0,cost-prog)/Math.max(0.1,c.prod)));
function foundWhy(u){if(u.k==='R'&&u.pop<2)return 'Refugees need 2 or more people to found a city.';if(isWater(u.i))return 'This hex is under water.';return 'Cities need at least 3 hexes between them.';}
function met(p){const me=G.players[0];return citiesOf(p).some(c=>me.explored[c.i])||G.units.some(x=>x.o===p.id&&me.vis[x.i]);}
const COST_NAMES={t:'timber',s:'stone',l:'salvage'};
function buildTitle(c,k){return k==='wall'?'Sea wall '+(c.wall+1):k==='ark'?'Ark stage '+(G.players[c.owner].arkStage+1):UT[k].n;}
function buildButton(c,k){
  const info=buildInfo(c,k),turns=eta(c,info.cost,c.build?.p??c.carry??0);
  const need=Object.entries(info.need).map(([r,n])=>n+' '+COST_NAMES[r]).join(', ');
  const active=c.build?.k===k;
  return '<button class="build'+(active?' on':'')+'" data-act="build" data-a="'+c.id+'" data-b="'+k+'" '+(info.ok?'':'disabled')+'><span>'+buildTitle(c,k)+(active?' · Building':'')+'<small>'+(info.ok?info.cost+' production'+(need?' + '+need:'')+' · ~'+turns+' turns':info.why)+'</small></span></button>';
}
function evacuationButton(c){
  const confirm=S.confirm===c.id;
  return '<button class="btn dng" data-act="evac" data-a="'+c.id+'" '+(placeFor(c,'R')<0?'disabled':'')+'>'+(confirm?'Confirm evacuation · '+c.pop+' people':'Evacuate '+c.pop+' people')+'</button>'+(confirm?'<p>The city will be abandoned'+(G.players[0].arkCity===c.id?' and all Ark progress here will be lost':'')+'.</p>':'');
}
function routePanel(city,unit){
  const options=evacuationRoutes(unit,city),bestCity=options.find(r=>G.cityAt[r.i]>=0);
  S.routes=options.slice(0,bestCity&&!options.slice(0,3).includes(bestCity)?2:3);
  if(bestCity&&!S.routes.includes(bestCity))S.routes.push(bestCity);
  if(!S.routes.some(r=>r.i===S.route))S.route=S.routes[0]?.i??-1;
  const pop=city?.pop??unit.pop;
  let h='<div class="sec"><div class="row"><h4>Evacuation routes</h4><button class="btn" data-act="detail" data-a="routes">Done</button></div>';
  if(city)h+=evacuationButton(city);
  if(unit){
    const selected=S.routes.find(r=>r.i===S.route);
    h+=unit.order?'<button class="btn" data-act="cancelorder" data-a="'+unit.id+'">Cancel convoy order</button>':selected?.legs.length?'<button class="btn pri" data-act="order" data-a="'+unit.id+'">Follow selected route</button>':'';
  }
  if(!S.routes.length)h+='<p>'+(city&&placeFor(city,'R')<0?'Clear a dry tile in or next to the city so the convoy has room to leave.':'No reachable shelter on explored land. Scout for high ground or free space in a nearby city.')+'</p>';
  for(const r of S.routes){
    const label=r.name.startsWith('Found ')?r.name+' ('+(r.i%W+1)+', '+(Math.floor(r.i/W)+1)+')':r.name;
    h+='<button class="btn route-option" data-act="route" data-a="'+r.i+'" aria-pressed="'+(S.route===r.i)+'">'+label+'<small>Arrive '+(r.turn===G.turn?'this turn':'turn '+r.turn)+' · Space for '+r.room+(r.room<pop?' · '+(pop-r.room)+' still need shelter':'')+' · '+(r.flood>lastTurn()?'Survives':'Floods T'+r.flood)+'</small></button>';
  }
  if(S.routes.length)h+='<p>Estimates use explored terrain and the current garrisons and defenses.</p>';
  return h+'</div>';
}
function cityPanel(city){
  const p=G.players[0],flood=floodTurn(effElev(city)),end=lastTurn();
  let h='<div class="popstats sub"><span>Pop '+city.pop+'</span><span>Food '+(city.sur>=0?'+':'')+city.sur+'</span><span>Production '+f1(city.prod)+'</span></div>';
  if(G.scenario)h+='<div class="sub">'+(city.residents||0)+' of the original residents here</div>';
  if(reservedBeds(city))h+='<div class="sub">'+reservedBeds(city)+' beds reserved for refugees</div>';
  h+='<p><b class="'+(flood<=end?'warn':'')+'">'+deadlineText(flood)+'</b>'+(city.wall?' · Wall level '+city.wall:'')+'</p>';
  if(S.detail==='routes')return h+routePanel(city,null);
  const workFloods=city.work.map(i=>G.ft[i]).filter(t=>t>=G.turn&&t<=end);
  if(workFloods.length&&flood<=end)h+='<div class="sub">First worked tile floods on turn '+Math.min(...workFloods)+'</div>';
  if(city.build){
    const b=city.build,info=buildInfo(city,b.k);
    const missing=Object.entries(info.need).filter(([key,n])=>p.res[key]<n).map(([key])=>COST_NAMES[key]);
    h+='<div class="sub" style="margin-top:8px">'+buildTitle(city,b.k)+' · '+(!info.ok?info.why:missing.length?'Needs '+missing.join(', '):'~'+eta(city,info.cost,b.p)+' turns left')+'</div><div class="bar" style="margin-top:4px"><i style="width:'+clamp(b.p/Math.max(1,info.cost)*100,0,100)+'%"></i></div>';
  }
  if(flood<=end){
    const wall=buildInfo(city,'wall'),future=floodTurn(effElev(city)+p.fx.wallPer),turns=eta(city,wall.cost,city.build?.p??city.carry??0);
    const impact=future>end?'Safe through turn '+end:future>flood?'Buys '+(future-flood)+' turns':'Same flood date';
    const timing=turns>flood-G.turn?' · Finishes too late':!wall.afford?' · Timber needed':'';
    h+='<div class="decision"><button class="btn" data-act="build" data-a="'+city.id+'" data-b="wall" '+(wall.ok?'':'disabled')+'>'+ (city.build?.k==='wall'?'Wall is building':'Build sea wall')+'<small>'+(wall.ok?impact+' · '+wall.need.t+' timber · ~'+turns+' turns'+timing:wall.why)+'</small></button>'
      +'<button class="btn" data-act="detail" data-a="routes" aria-expanded="'+(S.detail==='routes')+'">Plan evacuation<small>Find a route for '+city.pop+' people</small></button></div>';
  }
  h+='<div class="dbtns"><button class="btn" data-act="detail" data-a="production" aria-expanded="'+(S.detail==='production')+'">'+(S.detail==='production'?'Hide production':'Production')+'</button>'+(flood>end?'<button class="btn" data-act="detail" data-a="routes" aria-expanded="'+(S.detail==='routes')+'">Plan evacuation</button>':'')+'</div>';
  if(G.opening&&!G.opening.settled&&G.turn<=12)h+='<div class="dbtns"><button class="btn" data-act="survey">Compare settlement sites</button></div>';
  if(S.detail==='production')h+='<div class="sec">'+(G.scenario?['C','T','wall']:['W','C','T','K','S','wall','ark']).map(k=>buildButton(city,k)).join('')+'</div>';
  return h;
}
function unitPanel(u){
  const city=cityById(G.cityAt[u.i]),room=joinRoom(u,city),count=Math.min(u.pop,room);
  let h='<div class="popstats sub"><span>'+u.hp+' / '+hpMax(u)+' health</span><span>'+u.mp+' moves left</span></div><div class="dbtns">';
  if(foundOk(u))h+='<button class="btn pri" data-act="found" data-a="'+u.id+'">Found city here</button>';
  if(foundOk(u)&&u.originName)h+='<button class="btn" data-act="found" data-a="'+u.id+'" data-b="legacy">Found New '+u.originName.replace(/^New /,'')+'</button>';
  if(count)h+='<button class="btn pri" data-act="join" data-a="'+u.id+'">Settle '+count+' in '+city.name+'</button>';
  if(u.k==='R')h+='<button class="btn" data-act="detail" data-a="routes" aria-expanded="'+(S.detail==='routes')+'">'+(u.order?'Review convoy order':'Plan route')+'</button>';
  h+='<button class="btn" data-act="fort" data-a="'+u.id+'">Hold</button><button class="btn" data-act="disband" data-a="'+u.id+'">Disband</button></div>';
  if(count&&count<u.pop)h+='<p>'+ (u.pop-count)+' remain in the convoy.</p>';
  if(u.order)h+='<p>Travelling to '+u.order.name+'.</p>';
  if(u.k==='R'&&foundOk(u)&&u.pop>NEW_CITY_CAPACITY)h+='<p>A new city takes '+NEW_CITY_CAPACITY+' people. The rest stay in the convoy.</p>';
  if(!foundOk(u)&&!count&&(u.k==='T'||u.k==='R'))h+='<p>'+foundWhy(u)+'</p>';
  if(u.k==='R'&&S.detail==='routes')h+=routePanel(null,u);
  return h;
}
function historyPanel(i){
  const stories=[];
  for(const j of G.journeys){
    if(j.i===i){
      stories.push('<p>'+j.name+' was evacuated on turn '+j.turn+'.</p>'+j.arrivals.map(a=>'<button class="lrow" data-act="inspect" data-a="'+a.i+'">'+a.name+' · '+a.count+' settled</button>').join(''));
    }else{
      const a=j.arrivals.find(a=>a.i===i);
      if(a)stories.push('<button class="lrow" data-act="inspect" data-a="'+j.i+'">'+a.count+' arrivals from '+j.name+' · T'+a.turn+'</button>');
    }
  }
  return stories.length?'<div class="sec"><h4>City history</h4>'+stories.join('')+'</div>':'';
}
function renderPopup(){
  const el=$('pop');
  if(!G||S.hex<0||!S.pop||S.forecast){el.style.display='none';setLift(0);return;}
  const i=S.hex,me=G.players[0],city=cityById(G.cityAt[i]),unit=unitById(S.unit);
  let h='<button class="x" data-act="close" aria-label="Close details">×</button>';
  if(!me.explored[i])h+='<h3>Unsurveyed</h3><p>Move a scout or another unit nearby to reveal terrain.</p>';
  else if(G.over)h+='<h3>'+(city?.name||terrainName(i))+'</h3>'+tileLine(i);
  else if(unit&&unit.i===i){
    h+='<h3>'+UT[unit.k].n+(unit.k==='R'?' · '+unit.pop+' people':'')+'</h3>'+unitPanel(unit);
    if(city?.owner===0)h+='<button class="btn" data-act="selcity" data-a="'+city.id+'" style="margin-top:8px">Open '+city.name+'</button>';
  }else if(city?.owner===0){
    h+='<h3>'+city.name+'</h3>'+cityPanel(city);
  }else if(city){
    const o=G.players[city.owner];
    h+='<h3>'+city.name+'</h3><p>'+o.name+' · pop '+city.pop+' · wall '+city.wall+' · '+(atWar(0,o.id)?'At war':'At peace')+'</p>';
  }else{
    const y=tileY(i,me);
    h+='<h3>'+(G.rescue?.ridge===i?'Highwater Ridge':terrainName(i))+'</h3>'+tileLine(i);
    if(!isWater(i))h+='<div class="sub">Yields '+y.f+' food · '+y.t+' timber · '+y.s+' stone</div>';
  }
  const others=G.units.filter(u=>u.i===i&&u!==unit&&(u.o===0||me.vis[i]));
  if(!G.over&&me.explored[i]&&others.length)h+='<div class="sec"><h4>Units here</h4>'+others.map(u=>u.o===0?'<button class="btn" data-act="selunit" data-a="'+u.id+'">'+UT[u.k].n+(u.k==='R'?' · '+u.pop:'')+'</button>':'<span class="sub">'+G.players[u.o].name+' '+UT[u.k].n+'</span>').join(' ')+'</div>';
  h+=historyPanel(i);
  el.classList.toggle('expanded',Boolean(S.detail));
  el.innerHTML=h;el.style.display='block';placePopup();
}
function setLift(l){l=Math.max(0,Math.round(l));if(l===V.lift)return;V.lift=l;layout();draw();}
function placePopup(){
  const el=$('pop');if(!G||S.hex<0||el.style.display==='none')return;
  if(mobile()){
    if(S.routes.length){setLift(el.offsetHeight/2);return;}
    const y=ctr(S.hex).y+V.lift,free=V.h-el.offsetHeight;setLift(y<=free-V.s*1.2?0:y-Math.max(V.s*1.2,free/2));return;
  }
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
function clearDetail(){S.detail='';S.route=-1;S.routes=[];S.confirm=0;}
function after(){
  refreshShelters();updateFog();checkEnd();
  const u=S.unit>=0?unitById(S.unit):null;
  if(u&&u.o===0)selectUnit(u);else{clearSel();clearDetail();}
  save();renderAll();if(G.over)showOver();
}
function onTile(i,long){
  if(!G)return;
  if(S.sheet){S.sheet='';if(S.forecast||i<0){renderAll();return;}}
  if(G.over){S.hex=i;S.pop=i>=0;renderAll();return;}
  if(S.forecast){S.hex=i;draw();drawTide();caption();return;}
  if(i<0){if(S.sheet){S.sheet='';renderAll();}return;}
  S.sheet='';
  const u=S.unit>=0?unitById(S.unit):null;
  if(!long&&u&&u.o===0){
    if(S.moves.includes(i)){moveUnit(u,i);after();return;}
    const tg=S.targets.find(x=>x.i===i);
    if(tg){if(u.i!==tg.from){const R=reach(u,u.mp);if(R.dist[tg.from]>0&&R.dist[tg.from]<=u.mp-1&&canEnd(u,tg.from)){u.mp-=R.dist[tg.from];u.i=tg.from;}else return;}attackHex(u,tg.i);after();return;}
  }
  if(i===S.hex){S.pop=true;renderAll();return;}
  S.hex=i;S.pop=true;clearSel();clearDetail();
  const own=G.units.filter(x=>x.i===i&&x.o===0);
  if(!long&&own.length===1&&G.cityAt[i]<0)selectUnit(own[0]);
  renderAll();
}
function act(a,x,y){
  const me=G?G.players[0]:null;
  switch(a){
    case 'close':S.pop=false;clearDetail();renderAll();break;
    case 'present':setForecast(0);break;
    case 'detail':{const detail=S.detail===x?'':x;clearDetail();S.detail=detail;renderAll();if(detail==='routes')focusRoute();break;}
    case 'route':{S.route=+x;renderAll();focusRoute();break;}
    case 'order':{const u=unitById(+x),route=S.routes.find(r=>r.i===S.route);if(u&&u.o===0&&route&&orderConvoy(u,route)){clearDetail();after();}break;}
    case 'cancelorder':{const u=unitById(+x);if(u?.o===0){delete u.order;after();}break;}
    case 'build':{const c=cityById(+x);if(c&&setBuild(c,y)){save();renderAll();}break;}
    case 'evac':{const c=cityById(+x);if(!c)break;if(S.confirm!==c.id){S.confirm=c.id;renderPopup();break;}S.confirm=0;const u=evacuate(c);if(!u)toast('No room to evacuate. Clear a dry hex first.');else{selectUnit(u);S.pop=true;}after();break;}
    case 'selunit':{const u=unitById(+x);if(u){clearDetail();selectUnit(u);S.pop=true;renderAll();}break;}
    case 'found':{const u=unitById(+x);if(u&&foundCity(u,y==='legacy')){if(!unitById(u.id))clearSel();after();}break;}
    case 'join':{const u=unitById(+x);if(u&&joinCity(u))after();break;}
    case 'fort':{const u=unitById(+x);if(u){delete u.order;u.mp=0;u.fort=1;clearSel();after();}break;}
    case 'disband':{const u=unitById(+x);if(u){G.units=G.units.filter(z=>z!==u);clearSel();after();}break;}
    case 'selcity':{const c=cityById(+x);if(c){S.hex=c.i;S.pop=true;S.sheet='';S.forecast=0;clearSel();clearDetail();focusHex(c.i);renderAll();}break;}
    case 'look':S.sheet='';S.hex=+x;S.forecast=0;S.pop=false;clearSel();clearDetail();focusHex(S.hex,true);renderAll();break;
    case 'inspect':S.sheet='';S.hex=+x;S.forecast=0;S.pop=true;clearSel();clearDetail();focusHex(S.hex,true);renderAll();break;
    case 'survey':showSurvey();break;
    case 'survey-site':{
      const site=G.opening?.[x];if(!site)break;
      G.opening.choice=x;hideModal();save();act('inspect',site.i);break;
    }
    case 'sheet':S.sheet=S.sheet===x?'':x;renderAll();break;
    case 'zoom':{if(!G)break;if(+x){const s=V.w/2,t=V.h/2,p=toW(s,t);zoomAt(V.z*(+x>0?1.4:1/1.4),p.x,p.y,s,t);}else focusHex(S.hex>=0?S.hex:home(),true);draw();placePopup();break;}
    case 'tech':showTech();break;
    case 'pick':{const t=TECH[x];if(t&&techAvail(me,t)){me.cur=t.id;if(me.rp>=t.cost){me.rp-=t.cost;me.techs.push(t.id);calcFx(me);me.cur=null;glog('Researched '+t.n+'. '+t.d+'.','good');}hideModal();save();renderAll();}break;}
    case 'diplo':S.dmsg='';showDiplo();break;
    case 'dip':{S.dmsg=dip(x,+y);save();showDiplo();renderAll();break;}
    case 'shelter':{S.dmsg=answerShelter(+x,y==='accept');save();showDiplo();renderAll();break;}
    case 'help':showHelp(!G);break;
    case 'end':endTurn();break;
    case 'advance':advanceTurns();break;
    case 'new':startNew(+x||+($('seedin')?$('seedin').value:0)||randomSeed());break;
    case 'rescue':startNew(+x||4417,true);break;
    case 'ridge':{
      const seed=+x||+($('ridge-seed')?.value)||4417;
      const [score,challengeSeed]=(y||'').split(':').map(Number);
      startNew(seed,'ridge',seed===challengeSeed?score:0);break;
    }
    case 'same':startNew(G.seed,modeOf(G),G.scenario?.target);break;
    case 'cont':{const g=loadSave(x);if(g){G=g;openGame();}break;}
    case 'challenges':showChallenges();break;
    case 'share':showShare(x,Number(y)||G?.seed||4417);break;
    case 'copy':{
      const link=$('share-url');link.select();
      if(navigator.clipboard?.writeText)navigator.clipboard.writeText(link.value).then(()=>{if($('copy-status'))$('copy-status').textContent='Link copied.';},()=>{if($('copy-status'))$('copy-status').textContent='Copy the selected link.';});
      else $('copy-status').textContent='Copy the selected link.';
      break;
    }
    case 'hide':hideModal();break;
  }
}
function decisionDue(){
  if(G.shelters.some(s=>s.status==='pending'))return 'A shelter offer is waiting in Diplomacy.';
  if(G.peaceOffer.some(Boolean))return 'A rival has offered peace.';
  const end=lastTurn(),next=G.turn+1;
  if(next>end)return '';
  const city=citiesOf(G.players[0]).find(c=>effElev(c)<G.SEA[next]);
  if(city)return city.name+' could flood next turn. Review your orders before ending it.';
  if(unitsOf(G.players[0]).some(u=>(u.k==='R'||u.k==='T')&&G.elev[u.i]<G.SEA[next]))return 'A convoy or settler could be cut off by the next tide.';
  const convoy=unitsOf(G.players[0]).find(u=>u.order?.legs[0]?.turn===next&&convoyLegCost(u,u.order.legs[0],next,maxMp(u))<1);
  if(convoy)return 'The route to '+convoy.order.name+' is about to be blocked. Review the convoy order.';
  return '';
}
function advanceTurns(){
  if(!G||G.over)return;
  const start=G.turn;
  let reason=decisionDue();
  if(reason){S.sheet='';renderAll();toast(reason);return;}
  while(!G.over&&G.turn<start+10&&!reason){
    const human=G.players[0],research=human.cur,builds=new Map(citiesOf(human).filter(c=>c.build).map(c=>[c.id,c.build]));
    const orders=unitsOf(human).filter(u=>u.order);
    const last=G.log.at(-1),beforeTurn=G.turn;
    nextTurn();
    const news=G.log.slice(G.log.indexOf(last)+1);
    const bad=news.find(e=>e.c==='bad');
    const finished=Array.from(builds).find(([id,build])=>cityById(id)?.build!==build);
    if(bad)reason=bad.m;
    else if(orders.some(u=>!u.order))reason=news.find(e=>e.m.startsWith('Convoy arrived'))?.m||'A convoy order ended.';
    else if(finished)reason=(cityById(finished[0])?.name||'A city')+' needs a new production order.';
    else if(research&&!human.cur)reason='Research finished. Choose your next technology.';
    else if(beforeTurn!==G.turn)reason=decisionDue();
  }
  S.sheet='';finishTurn(reason||'Advanced to turn '+G.turn+'.');
}
function endTurn(){
  if(!G||G.over)return;
  const idle=citiesOf(G.players[0]).filter(c=>!c.build).length;
  const last=G.log.at(-1);
  nextTurn();
  const news=G.log.slice(G.log.indexOf(last)+1).find(e=>e.c==='bad'||e.m.startsWith('Convoy arrived')||e.m.includes('offers shelter')||e.m.includes('asks for shelter'));
  finishTurn(news?.m||(idle&&!G.rescue&&!G.scenario&&G.turn===2?'Choose production in a city to start building.':''));
}
function finishTurn(message){
  S.confirm=0;S.forecast=0;
  const u=unitById(S.unit);
  if(u&&u.o===0)selectUnit(u);else if(S.unit>=0){clearSel();clearDetail();}
  if(S.detail&&!u&&!cityById(G.cityAt[S.hex]))clearDetail();
  save();renderAll();
  if(message&&!G.over)toast(message);
  if(G.over)showOver();
}
function home(){const c=G.cities.find(x=>x.owner===0);if(c)return c.i;const u=G.units.find(x=>x.o===0);return u?u.i:-1;}
const randomSeed=()=>Math.floor(Math.random()*9000+1000);
function openGame(){
  hideModal();clearSel();clearDetail();S.hover=-1;S.sheet='';S.forecast=0;
  S.hex=home();S.pop=S.hex>=0&&!G.over;
  try{history.replaceState(null,'','#'+modeOf(G)+'='+G.seed+(G.scenario?.target?'&score='+G.scenario.target:''));}catch(e){}
  save();V.cx=-1;V.lift=0;resize();focusHex(S.hex,true);renderAll();
  if(G.over)showOver();
}
function startNew(seed,mode='seed',target=0){
  if(mode==='ridge')newLastRidge(seed,target);
  else if(mode===true||mode==='rescue')newRescue(seed);else newGame(seed);
  openGame();
  if(G.rescue)toast('Move the scout '+((G.seed&1)?'east':'west')+' to reveal Highwater Ridge.');
}

/* ---------- modals ---------- */
function showModal(h){
  const m=$('modal');m.innerHTML='<div class="box" role="dialog" aria-modal="true" aria-labelledby="modal-title">'+h+'</div>';m.style.display='flex';
  const title=m.querySelector('h2');title.id='modal-title';title.tabIndex=-1;title.focus();
}
function hideModal(){$('modal').style.display='none';$('modal').innerHTML='';}
function showSurvey(){
  const plan=G.opening;if(!plan)return;
  const cards=['basin','ridge'].map(kind=>{
    const site=plan[kind],available=!isWater(site.i)&&G.cities.every(c=>dist(c.i,site.i)>=3);
    return '<div class="card"><b>'+(kind==='basin'?'Fertile basin':'Higher ridge')+'</b><p>'+deadlineText(floodTurn(G.elev[site.i]))+'</p><p class="sub">'+site.food+' food and '+site.stone+' stone on the site and adjacent tiles at survey · '+site.distance+' hexes by the starting route</p><button class="btn" data-act="survey-site" data-a="'+kind+'" '+(available?'':'disabled')+'>'+(available?(plan.choice===kind?'Show planned site':'Plan for the '+kind):'Site unavailable')+'</button></div>';
  }).join('');
  showModal('<button class="x" data-act="hide" aria-label="Close">×</button><h2>Your first settlement</h2><p>The basin can grow quickly. The ridge offers more time above water, with less food for a new city. Choose where to send your first settler.</p><div class="scenario-list">'+cards+'</div>');
}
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
function shelterDeals(){
  return G.shelters.filter(s=>s.status==='pending'||s.status==='accepted').map(s=>{
    const incoming=s.host===0,rival=G.players[incoming?s.guest:s.host].name;
    const title=incoming?rival+' asks for shelter':rival+' offers shelter';
    const price=s.places*s.rate;
    if(s.status==='accepted')return '<div class="card"><b>'+s.name+' · '+s.remaining+' beds reserved</b><p class="sub">Agreement with '+rival+' lasts through turn '+s.expires+'.</p></div>';
    const terms=incoming?'Reserve '+s.places+' beds in '+s.name+' for '+price+' stone.':'Pay '+price+' stone to reserve '+s.places+' beds in '+s.name+'.';
    const short=Math.ceil(price-G.players[s.guest].res.s);
    return '<div class="card"><b>'+title+'</b><p>'+terms+' Beds stay open through turn '+s.expires+'. Reply by turn '+s.reply+'.</p><p class="sub">'+(incoming?'Their convoy leaves when you accept.':'Use Plan route on your convoy to reach the host city.')+' Unused reservations are paid out on expiry. Payment for unused beds is returned if the agreement breaks.</p>'+(short>0?'<p class="warn">'+(incoming?rival+' needs':'You need')+' '+short+' more stone.</p>':'')+'<div class="dbtns"><button class="btn pri" data-act="shelter" data-a="'+s.id+'" data-b="accept" '+(short>0?'disabled':'')+'>Accept offer</button><button class="btn" data-act="shelter" data-a="'+s.id+'" data-b="decline">Decline</button></div></div>';
  }).join('');
}
function showDiplo(){
  const al=G.players.filter(p=>p.alive).length;
  let h='<button class="x" data-act="hide" aria-label="Close">×</button><h2>Diplomacy</h2><div class="dmsg" role="status">'+S.dmsg+'</div>'+shelterDeals()+'<p>Gifts cost 8 stone. Trade deals give both sides +2 timber and +1 salvage a turn. A refugee treaty lets refugees settle in each other\'s cities, at the cost of some unrest. If only two powers survive, you can seal a pact and win together at turn 100.</p><div class="dgrid">';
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
  showModal(h+'</div>');
}
function showHelp(first,link={}){
  const sv=loadSave(),rescue=loadSave('rescue'),ridge=loadSave('ridge'),seed=link.seed||G?.seed||randomSeed();
  const heading=link.mode==='ridge'?'The Last Ridge':link.mode==='rescue'?'Saltmere Rescue':'EBB';
  const rescueSeed=link.mode==='rescue'?seed:4417,ridgeSeed=link.mode==='ridge'?seed:4417;
  const resume=first?(sv?'<button class="btn" data-act="cont">Continue campaign · Turn '+sv.turn+'</button>':'')+(rescue?'<button class="btn" data-act="cont" data-a="rescue">Continue rescue · Turn '+rescue.turn+'</button>':'')+(ridge?'<button class="btn" data-act="cont" data-a="ridge">Continue Last Ridge · Turn '+ridge.turn+'</button>':''):'';
  const ridgeCard='<div class="card"><b>The Last Ridge · 25 turns</b><p>Evacuate three towns and settle the twelve original residents above the final tide.'+(link.target?' Score to beat '+link.target+' / 12.':'')+'</p><div class="dbtns"><button class="btn '+(link.mode==='ridge'?'pri':'')+'" data-act="ridge" data-b="'+(link.target||0)+':'+ridgeSeed+'">Play Last Ridge</button><label class="sub" for="ridge-seed">Seed</label><input id="ridge-seed" type="number" step="1" value="'+ridgeSeed+'"></div></div>';
  const rescueCard='<div class="card"><b>Saltmere Rescue · 10-turn tutorial</b><p>Scout Highwater Ridge. Then move four people from Saltmere to safety before the sea cuts them off.</p><button class="btn '+(!link.mode||link.mode==='rescue'?'pri':'')+'" data-act="rescue" data-a="'+rescueSeed+'">Play rescue</button></div>';
  const guide='<ul><li><b>Read the tide.</b> Tap a city or unit once for its actions. Hatched hexes flood within two turns. Scrub the Tide forecast to see where the shoreline will be.</li><li><b>Plan for retreat.</b> Lowland feeds growing cities. High ground yields stone. Compare the turns a wall buys with evacuation routes and shelter capacity.</li><li><b>Settle higher.</b> Build a settler in a city with at least two people or evacuate refugees. Two or more refugees can found a city on dry land three hexes from any city.</li><li><b>Choose a victory route.</b> Track Ark construction and population, claims on the final high ground, and last-rival diplomacy in Empire.</li></ul>';
  showModal((first?'':'<button class="x" data-act="hide" aria-label="Close">×</button>')+'<h2>'+heading+'</h2><p>The sea rises every turn. In the 100-turn campaign, lead your people inland, launch the Ark, or make a pact with the last rival.</p>'
    +(first?'':'<details><summary>How to play</summary>'+guide+'</details>')+(resume?'<div class="dbtns">'+resume+'</div>':'')
    +'<div class="scenario-list">'+(link.mode==='ridge'?ridgeCard+rescueCard:rescueCard+ridgeCard)+'</div>'
    +'<div class="dbtns"><button class="btn" data-act="challenges">Seed challenges</button>'+(G?'<button class="btn" data-act="share" data-a="'+modeOf(G)+'">Share this run</button>':'')+'</div>'
    +'<div class="dbtns" style="align-items:center;margin-top:14px"><label class="sub" for="seedin">Campaign seed</label><input id="seedin" type="number" step="1" value="'+seed+'"><button class="btn '+(link.mode==='seed'?'pri':'')+'" data-act="new">Start campaign</button></div>'
    +(first?'<details style="margin-top:14px"><summary>How to play</summary>'+guide+'</details>':''));
}
function showChallenges(){
  const cards=CHALLENGES.map(c=>'<div class="card"><b>'+c.name+'</b><p>'+c.goal+'</p><div class="dbtns"><button class="btn pri" data-act="new" data-a="'+c.seed+'">Play seed '+c.seed+'</button><button class="btn" data-act="share" data-a="seed" data-b="'+c.seed+'">Share link</button></div></div>').join('');
  showModal('<h2>Seed challenges</h2><p>Each seed starts a full campaign on the same map, with the same rivals and tide schedule.</p><div class="scenario-list">'+cards+'</div><button class="btn" data-act="help">Back</button>');
}
function showShare(mode,seed){
  showModal('<h2>Share '+(mode==='ridge'?'The Last Ridge':mode==='rescue'?'the rescue':'seed '+seed)+'</h2><p>This link opens the same starting map and rules.</p><div class="dbtns"><input id="share-url" type="text" readonly aria-label="Share link" style="width:min(100%,420px)"><button class="btn pri" data-act="copy">Copy link</button><button class="btn" data-act="help">Back</button></div><p id="copy-status" role="status"></p>');
  const target=mode==='ridge'&&G?.scenario&&G.seed===seed?bestRidge(seed,G.over?.score):0;
  const url=new URL(location.href);url.hash=mode+'='+seed+(target?'&score='+target:'');
  $('share-url').value=url.href;$('share-url').select();
}
function showOver(){
  const o=G.over,r=G.recap,end=lastTurn();
  const T={ark:'The Ark sails',dominion:'Dominion',pact:'The pact holds',survivor:'You outlasted the sea',rescue:'Highwater reached',ridge:'The Last Ridge',defeat:G.rescue?'Rescue incomplete':'The tide wins'}[o.kind];
  const sh=o.share;
  const rows=G.rescue||G.scenario?'':G.players.map(p=>'<div class="lrow"><span class="dot" style="background:'+p.col+'">'+(p.human?'Y':p.name[0])+'</span><b style="flex:1">'+p.name+'</b><span class="sub">'+(p.alive?'':'gone · ')+'land '+sh.tot[p.id]+' of '+sh.land+' · Ark '+p.arkStage+'/5</span></div>').join('');
  const order=o.kind==='defeat'?['flood','convoyLost','captured','resettled']:o.kind==='pact'?['pact','resettled']:o.kind==='ark'?['ark','resettled']:['resettled','evac','flood'];
  const events=r.events.slice().reverse();
  const turning=order.map(kind=>events.find(e=>e.kind===kind)).find(Boolean);
  const summary='<div class="recap">'+[[r.resettled,'Refugee arrivals'],[r.evacuated,'Cities evacuated'],[r.drowned+r.captured,'Cities lost ('+r.drowned+' flooded)'],[r.lostAtSea,'People lost to the tide']].map(([n,label])=>'<div class="card"><b>'+n+'</b><span class="sub">'+label+'</span></div>').join('')+'</div>';
  showModal('<h2>'+T+'</h2><p>'+o.msg+' Turn '+o.turn+' of '+end+'.</p>'+summary
    +(G.scenario?'<p><b>Personal best '+bestRidge(G.seed,o.score)+' / '+G.scenario.total+'</b>'+(G.scenario.target?' · Shared score '+G.scenario.target+' / '+G.scenario.total:'')+'</p>':'')
    +(r.trackedFrom?'<p class="sub">Recap tracking began on turn '+r.trackedFrom+' when this save was upgraded.</p>':'')
    +(turning?'<p><b>Key moment · Turn '+turning.t+'</b><br>'+turning.m+'</p>':'')+rows
    +'<div class="dbtns" style="margin-top:14px"><button class="btn pri" data-act="same">'+(G.rescue?'Retry rescue':'Replay seed '+G.seed)+'</button><button class="btn" data-act="new">New campaign</button><button class="btn" data-act="share" data-a="'+modeOf(G)+'">'+(G.scenario?'Share challenge':'Share map')+'</button><button class="btn" data-act="hide">View map</button></div>');
}
function renderAll(){
  if(!G)return;
  const b=document.body.classList;
  b.toggle('sheet-side',S.sheet==='side');b.toggle('sheet-tide',S.sheet==='tide');
  renderTop();renderSide();renderForecast();renderPopup();draw();drawTide();caption();
}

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
  $('tide-range').addEventListener('input',e=>{if(G)setForecast(+e.target.value);});
  document.addEventListener('keydown',e=>{
    if($('modal').style.display==='flex'){if(e.key==='Escape'&&G)hideModal();return;}
    if(!G)return;
    if(e.key==='+'||e.key==='=')act('zoom','1');
    else if(e.key==='-')act('zoom','-1');
    else if(e.key==='Escape'){
      if(S.forecast)setForecast(0);
      else if(S.sheet)S.sheet='';
      else if(S.pop){S.pop=false;clearDetail();}
      else{S.hex=-1;clearSel();}
      renderAll();
    }else if(e.key==='Enter'&&!(e.target&&/input|button|summary/i.test(e.target.tagName)))endTurn();
  });
  if(typeof ResizeObserver!=='undefined'){new ResizeObserver(()=>resize()).observe(mw);}else window.addEventListener('resize',resize);
  window.addEventListener('resize',resize);
  const link=/^#(seed|rescue|ridge)=(-?\d+)(?:&score=(\d+))?$/.exec(location.hash);
  showHelp(true,link?{mode:link[1],seed:+link[2],target:clamp(+link[3]||0,0,12)}:{});
  const t=$('top');t.innerHTML='<div class="brand"><b>EBB</b></div>';
  if('serviceWorker' in navigator&&(location.protocol==='https:'||/^(localhost|127\.0\.0\.1)$/.test(location.hostname)))navigator.serviceWorker.register('sw.js').catch(()=>{});
  try{navigator.storage.persist().catch(()=>{});}catch(e){}
  window.__ebb={get G(){return G},newGame:startNew,act,endTurn,onTile,S,hexAt,ctr,V};
})();

