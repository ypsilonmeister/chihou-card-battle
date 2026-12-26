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
test('fresh return needed: reaching target love away from home is not an ending',()=>{const m=make(),p=m.core.playerById('you');p.resources.visits=1;p.resources.love=A.T.return-1;p.resources.cash=50;assert(m.play(give(m,'festival')).ok);assert(!m.view().over);m.end();m.cpuTurn();assert(m.trip().ok);assert.deepEqual(m.view().result,{winner:'you',route:'return'});});
test('the first visit is a full trip, not a triumphant return even with 60 love; only the next arrival can win',()=>{
 const m=make(),p=m.core.playerById('you');Object.assign(p.resources,{love:A.T.return,cash:40});
 assert(m.trip().ok);assert(!m.view().over);assert.equal(p.resources.visits,1);assert.equal(m.view().active,'cpu');
 assert(m.cpuTurn().ok);assert(!m.view().over);assert(m.trip().ok);assert.equal(p.resources.visits,2);
 assert.deepEqual(m.view().result,{winner:'you',route:'return'});
});
test('return love threshold includes the current ticket, but one love short never wins',()=>{
 for(const [card,gain] of [['regular',10],['nightbus',10],['homebound',13]]) for(const margin of [-1,0]){
  const m=make(),p=m.core.playerById('you');Object.assign(p.resources,{visits:1,love:A.T.return-gain+margin,cash:40});
  assert((card==='regular'?m.trip():m.play(give(m,card))).ok);assert.equal(p.resources.love,A.T.return+margin);
  if(margin===0)assert.deepEqual(m.view().result,{winner:'you',route:'return'});else assert(!m.view().over);
 }
});
test('public rival warning ignores hidden cards and has exact boundaries for ordinary fare, visits and love',()=>{
 const m=make(),rival=m.core.playerById('cpu'),r=rival.resources;
 m.core.applyEffect({op:'custom',handler:'weather',id:'rush'},rival);
 const fare=D.types.sea.fare+2;
 for(const [cash,visits,love,expected] of [[fare,1,50,true],[fare,1,49,false],[fare-1,1,50,false],[fare,0,100,false]]){
  Object.assign(r,{cash,visits,love});assert.equal(m.view().rival.regularReturnInRange,expected);
  m.core.giveCard('cpu','nightbus');m.core.giveCard('cpu','homebound');assert.equal(m.view().rival.regularReturnInRange,expected);
 }
 Object.assign(r,{cash:fare,visits:1,love:50});m.core.state.over=true;assert(!m.view().rival.regularReturnInRange);
});
test('the second seat gets one starting fare before the first morning event for all origins',()=>{
 for(const type of Object.keys(D.types))for(let seed=1;seed<30;seed++){
  const m=make({seed,type,cpuType:type}),v=m.view(),change=({rent:-1,bonus:2})[v.event.id]||0;
  assert.equal(v.you.resources.cash,D.types[type].cash+change);assert.equal(v.rival.resources.cash,v.you.resources.cash+A.T.secondFareBonus);
 }
});
test('hometown rival starts preparing a first return at 20 love, without spending a whole turn for one below it',()=>{
 for(const [love,expected] of [[19,0],[20,1]]){
  const m=make({profile:'return'});m.end();const p=m.core.playerById('cpu');p.zones.hand=[];m.core.giveCard('cpu','festival');
  Object.assign(p.resources,{dialect:90,ap:3,love,cash:30,visits:0});assert(m.cpuTurn().ok);assert.equal(p.resources.visits,expected);
 }
});
test('suburban last train still advances two routes together without a dialect loss',()=>{
 const m=make({type:'suburb'}),p=m.core.playerById('you'),before={...p.resources};
 assert(m.play(give(m,'local')).ok);
 assert.equal(p.resources.adapt,before.adapt+6);assert.equal(p.resources.love,before.love+3);
 assert.equal(p.resources.ap,before.ap-2);assert.equal(p.resources.dialect,before.dialect);
});
test('resolve a full card, then terminal priority; nothing after terminal',()=>{const m=make(),p=m.core.playerById('you');p.resources.adapt=59;p.resources.dialect=5;assert(m.play(give(m,'speech')).ok);assert.deepEqual(m.view().result,{winner:'cpu',route:'dialect'});const v=m.view();assert(!m.end().ok);assert(!m.trip().ok);assert(!m.cpuTurn().ok);assert.deepEqual(m.view(),v);});
test('one shared morning can cause a true simultaneous loss',()=>{const m=make(),a=m.core.playerById('you'),b=m.core.playerById('cpu');a.resources.dialect=b.resources.dialect=5;m.core.applyEffect({op:'custom',handler:'weather',id:'broadcast'},a);m.core.checkWin();assert.deepEqual(m.view().result,{winner:'draw',route:'dialect'});});
test('return 0 cash when fare > funds; effects cannot take cash below zero',()=>{const m=make(),p=m.core.playerById('you');p.resources.cash=1;const id=give(m,'taste');const v=m.view();assert.match(v.you.hand.find(c=>c.uid===id).reason,/所持金/);assert(!m.play(id).ok);assert.deepEqual(m.view(),v);});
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
test('all 28 hand illustrations are distinct, exist locally and are self-contained SVG',()=>{
 const fs=require('node:fs'),path=require('node:path'),ids=Object.keys(D.cards).map(D.artId);assert.equal(ids.length,28);assert.equal(new Set(ids).size,28);
 for(const id of ids){const svg=fs.readFileSync(path.join(__dirname,'../assets/illustrations',id+'.svg'),'utf8');assert.match(svg,/<svg\b/);assert.doesNotMatch(svg,/<script\b|(?:href|src)\s*=\s*["']https?:/i);}
});
