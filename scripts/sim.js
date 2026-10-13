// Headless AI-vs-AI run: loads src/logic.js in a vm and lets the AI play the human seat too.
const fs=require('fs'),path=require('path'),vm=require('vm');
const ctx=vm.createContext({console,Math,JSON});
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','src','logic.js'),'utf8'),ctx);
const run=seed=>vm.runInContext(`(function(){
  newGame(${seed});
  for(let k=0;k<200&&!G.over;k++){if(G.players[0].alive)aiTurn(G.players[0]);nextTurn();}
  if(!G.over)throw new Error('seed ${seed} did not finish');
  deserialize(serialize());
  return G.over.kind+' t'+G.over.turn;
})()`,ctx);
const seeds=+(process.argv[2]||30),counts={};
for(let s=1;s<=seeds;s++){const r=run(s*7919%9000+1000);const k=r.split(' ')[0];counts[k]=(counts[k]||0)+1;if(process.argv.includes('-v'))console.log(s,r);}
console.log(seeds+' seeds:',Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+' '+v).join(' / '));
