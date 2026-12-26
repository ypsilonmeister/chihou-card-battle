'use strict';
(function(g){
 const node=typeof module!=='undefined'&&module.exports;
 const E=node?require('./engine/engine.js'):g.CardBattleEngine,D=node?require('./cards.js'):g.ChihouData;
 const T={rise:60,return:60,returnVisits:2,dualRound:9,dualAdapt:29,dualLove:27,dualDialect:55,last:16,decay:3,hand:5,secondFareBonus:1,delayFare:2};
 const returnReady=(love,visits)=>love>=T.return&&visits>=T.returnVisits;
 const routes={rise:'成り上がり',return:'凱旋Uターン',dual:'二拠点生活',dialect:'方言の決着',timeout:'最終列車'};
 const styles={rise:'都会派',return:'帰郷派',pressure:'放送部',dual:'往来派'};
 const resource=(id,initial,max)=>({id,scope:'player',initial,min:0,max});
 const base=['voice','phone','echo','speech','speech','walk','convenient','overtime','shift','rice','rice','taste','festival','festival','localchain','interview','script','minutes','nightbus','homebound'];
 // Keep 45 cards (incl. 4 origin exclusives, 4 tickets). Replace six duplicate slots, not extra draws.
 const firstHalf=[...base];
 for(const [a,b] of [['echo','memo'],['shift','envelope'],['walk','guide'],['speech','sketch'],['rice','meeting'],['homebound','stamp']])firstHalf[firstHalf.indexOf(a)]=b;
 function create(o={}) {
  const seed=(o.seed==null?Math.floor(Math.random()*4294967296):o.seed)>>>0, pick=E.createRng(seed^0x9e3779b9);
  const type=D.types[o.type]?o.type:'mountain', others=Object.keys(D.types).filter(k=>k!==type);
  const cpuType=D.types[o.cpuType]?o.cpuType:others[Math.floor(pick()*others.length)];
  const profile=styles[o.profile]?o.profile:Object.keys(styles)[Math.floor(pick()*4)];
  const origins={you:type,cpu:cpuType}, journal=[];let result=null,event=null,morningChanges=[],used=0,tripFlag=null,fatigue={},delay={},lastFare=0,core;
  let previousCard=null,lastMoment=null,momentSeq=0;const prepaid={};
  function beat(actor,kind,title,detail){lastMoment={seq:++momentSeq,actor:actor.id,kind,title,detail,terminal:core.state.over};note(names[actor.id]+'：'+title+' ｜ '+detail);}
  const names={you:'あなた',cpu:'ライバル'};
  function note(s){journal.push('R'+String(core.state.turn).padStart(2,'0')+'　'+s);}
  const useWin=(winner,route)=>{result={winner,route};return {winner};};
  function judge(s) {
   const [a,b]=s.players;if(!a||!b)return null;
   const dead=s.players.filter(p=>p.resources.dialect===0);
   if(dead.length) return useWin(dead.length===2?'draw':dead[0]===a?'cpu':'you','dialect');
   const won=s.players.map(p=>{
    const v=p.resources;
    if(v.adapt>=T.rise)return 'rise';
    if(tripFlag===p.id&&returnReady(v.love,v.visits))return 'return';
    if(s.turn>=T.dualRound&&v.adapt>=T.dualAdapt&&v.love>=T.dualLove&&v.dialect>=T.dualDialect&&v.visits>=1)return 'dual';
    return null;
   });
   if(won[0]||won[1])return useWin(won[0]&&won[1]?'draw':won[0]?'you':'cpu',won[0]||won[1]);
   return null;
  }
  const defs={...D.cards,...D.events};
  const fare=(p,id,credit=prepaid[p.id])=>Math.max(1,D.types[origins[p.id]].fare+(delay[p.id]?T.delayFare:0)+(event==='rush'?2:event==='snowday'&&origins[p.id]!=='snow'?1:0)-(id==='nightbus'?2:0)-(credit?2:0));
  function changes(p,c) {
    const d={...c.delta},link=D.links[c.id];
    if(link&&previousCard?.actor===p.id&&previousCard.kind===link.from)for(const [k,v] of Object.entries(link.bonus))d[k]=(d[k]||0)+v;
    if(c.kind==='trip'){
     Object.assign(d,{dialect:c.id==='stamp'?17:23,love:c.id==='homebound'?13:c.id==='stamp'?8:10,cash:-fare(p,c.id),visits:1});
     if(c.id==='stamp'&&p.resources.visits>0)d.adapt=6;
    }return d;
  }
  const weather=(c,_,e)=>{
   const ps=c.state.players,previousFare=ps.map(p=>fare(p,'regular'));
   event=e.id;morningChanges=[];
   const lows=Math.min(...ps.map(p=>p.resources.love));
   for(const p of ps) {
    const r={rent:['cash',-1],reunion:['love',3],broadcast:['dialect',-5],bonus:['cash',2],stars:['dialect',4],news:['love',p.resources.love===lows?4:0]}[event];
    if(r){const key=r[0],before=p.resources[key];c.addResource(p,key,r[1]);
     if(before!==p.resources[key])morningChanges.push({label:names[p.id]+'・'+D.metrics[key],before,after:p.resources[key]});}
    const previous=previousFare[ps.indexOf(p)],current=fare(p,'regular');
    if(previous!==current)morningChanges.push({label:names[p.id]+'・普通運賃',before:previous,after:current});
   }
   note('朝刊《'+defs[event].name+'》 '+defs[event].desc+' ｜ '+(morningChanges.map(({label,before,after})=>label+' '+before+'→'+after).join(' ／ ')||'表示値の変動なし'));
  };
  function returnHome(c,ctx,e){
   const p=ctx.actor,card=e.id==='regular'?{id:'regular',kind:'trip',delta:{}}:defs[e.id];
   const d=changes(p,card);lastFare=-d.cash;prepaid[p.id]=false;
   for(const [k,v] of Object.entries(d))c.addResource(p,k,v);
   c.setResource(p,'ap',0);if(e.id==='nightbus')fatigue[p.id]=true;
   tripFlag=p.id;
  }
  for(const id of ['nightbus','homebound','stamp'])defs[id]={...defs[id],effects:[{op:'custom',handler:'returnHome',id}]};
  const linked=(c,ctx,e)=>{const d=changes(ctx.actor,defs[e.id]);for(const [k,v] of Object.entries(d))c.addResource(ctx.actor,k,v);};
  for(const id of Object.keys(D.links))defs[id]={...defs[id],effects:[{op:'custom',handler:'linked',id}]};
  defs.envelope={...defs.envelope,effects:[...defs.envelope.effects,{op:'custom',handler:'reserveFare'}]};
  const reserveFare=(c,ctx)=>{prepaid[ctx.actor.id]=true;};
  defs.interview={...defs.interview,effects:[...defs.interview.effects,{op:'custom',handler:'lateBroadcast'}]};
  const lateBroadcast=(c,ctx)=>{const other=c.opponentsOf(ctx.actor)[0];delay[other.id]=true;};
  const rules={
   resources:[resource('dialect',100,100),resource('adapt',0,100),resource('love',0,100),resource('cash',4,99),resource('ap',3,3),resource('visits',0,99)],
   deckFor:id=>[...firstHalf,...base,'senior',...Array(4).fill(D.types[origins[id]].unique)],
   environmentDeck:[...Object.keys(D.events),...Object.keys(D.events)],
   phases:[{id:'morning',actor:'environment',oncePerRound:true},{id:'action',actor:'current'}],initialHand:5,handLimit:5,
   handlers:{weather,returnHome,lateBroadcast,linked,reserveFare},winConditions:[{id:'arrival',check:judge}]
  };
  core=E.createGame({seed,players:[{id:'you'},{id:'cpu'}],rules,cardDefs:defs});
  for(const p of core.state.players){
   const t=D.types[origins[p.id]];core.setResource(p,'cash',t.cash+(p.id==='cpu'?T.secondFareBonus:0));core.setResource(p,'love',t.love);core.setResource(p,'adapt',t.adapt||0);
  }
  core.start();if(!core.state.over)core.advancePhase();
  function recycle(p){
   const a=p.zones.discard.splice(0);
   for(let j=a.length-1;j>0;j--){const k=Math.floor(core.rng()*(j+1));[a[j],a[k]]=[a[k],a[j]];}
   p.zones.deck.push(...a);
  }
  function check(p,c) {
   if(core.state.over)return '対戦は終了しました';
   if(core.currentPlayer()!==p)return '相手の手番です';
   if(c.id==='envelope'&&prepaid[p.id])return '積立済みです。次の帰省で使い切ります';
   if(c.kind==='trip'&&used>0)return '帰省は手番の最初にだけ選べます';
   if(c.kind==='trip'&&p.resources.cash<fare(p,c.id))return '運賃まであと'+(fare(p,c.id)-p.resources.cash)+'（所持金 '+p.resources.cash+'）';
   if(p.resources.ap<c.ap)return '行動力が足りません（必要 '+c.ap+'）';
   if((c.delta.cash||0)<0&&p.resources.cash < -c.delta.cash)return '所持金が足りません（必要 '+(-c.delta.cash)+'）';
   return '';
  }
  const regular={id:'regular',name:'普通列車で帰省',kind:'trip',ap:0,delta:{},flavor:'窓の外に見覚えのある景色。'};
  function finishTurn() {
   if(core.state.over)return;const p=core.currentPlayer(),before=p.resources.dialect;
   if(delay[p.id]){delay[p.id]=false;note(names[p.id]+'：手番終了で中継割増が終了。普通運賃 '+(fare(p,'regular')+T.delayFare)+'→'+fare(p,'regular'));}
   core.addResource(p,'dialect',-T.decay);note(names[p.id]+'：手番終了・方言の自然減 '+before+'→'+p.resources.dialect);
   if(core.state.over)return;
   if(core.state.turn===T.last&&p.id==='cpu'){result={winner:'draw',route:'timeout'};core.state.winner='draw';core.state.over=true;return;}
   // Replace one leftover card at the bottom of the hand each turn, then refill to five.
   if(p.zones.hand.length){
    const leftover=p.zones.hand.shift();p.zones.discard.push(leftover);
    // The rival's hand is private, even when an unused card leaves it.
    note(names[p.id]+'：手番終了で残った左端の'+(p.id==='you'?'《'+defs[leftover.defId].name+'》':'手札1枚')+'を入れ替え。');
   }
   while(p.zones.hand.length<T.hand){if(!p.zones.deck.length)recycle(p);if(!p.zones.deck.length)break;core.drawCards(p,1);}
   used=0;previousCard=null;tripFlag=null;core.advancePhase();
   if(!core.state.over&&core.currentPhase().id==='morning')core.advancePhase();
   if(!core.state.over){const next=core.currentPlayer();core.setResource(next,'ap',fatigue[next.id]?2:3);if(fatigue[next.id])note(names[next.id]+'：夜行バス疲れで行動力2');fatigue[next.id]=false;}
  }
  const snap=()=>Object.fromEntries(core.state.players.map(p=>[p.id,{...p.resources}]));
  function describeDiff(prev){
   const lines=[];for(const p of core.state.players){
    let ds=[];for(const k of ['dialect','adapt','love','cash']){const x=p.resources[k]-prev[p.id][k];if(x)ds.push(D.metrics[k]+' '+prev[p.id][k]+'→'+p.resources[k]);}
    if(ds.length)lines.push(names[p.id]+' '+ds.join('／'));
   }return lines.join(' ・ ');
  }
  function act(p,c,inst){
   let why=check(p,c);if(why)return {ok:false,reason:why};
   const foe=core.opponentsOf(p)[0],foeR=foe.resources,foeCouldReturn=foeR.cash>=fare(foe,'regular')&&returnReady(foeR.love+10,foeR.visits+1);
   const prev=snap(),link=D.links[c.id],connected=link&&previousCard?.actor===p.id&&link.from===previousCard.kind,paidSaving=c.kind==='trip'&&prepaid[p.id]?fare(p,c.id,false)-fare(p,c.id,true):0;
   if(inst){let res=core.playCard(p.id,inst.uid);if(!res.ok)return res;}
   else core.applyEffect({op:'custom',handler:'returnHome',id:'regular'},p);
   core.checkWin();used++;note(names[p.id]+'《'+c.name+'》 '+describeDiff(prev));
   if(connected){
    const ds=Object.keys(link.bonus).map(k=>{const plain=Math.min(k==='cash'?99:100,prev[p.id][k]+(c.delta[k]||0));return [k,p.resources[k]-plain];}).filter(([,v])=>v>0);
    if(ds.length)beat(p,'combo',link.name,'《'+previousCard.name+'》→《'+c.name+'》：連携分 '+ds.map(([k,v])=>D.metrics[k]+'＋'+v).join('・'));
   }
   if(c.id==='stamp'&&prev[p.id].visits>0&&p.resources.adapt>prev[p.id].adapt)beat(p,'combo','二枚目の途中下車印','帰省済みのスタンプ帳で適応＋'+(p.resources.adapt-prev[p.id].adapt)+'。');
   if(paidSaving>0)beat(p,'combo','積立で改札を通過','この往復の運賃 '+(lastFare+paidSaving)+'→'+lastFare+'。');
   if(c.kind==='trip'&&prev[p.id].dialect<=20&&p.resources.dialect>20&&!paidSaving&&c.id!=='stamp')beat(p,'power','ことばを持ち帰った', '帰省で方言 '+prev[p.id].dialect+'→'+p.resources.dialect+'（自然減の前）。');
   if(foeCouldReturn&&result?.winner===p.id)beat(p,'comeback','凱旋列車のひとつ前で決着',names[foe.id]+'が普通列車で凱旋できる局面から、'+routes[result.route]+'で先着。');
   previousCard={actor:p.id,kind:c.kind,name:c.name};
   if(c.id==='envelope')note(names[p.id]+'：積立済み。次の帰省運賃−2（下限1）。');
   if(c.id==='interview')note('中継が延びた。'+names[core.opponentsOf(p)[0].id]+'：次の手番の帰省運賃 ＋'+T.delayFare+'（重複なし）');
   if(c.kind==='trip'){note('往復で1手番消費。運賃 '+lastFare+'。');tripFlag=null;if(!core.state.over)finishTurn();}
   return {ok:true};
  }
  function byUid(p,uid){const inst=p.zones.hand.find(c=>c.uid===uid);return inst?act(p,defs[inst.defId],inst):{ok:false,reason:'手札にありません'};}
  const player=core.playerById('you'),cpu=core.playerById('cpu');
  function rate(p,c,style) {
   const d=changes(p,c),v=p.resources,op=core.opponentsOf(p)[0].resources;
   const cl=(k)=>Math.max(0,Math.min(k==='dialect'||k==='adapt'||k==='love'?100:99,v[k]+(d[k]||0)))-v[k];
   if(v.dialect+cl('dialect')<=0)return -1e5;
   if(op.dialect+(d.oppDialect||0)<=0)return 1e5;
   const ownDual=core.state.turn>=T.dualRound&&v.visits+(d.visits||0)>=1&&v.adapt+cl('adapt')>=T.dualAdapt&&v.love+cl('love')>=T.dualLove&&v.dialect+cl('dialect')>=T.dualDialect;
   const oppWin=op.adapt+(d.oppAdapt||0)>=T.rise||(core.state.turn>=T.dualRound&&op.visits>=1&&op.adapt+(d.oppAdapt||0)>=T.dualAdapt&&op.love>=T.dualLove&&op.dialect+(d.oppDialect||0)>=T.dualDialect);
   const ownWin=v.adapt+cl('adapt')>=T.rise||(c.kind==='trip'&&returnReady(v.love+cl('love'),v.visits+d.visits))||ownDual;
   if(oppWin)return ownWin?0:-1e5;
   if(ownWin)return 1e5;
   const w=style==='rise'?[2.9,.32,.35]:style==='pressure'?[.45,.38,1.9]:style==='dual'?[v.adapt<T.dualAdapt?1.65:.15,v.love<T.dualLove?1.6:.18,.25]:[.5,2,.2];
   let sc=w[0]*cl('adapt')+w[1]*cl('love')-w[2]*(d.oppDialect||0)+cl('dialect')*(v.dialect<=35?1.35:.12)+cl('cash')*(v.cash<4?1:.18);
   if(c.kind==='trip')sc-=8;
   if(c.id==='envelope'&&(style==='return'||style==='dual'))sc+=3;
   // Only the actor's own hand: look one card ahead for a link the remaining AP can pay.
   if(c.ap===1&&v.ap>=3){
    let pairRate=sc;for(const i of p.zones.hand){
     const f=defs[i.defId],link=D.links[f.id];if(!link||link.from!==c.kind||f.ap>v.ap-c.ap)continue;
     const gain=k=>Math.min((f.delta[k]||0)+(link.bonus[k]||0),Math.max(0,(k==='cash'?99:100)-v[k]-cl(k)));
     const follow=w[0]*gain('adapt')+w[1]*gain('love')+(v.cash<4?1:.18)*gain('cash')+(v.dialect<=35?1.35:.12)*gain('dialect');
     pairRate=Math.max(pairRate,(sc+follow)/Math.sqrt(c.ap+f.ap));
    }sc=pairRate;
   }
   // Only public resources: notice when a live broadcast can price a rival out of a regular-ticket win.
   if(c.id==='interview'){const foe=core.opponentsOf(p)[0],ticket=fare(foe,'regular');
    if(!delay[foe.id]&&returnReady(op.love+10,op.visits+1)&&op.cash>=ticket&&op.cash<ticket+T.delayFare)sc+=26;
   }
   // A hometown specialist plans the first journey rather than hoarding love for an impossible first-visit win.
   if(style==='return'&&c.kind==='trip'&&v.visits===0&&v.love>=20)sc+=25;
   if(style==='dual'&&v.visits===0&&v.love>=12&&c.kind==='trip')sc+=22;
   return sc/(c.kind==='trip'?2.9:Math.sqrt(c.ap||1));
  }
  function autoTurn(p,style){
   if(core.state.over||core.currentPlayer()!==p)return {ok:false,reason:'手番外です'};
   const start=core.state.turn;
   for(let n=0;n<6&&!core.state.over&&core.currentPlayer()===p&&core.state.turn===start;n++){
    const opts=p.zones.hand.map(i=>({c:defs[i.defId],i})).concat([{c:regular}]).filter(o=>!check(p,o.c));
    opts.sort((a,b)=>rate(p,b.c,style)-rate(p,a.c,style));
    if(!opts.length||rate(p,opts[0].c,style)<=0){finishTurn();break;}
    act(p,opts[0].c,opts[0].i);
   }return {ok:true};
  }
  function view(){
   const disp=p=>{const r=p.resources,ticket=fare(p,'regular');return {type:origins[p.id],resources:{...r},handCount:p.zones.hand.length,
    prepaid:!!prepaid[p.id],regularFare:ticket,delayFare:delay[p.id]?T.delayFare:0,regularReturnInRange:!core.state.over&&r.cash>=ticket&&returnReady(r.love+10,r.visits+1)};};
   let you=disp(player);you.hand=player.zones.hand.map(i=>{const c=defs[i.defId],reason=check(player,c);return {...c,id:c.id,uid:i.uid,linkedNow:!!D.links[c.id]&&previousCard?.actor==='you'&&previousCard.kind===D.links[c.id].from,delta:changes(player,c),ok:!reason,reason};});
   const why=check(player,regular),rival=disp(cpu);
   // The end button resolves natural decay before rotating the remaining hand.
   const rotateOnEnd=!core.state.over&&core.currentPlayer()===player&&player.resources.dialect>T.decay;
   const willRotate=rotateOnEnd&&you.hand.length?{name:you.hand[0].name,uid:you.hand[0].uid}:null;
   return {moment:lastMoment?{...lastMoment}:null,seed,round:core.state.turn,active:core.currentPlayer().id,over:core.state.over,result:result?{...result}:null,event:defs[event],morningChanges:morningChanges.map(c=>({...c})),willRotate,you,rival,profile,used,legal:{trip:{ok:!why,reason:why,fare:fare(player,'regular'),delta:changes(player,regular)}},log:[...journal]};
  }
  return {core,view,play:uid=>byUid(player,uid),trip:()=>act(player,regular),end:()=>{if(core.state.over||core.currentPlayer()!==player)return {ok:false,reason:'手番外です'};finishTurn();return {ok:true};},cpuTurn:()=>autoTurn(cpu,profile),autoHuman:style=>autoTurn(player,style||'rise')};
 }
 const A={create,T,routes,styles,D};if(node)module.exports=A;g.Chihou=A;
})(globalThis);
