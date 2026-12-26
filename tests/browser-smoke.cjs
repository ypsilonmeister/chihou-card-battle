'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium}=require('playwright');
const A=require('../game.js'),root=path.resolve(__dirname,'..');
const routes=new Set(['index.html','cards.js','game.js','moments.js','ui.js','style.css','engine/engine.js','engine/readout.js','engine/readout.css','engine/feedback.js','engine/feedback.css','engine/moment.js','engine/moment.css',...fs.readdirSync(path.join(root,'assets/illustrations')).map(x=>'assets/illustrations/'+x)]);
let src;
function localServer(){return http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.slice(1);if(!routes.has(name)){res.writeHead(404);res.end();return;}
 const type={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml'}[path.extname(name)];
 res.writeHead(200,{'Content-Type':type+'; charset=UTF-8','Cache-Control':'public, max-age=3600'});fs.createReadStream(path.join(root,name)).pipe(res);
});}
const shots=process.env.SCREENSHOT_DIR;
async function snap(p,id){if(shots){fs.mkdirSync(shots,{recursive:true});await p.screenshot({path:path.join(shots,id+'.png')});}}
async function setup(browser,w,h,seed,type='mountain'){
 const p=await browser.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'});const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('requestfailed',r=>errors.push(r.url()+': '+r.failure()?.errorText));
 await p.goto(src+'?seed='+seed);await p.locator('#depart').waitFor();await p.locator('[data-origin="'+type+'"]').click();assert.equal(await p.locator('[data-origin="'+type+'"]').getAttribute('aria-pressed'),'true');
 await snap(p,'departure-'+w);await p.locator('#depart').click();await p.locator('#hand button').first().waitFor();return {p,errors,m:A.create({seed,type})};
}
async function board(p,v){const shown=Number(await p.locator('#round').textContent());assert.equal(shown,v.round);
 for(const [id,k] of [['you','you'],['cpu','rival']])for(const m of ['dialect','adapt','love','cash','visits']){
  let got=parseInt(await p.locator('[data-metric="'+id+':'+m+'"]').textContent(),10);assert.equal(got,v[k].resources[m],id+':'+m);}
 assert.equal(await p.locator('[data-return-range]').count(),Number(v.rival.regularReturnInRange));
 assert.deepEqual(await p.locator('#hand button').evaluateAll(a=>a.map(e=>e.dataset.iid)),v.you.hand.map(c=>c.uid));
}
async function layout(p,w,h){const g=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,sh:document.documentElement.scrollHeight,broken:[...document.images].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.src),els:['help','trip','end','goals','restart','hand','targets'].map(id=>({id,rect:(()=>{const b=document.getElementById(id).getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]})()}))}));assert(g.sw<=w&&g.sh<=h,JSON.stringify(g));assert.deepEqual(g.broken,[]);for(const e of g.els){assert(e.rect[0]>=0&&e.rect[1]>=0&&e.rect[2]<=w+1&&e.rect[3]<=h+1,e.id+JSON.stringify(e.rect));}
 console.log('layout',w+'x'+h,g.sw+'x'+g.sh);
}
async function match(browser,seed,type,style,route,w=390,h=844){const {p,m,errors}=await setup(browser,w,h,seed,type);
 const trace=[];const play=m.core.playCard,apply=m.core.applyEffect;
 m.core.playCard=(who,uid,...rest)=>{if(who==='you')trace.push({uid});return play(who,uid,...rest);};
 m.core.applyEffect=(e,actor)=>{if(actor.id==='you'&&e.handler==='returnHome')trace.push({trip:true});return apply(e,actor)};
 while(!m.core.state.over){const before=m.view();trace.length=0;m.autoHuman(style);
  for(const a of trace){if(a.trip)await p.locator('#trip').click();else await p.locator('[data-iid="'+a.uid+'"]').click();
   assert(await p.locator('#activate').isEnabled());await p.locator('#activate').click();}
  if(!m.core.state.over){const last=trace.at(-1);const returned=last?.trip||before.you.hand.find(c=>c.uid===last?.uid)?.kind==='trip';if(!returned)await p.locator('#end').click();m.cpuTurn();}
  const exp=m.view();if(exp.over){await p.locator('#newGame').waitFor();assert((await p.locator('#sheetTitle').textContent()).includes(A.routes[exp.result.route]));await board(p,exp);assert((await p.locator('#endReason').textContent()).length>12);assert(!await p.locator('.cb-feedback').isVisible());}
  else {await p.locator('#turnBadge').getByText('あなたの手番').waitFor();await board(p,exp);}
 }
 if(route==='return')assert(m.view().you.resources.visits>=A.T.returnVisits);
 assert.equal(m.view().result.route,route);assert.equal(m.view().result.winner,'you');console.log('browser full match',seed,style,route,m.view().round);await snap(p,'ending-'+route);await p.locator('#seeBoard').click();assert.equal(await p.locator('#lineStatus').innerText(),'運行終了');assert.equal(await p.locator('#nextLoss').innerText(),'対戦終了');await p.locator('#end').click();await p.locator('#newGame').click();assert(await p.locator('#departure').isVisible());assert.deepEqual(errors,[]);await p.close();
}
(async()=>{const exe=process.env.CHROMIUM_EXECUTABLE;const b=await chromium.launch({headless:true,...(exe?{executablePath:exe,args:['--no-sandbox','--disable-dev-shm-usage','--no-zygote']}: {})});
 const server=localServer();try{
 await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
 src='http://127.0.0.1:'+server.address().port+'/index.html';
 for(const [w,h] of [[360,740],[390,844],[1363,936]]){
 const {p,errors,m}=await setup(b,w,h,1001);let v=m.view();await board(p,v);await layout(p,w,h);
 const preloaded=await p.evaluate(async()=>{const D=window.ChihouData;const urls=[...new Set(Object.keys(D.cards).map(D.artId))].map(k=>'assets/illustrations/'+k+'.svg');
 const loaded=await CardBattleReadout.preload(urls);return loaded.length===28&&loaded.every(Boolean);});assert(preloaded);await snap(p,'board-'+w);
 await p.locator('#help').click();assert.match(await p.locator('#sheet').textContent(),/後手のライバル/);await p.keyboard.press('Escape');assert(!(await p.locator('#sheet').isVisible()));
 const c=v.you.hand.find(c=>c.ok&&c.kind!=='trip');await p.locator('[data-iid="'+c.uid+'"]').click();assert.equal(await p.locator('#sheetTitle').textContent(),c.name);await snap(p,'detail-'+w);await p.locator('#activate').click();m.play(c.uid);await board(p,m.view());
 assert(await p.locator('#trip').isDisabled());assert.match(await p.locator('#trip').innerText(),/手番の最初/);assert.match(await p.locator('#trip').innerText(),/運賃.*所持金/);
 assert((await p.locator('#nextLoss').innerText()).includes(m.view().willRotate.name));assert.equal(await p.locator('#lineStatus').innerText(),'運行中');
 await p.locator('#log').click();assert((await p.locator('.loglist').textContent()).includes(c.name));await p.keyboard.press('Escape');
 await p.locator('#goals').click();assert.match(await p.locator('#sheet').textContent(),/帰省2回目以降/);assert.match(await p.locator('#sheet').textContent(),/R9以降/);await p.keyboard.press('Escape');
 await p.locator('#restart').click();await p.locator('#confirmRestart').click();assert(await p.locator('#departure').isVisible());assert.deepEqual(errors,[]);await p.close();
 }
 // Two natural starting hands: previews alone do not trigger motion; the order and the committed second play do.
 for(const [w,h,seed,one,two] of [[360,740,4,'sketch','meeting'],[390,844,72,'memo','guide'],[1363,936,4,'sketch','meeting']]){
  const {p,m,errors}=await setup(b,w,h,seed);const click=async c=>p.locator('[data-iid="'+c.uid+'"]').click();
  const first=m.view().you.hand.find(c=>c.id===one),second=m.view().you.hand.find(c=>c.id===two);await click(second);assert.match(await p.locator('#cardReadout').innerText(),/連携条件/);await p.locator('#back').click();assert(!await p.locator('.cb-moment').isVisible());
  await click(first);await p.locator('#activate').click();m.play(first.uid);await board(p,m.view());assert.match(await p.locator('[data-iid="'+second.uid+'"]').innerText(),/連携可/);
  await click(second);assert.match(await p.locator('#cardReadout').innerText(),/連携成立予定/);await p.locator('#activate').click();m.play(second.uid);await board(p,m.view());const cue=p.locator('#momentSlot .cb-moment');
  assert(await cue.isVisible());assert.match(await cue.innerText(),/コンボ成立/);assert.equal(await cue.getAttribute('data-motion'),'false');assert(!await p.locator('.cb-feedback').isVisible());await layout(p,w,h);await snap(p,'combo-'+w);assert.deepEqual(errors,[]);console.log('browser linked',w,seed,m.view().moment);await p.close();
 }
 // From a naturally shuffled snow game, pass to the R9 warning. No injection of hand or state.
 const danger=await setup(b,360,740,45,'snow');
 while(!danger.m.view().rival.regularReturnInRange&&!danger.m.view().over){
  await danger.p.locator('#end').click();danger.m.end();danger.m.cpuTurn();
  if(danger.m.view().over)break;
  await danger.p.locator('#turnBadge').getByText('あなたの手番').waitFor();await board(danger.p,danger.m.view());
 }
 assert(danger.m.view().rival.regularReturnInRange);await layout(danger.p,360,740);
 assert.match(await danger.p.locator('[data-return-range]').textContent(),/普通列車/);
 await snap(danger.p,'return-warning');assert.deepEqual(danger.errors,[]);await danger.p.close();
 // Real public hand, no internal state injected: R6 can be saved with the broadcast.
 const save=await setup(b,360,740,54,'sea');
 for(let n=1;n<6;n++){await save.p.locator('#end').click();save.m.end();save.m.cpuTurn();await save.p.locator('#turnBadge').getByText('あなたの手番').waitFor();await board(save.p,save.m.view());}
 const iv=save.m.view().you.hand.find(c=>c.id==='interview'&&c.ok);assert(iv&&save.m.view().rival.regularReturnInRange);
 await save.p.locator('[data-iid="'+iv.uid+'"]').click();assert.match(await save.p.locator('.actiondesc').textContent(),/普通運賃：5→7/);
 await save.p.locator('#activate').click();save.m.play(iv.uid);await board(save.p,save.m.view());
 const panel=save.p.locator('.cb-feedback');assert(await panel.isVisible());assert.equal(await panel.getAttribute('data-major'),'true');assert.equal(await panel.getAttribute('data-motion'),'false');assert.match(await panel.textContent(),/普通列車の凱旋はお預け/);assert.match(await panel.textContent(),/5 → 7/);
 assert.match(await save.p.locator('#effect-cpu').innerText(),/中継延長.*＋2/s);assert.match(await save.p.locator('#effect-cpu').innerText(),/次の手番の終了まで/);
 const [panelRect,ridersRect]=await Promise.all([panel.boundingBox(),save.p.locator('#riders').boundingBox()]);assert(panelRect.y>=ridersRect.y+ridersRect.height);await layout(save.p,360,740);await snap(save.p,'broadcast-save');
 await save.p.locator('#end').click();save.m.end();save.m.cpuTurn();await save.p.locator('#turnBadge').getByText('あなたの手番').waitFor();await board(save.p,save.m.view());assert.equal(save.m.view().round,7);assert(await save.p.locator('#effect-cpu').isHidden());assert.deepEqual(save.errors,[]);await save.p.close();
 await match(b,1,'snow','return','return');
 await match(b,3,'suburb','rise','rise',1363,936);await match(b,14,'snow','dual','dual');
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
