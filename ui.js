'use strict';
(()=>{
 const A=window.Chihou,D=A.D,T=A.T,$=id=>document.getElementById(id),img=k=>'assets/illustrations/'+k+'.svg';
 let origin='mountain',m=null,v=null,timer=null,focusFrom=null,last='';
 function read(k,def){try{return localStorage.getItem('chihou.'+k)??def;}catch{return def;}}
 let sounds=read('sound','on')==='on', motion=read('motion',matchMedia('(prefers-reduced-motion:reduce)').matches?'off':'on')==='on',ac;
 const feedback=CardBattleFeedback.create({motion:()=>motion,host:$('feedbackSlot')});
 const moment=CardBattleMoment.create({motion:()=>motion,host:$('momentSlot')});
 let endMoment=null;
 function clearMoment(){moment.clear();endMoment?.destroy();endMoment=null;}
 function prefs(){for(const [id,on] of [['sound',sounds],['motion',motion]]){const b=$(id);b.textContent=(id==='sound'?'音 ':'動き ')+(on?'ON':'OFF');b.setAttribute('aria-pressed',on);}document.body.classList.toggle('still',!motion);}
 function save(k,b){try{localStorage.setItem('chihou.'+k,b?'on':'off');}catch{}}
 function clickSound(){if(!sounds)return;try{
  ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume().catch(()=>{});
  const b=ac.createBuffer(1,Math.floor(ac.sampleRate*.038),ac.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=(Math.random()-.5)*.12*Math.exp(-7*i/a.length);
  const s=ac.createBufferSource();s.buffer=b;s.connect(ac.destination);s.start();
 }catch{}}
 $('sound').onclick=()=>{sounds=!sounds;save('sound',sounds);prefs();clickSound();};$('motion').onclick=()=>{motion=!motion;save('motion',motion);prefs();};
 function choose(k){origin=k;for(const b of $('origins').children)b.setAttribute('aria-pressed',b.dataset.origin===k);$('originNote').textContent=D.types[k].name+'の切符　｜　'+D.types[k].text;}
 $('origins').innerHTML=Object.entries(D.types).map(([k,t])=>'<button class="origin" data-origin="'+k+'"><img src="'+img(k)+'" alt=""><span><strong>'+t.name+'</strong><small>'+t.sub+'</small></span></button>').join('');
 $('origins').onclick=e=>{const b=e.target.closest('[data-origin]');if(b){choose(b.dataset.origin);clickSound();}};
 choose(origin);prefs();
 // Catalog art is public; never preload from the order of a player or rival deck.
 CardBattleReadout.preload([...new Set([...Object.keys(D.cards).map(D.artId),...Object.keys(D.types),'portrait-player','portrait-rival','city','event','trip'])].map(img));
 function start(){clearTimeout(timer);timer=null;close(false);const raw=new URLSearchParams(location.search).get('seed');
   m=A.create({type:origin,seed:raw!==null&&/^\d+$/.test(raw)?Number(raw):undefined});last='発車します。まず、手札を1枚選んでください。';feedback.clear();clearMoment();
   $('departure').hidden=true;$('board').hidden=false;render();$('hand').querySelector('button')?.focus({preventScroll:true});}
 $('depart').onclick=()=>{clickSound();start();};
 const sheet=$('sheet');
 function close(restore=true){if(sheet.open)sheet.close();if(restore&&focusFrom?.isConnected)focusFrom.focus({preventScroll:true});focusFrom=null;}
 function open(tag,html){if(!sheet.open)focusFrom=document.activeElement;$('sheetTag').textContent=tag;$('sheetContent').innerHTML=html;if(!sheet.open)sheet.showModal();sheet.scrollTop=0;}
 $('closeSheet').onclick=()=>close();sheet.onclick=e=>{if(e.target===sheet){const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}};
 function goHome(){clearTimeout(timer);timer=null;close(false);m=null;v=null;feedback.clear();clearMoment();last='';$('board').hidden=true;$('departure').hidden=false;$('depart').focus({preventScroll:true});}
 function rider(p,id){
 const r=p.resources;const warning=id==='cpu'&&p.regularReturnInRange?'<span class="returnwarning" data-return-range title="今の運賃なら普通列車で凱旋条件を満たします。次の朝刊で運賃が変わることがあります。">普通列車で凱旋圏</span>':'';return '<article class="rider '+id+'" aria-label="'+(id==='you'?'あなた':'ライバル')+'"><div class="rhead"><img src="'+img(id==='you'?'portrait-player':'portrait-rival')+'" alt=""><div><b>'+(id==='you'?'あなた':'ライバル')+'</b><small>'+D.types[p.type].name+'の切符'+(id==='cpu'?' ・ '+A.styles[v.profile]:'')+'</small></div></div><div class="meterlabel">方言濃度 <strong data-metric="'+id+':dialect">'+r.dialect+'</strong> / 100</div><div class="track"><i style="width:'+r.dialect+'%"></i></div><div class="stats">'+[['adapt','適応'],['love','地元愛'],['cash','所持金'],['visits','帰省']].map(([k,n])=>'<span>'+n+'<b data-metric="'+id+':'+k+'">'+r[k]+(k==='visits'?'回':'')+'</b></span>').join('')+'</div>'+warning+'<div id="effect-'+id+'"></div></article>';
 }
 function render(){if(!m)return;v=m.view();$('round').textContent=String(v.round).padStart(2,'0');$('eventName').textContent=v.event.name;$('eventText').textContent=v.event.desc;$('riders').innerHTML=rider(v.you,'you')+rider(v.rival,'cpu');
 $('morningApplied').textContent=v.morningChanges.length?'適用済：'+v.morningChanges.map(x=>CardBattleReadout.formatChange(x)).join(' ／ '):'適用済：表示値は変わらず';
 $('lineStatus').textContent=v.over?'運行終了':'運行中';
 for(const [id,p] of [['you',v.you],['cpu',v.rival]])CardBattleReadout.render($('effect-'+id),{effects:v.over?[]:[...(p.delayFare?[{label:'中継延長 ＋'+p.delayFare,detail:v.active===id?'この手番の終了まで':'次の手番の終了まで',tone:'warning'}]:[]),...(p.prepaid?[{label:'帰省積立',detail:'次回運賃 −2（下限1）'}]:[])]});
 $('headline').textContent=last;$('turnBadge').textContent=v.over?'終着':v.active==='you'?'あなたの手番':'相手の手番';
 $('ap').textContent='行動力 '+v.you.resources.ap+' / 3';
 $('hand').innerHTML=v.you.hand.map(c=>'<button class="playing" '+(v.over||v.active!=='you'?'disabled ':'')+'data-iid="'+c.uid+'" data-muted="'+!c.ok+'" aria-label="'+c.name+'、'+(c.kind==='trip'?'全手番':'行動力'+c.ap)+'、'+(c.ok?'効果を確認':c.reason)+'"><img class="art" src="'+img(D.artId(c.id))+'" alt=""><span class="cost">'+(c.kind==='trip'?'全手番':'◆ '+c.ap)+'</span><span class="cardmeta"><span>'+D.labels[c.kind]+(c.linkedNow&&c.ok?'・連携可':'')+'</span><small>'+c.id.toUpperCase()+'</small></span><strong class="cb-card-title">'+c.name+'</strong></button>').join('');
 $('trip').disabled=!v.legal.trip.ok;$('trip').dataset.locked=String(!v.legal.trip.ok);
 $('tripAction').textContent=v.over?'運行終了':v.active!=='you'?'相手の手番':v.used?'帰省は手番の最初だけ':!v.legal.trip.ok?'普通列車：所持金不足':'今なら普通列車で帰省';
 $('tripPrice').textContent='運賃 '+v.legal.trip.fare+' ／ 所持金 '+v.you.resources.cash;
 $('trip').title=v.legal.trip.reason||'往復で1手番';
 $('end').disabled=!v.over&&v.active!=='you';$('end').textContent=v.over?'結果を見る':v.active==='cpu'?'相手が行動中…':'手番を終える →';
 $('nextLoss').textContent=v.over?'対戦終了':v.active!=='you'?'相手の手番':'今終えると方言 −'+Math.min(T.decay,v.you.resources.dialect)+(v.willRotate?' ／ 左端《'+v.willRotate.name+'》を入替':v.you.resources.dialect<=T.decay?' ／ 方言0で決着':' ／ 入替なし');
 const r=v.you.resources,dualOK=[r.visits>=1,r.adapt>=T.dualAdapt,r.love>=T.dualLove,r.dialect>=T.dualDialect].filter(Boolean).length;
 $('targets').innerHTML='<span><i></i>成り上がり　<b>'+r.adapt+'/'+T.rise+'</b></span><span><i></i>凱旋　愛<b>'+r.love+'/'+T.return+'</b>・帰省<b>'+r.visits+'/'+T.returnVisits+'回</b></span><span><i></i>二拠点　<b>'+dualOK+'/4</b> · R'+T.dualRound+'〜</span>';

 }
 function wakeCPU(){
  if(!m||v.over||v.active!=='cpu'||timer!==null)return;timer=setTimeout(()=>{timer=null;if(!m||m.view().active!=='cpu'||m.view().over)return;const before=v,n=v.log.length;m.cpuTurn();const next=m.view();const played=next.log.slice(n).filter(s=>s.includes('ライバル《'));last=played.length?played.map(s=>s.match(/《([^》]+)》/)?.[1]).join(' → ')+'（相手）':'相手は札を温存した。';render();if(v.over)result();else present(before,'cpu');},motion?560:20);
 }
 function present(before,kind){const e=v.moment;if(e&&e.seq!==before.moment?.seq){feedback.clear();moment.show({...e,detail:(e.actor==='you'?'あなた：':'ライバル：')+e.detail});return;}const message=ChihouMoments.describe(before,v,kind);if(message&&(message.major||!$('momentSlot').querySelector('.cb-moment:not([hidden])'))){moment.clear();feedback.show(message);}}
 function apply(run,title,kind=title){
  const before=v;close(false);const ok=run();if(!ok.ok){last=ok.reason;render();return;}
  clickSound();last=title || '手番を終えた。';render();if(v.over){result();return;}
  present(before,kind);
  if(v.active==='cpu')wakeCPU();else $('hand').querySelector('button')?.focus({preventScroll:true});
 }
 function newCardNotes(c){
  const link=D.links[c.id];if(link)return [(c.linkedNow?(c.ok?'連携成立予定':'連携条件は成立・今は発動不可'):'連携条件')+'：同じ手番で直前の札が「'+D.labels[link.from]+'」なら'+Object.entries(link.bonus).map(([k,x])=>D.metrics[k]+'＋'+x).join('、')+'。上の予測は今の条件で計算。'];
  if(c.id==='envelope')return ['先に所持金1を積み立てる。次の帰省で運賃−2（下限1）。時刻表が変わっても有効。積立済みなら重ねられません。'];
  if(c.id==='stamp')return ['普通運賃で、方言＋17・地元愛＋8。帰省済みなら、さらに適応＋6。'];
  if(c.id==='memo')return ['次に《商店街の音声ガイド》を使うと連携。ほかの方言札でもつながります。'];
  if(c.id==='sketch')return ['次に《ふた駅ぶんの待ち合わせ》を使うと連携。ほかの適応札でもつながります。'];
  return [];
 }
 function detail(c){
  const p=v.you.resources,o=v.rival.resources;const changes=Object.entries(c.delta).map(([k,value])=>{
   const opp=k.startsWith('opp'),real=k==='oppDialect'?'dialect':k==='oppAdapt'?'adapt':k,from=(opp?o:p)[real],to=Math.max(0,Math.min(real==='cash'||real==='visits'?99:100,from+value));
   return {label:(opp?'相手の':'')+D.metrics[real],before:from,after:to};
  });
  const home=c.kind==='trip', delayPreview=c.id==='interview'?' 相手の普通運賃：'+v.rival.regularFare+'→'+(v.rival.regularFare+(v.rival.delayFare?0:T.delayFare))+'（今日の朝刊で計算）。':'';
  open((home?'往復乗車券':D.labels[c.kind]+'札')+' ／ CARD DETAIL','<img class="fullart" src="'+img(D.artId(c.id))+'" alt=""><h2 id="sheetTitle" class="cb-card-title">'+c.name+'</h2><p>'+c.flavor+'</p><div id="cardReadout"></div><p class="actiondesc">'+(home?'今回は'+(p.visits+1)+'回目の帰省。往復で1手番を使います。'+T.returnVisits+'回目以降、到着時の地元愛が'+T.return+'以上なら凱旋Uターン勝利。決着しなければ、自分の方言が自然減し、相手の手番へ。'+(c.id==='nightbus'?' 次の自分の行動力は2。':''):'消費する行動力：'+c.ap+'（現在 '+p.ap+'）'+(c.id==='interview'?' 中継が延び、相手の次の手番だけすべての帰省運賃が＋'+T.delayFare+'。重複しません。'+delayPreview:''))+'</p><p>'+(!c.ok?c.reason:'')+'</p><div class="dialogbuttons"><button id="back">戻る</button><button class="primary" id="activate" '+(!c.ok?'disabled':'')+'>'+(home?'往復切符を使う':'この札を使う')+'</button></div>');CardBattleReadout.render($('cardReadout'),{changes,effects:c.id==='nightbus'?[{label:'夜行バス割引',detail:'この切符だけ普通運賃から−2（下限1）。次の自分の手番は行動力2。'}]:[],notes:[...newCardNotes(c),...changes.filter(x=>x.before===x.after).map(x=>x.label+'は変わらず（'+x.after+'）'),...(!home&&c.ok&&v.used===0&&(v.legal.trip.ok||v.you.hand.some(h=>h.kind==='trip'&&h.ok))?['今なら帰省も選べます。この札を使うと、帰省は次の手番から。']:[])]});
  $('back').onclick=()=>close();$('activate').onclick=()=>apply(()=>c.id==='regular'?m.trip():m.play(c.uid),c.name+'を使った。');
 }
 $('hand').onclick=e=>{const b=e.target.closest('[data-iid]');if(b){const c=v.you.hand.find(i=>i.uid===b.dataset.iid);if(c)detail(c);}};
 $('trip').onclick=()=>detail({id:'regular',name:'普通列車で帰省',kind:'trip',flavor:'次の手番まで、あなたは往復の途中。',...v.legal.trip});
 $('end').onclick=()=>{if(v.over){result();return;}if(v.active!=='you')return;apply(()=>m.end(),'手番を終えた。ライバルの番。','end');};
 function goals(){const r=v?.you.resources;return [
 ['成り上がり','東京適応 '+T.rise+' に到達。',r&&r.adapt+' / '+T.rise],
 ['凱旋Uターン','帰省'+T.returnVisits+'回目以降の到着時に地元愛 '+T.return+' 以上。初めての帰省では、地元愛が十分でも凱旋にはなりません。',r&&('地元愛 '+r.love+' / '+T.return+' ・ 帰省 '+r.visits+' / '+T.returnVisits+'回')],
 ['二拠点生活','R'+T.dualRound+'以降に、帰省1回・適応'+T.dualAdapt+'・地元愛'+T.dualLove+'・方言'+T.dualDialect+'を同時に満たす。',null],
 ['方言の決着','いずれかの方言が0なら、その人の負け。',null]
 ].map(([t,x,y])=>'<div class="goalline"><b>'+t+'</b> '+(y?'<small>現在 '+y+'</small>':'')+'<br>'+x+'</div>').join('')+'<p>「普通列車で凱旋圏」は、相手が今の運賃で普通列車に乗る場合の目安。表示がなくても、手札の割引切符や《年末の帰省》なら届くことがあります。</p>';}
 $('goals').onclick=()=>open('ROUTE GUIDE','<h2 id="sheetTitle">行き先は、ひとつじゃない。</h2>'+goals());
 $('help').onclick=()=>open('乗車案内 ／ HOW TO PLAY','<h2 id="sheetTitle">初めて乗る方へ</h2><p>あなたとライバルはそれぞれ、ふるさとから東京へ。方言濃度を守りながら、相手より先に自分の行き先にたどり着こう。</p><ol><li>先手はあなた。後手のライバルは、切符の初期所持金に＋'+T.secondFareBonus+'して出発します。朝刊の出来事は両者に影響します。</li><li>行動力3で、手札を選ぶ → 効果を確認 → 使う。複数枚使えます。</li><li>同じ手番で、方言札→《商店街の音声ガイド》、適応札→《ふた駅ぶんの待ち合わせ》の順に使うと連携。途中で別の札を挟むとつながりません。</li><li>帰省するなら手番の最初に。所持金から運賃を払うと1手番かけて往復します。</li><li>手番終了で自分の方言 −'+T.decay+'。残り手札の左端を1枚入れ替え、5枚まで補充。相手も同じです。</li></ol>'+goals()+'<p>R16が終わって決着しなければ引き分け。同じ出来事で両者が同時に条件達成した場合も引き分けです。</p>');
 $('log').onclick=()=>open('乗車記録 ／ JOURNAL','<h2 id="sheetTitle">対戦記録</h2><ol class="loglist">'+v.log.slice().reverse().map(x=>'<li>'+x+'</li>').join('')+'</ol><small>配札番号：'+v.seed+'</small>');
 $('restart').onclick=()=>{open('改札口','<h2 id="sheetTitle">出発前に戻りますか？</h2><p>この対戦の手札・記録はリセットされます。</p><div class="dialogbuttons"><button id="back">続ける</button><button id="confirmRestart" class="primary">戻る</button></div>');$('back').onclick=()=>close();$('confirmRestart').onclick=goHome;};
 function result(){const x=v.result;if(!x)return;feedback.clear();clearMoment();last=(x.winner==='you'?'あなたの勝利':x.winner==='cpu'?'ライバルの勝利':'引き分け')+'：'+A.routes[x.route];$('headline').textContent=last;
 const who=x.winner==='cpu'?v.rival:v.you;open('終着駅 ／ ARRIVAL','<img class="fullart" src="'+img(x.winner==='draw'?'city':who.type)+'" alt=""><h2 id="sheetTitle">'+last+'</h2><p>'+({rise:'東京の道が、いつの間にか自分の道になっていた。',return:'往復の切符を置いて、ふるさとのホームに降りた。',dual:'二枚の定期券。どちらにも、帰る場所がある。',dialect:'片方のことばが尽きたところで、この勝負に終点が来た。',timeout:'最終列車が過ぎた。どちらの旅も、まだ続いている。'}[x.route])+'</p><div class="goalline">終了 R'+v.round+'　／　'+A.routes[x.route]+'</div><div id="finalMoment"></div><p id="endReason">'+ChihouMoments.finish(v)+'</p><p>最終方言濃度　あなた '+v.you.resources.dialect+' ・ 相手 '+v.rival.resources.dialect+'</p><div class="dialogbuttons"><button id="seeBoard">盤面を見る</button><button id="newGame" class="primary">次の切符を選ぶ</button></div>');if(v.moment?.terminal){endMoment=CardBattleMoment.create({motion:()=>motion,host:$('finalMoment')});endMoment.show(v.moment);}
 $('seeBoard').onclick=()=>close();$('newGame').onclick=goHome;}
})();
