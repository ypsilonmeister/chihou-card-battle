'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),A=require('../game.js'),M=require('../moments.js');
const give=(m,id,card)=>m.core.giveCard(id,card).uid;
test('live broadcast surcharge is public, never stacks, expires on the target turn and leaves regular winner/discount checks correct',()=>{
 const m=A.create({seed:100,type:'sea',cpuType:'snow'}),you=m.core.playerById('you'),cpu=m.core.playerById('cpu');
 const oldFare=m.view().rival.regularFare;Object.assign(cpu.resources,{cash:oldFare,visits:1,love:60,dialect:100});const before=m.view();assert(before.rival.regularReturnInRange);
 assert(m.play(give(m,'you','interview')).ok);assert.equal(m.view().rival.regularFare,oldFare+2);
 assert.equal(m.view().rival.delayFare,2);assert(!m.view().rival.regularReturnInRange);
 const ev=M.describe(before,m.view(),'生中継');assert(ev.major&&ev.title.includes('お預け'));assert.deepEqual(ev.changes[0],{label:'相手・普通運賃',before:oldFare,after:oldFare+2});
 m.core.setResource(you,'ap',3);assert(m.play(give(m,'you','interview')).ok);assert.equal(m.view().rival.regularFare,oldFare+2);
 m.end();assert.equal(m.view().rival.delayFare,2);
 cpu.zones.hand=[];give(m,'cpu','nightbus');assert(m.cpuTurn().ok);assert.deepEqual(m.view().result,{route:'return',winner:'cpu'});assert.equal(cpu.resources.cash,0);
});
test('public surcharge also binds the human and lapses on passing; restoring a fare cannot reveal hidden cards',()=>{
 const m=A.create({seed:2,type:'mountain',cpuType:'sea',profile:'pressure'}),q=m.core.playerById('cpu');
 m.end();q.zones.hand=[];give(m,'cpu','interview');m.cpuTurn();const before=m.view();assert.equal(before.you.delayFare,2);
 const p=m.core.playerById('you');p.resources.cash=before.you.regularFare-1;assert(!m.trip().ok);
 assert.equal(m.view().legal.trip.fare,before.you.regularFare);m.end();const after=m.view();assert.equal(after.you.delayFare,0);assert.equal(after.you.regularFare,before.you.regularFare-2);
 assert.equal(after.rival.hand,undefined);
});
test('natural distribution: a pass line loses on R6; a broadcast is a one-turn reprieve, not a guaranteed win',()=>{
 function draw(){const m=A.create({seed:54,type:'sea'});for(let r=1;r<6;r++){m.end();m.cpuTurn();}return m;}
 const m=draw(),pass=draw(),pre=m.view(),c=pre.you.hand.find(x=>x.id==='interview');assert.equal(pre.round,6);assert(c.ok);assert.equal(pre.rival.regularFare,5);assert.equal(pre.rival.resources.cash,6);
 pass.end();pass.cpuTurn();assert.deepEqual(pass.view().result,{winner:'cpu',route:'return'});
 m.play(c.uid);const post=m.view();assert(!post.rival.regularReturnInRange);assert.equal(post.rival.regularFare,7);assert.equal(post.rival.resources.dialect,77);assert(M.describe(pre,post,c.name).major);
 m.end();m.cpuTurn();assert.equal(m.view().round,7);assert(!m.view().over);assert.equal(m.view().rival.delayFare,0);
});
test('no false geography claims: a normal fare move or an unchanged warning is not a broadcast block',()=>{
 const m=A.create({seed:5,type:'sea'}),v=m.view();const fake={...v,rival:{...v.rival,regularReturnInRange:true}};
 const altered={...v,rival:{...v.rival,delayFare:2,regularFare:20,regularReturnInRange:false}};
 assert(!M.describe(fake,altered,'test').title.includes('お預け'));assert.equal(M.describe(v,v,'end'),null);
});
