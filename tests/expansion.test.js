'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),A=require('../game.js');
const make=(o={})=>A.create({seed:72,type:'mountain',cpuType:'sea',...o});
function give(m,id,side='you'){return m.core.giveCard(side,id).uid;}
const card=(m,uid)=>m.view().you.hand.find(c=>c.uid===uid);
test('one of each expansion per origin; 45 total and four trips / four unique retained',()=>{
 for(const t of Object.keys(A.D.types)){const m=make({type:t}),deck=Object.values(m.core.playerById('you').zones).flat().map(x=>x.defId);
 assert.equal(deck.length,45);assert.equal(deck.filter(x=>A.D.cards[x].kind==='trip').length,4);assert.equal(deck.filter(x=>x===A.D.types[t].unique).length,4);
 for(const id of ['memo','sketch','guide','meeting','stamp','envelope'])assert.equal(deck.filter(x=>x===id).length,1);}
});
for(const [start,finish,bonus] of [['memo','guide',{adapt:4,love:4}],['sketch','meeting',{love:4,cash:1}]]){
 test(start+' → '+finish+': only the right order connects; previews match actual values',()=>{
 const m=make(),p=m.core.playerById('you');const a=give(m,start),b=give(m,finish);assert(!card(m,b).linkedNow);
 const base=card(m,b).delta;assert(m.play(a).ok);const linked=card(m,b);assert(linked.linkedNow);for(const [k,v] of Object.entries(bonus))assert.equal(linked.delta[k],(base[k]||0)+v);
 const prev={...p.resources};assert(m.play(b).ok);assert.equal(m.view().moment.kind,'combo');assert.match(m.view().moment.detail,/連携分/);for(const [k,v] of Object.entries(linked.delta))assert.equal(p.resources[k],Math.min(k==='cash'?99:100,prev[k]+v));
 const n=make();assert(n.play(give(n,finish)).ok);assert(n.play(give(n,start)).ok);assert.equal(n.view().moment,null);
 });
}
test('link expires between cards of wrong kind and between turns; no projected or duplicate cue',()=>{
 const m=make(),q=give(m,'guide');m.play(give(m,'voice'));assert(card(m,q).linkedNow);const v=m.view();assert.deepEqual(m.view(),v);assert(!v.moment);
 m.play(give(m,'sketch'));assert(!card(m,q).linkedNow);assert.equal(card(m,q).delta.adapt,8);
 const n=make();n.play(give(n,'memo'));n.end();n.cpuTurn();assert(!card(n,give(n,'guide')).linkedNow);
});
test('envelope prepays once, survives other turns, prices all tickets with floor, and is consumed by actual departure',()=>{
 const m=make({type:'suburb'}),p=m.core.playerById('you');p.resources.cash=40;const old=m.view().legal.trip.fare,u=give(m,'envelope'),dup=give(m,'envelope');
 m.play(u);assert.equal(p.resources.cash,39);assert(m.view().you.prepaid);assert.equal(m.view().legal.trip.fare,Math.max(1,old-2));assert.equal(m.view().rival.prepaid,false);
 const before=m.view();assert.match(m.play(dup).reason,/積立済/);assert.deepEqual(m.view(),before);assert(!m.trip().ok);
 m.end();m.cpuTurn();assert(m.view().you.prepaid);const reg=m.view().legal.trip.fare;
 const t=give(m,'nightbus');const discount=-card(m,t).delta.cash;assert.equal(discount,Math.max(1,reg-2));const beforeCash=p.resources.cash;assert(m.play(t).ok);assert.equal(p.resources.cash,beforeCash-discount);assert(!m.view().you.prepaid);assert.equal(p.resources.visits,1);
});
test('actual fare saving and stamp payoff do not claim a fictitious gain',()=>{
 const m=make(),p=m.core.playerById('you');p.resources.cash=40;
 m.play(give(m,'envelope'));m.end();m.cpuTurn();const f=m.view().legal.trip.fare;assert(m.trip().ok);assert(m.view().log.some(x=>x.includes('積立で改札を通過')&&x.includes('→'+f)));
 for(const v of [0,1]){const n=make(),q=n.core.playerById('you');Object.assign(q.resources,{cash:40,visits:v,dialect:45});const u=give(n,'stamp'),view=card(n,u);assert.equal(view.delta.adapt||0,v?6:0);n.play(u);assert.equal(q.resources.adapt,v?6:0);assert.equal(q.resources.visits,v+1);assert.equal(q.resources.dialect,59);assert.equal(n.view().moment?.title,v?'二枚目の途中下車印':undefined);}
});
test('a winning guide can cross the finish line before a publicly affordable rival return',()=>{
 const m=make(),p=m.core.playerById('you'),o=m.core.playerById('cpu');Object.assign(o.resources,{cash:30,love:59,visits:1});Object.assign(p.resources,{adapt:50});m.play(give(m,'memo'));assert(m.play(give(m,'guide')).ok);assert.deepEqual(m.view().result,{route:'rise',winner:'you'});assert.equal(m.view().moment.kind,'comeback');assert(m.view().moment.terminal);assert.equal(m.view().rival.hand,undefined);
});
test('CPU connects a natural role combination using its own legal hand',()=>{
 const m=make({profile:'rise'});m.end();const p=m.core.playerById('cpu');p.zones.hand=[];give(m,'memo','cpu');give(m,'guide','cpu');m.cpuTurn();assert(m.view().log.some(x=>x.includes('ライバル：声が道案内に変わる')));
});
