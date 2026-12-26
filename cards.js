'use strict';
(function(g){
 const types={
 mountain:{name:'山',sub:'峠の向こう',text:'普通運賃5。所持金4・地元愛3で出発。',fare:5,cash:4,love:3,unique:'pass'},
 sea:{name:'海',sub:'潮の匂い',text:'普通運賃4。所持金4。港の便りで方言と地元愛を守る。',fare:4,cash:4,love:1,unique:'harbor'},
 snow:{name:'雪',sub:'白いホーム',text:'普通運賃4。所持金4。大雪の日も追加料金なし。',fare:4,cash:4,love:0,unique:'boots'},
 suburb:{name:'近郊',sub:'各駅停車',text:'普通運賃3。所持金3、東京適応2で出発。',fare:3,cash:3,love:0,adapt:2,unique:'local'}
 };
 const labels={dialect:'方言',adapt:'適応',work:'仕事',home:'地元',pressure:'圧力',trip:'帰省'};
 const metrics={dialect:'方言',adapt:'東京適応',love:'地元愛',cash:'所持金',ap:'行動力',visits:'帰省回数'};
 // All numbers are prototype parameters. Negative dialect effects target social situations, never an identity.
 const data=[
 ['voice','つい方言が出た','dialect',1,{dialect:12,adapt:-2},'言い直す前に、向こうが笑った。'],
 ['phone','電話では方言全開','dialect',2,{dialect:15,love:4},'「もしもし」だけでは、まだ東京にいる。'],
 ['echo','方言で笑ってごまかす','dialect',1,{dialect:7,love:3},'懐かしい語尾が、ちょうど間に合った。'],
 ['speech','標準語の練習','adapt',1,{adapt:7,dialect:-6},'発音し直すたび、別の道が開く。'],
 ['walk','「近いよ」と言ったのに2時間','adapt',2,{adapt:11,dialect:-4},'同じ都内。近いかどうかは別の話。'],
 ['convenient','こっちのほうが便利だよ','adapt',3,{adapt:17,dialect:-12,love:-4},'送信した後に、実家の台所を思い出した。'],
 ['overtime','残業で小遣い稼ぎ','work',2,{cash:4,adapt:5,dialect:-3},'残業代を片道切符に換算している。'],
 ['senior','同郷の先輩','work',3,{adapt:10,dialect:10,love:4},'会議が終わると、ふたりだけ語尾が戻る。'],
 ['shift','駅前の朝シフト','work',1,{cash:2,adapt:2},'始発から三本目までは顔ぶれが同じ。'],
 ['rice','実家から米が届いた','home',2,{love:9,dialect:7},'米袋のすきまに、飴がひとつ。'],
 ['taste','地元の味が恋しい','home',2,{love:12,dialect:9,cash:-2},'送料の方が高い。構わず注文した。'],
 ['festival','地元の祭りの動画','home',1,{love:5,dialect:4},'太鼓より先に、撮った人の声がした。'],
 ['localchain','地元にしかない店','home',2,{love:8,cash:1},'店名を言うだけで、席の位置まで浮かぶ。'],
 ['interview','全国向けの生中継','pressure',2,{oppDialect:-20},'「全国のみなさんに一言」。マイクが向く。'],
 ['script','読み上げ用の台本','pressure',3,{oppDialect:-29,oppAdapt:3},'相手に渡された原稿は、ひとつの言葉で書かれていた。'],
 ['minutes','会議録の表記統一','pressure',1,{oppDialect:-10},'発言はそのまま。記録には別の響きが残る。'],
 ['pass','峠の道の駅','home',2,{love:10,cash:2},'バスの乗り継ぎを待ちながら、いつもの棚へ。'],
 ['harbor','港からの冷蔵便','home',2,{love:10,dialect:12},'箱を開ける前から、調理法は決まっている。'],
 ['boots','長靴を玄関に','dialect',1,{dialect:10,love:4},'雪かきの順番も、からだが覚えている。'],
 ['local','終電を一本早める','adapt',2,{adapt:6,love:3},'乗り換えを覚えた分だけ、家にも近くなる。'],
 ['memo','朝市のボイスメモ','dialect',1,{dialect:8,love:2},'値段を吹き込んだつもりで、店じまいの挨拶まで録れている。'],
 ['guide','商店街の音声ガイド','work',2,{adapt:8,cash:1},'「次の角を右」の前に、顔なじみへの挨拶が入る。'],
 ['sketch','手描きの乗換図','adapt',1,{adapt:6,dialect:-2},'改札の外にある喫茶店も、勝手に駅にした。'],
 ['meeting','ふた駅ぶんの待ち合わせ','home',2,{love:7,dialect:3},'二人の切符を並べると、同じ駅で折り目が合った。'],
 ['envelope','帰省積立の封筒','work',1,{cash:-1,love:3},'封筒の表に駅名だけ書いた。まだ日付は決めない。'],
 ['stamp','途中下車のスタンプ帳','trip',0,{},'二度目の窓口。前のページの隣に、今日の丸印。'],
 ['nightbus','深夜の格安夜行バス','trip',0,{},'眠れなかった腰も、そのまま地元に持ち帰る。'],
 ['homebound','年末の帰省','trip',0,{},'行きと帰りの二枚で、ようやくひとつの予定。']
 ];
 const cards={};
 for (const [id,name,kind,ap,delta,flavor] of data) {
   const effects=Object.entries(delta).map(([r,value])=>({op:'resource.add',target:r.startsWith('opp')?'opponent':'self',resource:r==='oppDialect'?'dialect':r==='oppAdapt'?'adapt':r,amount:value}));
   cards[id]={id,name,kind,ap,delta,flavor,cost:{resource:'ap',amount:ap},effects};
 }
 // A link uses the immediately previous card in this turn, not a private hand.
 const links={guide:{from:'dialect',bonus:{adapt:4,love:4},name:'声が道案内に変わる'},meeting:{from:'adapt',bonus:{love:4,cash:1},name:'ふたつの路線がつながる'}};
 const events=[
 ['rent','東京の家賃更新','全員の所持金 −1。','更新のお知らせは、いつも給料日より先。'],
 ['rush','帰省ラッシュ','今日は全員の帰省運賃 ＋2。','空席の丸印が、ひとつずつ消えていく。'],
 ['reunion','同窓会の知らせ','全員の地元愛 ＋3。','グループに、久しぶりのアイコンが並んだ。'],
 ['broadcast','東京ローカルの朝番組','全員の方言 −5。','意識しないうちに、天気予報の調子で話していた。'],
 ['snowday','雪でダイヤ変更','今日の帰省運賃 ＋1。雪型は追加なし。','改札に、発車時刻を直した紙が貼られた。'],
 ['bonus','臨時の手当','全員の所持金 ＋2。','いつかの残業が、今日の切符になった。'],
 ['news','地元の店の閉店ニュース','地元愛の低い側は地元愛 ＋4。同値なら両者。','「ずっとある」と思っていた店だった。'],
 ['stars','渋谷で星を見た夜','全員の方言 ＋4。','遠くにあるものは、どこからでも見える。']
 ];
 const eventMap=Object.fromEntries(events.map(([id,name,desc,flavor])=>[id,{id,name,desc,flavor,kind:'event',effects:[{op:'custom',handler:'weather',id}]}]));
 const artMap={phone:'dialect',walk:'adapt',overtime:'work',rice:'home',interview:'pressure',pass:'mountain',harbor:'sea',local:'suburb',homebound:'trip',regular:'trip'};
 const artId=id=>artMap[id]||id;
 const D={types,labels,metrics,links,cards,events:eventMap,artId};if(typeof module!=='undefined')module.exports=D;g.ChihouData=D;
})(globalThis);
