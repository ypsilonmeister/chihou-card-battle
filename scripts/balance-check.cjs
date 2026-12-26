#!/usr/bin/env node
// node scripts/balance-check.cjs PATH_TO_GAME_JS [nSeeds=64] [firstSeed=5000] [--mix]
'use strict';
const path=require('node:path'), assert=require('node:assert/strict');
const args=process.argv.slice(2),gameFile=args[0],n=Number(args[1]||64),start=Number(args[2]||5000);
if(!gameFile||!Number.isInteger(n)||n<1||!Number.isSafeInteger(start))throw Error('Usage: node balance-check.cjs ./game.js [nSeeds=64] [firstSeed=5000] [--mix]');
const game=require(path.resolve(gameFile)),origins=Object.keys(game.D.types),styles=Object.keys(game.styles);
function mix(s){s^=s>>>16;s=Math.imul(s,0x7feb352d);s^=s>>>15;s=Math.imul(s,0x846ca68b);return (s^(s>>>16))>>>0;}
const counts={games:0,routes:{},seats:{},winsByStyle:{},winsByOrigin:{},returnVisitCounts:{},rounds:0};
const inspect=args.includes('--expansion'),played={},beats={},withBeat={};
const expansion=new Set(['memo','guide','sketch','meeting','envelope','stamp']);
const beatNames=['声が道案内に変わる','ふたつの路線がつながる','積立で改札を通過','二枚目の途中下車印','ことばを持ち帰った','凱旋列車のひとつ前で決着'];
const add=(m,k)=>m[k]=(m[k]||0)+1;
for(let i=0;i<n;i++)for(const type of origins)for(const cpuType of origins)if(type!==cpuType)for(const style of styles)for(const profile of styles){
 const seed=args.includes('--mix')?mix(start+i):start+i;
 const match=game.create({seed,type,cpuType,profile});
 let moves=0;
 while(!match.core.state.over){
  assert(++moves<=2*(game.T.last+1),'round cap exceeded');
  const action=match.core.currentPlayer().id==='you'?match.autoHuman(style):match.cpuTurn();
  assert(action.ok,'bot attempted illegal action');
 }
 const v=match.view(),{winner,route}=v.result;
 if(inspect){for(const e of match.core.state.log)if(e.type==='play'&&expansion.has(e.card))add(played,e.card);
  for(const name of beatNames){const n=v.log.filter(s=>s.includes('：'+name+' ｜ ')).length;if(n){beats[name]=(beats[name]||0)+n;add(withBeat,name);}}
 }
 counts.games++;counts.rounds+=v.round;add(counts.routes,route);add(counts.seats,winner);
 if(winner!=='draw'){
  add(counts.winsByStyle,winner==='you'?style:profile);add(counts.winsByOrigin,winner==='you'?type:cpuType);
  if(route==='return')add(counts.returnVisitCounts,(winner==='you'?v.you:v.rival).resources.visits);
 }
}
console.log(JSON.stringify({nSeeds:n,start,permuted:args.includes('--mix'),...counts,meanRound:counts.rounds/counts.games,...(inspect?{played,beats,withBeat}:{})},null,2));
