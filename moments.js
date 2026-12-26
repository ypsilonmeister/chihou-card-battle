/* Local language for public, settled changes. The common engine owns display only. */
(function(root,factory){const node=typeof module!=='undefined'&&module.exports;const api=factory((node?require('./game.js'):root.Chihou).T);if(node)module.exports=api;else root.ChihouMoments=api;})(globalThis,T=>{
 'use strict';
 const label={you:'自分',rival:'相手'},keys={dialect:'方言',adapt:'適応',love:'地元愛',visits:'帰省回数',cash:'所持金'};
 function describe(before,after,kind){
  if(!before||!after||after.over)return null;
  const actor=kind==='cpu'?'rival':'you',other=actor==='you'?'rival':'you',sent=label[actor],turn=kind==='cpu'?'相手の手番と次の朝刊を解決した後の値。':'';
  const delta=(side,metric)=>({label:label[side]+'・'+keys[metric],before:before[side].resources[metric],after:after[side].resources[metric]});
  const fare=(side)=>({label:label[side]+'・普通運賃',before:before[side].regularFare,after:after[side].regularFare});
  const late=after[other].delayFare>0&&before[other].delayFare===0;
  if(late) {
   const f=after[other],r=f.resources;
   const blocked=before[other].regularReturnInRange&&!f.regularReturnInRange&&r.cash>=f.regularFare-f.delayFare&&r.cash<f.regularFare&&r.love+10>=T.return&&r.visits+1>=T.returnVisits;
   return {title:blocked?'中継延長、普通列車の凱旋はお預け':sent+'の生中継が延びた',detail:label[other]+'の次の手番だけ帰省運賃が割増。割引切符ならまだ帰れることも。'+turn,tone:actor==='you'?'good':'warning',major:blocked,changes:[fare(other),delta(other,'dialect')]};
  }
  if(!before.rival.regularReturnInRange&&after.rival.regularReturnInRange)
   return {title:'ライバル、凱旋ゆきの切符が買える',detail:'今の運賃なら、次の普通列車で地元愛'+T.return+'に届く。帰るかどうかはまだ分からない。',tone:'warning',major:true,changes:[delta('rival','love'),delta('rival','cash'),fare('rival')]};
  const visits=delta(actor,'visits');
  if(visits.after>visits.before)
   return {title:sent+'、'+visits.after+'回目の帰省から戻った',detail:'往復にひと手番。'+(actor==='you'?'次はライバルの番。':turn),tone:actor==='you'?'good':'neutral',major:true,changes:[visits,delta(actor,'dialect'),delta(actor,'love')]};
  for(const side of ['you','rival']){const d=delta(side,'dialect');if(d.before>20&&d.after<=20)
   return {title:label[side]+'の方言、残り'+d.after,detail:'方言が0になると、ほかの勝ち筋より先に敗北が決まる。'+turn,tone:side==='you'?'warning':'good',major:true,changes:[d]};}
  if(kind==='end')return null;
  const deltas=[delta(other,'dialect'),delta(other,'adapt'),...['adapt','love','dialect','cash'].map(k=>delta(actor,k))].filter(x=>x.before!==x.after);
  if(!deltas.length)return null;
  return {title:kind==='cpu'?'ライバルの手番が終わった':'切符に刻まれた一手',detail:turn||kind,tone:'neutral',changes:deltas.slice(0,3)};
 }
 function finish(v){
  const w=v.result;if(!w)return '';
  if(w.winner==='draw')return w.route==='timeout'?'最終ラウンド終了。どちらも先に条件を満たせなかった。':w.route==='dialect'?'同じ処理で両者の方言が0になった。':'同じ処理で両者が勝利条件に到達した。';
  const side=w.winner==='you'?'あなた':'ライバル',p=(w.winner==='you'?v.you:v.rival).resources;
  if(w.route==='return')return side+'が'+p.visits+'回目の帰省で到着。地元愛'+p.love+'で凱旋条件の'+T.return+'に届いた。';
  if(w.route==='dual')return 'R'+v.round+'、'+side+'は帰省'+p.visits+'回・適応'+p.adapt+'・地元愛'+p.love+'・方言'+p.dialect+'。二拠点の条件がすべてそろった。';
  if(w.route==='rise')return side+'の東京適応が'+p.adapt+'に。成り上がりの条件'+T.rise+'に到達した。';
  return (w.winner==='you'?'ライバル':'あなた')+'の方言が0になった。適応や地元愛よりも先に方言の敗北を判定した。';
 }
 return {describe,finish};
});
