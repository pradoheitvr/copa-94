// Draft 94: data, card offers, bracket and the engine's knockout flow.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path'),root=path.resolve(__dirname,'..');
const draw=new Proxy({}, {get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)}),els=new Map();
const el=()=>({dataset:{},style:{},innerHTML:'',classList:{add(){},remove(){},toggle(){},contains:()=>false},getContext:()=>draw,setAttribute(){},focus(){},blur(){},querySelectorAll:()=>[]});
const document={getElementById(id){if(!els.has(id))els.set(id,el());return els.get(id)},addEventListener(){},dispatchEvent(){}};
const store={};const rt={document,window:{},Image:class{constructor(){this.complete=true;this.naturalWidth=0}set src(s){queueMicrotask(()=>this.onload?.())}},queueMicrotask,addEventListener(){},requestAnimationFrame(){},console,Math,Event:class{constructor(t){this.type=t}},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v},removeItem:k=>{delete store[k]}},setTimeout:f=>f(),confirm:()=>true};
rt.window=rt;vm.createContext(rt);vm.runInContext(fs.readFileSync(path.join(root,'assets/sprites.js'),'utf8'),rt);vm.runInContext(fs.readFileSync(path.join(root,'assets/kits.js'),'utf8'),rt);
const code=fs.readFileSync(path.join(root,'match.js'),'utf8').replace('async function load(){',`globalThis.eng={update,goal,pause,shot,get:()=>({players,score,period,state,teamMeta,time,restart,ball,owner:owner()}),set:v=>{if('time'in v)time=v.time;if('score'in v)score=v.score;if('period'in v)period=v.period;freeze=0;restart=null}};async function load(){`);
vm.runInContext(code,rt);vm.runInContext(fs.readFileSync(path.join(root,'draft.js'),'utf8'),rt);
setImmediate(()=>{const D=rt.DRAFT94,e=rt.eng;
 assert.equal(D.TEAMS.length,26);assert.equal(D.TEAMS.filter(t=>t.year===98).length,11);for(const t of D.TEAMS){assert.equal(t.players.length,11,t.name);for(const p of t.players)assert.ok(p.rating>=60&&p.rating<=99)}
 const names=new Set(D.POOL.map(p=>p.team+p.name));assert.equal(names.size,D.POOL.length,'no duplicate players in the pool');
 // First pick of an attacker = stars only; later picks are three distinct random players.
 D.newRun();const run=D.run,stars=D.POOL.filter(p=>p.group==='FWD').sort((a,b)=>b.rating-a.rating).slice(0,5).map(p=>p.name);
 for(let k=0;k<30;k++){const o=D.offer(9,true);assert.equal(o.length,3);for(const p of o)assert.ok(stars.includes(p.name),'first card is a star: '+p.name);assert.equal(new Set(o.map(p=>p.name)).size,3)}
 assert.ok(stars.includes('ROMARIO')&&stars.includes('MARADONA'));
 run.slots[9]=D.POOL.find(p=>p.name==='ROMARIO');for(let k=0;k<50;k++)for(const p of D.offer(10,false)){assert.equal(p.group,'FWD');assert.notEqual(p.name,'ROMARIO','drafted player is not offered again')}
 for(let k=0;k<50;k++)for(const p of D.offer(0,false))assert.equal(p.group,'GK');
 // Bracket: four distinct opponents, getting stronger.
 const avg=c=>{const t=D.TEAMS.find(x=>x.code===c);return t.players.reduce((a,p)=>a+p.rating,0)/11};
 assert.equal(D.ROUNDS.length,7);for(let k=0;k<40;k++){D.newRun();const o=D.run.opponents;assert.equal(new Set(o).size,7,'seven distinct opponents');assert.ok(avg(o[0])<avg(o[6]),'final opponent stronger than the first')}
 // Draft odds: 90+ players are rare on normal cards (uniform would be ~11% of MID cards).
 D.newRun();let top=0,cards=0;for(let k=0;k<3000;k++)for(const p of D.offer(5,false)){cards++;if(p.rating>=90)top++}const share=top/cards;assert.ok(share<.03,'90+ share on normal cards: '+share.toFixed(3));
 // Engine: knockout tie -> golden goal -> shoot-out; result reaches onEnd; ratings applied.
 let result=null;const team=D.TEAMS[0],opp=D.TEAMS[2];
 rt.COPA94.start({knockout:true,teams:[{code:'D94',name:'DRAFT 94',flag:{h:['#efdc68','#25804b']},players:team.players},{code:opp.code,name:opp.name,flag:opp.flag,players:opp.players}],onEnd:r=>{result=r}});
 assert.equal(e.get().teamMeta[1].name,'ITALIA');assert.equal(e.get().players[10].rating,96);assert.equal(e.get().players[11].name,'PAGLIUCA');
 e.set({time:239.99,score:[1,1],period:2});e.update(1/60);assert.equal(e.get().period,3,'tie goes to golden goal');assert.equal(result,null);
 e.set({time:299.99});e.update(1/60);assert.equal(result,null,'shoot-out starts instead of a draw');assert.ok(rt.COPA94.shootout,'playable shoot-out');
 for(let i=0;i<120*90&&!result;i++){const g=e.get();if(g.restart&&g.restart.ready&&g.owner&&g.owner.team===0&&!rt.COPA94.shootout?.live)e.shot(.62,g.owner);e.update(1/120)}
 assert.ok(result,'onEnd called after the shoot-out');assert.ok(result.pens&&result.pens[0]!==result.pens[1],'shoot-out decides');assert.equal(result.won,result.pens[0]>result.pens[1]);
 rt.COPA94.start({knockout:true,teams:[{code:'D94',name:'DRAFT 94',flag:'bra',players:team.players},{code:opp.code,name:opp.name,flag:opp.flag,players:opp.players}],onEnd:r=>{result=r}});result=null;
 e.set({time:239.99,score:[2,1],period:2});e.update(1/60);assert.ok(result&&result.won&&!result.pens,'regular win');
 // Economy: price by rating (Romario 12), market offers three distinct cards of the position, none already drafted.
 assert.equal(D.price({rating:96}),12);assert.equal(D.price({rating:80}),4);assert.equal(D.price({rating:60}),1);assert.equal(D.COINS_PER_GOAL,3);
 D.newRun();D.run.slots[9]=D.POOL.find(p=>p.name==='ROMARIO');for(let k=0;k<40;k++){const o=D.marketOffer(10);assert.equal(o.length,3);assert.equal(new Set(o.map(p=>p.name)).size,3);for(const p of o){assert.equal(p.group,'FWD');assert.notEqual(p.name,'ROMARIO')}}
 // 98 squads: kits exist; Bebeto 94 and Bebeto 98 count as the same player.
 D.newRun();D.run.slots[9]=D.POOL.find(p=>p.name==='BEBETO'&&p.team==='BRA');for(let k=0;k<60;k++)for(const p of D.offer(10,false))assert.notEqual(p.name,'BEBETO');
 // Buying from the market: pays the price and replaces the slot; no hint UI is exposed.
 D.newRun();D.run.slots=['ISLAS','CALIGIURI','NWANU','J. RAMIREZ','LJUNG','SORBER','BOFFIN','GAVIRIA','JONES','STEWART','COYNE'].map(n=>D.POOL.find(p=>p.name===n));D.run.coins=12;const offer=D.marketOffer(9).find(p=>D.price(p)<=12);assert.ok(D.buy(9,offer));assert.equal(D.run.slots[9].name,offer.name);assert.equal(D.run.coins,12-D.price(offer));assert.equal(D.suggestions,undefined);
 // Formations: three random options per run; slots follow the pick; the engine lines up the same shape.
 D.newRun();assert.equal(D.run.formOptions.length,3);assert.equal(new Set(D.run.formOptions).size,3);for(const f of D.FORM_LIST){const fs2=D.formSlots(f),[d,m,a]=f.split('-').map(Number);assert.equal(fs2.groups.length,11);assert.equal(fs2.groups.filter(g=>g==='DEF').length,d);assert.equal(fs2.groups.filter(g=>g==='FWD').length,a);assert.ok(rt.COPA94.FORMS[f],'engine has '+f)}
 D.run.form='3-4-3';for(let k=0;k<30;k++)for(const p of D.offer(10,false))assert.equal(p.group,'FWD');for(let k=0;k<30;k++)for(const p of D.offer(4,false))assert.equal(p.group,'MID');
 rt.COPA94.start({teams:[{code:'HPF',name:'HPF',flag:'bra',formation:'3-4-3',players:team.players},{code:opp.code,name:opp.name,flag:opp.flag,players:opp.players}],onEnd(){}});const ps=e.get().players.filter(p=>p.team===0);assert.equal(ps.filter(p=>p.role==='FWD').length,3);assert.equal(ps.filter(p=>p.role==='DEF').length,3);assert.equal(e.get().players.filter(p=>p.team===1&&p.role==='FWD').length,2);
 // Final won: champion party first, onEnd only after it; initials sanitised.
 rt.COPA94.start({knockout:true,final:true,teams:[{code:'HPF',name:'HPF',flag:'bra',players:team.players},{code:opp.code,name:opp.name,flag:opp.flag,players:opp.players}],onEnd:r=>{result=r}});result=null;
 e.set({time:239.99,score:[1,0],period:2});e.update(1/60);assert.equal(result,null,'party before the result');assert.equal(rt.COPA94.champion,true);for(let i=0;i<60*7.2;i++)e.update(1/60);assert.ok(result&&result.won,'result after the party');assert.equal(rt.COPA94.champion,false);
 assert.equal(D.cleanCode('h p-f9x'),'HPF');assert.equal(D.cleanCode('ab'),'AB');
 // Runs are memory-only, and the pause menu leaves the match (Draft: second click confirms).
 assert.equal(store['copa94-draft'],undefined,'run is not saved');
 rt.COPA94.start({knockout:true,teams:[{code:'HPF',name:'HPF',flag:'bra',players:team.players},{code:opp.code,name:opp.name,flag:opp.flag,players:opp.players}],onEnd:()=>{}});e.set({});rt.eng.pause();assert.equal(e.get().state,'paused');const ex=rt.document.getElementById('pExit');ex.onclick();assert.equal(e.get().state,'paused','first click only arms the exit');ex.onclick();assert.equal(e.get().state,'menu','second click leaves to the menu');
 // Friendly still uses the classic teams with neutral ratings.
 rt.COPA94.stop();assert.equal(e.get().teamMeta[0].name,'BRASIL');assert.equal(e.get().players[10].name,'ROMARIO');assert.equal(e.get().players[10].rating,80);
 // Referee kit: red/black by default; black vs a red shirt; baby blue for red vs black.
 const R=rt.COPA94.refereeMode;assert.equal(R(['Brazil','Argentina']),'red');assert.equal(R(['!A3S','Brazil']),'black');assert.equal(R(['Brazil','!A3B']),'black');assert.equal(R(['!A3S','!A7Q']),'blue');assert.equal(R(['!B2W','!A3L']),'blue');
 // Every nation has an original kit; clashing opponents switch to a contrasting one.
 for(const t of D.TEAMS)assert.ok(rt.MATCH_KITS.kits[D.TEAM_KIT[t.code]]||rt.MATCH_KITS.derived[D.TEAM_KIT[t.code]],t.code);assert.equal(D.awayKit('!A2W','!A2W')!=='!A2W',true,'same kit clashes');assert.equal(D.awayKit('Brazil','!B2E'),'!B2E','blue vs yellow keeps its kit');
// Bench + fatigue: 3 reserves outside the XI; energy reported by the engine recovers 20% per game.
 {D.newRun();const r=D.run;for(let i=0;i<11;i++)r.slots[i]=D.offer(i,i===0)[0];D.makeBench();assert.equal(r.bench.length,3);assert.equal(r.bench.map(p=>p.group).join(),'DEF,MID,FWD');const names=new Set(r.slots.map(p=>p.name));assert.ok(r.bench.every(p=>!names.has(p.name)&&p.rating<=83),'reserves are new, mid-rated');
  D.rest({energy:[{name:r.slots[5].name,energy:.55}]});assert.ok(Math.abs(r.energy[r.slots[5].name]-.75)<1e-9,'+20% recovery');D.rest({energy:[]});assert.ok(Math.abs(r.energy[r.slots[5].name]-.95)<1e-9)}
// Attributes, chemistry, suspensions/injuries, modifier.
 {D.newRun();const r=D.run;assert.ok(D.MODS[r.mod],'a modifier is drawn');assert.equal(r.tactics.press,'normal');
  const rom=D.POOL.find(p=>p.name==='ROMARIO'),a=D.attrs(rom),b=D.attrs(rom);assert.equal(JSON.stringify(a),JSON.stringify(b),'attributes are fixed per player');assert.ok(a.chu>a.des+8,'striker shoots better than he tackles');
  const def=D.POOL.find(p=>p.group==='DEF'&&p.rating>=85),ad=D.attrs(def);assert.ok(ad.des>ad.chu,'defender tackles better than he shoots');
  const bra=D.TEAMS.find(t=>t.code==='BRA');for(let i=0;i<11;i++)r.slots[i]=i<4?bra.players[i]:D.offer(i,false)[0];const c=D.chem();assert.ok(c.notes.some(n=>/×[45] \+1/.test(n))||c.notes.some(n=>/×5 \+2/.test(n)),'3+ from one nation gives chemistry ('+c.notes.join('|')+')');assert.ok(c.bonus[bra.players[0].name]>=1);
  D.makeBench();const victim=r.slots[5];D.rest({energy:[{name:victim.name,energy:.8,cards:0,red:true,injured:false}]});assert.equal(r.susp[victim.name],1,'red card = suspended');
  const l=D.lineup();assert.ok(!l.xi.includes(victim),'suspended player is replaced');assert.equal(l.swaps.length,1);assert.equal(l.bench.length,2);
  const y=r.slots[6];D.rest({energy:[{name:y.name,energy:1,cards:1}]});assert.ok(!r.susp[y.name]);D.rest({energy:[{name:y.name,energy:1,cards:1}]});assert.equal(r.susp[y.name],1,'two yellows across games = suspension');
  const inj=r.slots[7];D.rest({energy:[{name:inj.name,energy:.5,injured:true}]});assert.ok(r.inj[inj.name]>=1);
  r.mod='artilheiro';assert.equal(D.cpg(),4);r.mod='chuva';assert.equal(D.cpg(),3)}
 console.log('PASS: referee kits, nation kits, clash switch. PASS: draft data, star first pick, no repeats, rising bracket, golden goal + shoot-out, ratings, friendly intact.')});
