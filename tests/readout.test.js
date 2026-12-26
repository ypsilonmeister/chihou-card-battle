'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),A=require('../game.js');
test('turn end previews and logs the same remaining leftmost card (not a rival secret)',()=>{
 const m=A.create({seed:1001}),s=m.view(),c=s.you.hand.find(x=>x.ok&&x.kind!=='trip');m.play(c.uid);
 const v=m.view(),expected=v.you.hand[0];assert.deepEqual(v.willRotate,{name:expected.name,uid:expected.uid});
 m.end();assert.equal(m.view().willRotate,null);assert(m.view().log.some(x=>x.includes('あなた：手番終了で残った左端の《'+expected.name+'》')));
 assert(!m.view().you.hand.some(x=>x.uid===expected.uid));m.cpuTurn();
 assert(m.view().log.some(x=>x.includes('ライバル：手番終了で残った左端の手札1枚')));
});
test('natural lethal decay shows no replacement and does not discard',()=>{
 const m=A.create({seed:1});m.core.setResource(m.core.playerById('you'),'dialect',3);
 const starting=m.view().you.hand.map(c=>c.uid);assert.equal(m.view().willRotate,null);m.end();assert(m.view().over);assert.deepEqual(m.view().you.hand.map(c=>c.uid),starting);
});
test('morning records actual clipped changes with payer; never claims an uncapped delta',()=>{
 const m=A.create({seed:7}),a=m.core.playerById('you'),b=m.core.playerById('cpu');
 a.resources.dialect=99;b.resources.dialect=100;m.core.applyEffect({op:'custom',handler:'weather',id:'stars'},a);
 const v=m.view();assert.deepEqual(v.morningChanges.filter(c=>c.label.endsWith('方言')),[{label:'あなた・方言',before:99,after:100}]);
 assert.match(v.log.at(-1),/朝刊《渋谷で星を見た夜》.*あなた・方言 99→100/);
});
test('card-source log identifies the affected rival and the settled public numbers',()=>{
 const m=A.create({seed:17}),c=m.core.giveCard('you','script');let before=m.view().rival.resources.dialect;m.play(c.uid);
 assert(m.view().log.at(-1).includes('あなた《読み上げ用の台本》 ライバル 方言 '+before+'→'+(before-29)));
});
