'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),A=require('../game'),D=A.D;
const make=(opts={})=>A.create({seed:1234,type:'mountain',cpuType:'sea',...opts});
function give(m,id){return m.core.giveCard('you',id).uid;}
function winRun(seed,type,policy){const m=A.create({seed,type});for(let n=0;n<17&&!m.view().over;n++){m.autoHuman(policy);m.cpuTurn();}return m.view();}
test('four origins have distinct initial & deck signatures; no CPU hand leak',()=>{
 let setups=new Set();for(const type of Object.keys(D.types)){const m=make({type}),v=m.view(),all=Object.values(m.core.playerById('you').zones).flat().map(i=>i.defId);assert.equal(v.you.type,type);assert.equal(v.you.hand.length,5);assert.equal(v.rival.hand,undefined);assert(all.includes(D.types[type].unique));setups.add([v.you.resources.love,v.you.resources.cash,D.types[type].fare,type].join(':'))}assert.equal(setups.size,4);
});
test('same seed/type replay exactly; 1 public event each round',()=>{const a=make(),b=make();a.end();b.end();a.cpuTurn();b.cpuTurn();assert.deepEqual(a.view(),b.view());assert.equal(a.core.state.log.filter(i=>i.type==='environment.play').length,a.view().round);});
test('independent public resources: rare hometown mentor improves both and adaptation can lower dialect',()=>{
 const m=make(),p=m.core.playerById('you');p.resources.dialect=60;const a=m.view().you.resources.adapt;assert(m.play(give(m,'senior')).ok);assert.equal(p.resources.dialect,70);assert.equal(p.resources.adapt,a+10);
 const n=make(),q=n.core.playerById('you'),before=q.resources.dialect;n.play(give(n,'speech'));assert.equal(q.resources.dialect,before-6);assert.equal(q.resources.adapt,7);
});
test('unfunded fare & unavailable actions are no-ops',()=>{const m=make(),p=m.core.playerById('you');p.resources.cash=0;const before=m.view();assert(!m.trip().ok);assert.deepEqual(m.view(),before);assert(!m.play('unknown').ok);assert(!m.cpuTurn().ok);assert.deepEqual(m.view(),before);});
test('a card, even a one-AP one, precludes any return trip on same turn',()=>{const m=make(),p=m.core.playerById('you');p.resources.cash=30;const id=give(m,'nightbus');assert(m.play(give(m,'voice')).ok);const before=m.view();assert(!m.trip().ok);assert(!m.play(id).ok);assert.deepEqual(m.view(),before);});
test('full turn trip pays once, raises love+visits, includes own decay and allows opponent normal turn',()=>{const m=make(),p=m.core.playerById('you');p.resources.cash=30;p.resources.dialect=45;const pre=m.view(),fare=pre.legal.trip.fare;assert(m.trip().ok);assert.equal(m.view().active,'cpu');assert.equal(p.resources.cash,30-fare);assert.equal(p.resources.visits,1);assert.equal(p.resources.love,pre.you.resources.love+10);assert.equal(p.resources.dialect,45+23-A.T.decay);assert(!m.end().ok);assert(m.cpuTurn().ok);assert.equal(m.view().round,2);});
test('night bus discounts fare but next own turn only grants two action points',()=>{const m=make(),p=m.core.playerById('you');p.resources.cash=20;const id=give(m,'nightbus');const d=m.view().you.hand.find(c=>c.uid===id);assert.equal(d.delta.cash,-(m.view().legal.trip.fare-2));m.play(id);m.cpuTurn();assert.equal(p.resources.ap,2);});
test('fresh return needed: reaching target love away from home is not an ending',()=>{const m=make(),p=m.core.playerById('you');p.resources.love=A.T.return-1;p.resources.cash=50;assert(m.play(give(m,'festival')).ok);assert(!m.view().over);m.end();m.cpuTurn();assert(m.trip().ok);assert.deepEqual(m.view().result,{winner:'you',route:'return'});});
test('resolve a full card, then terminal priority; nothing after terminal',()=>{const m=make(),p=m.core.playerById('you');p.resources.adapt=59;p.resources.dialect=5;assert(m.play(give(m,'speech')).ok);assert.deepEqual(m.view().result,{winner:'cpu',route:'dialect'});const v=m.view();assert(!m.end().ok);assert(!m.trip().ok);assert(!m.cpuTurn().ok);assert.deepEqual(m.view(),v);});
test('one shared morning can cause a true simultaneous loss',()=>{const m=make(),a=m.core.playerById('you'),b=m.core.playerById('cpu');a.resources.dialect=b.resources.dialect=5;m.core.applyEffect({op:'custom',handler:'weather',id:'broadcast'},a);m.core.checkWin();assert.deepEqual(m.view().result,{winner:'draw',route:'dialect'});});
test('return 0 cash when fare > funds; effects cannot take cash below zero',()=>{const m=make(),p=m.core.playerById('you');p.resources.cash=1;const id=give(m,'taste');const v=m.view();assert.match(v.you.hand.find(c=>c.uid===id).reason,/帰省費/);assert(!m.play(id).ok);assert.deepEqual(m.view(),v);});
test('pressure CPU does not gift a nonlethal adaptation win',()=>{const m=make({profile:'pressure'});m.end();const a=m.core.playerById('you'),b=m.core.playerById('cpu');a.resources.adapt=59;a.resources.dialect=42;b.zones.hand=[];m.core.giveCard('cpu','script');m.core.giveCard('cpu','shift');m.cpuTurn();assert(a.resources.adapt<60);assert(!m.core.state.log.some(i=>i.type==='play'&&i.player==='cpu'&&i.card==='script'));});
for(const [seed,type,policy,route] of [[2,'snow','rise','return'],[3,'suburb','rise','rise'],[14,'snow','dual','dual'],[56,'mountain','pressure','dialect']])test('natural shuffled hands can win by '+route,()=>assert.deepEqual(winRun(seed,type,policy).result,{winner:'you',route}));
test('800 seeded games terminate in range without negative resources; all four routes occur',()=>{
 const out={};for(let i=0;i<800;i++){
  const m=A.create({seed:i+1,type:Object.keys(D.types)[i%4]});for(let t=0;t<17&&!m.core.state.over;t++){
   m.autoHuman(Object.keys(A.styles)[Math.floor(i/4)%4]);m.cpuTurn();
   for(const p of m.core.state.players){assert(Object.values(p.resources).every(n=>Number.isFinite(n)&&n>=0));assert(p.zones.hand.length<=5);const z=Object.values(p.zones).flat().map(x=>x.uid);assert.equal(new Set(z).size,z.length);}
  }
  let v=m.view();assert(v.over&&v.round<=16);out[v.result.route]=(out[v.result.route]||0)+1;
 }for(const key of ['rise','return','dual','dialect'])assert(out[key]>0);console.log('800 natural matches',out);
});
test('all 22 hand illustrations are distinct, exist locally and are self-contained SVG',()=>{
 const fs=require('node:fs'),path=require('node:path'),ids=Object.keys(D.cards).map(D.artId);assert.equal(ids.length,22);assert.equal(new Set(ids).size,22);
 for(const id of ids){const svg=fs.readFileSync(path.join(__dirname,'../assets/illustrations',id+'.svg'),'utf8');assert.match(svg,/<svg\b/);assert.doesNotMatch(svg,/<script\b|(?:href|src)\s*=\s*["']https?:/i);}
});
