/* Private local recreation. Original sprite masks/indices, adapted kit palettes.
   Native FIFA motion lookup tables were NOT recovered. These are visual mappings.
   Rules/AI/physics are newly implemented, independent of the original executable. */
(() => {
'use strict';
const $=id=>document.getElementById(id),canvas=$('game'),ctx=canvas.getContext('2d',{alpha:false});
const A=window.MATCH_ASSETS,W=768,H=432,L=1050,B=680,MID=B/2,GOAL=42,GOAL_H=38,STEP=1/120;
// Rendering and input use real time. Only physical play is slowed down.
// Run cadence: 14 fps at normal running speed (checked in the sprite viewer).
// Turns rotate one octant at a time instead of popping 180 degrees.
const TUNING={pace:.58,runFpsMin:8,runFpsMax:14,runFpsSpeed:7.4,turnHold:.085,turnStep:.05,kickDuration:.38};
// Backpedal: no dedicated frames were identified in the bank, so the facing
// direction's own run cycle plays in reverse while the player faces the ball.
const BACKPEDAL={range:170,minSpeed:20,maxSpeed:160,enter:-.35,hold:.18,cadence:.8};
// Referee card (FIFA 93 style): body 1155-1159 + card overlay 1160-1164
// (yellow) or 1165-1169 (red), same anchor. Times in real seconds.
const CARD={walkSpeed:190,walkMax:2.2,maxGap:170,approach:.55,raise:.45,hold:1.25,lower:.35};
// Brazil off-ball shape (AI team-mates).
const SPREAD={attackWidth:1.35,strikerWidth:1.5,gap:90};
// Ball control extras: curl (side spin + aftertouch), one-two, crosses, knock-on.
const CURL={base:150,after:520,max:260,time:.9,afterTime:.3},ONE_TWO={window:1.4,run:175,burst:1.6},CROSS={zone:150,depth:240,lift:128},KNOCK={speed:235,lock:.28,tap:.3};
const SHOOTING={corner:31,awaySide:12,spread:16,cpuSpread:46};
// Opponent (CPU) keeper: slower reaction and shorter dive. Brazil keeper (team 0)
// keeps the earlier, sharper values in OWN_KEEPER.
const OWN_KEEPER={keeperSpan:GOAL-4,keeperAngle:.52,keeperReaction:.08,keeperDiveSpeed:175,keeperDiveReach:22};
const DEFENSE={keeperSpan:21,keeperAngle:.25,keeperReaction:.2,keeperDiveSpeed:140,keeperDiveReach:16,diveTime:.40,standingReach:30,slideReach:21,lungeTime:.15,lungeCooldown:.42,keeperMissBase:.18,keeperReboundBase:.75};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),unit=(x,y)=>{const d=Math.hypot(x,y);return d?{x:x/d,y:y/d}:{x:0,y:0}};
const project=(x,y,z=0)=>({x:42+x*1.1543+y*1.0485,y:330-x*.2881+y*.2588-z});
const inverse=(x,y)=>({x:(.2588*x-1.0485*y)/.60085299,y:(.2881*x+1.1543*y)/.60085299});
const assets={field:new Image(),teams:[new Image(),new Image()]};let loaded=false,boards=null,renderAlpha=1;
const FRIENDLY_NAMES=[['TAFFAREL','JORGINHO','ALDAIR','MARCIO SANTOS','BRANCO','MAURO SILVA','DUNGA','RAI','ZINHO','BEBETO','ROMARIO'],['ISLAS','SENSINI','RUGGERI','CACERES','CHAMOT','SIMEONE','REDONDO','MARADONA','BALBO','CANIGGIA','BATISTUTA']];
const FRIENDLY_NUMS=[[1,2,3,4,6,5,8,10,9,7,11],[1,4,6,2,3,5,8,10,7,11,9]];
// Teams are configurable (friendly = Brasil x Argentina; Draft mode passes its own).
// Rating 80 is neutral: the friendly keeps the tuned behaviour unchanged.
const FRIENDLY_TEAMS=[{code:'BRA',name:'BRASIL',flag:'bra',kit:'Brazil'},{code:'ARG',name:'ARGENTINA',flag:'arg',kit:'Argentina'}];
let names=FRIENDLY_NAMES.map(t=>[...t]),nums=FRIENDLY_NUMS.map(t=>[...t]),ratings=[Array(11).fill(80),Array(11).fill(80)],teamMeta=FRIENDLY_TEAMS.map(t=>({...t})),matchCfg=null;
// Rating effects: running pace, shot spread and keeper reaction/reach, all 1.0 at 80.
// Weak sides run less and shoot softer: pace and shot power scale with rating.
// Attributes (Draft): VEL pace, CHU shot power and placement, PAS pass accuracy, DES tackle reach. Fall back to the rating.
const ratingPace=p=>clamp(1+((p.vel??p.rating??80)-80)*.008,.85,1.15),ratingSpread=p=>clamp(1+(80-(p.chu??p.rating??80))*.02,.6,1.5),ratingPower=p=>clamp(1+((p.chu??p.rating??80)-80)*.012,.82,1.18),desReach=p=>clamp(1+((p.des??p.rating??80)-80)*.01,.85,1.15);
// Formations (own half, attacking right): slot order GK, defenders, midfielders,
// forwards, each line from top to bottom. The Draft picks one per run.
const FORMS={
 '4-3-3':[[28,340],[225,100],[200,260],[200,420],[225,580],[360,200],[340,340],[360,480],[480,130],[500,340],[480,550]],
 '3-5-2':[[28,340],[210,190],[195,340],[210,490],[410,90],[360,250],[345,340],[360,430],[410,590],[485,260],[485,425]],
 '4-5-1':[[28,340],[225,100],[200,260],[200,420],[225,580],[410,100],[360,230],[340,340],[360,450],[410,580],[500,340]],
 '5-3-2':[[28,340],[240,80],[200,210],[190,340],[200,470],[240,600],[370,200],[350,340],[370,480],[485,260],[485,425]],
 '3-4-3':[[28,340],[210,190],[195,340],[210,490],[400,110],[360,270],[360,410],[400,570],[480,140],[500,340],[480,540]]};
const lineCounts=id=>id.split('-').map(Number),roleAt=(id,i)=>{if(i===0)return'GK';const [d,m]=lineCounts(id);return i<=d?'DEF':i<=d+m?'MID':'FWD'};
let teamForms=['4-4-2','4-4-2'];
const FORM_442=[[28,340],[225,100],[200,260],[200,420],[225,580],[420,125],[375,285],[390,435],[435,555],[485,260],[485,425]];FORMS['4-4-2']=FORM_442;const formation=FORM_442;
// Screen compass (0=E,1=SE,2=S,3=SW,4=W,5=NW,6=N,7=NE). The source banks only
// contain N, NE, E, SE and S: players = idle 0-4 + 3 sets x 5 directions x 12
// frames (5-184); referee = idle 1170-1174 + the same layout (1175-1354).
// SW, W and NW are drawn mirrored from SE, E and NE, as in the original game.
// Sets by stride: 0 jog, 1 run, 2 sprint. Not recovered native engine tables.
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i),MIRROR={3:1,4:0,5:7},DIR5=[2,3,4,3,2,1,0,1];
const flipped=o=>o in MIRROR,dirSets=base=>[0,1,2].map(k=>DIR5.map(d=>range(base+k*60+d*12,base+k*60+d*12+11)));
const idle=DIR5.slice(),runSets=dirSets(5),runCycles=runSets[1],refereeIdle=DIR5.map(d=>1170+d),refereeSets=dirSets(1175),refereeCycles=refereeSets[1];
const kickFrames=DIR5.map(d=>[320+d*6,321+d*6,322+d*6]);
// Headers: jump = crouch, rise, in the air (185-199); diving = take-off, flight,
// landing (235-248; S has two frames). Throw-in: 7 per direction from 370:
// hold, ball behind the head x4, release, recover.
const jumpHeader=DIR5.map(d=>[185+d*3,186+d*3,187+d*3,186+d*3]),diveHeader=DIR5.map(d=>d===4?[247,248,248,248]:[235+d*3,236+d*3,236+d*3,237+d*3]);
const throwIn=DIR5.map(d=>range(370+d*7,376+d*7)),HEAD_TIME=.42,THROW_PICK=.4,THROW_WIND=.24;
// Slide/keeper order is not identified; left side mirrors the right-side pick.
const slideFrames=[270,263,258,263,270,266,260,266];
// Keeper bank: stand/ready pairs per direction (627-636: N, NE, E, SE, S).
const keeperStand=DIR5.map(d=>627+2*d),keeperReady=DIR5.map(d=>628+2*d),keeperIdle=keeperStand;
// Right-facing source sequences, mirrored for the left. Dive: launch, flight,
// then catch (ball in hands) or miss (lands empty-handed).
const KEEPER={diveCatch:[870,871,872,873,874],diveMiss:[870,871,822,823,823],highCatch:[710,711,712,712,704],
 hold:[737,727,727,737,737],throw:[750,752,753,754,755],punt:[795,796,797,798]};
// Goal celebrations (1511-1590): shirt swing, front shirt spin, leap, arms wide, fist run.
// Celebration control (FIFA 93 style): the scorer keeps running for 4.3 s.
// Space = backflip, C = cartwheel, Z = dance; teammates run over. Frames:
// flip 586-591, cartwheel 575-580, dance 618-626, fist run 1579-1590, arms up 488-499.
const CELEB_TIME=4.3,TRICKS={flip:[586,587,588,589,591],cartwheel:[575,576,577,578,580],dance:range(618,626)},CELEB_RUN=range(1579,1590),ARMS_UP=range(488,499),TRICK_FPS=10;
const CELEBRATIONS=[range(1512,1537),range(1538,1552),range(1553,1562),range(1570,1578),range(1579,1590)];
let state='loading',players=[],ball,selected,referee,score=[0,0],time=0,period=1,attack=1,keys={};
let freeze=0,restart=null,restartAge=0,sim=0,charge=0,charging=false,selectionLock=0,passTarget=null,offside=null;
let noticeText='',noticeTime=0,last=0,acc=0,wide=false,sound=true,audio=null,crowd=null,goalShake=0;
let cam={x:1005,y:270,zoom:.5},stats,seed=94,events=[],replay=null;
const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
function freshStats(){return [0,1].map(()=>({passes:0,completed:0,shots:0,saves:0,rebounds:0,keeperErrors:0,tackles:0,tackleAttempts:0,fouls:0,possession:0,corners:0,offsides:0}))}
function owner(){return ball?.owner==null?null:players[ball.owner]}
const dir=t=>t===0?attack:-attack,gx=t=>dir(t)>0?L:0,defX=t=>dir(t)>0?0:L;
const active=p=>!p.sentOff;
function nearest(team,to=ball,gk=false){let q=null,d=Infinity;for(const p of players)if(p.team===team&&active(p)&&(gk||!p.gk)){const n=dist(p,to);if(n<d){q=p;d=n}}return q}
function notify(text,seconds=1.6){noticeText=text;noticeTime=seconds}
function log(type,team,detail=''){events.push({type,team,detail,time:+time.toFixed(2)});if(events.length>150)events.shift()}
function status(){if(state==='loading')return;if(state==='paused'){$('status').textContent='Partida pausada. P ou clique no campo para continuar.';return}
 if(state==='finished')return;const p=selected,r=restart?.ready?(restart.label==='PÊNALTI'?`PÊNALTI: mire com W/S (ou ↑/↓), segure e solte espaço para bater. `:`${restart.label}: C para cobrar curto, espaço para chutar. `):so?'PÊNALTIS: na cobrança da CPU, segure W/S (ou ↑/↓) para escolher o lado do seu goleiro. ':'';
 $('status').textContent=r+`${p.num} · ${p.name} — ${owner()?.team===0?'posse: '+teamMeta[0].name:owner()?.team===1?'posse: '+teamMeta[1].name:'bola em disputa'}. ${teamMeta[0].name} ataca ${attack>0?'para cima e à direita':'para baixo e à esquerda'}.`}
function makePlayers(){players=[];for(let t=0;t<2;t++){const fid=FORMS[teamForms[t]]?teamForms[t]:'4-4-2',nd=lineCounts(fid)[0]+lineCounts(fid)[1];FORMS[fid].forEach(([x,y],i)=>{const d=dir(t),hx=d>0?x:L-x;players.push({team:t,i,num:nums[t][i],name:names[t][i],x:hx,y,hx,hy:y,vx:0,vy:0,fx:d,fy:0,run:0,animDir:null,pendingDir:null,turnAge:0,kick:0,slide:0,slideHit:false,lunge:0,lungeHit:false,defenseCd:0,dive:0,fallen:0,lock:0,think:.6+rnd(),stamina:1,energy:energies[t][i]??1,cards:0,sentOff:false,gk:i===0,firstTouch:0,rating:ratings[t][i]??80,...(attrsT[t]?.[i]||{}),role:roleAt(fid,i),fwd:Math.max(0,i-nd-1)})})}referee={team:0,x:L/2-70,y:MID+100,vx:0,vy:0,fx:1,fy:0,run:0,cardT:-1,cardRed:false,cardFor:null};lines=[{team:0,half:0,x:L/4,y:-10,vx:0,vy:0,fx:0,fy:1,run:0,flagT:-1},{team:0,half:1,x:L*3/4,y:B+10,vx:0,vy:0,fx:0,fy:-1,run:0,flagT:-1}]}
function emptyBall(team=0){return{x:L/2,y:MID,z:0,vx:0,vy:0,vz:0,owner:null,last:team,safe:0,spin:0,passFrom:null,passKind:null,flightId:0,keeperAttempts:{}}}
function placePossession(p){ball.owner=players.indexOf(p);ball.x=p.x+p.fx*11;ball.y=p.y+p.fy*11;ball.z=0;ball.vx=ball.vy=ball.vz=0;ball.last=p.team;ball.safe=.22;p.lock=.25;p.think=.9;passTarget=null;offside=null;charging=false;charge=0;if(p.team===0){selected=p;selectionLock=1}}
function receive(p){ball.toucher=players.indexOf(p);if(offside&&offside.team===p.team&&offside.candidates.includes(players.indexOf(p))){const pos={x:p.x,y:p.y};stats[p.team].offsides++;const fl=lines[p.x<L/2?0:1];if(fl)fl.flagT=0;stoppage('IMPEDIMENTO',1-p.team,pos,1.3);log('offside',p.team);offside=null;return}
 if(ball.passFrom!=null&&players[ball.passFrom].team===p.team&&players[ball.passFrom]!==p){stats[p.team].completed++;log('completed-pass',p.team,p.name)}
 if(oneTwo&&oneTwo.req&&p.team===0&&p!==oneTwo.from&&sim<oneTwo.until+.6&&active(oneTwo.from)){const back=oneTwo.from,tgt=back.burst?{x:back.burst.x,y:back.burst.y}:{x:back.x+dir(0)*90,y:back.y};oneTwo=null;ball.owner=players.indexOf(p);ball.x=p.x;ball.y=p.y;release(p,unit(tgt.x-p.x,tgt.y-p.y),clamp(dist(p,tgt)*1.1+170,260,520),0,'pass');ball.passFrom=players.indexOf(p);passTarget=back;selected=back;selectionLock=1.2;notify('TABELA',.6);stats[p.team].passes++;return}
 ball.owner=players.indexOf(p);ball.last=p.team;ball.safe=.14;p.firstTouch=.28;p.lock=.20;p.think=.35+rnd()*.4;ball.vx*=.12;ball.vy*=.12;ball.z=0;ball.vz=0;ball.passFrom=null;offside=null;passTarget=null;
 if(p.team===0){selected=p;selectionLock=.65;if(p.gk)p.holdT=6}charging=false;charge=0;sfx('touch',.45)||tone(125,.035,'triangle',.018)}
function kickoff(team=0,reset=true){const retained=reset?[]:players.map(p=>({cards:p.cards,sentOff:p.sentOff,stamina:p.stamina,energy:p.energy}));makePlayers();retained.forEach((s,i)=>Object.assign(players[i],s));ball=emptyBall(team);
 const p=players.find(p=>p.team===team&&p.i===10&&active(p))||nearest(team,ball);p.x=L/2-dir(team)*12;p.y=MID;p.fx=dir(team);p.fy=0;const mate=players.find(q=>q.team===team&&q.i===9&&active(q));if(mate){mate.x=L/2-dir(team)*30;mate.y=MID+80}
 players.filter(q=>q.team!==team&&active(q)&&!q.gk).forEach(q=>{if(Math.abs(q.x-L/2)<110)q.x=L/2+dir(team)*115});selected=players.find(p=>p.team===0&&p.i===10&&active(p))||nearest(0,ball);placePossession(p);freeze=.85;restart=null;passTarget=null;camera(true)}
function applyTeams(cfg){matchCfg=cfg||null;const ts=cfg?.teams;for(let t=0;t<2;t++){const src=ts?.[t];teamMeta[t]=src?{code:src.code,name:src.name,flag:src.flag,kit:src.kit}:{...FRIENDLY_TEAMS[t]};names[t]=src?src.players.map(p=>p.name):[...FRIENDLY_NAMES[t]];nums[t]=src?src.players.map((p,i)=>p.num??FRIENDLY_NUMS[0][i]):[...FRIENDLY_NUMS[t]];ratings[t]=src?src.players.map(p=>p.rating??80):Array(11).fill(80);energies[t]=src?src.players.map(p=>p.energy??1):[];attrsT[t]=src?src.players.map(p=>({vel:p.vel,chu:p.chu,pas:p.pas,des:p.des})):[];teamForms[t]=src?.formation&&FORMS[src.formation]?src.formation:'4-4-2'}bench0=(ts?.[0]?.bench||[]).map(b=>({...b}));subsLeft=3;subsOut=[];subPick=null;useKits([teamMeta[0].kit||'Brazil',teamMeta[1].kit||'Argentina'])}
function begin(cfg){if(!loaded)return;champion=null;so=null;oneTwo=null;advantage=null;applyTeams(cfg&&cfg.teams?cfg:null);pens=null;score=[0,0];time=0;period=1;attack=1;stats=freshStats();events=[];seed=94;sim=0;keys={};state='play';replay=null;restartAge=0;goalShake=0;offside=null;kickoff(0);$('menu').classList.add('hidden');$('play').blur();canvas.focus();audioStart();whistle();notify(teamMeta[0].name+' × '+teamMeta[1].name+(matchCfg?.round?' · '+matchCfg.round:''),1.8);status();debug()}
// Crowd (synthesized: the demo has no crowd recording). Three filtered noise layers,
// a slow swell, louder when the ball nears a goal, and a roar on goals.
let crowdExcite=0,cheerUntil=0;
function audioStart(){if(!sound)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();loadSounds();if(!crowd){const len=audio.sampleRate*4,buf=audio.createBuffer(1,len,audio.sampleRate),v=buf.getChannelData(0);let b=0;for(let i=0;i<len;i++){b=b*.6+(Math.random()-.5);v[i]=b*.5}
 crowd=audio.createGain();crowd.gain.value=.11;crowd.connect(audio.destination);
 for(const [type,hz,q,g] of [['bandpass',650,.7,1],['lowpass',260,.5,.8],['bandpass',1500,1.2,.35]]){const src=audio.createBufferSource();src.buffer=buf;src.loop=true;src.playbackRate.value=.8+Math.random()*.4;const f=audio.createBiquadFilter();f.type=type;f.frequency.value=hz;f.Q.value=q;const lg=audio.createGain();lg.gain.value=g;src.connect(f).connect(lg).connect(crowd);src.start(0,Math.random()*3)}
 const lfo=audio.createOscillator(),depth=audio.createGain();lfo.frequency.value=.17;depth.gain.value=.03;lfo.connect(depth).connect(crowd.gain);lfo.start()}}catch{}}
function crowdUpdate(){if(!crowd||!audio||!sound||!ball||audio.currentTime<cheerUntil)return;const near=Math.min(Math.abs(ball.x),Math.abs(L-ball.x)),box=clamp(1-near/360,0,1)*(Math.abs(ball.y-MID)<230?1:.5);
 crowdExcite=mix(crowdExcite,box,.05);crowd.gain.setTargetAtTime(.10+crowdExcite*.16,audio.currentTime,.4)}
function tone(hz,t=.1,type='sine',gain=.035){if(!audio||!sound)return;const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.value=hz;g.gain.setValueAtTime(gain,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+t);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+t)}
// Original demo sound effects (assets/sounds.js); see scripts/prepare_sounds.cjs.
const sfxBufs={};
function loadSounds(){const all=window.MATCH_SOUNDS;if(!all||!audio||Object.keys(sfxBufs).length)return;for(const [k,uri] of Object.entries(all)){sfxBufs[k]=null;try{const bin=atob(uri.slice(uri.indexOf(',')+1)),bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);audio.decodeAudioData(bytes.buffer).then(b=>{sfxBufs[k]=b}).catch(()=>{})}catch{}}}
function sfx(name,gain=.6,rate=1){if(!audio||!sound||!sfxBufs[name])return false;const src=audio.createBufferSource(),g=audio.createGain();src.buffer=sfxBufs[name];src.playbackRate.value=rate;g.gain.value=gain;src.connect(g).connect(audio.destination);src.start();return true}
// Sliding tackle: a short grass swoosh (filtered noise, falling pitch). Both short
// demo knocks (SFX3/SFX9) read as the post, so the slide gets its own sound.
let swooshBuf=null;
function slideSound(){if(!audio||!sound)return;try{if(!swooshBuf){const n=Math.floor(audio.sampleRate*.4);swooshBuf=audio.createBuffer(1,n,audio.sampleRate);const v=swooshBuf.getChannelData(0);for(let i=0;i<n;i++)v[i]=Math.random()*2-1}
 const t=audio.currentTime,src=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();src.buffer=swooshBuf;f.type='bandpass';f.Q.value=1.4;f.frequency.setValueAtTime(1900,t);f.frequency.exponentialRampToValueAtTime(420,t+.34);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.16,t+.03);g.gain.exponentialRampToValueAtTime(.001,t+.36);src.connect(f).connect(g).connect(audio.destination);src.start(t);src.stop(t+.4)}catch{}}
function whistle(long=false){if(!sfx(long?'whistleLong':'whistle',.55))tone(2400,.22,'sine',.023)}
function cheer(){if(crowd&&audio&&sound){const t=audio.currentTime;cheerUntil=t+5;crowd.gain.cancelScheduledValues(t);crowd.gain.setValueAtTime(crowd.gain.value,t);crowd.gain.linearRampToValueAtTime(.55,t+.4);crowd.gain.setValueAtTime(.5,t+2.6);crowd.gain.linearRampToValueAtTime(.12,t+5)}}
function input(){const sx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),sy=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0),u=inverse(sx,sy);return{...unit(u.x,u.y),active:!!(sx||sy)}}
// Fatigue: a spent player (energy .2) runs ~11% slower and shoots a little weaker.
const tiredPace=p=>(.86+.14*(p.energy??1))*(p.injured?.94:1)*(p.team===0&&matchCfg?.mods?.crowd?1.03:1);
function move(p,tx,ty,speed,dt){if(p.rating)speed*=ratingPace(p);speed*=tiredPace(p);const d=dist(p,{x:tx,y:ty}),n=unit(tx-p.x,ty-p.y),t=1-Math.exp(-dt*13);p.vx=mix(p.vx,d>4?n.x*speed:0,t);p.vy=mix(p.vy,d>4?n.y*speed:0,t);if(d>4){p.fx=n.x;p.fy=n.y}}
function octant(x,y){const v=project(x,y),o=project(0,0);return(Math.round(Math.atan2(v.y-o.y,v.x-o.x)/(Math.PI/4))+8)%8}
function direction(p){return octant(p.fx,p.fy)}
function control(dt){if(selected?.gk&&owner()===selected){selected.holdT=(selected.holdT??6)-dt;if(selected.holdT<=0){punt(selected);notify('REPOSIÇÃO AUTOMÁTICA',.8)}}if(ball&&ball.after>0&&ball.owner==null){ball.after=Math.max(0,ball.after-dt);const a=input(),sp=Math.hypot(ball.vx,ball.vy);if(a.active&&sp>60){const nx=ball.vx/sp,ny=ball.vy/sp;ball.curl=clamp(ball.curl+(nx*a.y-ny*a.x)*CURL.after*dt,-CURL.max,CURL.max)}}const p=selected;if(!active(p)||p.gk&&owner()!==p)return;if(p.slide>0||p.lunge>0||p.fallen>0||p.head>0&&p.headDive)return;
 const n=input(),has=owner()===p,sprint=keys.ShiftLeft||keys.ShiftRight;let speed=(has?156:183)*ratingPace(p)*tiredPace(p);
 if(sprint&&p.stamina>.12){speed*=1.34;p.stamina=Math.max(0,p.stamina-dt*.15);p.energy=Math.max(.2,(p.energy??1)-dt*.0012)}else p.stamina=Math.min(1,p.stamina+dt*.12);
 if(charging)speed*=.77;if(p.firstTouch>0)speed*=.8;const f=1-Math.exp(-dt*18);
 // Auto-receive: the pass target runs onto the ball until you steer him yourself.
 // The aim key still held from the pass does not count as steering.
 if(passAim&&(!n.active||Math.abs(n.x-passAim.x)>.01||Math.abs(n.y-passAim.y)>.01))passAim=null;const steering=n.active&&!passAim;
 const meet=!steering&&p===passTarget&&ball.owner==null?interceptPoint(p,speed):null;if(meet){const m=unit(meet.x-p.x,meet.y-p.y),near=dist(p,meet)<6;p.vx=mix(p.vx,near?0:m.x*speed,f);p.vy=mix(p.vy,near?0:m.y*speed,f);if(!near){p.fx=m.x;p.fy=m.y}}
 else{p.vx=mix(p.vx,n.x*speed,f);p.vy=mix(p.vy,n.y*speed,f);if(n.active){p.fx=n.x;p.fy=n.y}}if(p.gk){const dx=defX(p.team);if(Math.abs(p.x-dx)>150&&(p.x-dx)*p.vx*dir(p.team)>0)p.vx=0;if(Math.abs(p.y-MID)>190&&(p.y-MID)*p.vy>0)p.vy=0}if(charging)charge=Math.min(1,charge+dt*1.2)}
// Earliest point on the ball path the player can reach (ball drag ignored, low arcs included).
function interceptPoint(p,speed){let best={x:ball.x,y:ball.y};for(let t=0;t<=1.6;t+=.05){const bx=clamp(ball.x+ball.vx*t,5,L-5),by=clamp(ball.y+ball.vy*t,5,B-5);best={x:bx,y:by};if(Math.hypot(bx-p.x,by-p.y)<=speed*t+14)break}return best}
function laneClear(p,q){const vx=q.x-p.x,vy=q.y-p.y,len=Math.hypot(vx,vy);if(!len)return 0;let min=150;
 for(const e of players)if(e.team!==p.team&&active(e)){const t=clamp(((e.x-p.x)*vx+(e.y-p.y)*vy)/(len*len),0,1);if(t>.08&&t<.94)min=Math.min(min,dist(e,{x:p.x+vx*t,y:p.y+vy*t}))}return min}
function chooseMate(p,aim={x:p.fx,y:p.fy},through=false){let best=null,value=-Infinity;const maxD=restart?.ready&&restart.label==='LATERAL'&&players.some(q=>q.team===p.team&&q!==p&&!q.gk&&active(q)&&dist(p,q)<=320)?320:570;
 for(const q of players)if(q.team===p.team&&q!==p&&active(q)&&!q.gk){const d=dist(p,q);if(d<28||d>maxD)continue;const n=unit(q.x-p.x,q.y-p.y),dot=aim.x*n.x+aim.y*n.y,clear=laneClear(p,q);let s=dot*260-d*.22+Math.min(clear,90)*.42;if(dot<-.2)s-=250;if(through)s+=(q.x-p.x)*dir(p.team)*.3;if(s>value){value=s;best=q}}
 return best}
function offsideCandidates(p){const d=dir(p.team),defs=players.filter(q=>q.team!==p.team&&active(q)).map(q=>q.x*d).sort((a,b)=>b-a),line=Math.max(defs[1]??L/2,ball.x*d,L/2*d);
 return players.filter(q=>q.team===p.team&&q!==p&&active(q)&&q.x*d>line+6&&((q.x-L/2)*d>0)).map(q=>players.indexOf(q))}
function release(p,n,speed,lift=0,kind='shot'){const wasRestart=restart?.ready,skipOffside=wasRestart&&['LATERAL','ESCANTEIO','TIRO DE META'].includes(restart.label);
 offside=skipOffside?null:{team:p.team,candidates:offsideCandidates(p)};ball.owner=null;ball.x=p.x+n.x*13;ball.y=p.y+n.y*13;ball.z=kind==='throw'?22:1;ball.vx=n.x*speed+p.vx*.1;ball.vy=n.y*speed+p.vy*.1;ball.vz=lift;ball.last=p.team;ball.toucher=players.indexOf(p);ball.safe=.11;ball.passFrom=kind==='pass'||kind==='lob'||kind==='throw'?players.indexOf(p):null;ball.passKind=kind;ball.flightId=(ball.flightId||0)+1;ball.keeperAttempts={};ball.curl=0;ball.curlT=0;ball.after=0;if(kind==='shot'){const a=p.team===0&&p===selected?input():null,side=a&&a.active?n.x*a.y-n.y*a.x:0;ball.curl=p.team===0?side*CURL.base:(rnd()-.5)*CURL.base*.9;ball.curlT=CURL.time;ball.after=p.team===0?CURL.afterTime:0}if(so&&!so.live&&!so.result){so.live=true;so.t=0;// Keeper guess at the strike: your W/S choice on CPU kicks, otherwise a random side (or stay).
 const a=input(),r=rnd();so.guess=p.team===1&&a.active&&Math.abs(a.y)>.15?Math.sign(a.y):r<.4?-1:r<.8?1:0}p.lock=.34;p.kick=TUNING.kickDuration;p.kickKind=kind;p.fx=n.x;p.fy=n.y;p.animDir=direction(p);charging=false;charge=0;restart=null;restartAge=0;sfx(kind==='shot'?'kick':'pass',kind==='shot'?.9:.7)||tone(135,.07,'triangle',.055)}
// Pass lock: the marked team-mate stays the target until the aim clearly turns
// away from him (about 57 degrees), so the ring stops jumping between players.
let passLock=null,passAim=null,oneTwo=null,lastShift=0,attrsT=[[],[]],pendingNote=null,advantage=null,lines=[],energies=[[],[]],bench0=[],subsLeft=3,subsOut=[],subPick=null;
function updatePassLock(){const p=selected;if(state!=='play'||!p||owner()!==p||p.gk){passLock=null;return}const n=input(),aim=n.active?n:{x:p.fx,y:p.fy};
 if(passLock&&active(passLock)&&passLock.team===p.team&&passLock!==p){const v=unit(passLock.x-p.x,passLock.y-p.y);if(v.x*aim.x+v.y*aim.y>.55)return}passLock=chooseMate(p,aim)}
// Cross: a lob from the crossing zone (wide, near the byline) is whipped into the box.
const inCrossZone=p=>Math.abs(p.y-MID)>CROSS.zone&&(gx(p.team)-p.x)*dir(p.team)<CROSS.depth&&(gx(p.team)-p.x)*dir(p.team)>0;
function cross(p){const box=players.filter(q=>q.team===p.team&&q!==p&&!q.gk&&active(q)&&Math.abs(q.x-gx(p.team))<170&&Math.abs(q.y-MID)<120).sort((a,b)=>Math.abs(a.y-MID)-Math.abs(b.y-MID));
 const t=box[0]?{x:box[0].x+box[0].vx*.35,y:box[0].y+box[0].vy*.35}:{x:gx(p.team)-dir(p.team)*85,y:MID+(rnd()-.5)*70},d=dist(p,t);
 release(p,unit(t.x-p.x,t.y-p.y),clamp(d*1.05+120,250,520),CROSS.lift,'lob');ball.passFrom=players.indexOf(p);if(box[0]&&p.team===0){passTarget=box[0];selected=box[0];selectionLock=1.4}stats[p.team].passes++;notify('CRUZAMENTO',.5);log('cross',p.team,p.name)}
function pass(p=selected,lob=false){if(state!=='play'||freeze>0)return;if(lob&&!restart&&owner()===p&&!p.gk&&inCrossZone(p)){cross(p);return}if(so&&restart?.label==='PÊNALTI')return;if(owner()!==p){switchPlayer();return}
 const n=p.team===0?input():{x:dir(p.team),y:(MID-p.y)/250,active:true},aim=n.active?n:{x:p.fx,y:p.fy},q=p===selected&&p.team===0&&passLock&&active(passLock)?passLock:chooseMate(p,aim,lob);if(!q)return;
 const d=dist(p,q),arrival=clamp(d/380,.15,.85),miss=Math.max(0,84-(p.pas??p.rating??80))*.9*d/300,lead={x:clamp(q.x+q.vx*arrival*.62+(lob?dir(p.team)*65:0)+(rnd()-.5)*miss,14,L-14),y:clamp(q.y+q.vy*arrival*.62+(rnd()-.5)*miss,14,B-14)};
 const isThrow=restart?.ready&&restart.label==='LATERAL';
 // Throw-in: play the swing first (THROW_WIND), then release.
 if(isThrow&&!p.throwGo){if(!(p.throwWind>0)){p.throwWind=THROW_WIND;p.throwLob=lob}return}p.throwGo=false;release(p,unit(lead.x-p.x,lead.y-p.y),isThrow?clamp(d*.85+110,170,330):clamp(d*1.15+150,260,570),lob?115:isThrow?60:0,lob?'lob':isThrow?'throw':'pass');stats[p.team].passes++;log('pass',p.team,q.name);
 if(p.team===0){selected=q;passTarget=q;selectionLock=1.6;oneTwo={from:p,until:sim+ONE_TWO.window,req:false};p.burst={x:clamp(p.x+dir(p.team)*ONE_TWO.run,40,L-40),y:clamp(p.y+(MID-p.y)*.18,30,B-30),t:ONE_TWO.burst};const a=input();passAim=a.active?{x:a.x,y:a.y}:null;status()}}
// Placement: W/S (arrows) pick a corner near the post; without aim the shot goes
// to the side away from the keeper. Harder shots spread more and can go wide.
// The CPU places its shots less precisely than the player.
function shotTargetY(p,power,aim){if(so&&restart?.label==='PÊNALTI'||so&&!so.live){const side=p.team===0?(aim.active&&Math.abs(aim.y)>.15?Math.sign(aim.y):0):(rnd()<.5?-1:1),place=side?27:0;return MID+side*place+(rnd()-.5)*(p.team===0?12:16)*ratingSpread(p)}const keeper=players.find(q=>q.gk&&q.team!==p.team&&active(q)),human=p.team===0;
 // Unaimed shots from a tight angle are placed less well (aim to beat the far post).
 const side=aim.active&&Math.abs(aim.y)>.15?Math.sign(aim.y):(keeper&&keeper.y<MID?1:-1),tight=clamp((Math.abs(p.y-MID)-110)/120,0,1),place=aim.active?SHOOTING.corner:SHOOTING.awaySide*(1-tight*.6);
 const spread=(human?SHOOTING.spread:SHOOTING.cpuSpread)*(.55+power)*ratingSpread(p);return MID+side*place*(human?1:.8)+(rnd()-.5)*spread}
// Keeper distribution: C rolls it short (pass), Z / Space punts it long.
function punt(p){const a=p.team===0&&p===selected?input():{active:false},n=a.active&&a.x*dir(p.team)>0?unit(a.x,a.y*.6):unit(dir(p.team),(MID-p.y)/400);release(p,n,430,118,'lob');stats[p.team].passes++}
// Knock-on: push the ball ahead and race for it (others can nip in).
function knockOn(p){const n=unit(p.fx,p.fy);ball.owner=null;ball.x=p.x+n.x*14;ball.y=p.y+n.y*14;ball.vx=n.x*KNOCK.speed+p.vx*.5;ball.vy=n.y*KNOCK.speed+p.vy*.5;ball.vz=0;ball.z=0;ball.last=p.team;ball.toucher=players.indexOf(p);ball.safe=.05;ball.passKind='touch';ball.passFrom=null;p.lock=KNOCK.lock;sfx('touch',.4);lastShift=0}
function shot(power=charge,p=selected){if(state!=='play'||freeze>0)return;if(p.gk&&owner()===p&&!so){charging=false;charge=0;punt(p);return}if(owner()!==p){charging=false;charge=0;header(p);return}
 let n={x:p.fx,y:p.fy};const d=Math.abs(gx(p.team)-p.x),aim=p.team===0?input():n;
 if(d<420&&n.x*dir(p.team)>.05){const target=unit(gx(p.team)-p.x,shotTargetY(p,power,aim)-p.y);n=unit(mix(n.x,target.x,.9),mix(n.y,target.y,.9))}
 else if(!aim.active)n=unit(gx(p.team)-p.x,MID-p.y);
 stats[p.team].shots++;log('shot',p.team);release(p,n,(470+power*245)*ratingPower(p)*(.93+.07*(p.energy??1)),power<.32?5:36+(power-.32)*105);passTarget=null}
function header(p){if(ball.owner==null&&dist(p,ball)<40&&ball.z>12&&ball.z<62){const n=unit(gx(p.team)-p.x,MID-p.y);ball.vx=n.x*510;ball.vy=n.y*510;ball.vz=-65;ball.last=p.team;ball.toucher=players.indexOf(p);ball.safe=.17;ball.passFrom=null;ball.passKind='header';ball.flightId=(ball.flightId||0)+1;ball.keeperAttempts={};const dive=ball.z<26;p.head=HEAD_TIME;p.headDive=dive;p.fx=n.x;p.fy=n.y;p.animDir=direction(p);if(dive){p.vx=n.x*150;p.vy=n.y*150}p.lock=dive?.6:.4;stats[p.team].shots++;notify('CABEÇADA',.6);sfx('header',.8)||tone(180,.05)}else tackle(p)}
function switchPlayer(){if(state!=='play'||freeze>0)return;if(owner()?.team===0){selected=owner();return}const list=players.filter(p=>p.team===0&&active(p)&&!p.gk).sort((a,b)=>dist(a,ball)-dist(b,ball));selected=list[0]===selected&&dist(selected,ball)<60?list[1]||list[0]:list[0];passTarget=null;selectionLock=1.2;status()}
function tackle(p){if(p.slide>0||p.lunge>0||p.lock>0||p.fallen>0||p.gk)return;p.slide=.42;p.slideHit=false;p.lock=.8;p.vx=p.fx*285;p.vy=p.fy*285;slideSound()}
function standingTackle(p=selected){if(state!=='play'||freeze>0||restart||p.gk||!active(p)||p.slide>0||p.lunge>0||p.defenseCd>0||p.fallen>0||p.lock>.15)return;
 const o=owner(),near=o&&o.team!==p.team&&dist(p,ball)<48,n=near?unit(ball.x-p.x,ball.y-p.y):{x:p.fx,y:p.fy};
 p.fx=n.x;p.fy=n.y;p.animDir=direction(p);p.lunge=DEFENSE.lungeTime;p.lungeHit=false;p.defenseCd=DEFENSE.lungeCooldown;p.vx=n.x*200;p.vy=n.y*200;stats[p.team].tackleAttempts++;sfx('touch',.5)||tone(95,.045,'triangle',.02)}
function canReachBall(p,victim,reach){const d=dist(p,ball);if(victim.gk||ball.z>9||d>reach)return false;const n=unit(ball.x-p.x,ball.y-p.y);if(d>1&&n.x*p.fx+n.y*p.fy<.25)return false;
 // The opponent's body can shield the ball: a poke cannot pass through a back.
 const ox=victim.x-p.x,oy=victim.y-p.y,along=ox*n.x+oy*n.y,side=Math.abs(ox*n.y-oy*n.x);
 // Shielding: a carrier moving slowly keeps the ball on the far foot (wider body block).
 const slow=Math.hypot(victim.vx,victim.vy)<55;return !(along>4&&along<d-3&&side<(slow?14:9.5))}
const keeperStat=(p,k)=>{const boost=p.team===0&&matchCfg?.mods?.keeper,v=(p.team===0?OWN_KEEPER:DEFENSE)[k]*(boost?(k==='keeperReaction'?.8:/Reach|Span|Speed/.test(k)?1.15:1):1),r=p.rating??80;return k==='keeperReaction'?v*clamp(1+(80-r)*.025,.6,1.5):k==='keeperDiveReach'?v*clamp(1+(r-80)*.01,.85,1.15):v};
function keeperRates(speed,lateral=0){const power=clamp((speed-400)/300,0,1),reach=clamp(lateral/22,0,1),miss=clamp(DEFENSE.keeperMissBase+power*.10+reach*.07,.18,.35),rebound=clamp(DEFENSE.keeperReboundBase+power*.10,.65,.85);return{miss,rebound:(1-miss)*rebound,hold:(1-miss)*(1-rebound)}}
function keeperOutcome(speed,lateral=0,roll=rnd()){const rates=keeperRates(speed,lateral);return roll<rates.miss?'miss':roll<rates.miss+rates.rebound?'rebound':'hold'}
function keeperContact(q,speed,roll){const incoming=ball.last!==q.team&&['shot','header'].includes(ball.passKind)&&speed>140&&ball.vx*dir(q.team)<0;
 ball.keeperAttempts??={};const previous=ball.keeperAttempts[q.team];if(incoming&&previous?.flight===(ball.flightId||0))return false;
 const outcome=incoming?keeperOutcome(speed,Math.abs(ball.y-q.y),roll):'hold';
 if(incoming)ball.keeperAttempts[q.team]={flight:ball.flightId||0,outcome};if(q.dive<=0){q.dive=DEFENSE.diveTime;q.diveLeft=screenLeft(0,ball.y-q.y);q.diveHigh=ball.z>16&&Math.abs(ball.y-q.y)<12}
 if(outcome==='miss'){q.lock=.22;stats[q.team].keeperErrors++;log('keeper-error',q.team);notify('O GOLEIRO FALHOU!',.8);return false}
 stats[q.team].saves++;log('save',q.team,outcome);
 if(outcome==='rebound'){const power=clamp((speed-400)/300,0,1),away=dir(q.team);ball.owner=null;ball.vx=away*(100+power*95+rnd()*30);ball.vy=clamp((ball.y-q.y)*3+(rnd()-.5)*100,-105,105);ball.vz=20+power*22;ball.safe=.10;ball.last=q.team;ball.passKind='rebound';ball.passFrom=null;offside=null;passTarget=null;q.lock=.5;stats[q.team].rebounds++;log('rebound',q.team);notify('REBOTE!',.8)}
 else{receive(q);q.think=1;notify('DEFESA!',.7)}return true}
function ai(dt){const heat=matchCfg?.mods?.heat?1.4:1;for(const p of players)if(!p.gk&&active(p))p.energy=Math.max(.2,(p.energy??1)-dt*Math.hypot(p.vx,p.vy)*.000024*heat);
 const tac=matchCfg?.tactics||{},hi=tac.press==='high',lo=tac.press==='low',wid=tac.width==='wide'?1.65:tac.width==='narrow'?1.05:SPREAD.attackWidth,swid=tac.width==='wide'?1.8:tac.width==='narrow'?1.1:SPREAD.strikerWidth;const o=owner(),chasers=[nearest(0),nearest(1)],press=matchCfg?.press??0,second=press>.5&&o&&o.team===0&&!o.gk?players.filter(q=>q.team===1&&!q.gk&&active(q)).sort((a,b)=>dist(a,o)-dist(b,o))[1]:null;const own=owner(),second0=hi&&own&&own.team===1&&!own.gk?players.filter(q=>q.team===0&&!q.gk&&active(q)&&q!==selected&&q!==nearest(0)).sort((a,b)=>dist(a,own)-dist(b,own))[0]:null;
 for(const p of players){for(const k of ['lock','kick','slide','lunge','defenseCd','dive','fallen','think','firstTouch','head'])p[k]=Math.max(0,p[k]-dt);if(p.head>0&&p.headDive){const f=Math.exp(-dt*5);p.vx*=f;p.vy*=f}
 if(p.burst){p.burst.t-=dt;if(p.burst.t<=0||owner()===p)p.burst=null}
 if(!active(p)||p===selected||p.slide>0||p.lunge>0||p.fallen>0||p.head>0&&p.headDive)continue;
 if(p.burst&&p.team===0&&!o){move(p,p.burst.x,p.burst.y,ONE_TWO.run,dt);continue}if(so&&!p.gk){p.vx*=.8;p.vy*=.8;continue}
 // AI heads a loose high ball when it arrives at head height.
 if(!o&&!p.gk&&p.head===0&&p.lock===0&&ball.owner==null&&ball.z>14&&ball.z<55&&dist(p,ball)<28&&rnd()<dt*8){header(p);continue}const d=dir(p.team),def=defX(p.team);
 if(p.gk&&so&&so.live&&p.team!==soTeam()&&so.guess!=null){const d0=dir(p.team),gd=so.guess;if(gd&&p.dive===0&&so.t>.05){p.dive=DEFENSE.diveTime;p.diveHigh=false;p.diveLeft=screenLeft(0,gd)}// The guess is committed: a sharp dive toward that post, no easing.
 if(gd&&so.t>.03&&Math.abs(p.y-(MID+gd*40))>3){p.vx=0;p.vy=Math.sign(MID+gd*40-p.y)*260}else{p.vx=p.vy=0}continue}
 if(p.gk){if(so&&o===p)continue;if(o===p){move(p,def+d*50,MID,65,dt);if(p.think===0){pass(p);if(owner()===p)release(p,unit(d,.15),380,90,'lob')}continue}
 const span=keeperStat(p,'keeperSpan');let tx=def+d*22,ty=clamp(MID+(ball.y-MID)*keeperStat(p,'keeperAngle'),MID-span,MID+span);
 const shotIn=!o&&ball.vx*d<-80&&ball.last!==p.team&&['shot','header'].includes(ball.passKind);if(shotIn&&p.reactFlight!==ball.flightId){p.reactFlight=ball.flightId;p.reactT=keeperStat(p,'keeperReaction')}if(p.reactT>0)p.reactT=Math.max(0,p.reactT-dt);
 // Reaction time: the keeper holds his spot for a moment after the strike.
 if(shotIn&&p.reactT>0){tx=p.x;ty=p.y}else if(!o&&ball.vx*d<-80){const t=(tx-ball.x)/ball.vx;if(t>0&&t<1.1){ty=clamp(ball.y+ball.vy*t,MID-GOAL-12,MID+GOAL+12);if(t<.26&&ball.z<GOAL_H+10&&Math.abs(ty-p.y)>14&&p.dive===0&&p.lock===0){p.dive=DEFENSE.diveTime;p.diveHigh=Math.abs(ty-p.y)<22&&ball.z>16;p.diveLeft=screenLeft(0,ty-p.y)}}}
 else if(o&&o.team!==p.team&&!o.gk&&Math.abs(o.x-def)<175&&Math.abs(o.y-MID)<120&&!players.some(q=>q.team===p.team&&!q.gk&&active(q)&&(q.x-o.x)*d<0&&Math.abs(q.x-def)<Math.abs(o.x-def)&&dist(q,o)<70)){// One-on-one: close the angle and go for the ball.
 tx=o.x-d*8;ty=o.y;if(dist(p,o)<20&&p.lock===0&&ball.z<6){if(rnd()<.55+((p.rating??80)-(o.rating??80))*.01){receive(p);p.dive=.3;notify('SAIU BEM!',.6);continue}p.lock=.6}move(p,tx,ty,keeperStat(p,'keeperDiveSpeed')*1.05,dt);continue}
 else if(!o&&Math.abs(ball.x-def)<135&&Math.abs(ball.y-MID)<140){tx=clamp(ball.x,Math.min(def+d*15,def+d*100),Math.max(def+d*15,def+d*100));ty=ball.y}
 move(p,tx,ty,p.dive>0?keeperStat(p,'keeperDiveSpeed'):120,dt);continue}
 if(o===p){const threat=nearest(1-p.team,p),danger=dist(p,threat),goalDistance=Math.abs(gx(p.team)-p.x),q=chooseMate(p,{x:d,y:(MID-p.y)/300}),clear=q?laneClear(p,q):0;
 move(p,p.x+d*150,p.y+(MID-p.y)*.3,143,dt);
 if(p.think===0){if(inCrossZone(p)&&rnd()<.55){cross(p);p.think=.7}else if(goalDistance<265&&Math.abs(p.y-MID)<170){shot(.32+rnd()*.45,p);p.think=.6}
 else if(q&&(danger<65||clear>45&&rnd()<dt*2.8||dist(p,q)<120&&q.role==='FWD')){pass(p,danger<35&&clear<35);p.think=.5+rnd()*.45}}continue}
 let tx=p.hx,ty=p.hy,speed=131;
 if(!o){if(p===chasers[p.team]||p===passTarget){tx=ball.x+ball.vx*.14;ty=ball.y+ball.vy*.14;speed=178}else{tx+=clamp(ball.x-L/2,-360,360)*.36;ty+=clamp(ball.y-MID,-280,280)*.22}}
 else if(o.team!==p.team){if(p===chasers[p.team]&&!(p.team===0&&lo&&(o.x-L/2)*dir(p.team)>0)){const pr=p.team===1?press:0;tx=o.x+o.vx*.12;ty=o.y+o.vy*.12;speed=171*(1+pr*.12);if(!o.gk&&dist(p,ball)<43&&p.lock===0&&p.defenseCd===0&&rnd()<dt*(1.8+pr*2.4))standingTackle(p)}
 else if(p===second||p===second0){// Draft pressing: a second CPU man closes the carrier from the goal side.
 tx=o.x+dir(o.team)*42;ty=o.y+(MID-o.y)*.2;speed=160*(1+press*.1)}else{tx+=clamp(ball.x-L/2,-380,380)*.38;ty+=clamp(ball.y-MID,-280,280)*.30;if(p.team===0)tx+=d*(hi?55:lo?-60:0)}}
 else if(p.team===0){// Brazil in possession: wider lines, full-backs and wingers on the flanks, strikers ahead.
  tx+=d*85+clamp(ball.x-L/2,-380,380)*.45;ty=MID+(p.hy-MID)*wid+clamp(ball.y-MID,-260,260)*.12;if(p.role==='FWD'&&inCrossZone(o)){tx=gx(p.team)-d*(62+p.fwd*28);ty=MID+[-30,28,0][p.fwd%3]}else if(p.role==='FWD'){tx=clamp(o.x+d*(150+p.fwd*70),125,L-125);ty=MID+(p.hy-MID)*swid+(o.y-MID)*.15}
  if(dist(p,o)<80){ty=clamp(p.y+(p.y<o.y?-80:80),40,B-40)}}
 else{tx+=d*55+clamp(ball.x-L/2,-360,360)*.38;ty+=clamp(ball.y-MID,-260,260)*.16;if(p.role==='FWD'&&inCrossZone(o)){tx=gx(p.team)-d*(62+p.fwd*28);ty=MID+[-30,28,0][p.fwd%3]}else if(p.role==='FWD'){tx=clamp(o.x+d*(140+p.fwd*65),125,L-125);ty=p.hy+(o.y-MID)*.2}
 if(dist(p,o)<65){ty=clamp(p.y+(p.y<o.y?-65:65),40,B-40)}}
 // Brazil keeps its shape: off-ball targets push away from team-mates that are too close.
 if(p.team===0&&speed<170)for(const q of players)if(q!==p&&q.team===0&&!q.gk&&active(q)){const dx=tx-q.x,dy=ty-q.y,dd=Math.hypot(dx,dy);if(dd<SPREAD.gap&&dd>0){tx+=dx/dd*(SPREAD.gap-dd)*.8;ty+=dy/dd*(SPREAD.gap-dd)*.8}}
 move(p,clamp(tx,35,L-35),clamp(ty,25,B-25),speed,dt)}
 if(referee.cardT<0){move(referee,clamp(ball.x-dir(owner()?.team??0)*80,110,L-110),clamp(ball.y+100,70,B-65),139,dt);referee.x+=referee.vx*dt;referee.y+=referee.vy*dt;advanceAnimation(referee,dt/TUNING.pace)}linesUpdate(dt);}
// Advantage: a foul without a card where the fouled side keeps the ball nearby
// plays on; if they lose it within 2 s the referee brings it back.
function advantageCheck(p,victim){const t=victim.team,mates=players.filter(q=>q.team===t&&q!==victim&&!q.gk&&active(q)&&!q.fallen);if(!mates.length)return false;const near=mates.reduce((a,b)=>dist(a,ball)<dist(b,ball)?a:b),dn=dist(near,ball);if(dn>70)return false;
 const opp=players.filter(q=>q.team!==t&&q!==p&&active(q)).reduce((m,q)=>Math.min(m,dist(q,ball)),1e9);if(opp<dn+10)return false;
 if(ball.owner===players.indexOf(victim)){ball.owner=null;ball.vx=victim.vx*.7+dir(t)*35;ball.vy=victim.vy*.7}referee.cardT=-1;referee.cardFor=null;advantage={team:t,pos:{x:victim.x,y:victim.y},t:0};notify('VANTAGEM',1.4);log('advantage',t);return true}
function foul(p,victim){if(freeze>0||restart)return;stats[p.team].fouls++;victim.fallen=.65;if(!so&&!victim.injured&&rnd()<.06){victim.injured=true;victim.energy=Math.max(.2,(victim.energy??1)-.3);pendingNote='LESIONADO · '+victim.name;log('injury',victim.team,victim.name)}p.slide=0;p.vx=p.vy=0;const fromBehind=p.fx*victim.fx+p.fy*victim.fy>.3,danger=fromBehind||p.cards>0;
 if(danger){p.cards++;if(p.cards>=2)p.sentOff=true}
 // Every foul: the referee walks up to the offender; the card gesture only when booked.
 const r=referee;r.cardT=0;r.cardWalk=true;r.cardWalkT=0;r.cardShow=danger;r.cardRed=p.sentOff;r.cardFor=players.indexOf(p);if(dist(r,p)>CARD.maxGap){const n=unit(r.x-p.x,r.y-p.y);r.x=p.x+n.x*CARD.maxGap;r.y=p.y+n.y*CARD.maxGap;r.prevX=r.x;r.prevY=r.y}
 const penalty=Math.abs(victim.x-defX(p.team))<165&&Math.abs(victim.y-MID)<202;
 if(!penalty&&!danger&&!so&&advantageCheck(p,victim))return;
 stoppage(penalty?'PÊNALTI':'FALTA',victim.team,penalty?{x:gx(victim.team)-dir(victim.team)*110,y:MID}:{x:victim.x,y:victim.y},danger?cardTotal()+.25:1.4);
 notify((penalty?'PÊNALTI':danger?p.sentOff?'CARTÃO VERMELHO':'CARTÃO AMARELO':'FALTA')+' · '+p.name,2.2);log(penalty?'penalty':'foul',p.team,p.name)}
function physics(dt){const prev={x:ball.x,y:ball.y,z:ball.z};
 for(const p of players)if(active(p)){p.x=clamp(p.x+p.vx*dt,3,L-3);p.y=clamp(p.y+p.vy*dt,3,B-3);advanceAnimation(p,dt/TUNING.pace)}
 const o=owner();if(o){stats[o.team].possession+=dt;for(const q of players)if(q.team!==o.team&&active(q)&&!q.gk){const body=dist(q,o),standing=q.lunge>0&&!q.lungeHit,sliding=q.slide>0&&!q.slideHit;
 // A recent first-touch lock must not turn a ball-first slide into a foul.
 const clean=(standing||sliding)&&(sliding||o.lock<=.12)&&canReachBall(q,o,(standing?DEFENSE.standingReach:DEFENSE.slideReach)*desReach(q));
 if(clean){o.lock=.18;q.lungeHit=true;q.slideHit=true;q.lunge=0;receive(q);q.vx*=.55;q.vy*=.55;stats[q.team].tackles++;log('tackle',q.team,standing?'standing':'slide');if(standing)notify('DESARME LIMPO',.65);break}
 if(sliding&&body<18){q.slideHit=true;foul(q,o);return}}}
 // Body collisions remain separate from ball possession and are resolved symmetrically.
 for(let i=0;i<players.length;i++)if(active(players[i]))for(let j=i+1;j<players.length;j++)if(active(players[j])){const p=players[i],q=players[j],d=dist(p,q);if(d<16&&p.slide===0&&q.slide===0){const n=d>.001?unit(p.x-q.x,p.y-q.y):{x:1,y:0},a=(16-d)*.42;p.x=clamp(p.x+n.x*a,3,L-3);p.y=clamp(p.y+n.y*a,3,B-3);q.x=clamp(q.x-n.x*a,3,L-3);q.y=clamp(q.y-n.y*a,3,B-3)}}
 ball.safe=Math.max(0,ball.safe-dt);const p=owner();
 if(p){const speed=Math.hypot(p.vx,p.vy),step=2+Math.sin(p.run*2)*1.8,sprint=(p===selected&&(keys.ShiftLeft||keys.ShiftRight))?6:0,foot={x:p.x+p.fx*(11+step+sprint),y:p.y+p.fy*(11+step+sprint)};
 // Smooth, damped control rather than teleporting the ball onto the foot.
 const f=1-Math.exp(-dt*(p.firstTouch>0?17:26));ball.x=mix(ball.x,foot.x,f);ball.y=mix(ball.y,foot.y,f);ball.vx=p.vx;ball.vy=p.vy;ball.z=0;ball.vz=0;ball.spin+=speed*dt*.08;
 if(dist(p,ball)>45){ball.owner=null;ball.safe=.14}}
 else{if(ball.curlT>0){const sp=Math.hypot(ball.vx,ball.vy);if(sp>60){const k=ball.curl*dt/sp;const vx=ball.vx;ball.vx-=ball.vy*k;ball.vy+=vx*k}ball.curlT-=dt}
 ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;ball.z+=ball.vz*dt;ball.vz-=235*dt;
 if(ball.z<0){ball.z=0;if(Math.abs(ball.vz)>24){ball.vz=-ball.vz*.31;sfx('bounce',.3)||tone(90,.035,'sine',.018)}else ball.vz=0}
 const speed=Math.hypot(ball.vx,ball.vy),drag=Math.exp(-(ball.z<2?(matchCfg?.mods?.rain?.6:.85):.075)*dt);ball.vx*=drag;ball.vy*=drag;ball.spin+=speed*dt*.065;if(ball.z===0&&speed<8)ball.vx=ball.vy=0;
 if(ball.safe<=0){const list=players.filter(active).sort((a,b)=>dist(a,ball)-dist(b,ball));for(const q of list){if(q.lock>0)continue;const d=dist(q,ball);
 if(q.gk&&Math.abs(q.x-defX(q.team))<110&&d<(q.dive>0?keeperStat(q,'keeperDiveReach'):16)&&ball.z<45){if(keeperContact(q,speed))break;continue}
 if(!q.gk&&d<17&&ball.z<13&&speed<750){receive(q);break}
 if(!q.gk&&d<22&&ball.z>=13&&ball.z<46&&q.team===1&&q.think===0&&Math.abs(gx(q.team)-q.x)<300){header(q);break}}}}
 if(freeze>0)return;checkBoundary(prev)}
function checkBoundary(prev){if(ball.x>=0&&ball.x<=L&&ball.y>=0&&ball.y<=B)return;
 const crossings=[];if(ball.x<0||ball.x>L){const line=ball.x<0?0:L,t=clamp((line-prev.x)/(ball.x-prev.x||1),0,1);crossings.push({type:'end',t,right:line===L,x:line,y:mix(prev.y,ball.y,t),z:mix(prev.z,ball.z,t)})}
 if(ball.y<0||ball.y>B){const line=ball.y<0?0:B,t=clamp((line-prev.y)/(ball.y-prev.y||1),0,1);crossings.push({type:'side',t,x:mix(prev.x,ball.x,t),y:line,z:mix(prev.z,ball.z,t)})}
 const c=crossings.sort((a,b)=>a.t-b.t)[0];if(c.type==='end'&&Math.abs(c.y-MID)<GOAL+3){
 if(Math.abs(Math.abs(c.y-MID)-GOAL)<3.2&&c.z<GOAL_H+3){ball.x=c.right?L-3:3;ball.vx*=-.58;ball.vy+=(c.y<MID?-1:1)*55;ball.owner=null;ball.safe=.12;ball.last=owner()?.team??ball.last;notify('NA TRAVE!',.8);log('post',ball.last);sfx('post',.9)||tone(360,.13,'triangle',.075);return}
 if(Math.abs(c.z-GOAL_H)<3&&Math.abs(c.y-MID)<GOAL){ball.x=c.right?L-3:3;ball.vx*=-.5;ball.vz*=-.5;ball.owner=null;ball.safe=.15;notify('NO TRAVESSÃO!',.8);sfx('post',.9)||tone(360,.13,'triangle',.075);return}
 if(Math.abs(c.y-MID)<GOAL&&c.z<GOAL_H){const team=c.right?(attack>0?0:1):(attack>0?1:0);goal(team,c);return}}
 out(c)}
function stoppage(label,team,pos,delay=.9){advantage=null;restart={label,team,pos:{x:clamp(pos.x,8,L-8),y:clamp(pos.y,8,B-8)},ready:false};freeze=delay;ball.owner=null;ball.vx=ball.vy=ball.vz=0;ball.z=0;offside=null;passTarget=null;charging=false;charge=0;whistle();notify(label,delay+.7)}
function out(c){if(so){ball.vx=ball.vy=ball.vz=0;soResolve('miss');return}if(c.type==='side'){stoppage('LATERAL',1-ball.last,c);log('throw-in',1-ball.last);return}
 const defending=c.right?(attack>0?1:0):(attack>0?0:1),corner=ball.last===defending,team=corner?1-defending:defending;
 const pos=corner?{x:c.right?L-9:9,y:c.y<MID?9:B-9}:{x:c.right?L-50:50,y:MID};stoppage(corner?'ESCANTEIO':'TIRO DE META',team,pos);if(corner)stats[team].corners++;log(corner?'corner':'goal-kick',team)}
// Champion party (CHAMPS.SPR is not in the demo): the team celebrates on the
// pitch with the original acrobatics, under falling confetti (1696-1700) and
// balloons (1685-1695), with the crowd roaring and the stands jumping.
let champion=null;const CHAMP_TIME=7,CHAMP_SEQS=[TRICKS.flip,TRICKS.cartwheel,TRICKS.dance,ARMS_UP,range(1570,1578),range(470,475)];
function startChampion(done){champion={t:0,done,confetti:Array.from({length:46},()=>({x:Math.random()*W,y:-Math.random()*H,vy:40+Math.random()*60,f:Math.floor(Math.random()*5),ph:Math.random()*6})),balloons:Array.from({length:12},()=>({x:Math.random()*W,y:H+Math.random()*200,vy:30+Math.random()*30,id:[1685,1687,1689,1691,1693][Math.floor(Math.random()*5)]}))};
 replay=null;restart=null;freeze=0;cheer();players.forEach((p,i)=>{p.trick=null;p.vx=p.vy=0;p.champOff=Math.random()*3})}
function championFrame(p){const sp=Math.hypot(p.vx,p.vy)*TUNING.pace;if(sp>9)return cycleFrame(runSets[stride(sp)][p.animDir??direction(p)],p.run);const seq=CHAMP_SEQS[p.i%CHAMP_SEQS.length];return seq[Math.floor((champion.t+p.champOff)*TRICK_FPS)%seq.length]}
function championUpdate(dt){const c=champion;c.t+=dt;const pd=dt*TUNING.pace;let k=0;for(const p of players){if(p.team!==0||p.gk||!active(p))continue;const a=k++*(Math.PI*2/10),tx=L/2+Math.cos(a)*70,ty=MID+Math.sin(a)*50;if(Math.hypot(p.x-tx,p.y-ty)>10)move(p,tx,ty,170,pd);else{p.vx*=.8;p.vy*=.8;p.fx=Math.cos(a+1.6);p.fy=Math.sin(a+1.6)}stepPlayer(p,dt)}
 for(const q of c.confetti){q.y+=q.vy*dt;q.x+=Math.sin(c.t*2+q.ph)*12*dt;if(q.y>H+20){q.y=-20;q.x=Math.random()*W}}for(const b of c.balloons){b.y-=b.vy*dt;b.x+=Math.sin(c.t+b.vy)*8*dt;if(b.y<-60){b.y=H+40;b.x=Math.random()*W}}
 if(c.t>=CHAMP_TIME){const done=c.done;champion=null;done?.()}}
function drawChampion(){const c=champion;if(!c)return;for(const b of c.balloons)sprite(b.id+(Math.floor(c.t*4)%2),b.x,b.y,0,2);for(const q of c.confetti)sprite(1696+(q.f+Math.floor(c.t*6))%5,q.x,q.y,0,2);
 const pulse=1+Math.sin(c.t*6)*.05,size=Math.round(46*pulse),y=62;ctx.save();ctx.fillStyle='#06180fa8';ctx.fillRect(0,y-12,W,104);ctx.font='bold '+size+'px monospace';ctx.textAlign='center';ctx.textBaseline='top';
 ctx.fillStyle='#0b2a16';ctx.fillText('CAMPEÃO!',W/2+4,y+4);ctx.fillStyle=Math.floor(c.t*6)%2?'#f6de3c':'#ffffff';ctx.fillText('CAMPEÃO!',W/2,y);ctx.font='bold 20px monospace';ctx.fillStyle='#3fbf5a';ctx.fillText(teamMeta[0].name+' · COPA DRAFT 94',W/2,y+58);ctx.restore()}
function stepPlayer(p,dt){const pd=dt*TUNING.pace;p.x=clamp(p.x+p.vx*pd,3,L-3);p.y=clamp(p.y+p.vy*pd,3,B-3);advanceAnimation(p,dt)}
function celebrateUpdate(dt){const s=players[replay.scorer];if(!s)return;const pd=dt*TUNING.pace,human=s.team===0;
 for(const p of players){if(p.trick){p.trickT+=dt;p.vx*=.9;p.vy*=.9;if(p.trickT>=TRICKS[p.trick].length/TRICK_FPS)p.trick=null}}
 if(!s.trick){if(human){const n=input();if(n.active){s.vx=mix(s.vx,n.x*175,1-Math.exp(-dt*12));s.vy=mix(s.vy,n.y*175,1-Math.exp(-dt*12));s.fx=n.x;s.fy=n.y}else{s.vx*=.85;s.vy*=.85}}
  else{const t=CELEB_TIME-replay.time,flagY=s.y<MID?40:B-40;if(t<1.6)move(s,gx(1-s.team)===0?140:L-140,flagY,170,pd);else{s.vx*=.85;s.vy*=.85;if(!s.cpuTrick&&t>1.7){s.cpuTrick=true;s.trick=rnd()<.5?'flip':'cartwheel';s.trickT=0}}}}
 stepPlayer(s,dt);let k=0;
 for(const p of players){if(p===s||p.team!==s.team||p.gk||!active(p))continue;const a=k++*.9,tx=s.x+Math.cos(a)*38,ty=s.y+Math.sin(a)*28;if(Math.hypot(p.x-tx,p.y-ty)>14&&!p.trick)move(p,tx,ty,165,pd);else{p.vx*=.8;p.vy*=.8}stepPlayer(p,dt)}}
function celebrateKey(code){const s=players[replay?.scorer];if(!s||s.team!==0||s.trick)return false;const t=code==='Space'?'flip':code==='KeyC'?'cartwheel':code==='KeyZ'?'dance':null;if(!t)return false;s.trick=t;s.trickT=0;return true}
function goal(team,c){if(so){if(so.live){ball.x=c.x+(c.right?12:-12);ball.vx=ball.vy=ball.vz=0;soResolve('goal')}return}score[team]++;ball.owner=null;ball.x=c.x+(c.right?12:-12);ball.y=c.y;ball.z=c.z;ball.vx=ball.vy=ball.vz=0;freeze=CELEB_TIME;restart={label:'GOL',team:1-team,kickoff:true};const t=players[ball.toucher],scorer=t&&t.team===team&&!t.gk?ball.toucher:players.indexOf(nearest(team));replay={team,time:CELEB_TIME,scorer,toucher:ball.toucher??scorer};for(const p of players){p.trick=null;p.trickT=0;p.cpuTrick=false}if(team===0){selected=players[scorer]}goalShake=.4;charging=false;charge=0;passTarget=null;offside=null;cheer();noticeTime=0;whistle();log('goal',team);debug()}
function prepareRestart(){const r=restart;if(!r)return;if(r.kickoff){if(period===3){finish();return}kickoff(r.team,false);whistle();return}
 let p=r.taker!=null?players[r.taker]:r.label==='TIRO DE META'?players.find(q=>q.team===r.team&&q.gk):nearest(r.team,r.pos);p.x=r.pos.x;p.y=r.pos.y;p.vx=p.vy=0;const n=unit(L/2-p.x,MID-p.y);p.fx=n.x;p.fy=n.y;
 if(r.label==='PÊNALTI'){p.fx=dir(r.team);p.fy=0;let k=0;for(const q of players)if(q!==p&&!q.gk&&active(q)){if(so){const a=k++*(Math.PI*2/19);q.x=L/2+Math.cos(a)*70;q.y=MID+Math.sin(a)*55;q.vx=q.vy=0}else{q.x=gx(r.team)-dir(r.team)*(185+q.i*3);q.y=clamp(q.hy,150,B-150)}}for(const g of players)if(g.gk&&g.team!==r.team){g.x=defX(g.team)+dir(g.team)*6;g.y=MID;g.vx=g.vy=0;g.dive=0;g.reactT=0}}
 else if(['FALTA','IMPEDIMENTO'].includes(r.label)){const defenders=players.filter(q=>q.team!==r.team&&!q.gk&&active(q)).sort((a,b)=>dist(a,p)-dist(b,p)).slice(0,3),f=unit(gx(r.team)-p.x,MID-p.y);defenders.forEach((q,i)=>{q.x=clamp(p.x+f.x*92-f.y*(i-1)*20,8,L-8);q.y=clamp(p.y+f.y*92+f.x*(i-1)*20,8,B-8)})}
 for(const q of players)if(q!==p&&active(q)&&!q.gk&&dist(q,p)<70){q.x=clamp(q.x+n.x*90,8,L-8);q.y=clamp(q.y+(q.y<p.y?-1:1)*80,8,B-8)}
 placePossession(p);restart=r;r.ready=true;restartAge=0;p.think=.7;if(r.team===0){selected=p;selectionLock=2}status()}
// During restarts the others keep moving (they used to freeze). On throw-ins the two
// nearest team-mates come short to offer; opponents stay 60 units off the taker.
function restartMovement(dt){const tk=owner();if(!tk)return;const pd=dt*TUNING.pace,throwIn=restart?.label==='LATERAL';
 if(throwIn){const inward=tk.y<MID?1:-1,mates=players.filter(q=>q.team===tk.team&&q!==tk&&!q.gk&&active(q)).sort((a,b)=>dist(a,tk)-dist(b,tk)).slice(0,2);
  mates.forEach((q,i)=>{const tx=clamp(tk.x+dir(tk.team)*(i?-40:90),40,L-40),ty=clamp(tk.y+inward*(i?115:70),30,B-30);move(q,tx,ty,150,pd)})}
 for(const q of players){if(q===tk||!active(q))continue;q.x=clamp(q.x+q.vx*pd,3,L-3);q.y=clamp(q.y+q.vy*pd,3,B-3);if(q.team!==tk.team){const dd=dist(q,tk);if(dd<60&&dd>0){q.x=tk.x+(q.x-tk.x)/dd*60;q.y=tk.y+(q.y-tk.y)/dd*60}}advanceAnimation(q,dt)}}
function restartUpdate(dt){const r=restart;restartAge+=dt;const tw=owner();if(tw?.throwWind>0){tw.throwWind=Math.max(0,tw.throwWind-dt);if(tw.throwWind===0){tw.throwGo=true;pass(tw,tw.throwLob)}return}ai(dt);restartMovement(dt);const p=owner();if(p&&p.team===1&&restartAge>.85){if(r.label==='PÊNALTI')shot(.52,p);else pass(p,r.label==='ESCANTEIO');if(restart&&!(p.throwWind>0))release(p,unit(dir(p.team),.1),360,50,'lob')}
 else if(p&&p.team===0){updatePassLock();if(charging)charge=Math.min(1,charge+dt*1.2);const a=input();if(a.active){p.fx=a.x;p.fy=a.y}if(restartAge>8){if(r.label==='PÊNALTI')shot(.55,p);else pass(p,r.label==='ESCANTEIO');notify('COBRANÇA AUTOMÁTICA',.9)}}}
function update(dt){sim+=dt;noticeTime=Math.max(0,noticeTime-dt);goalShake=Math.max(0,goalShake-dt);if(replay)replay.time=Math.max(0,replay.time-dt);
 if(state!=='play'){if(champion)championUpdate(dt);camera();return}cardUpdate(dt);for(const l of lines)if(l.flagT>=0){l.flagT+=dt;if(l.flagT>2.2)l.flagT=-1}selectionLock=Math.max(0,selectionLock-dt);
 if(freeze>0){if(replay&&replay.time>0)celebrateUpdate(dt);freeze=Math.max(0,freeze-dt);if(freeze===0)prepareRestart();camera();return}
 if(restart?.ready){restartUpdate(dt);camera();return}
 if(so){soUpdate(dt);if(!so){camera();return}const pd=dt*TUNING.pace;ai(pd);physics(pd);camera();return}
 time+=dt;if(time>=120&&period===1){period=2;attack=-1;whistle(true);kickoff(1,false);notify('SEGUNDO TEMPO · LADOS INVERTIDOS',2);status();return}if(time>=240&&period<3){finish();return}if(period===3&&time>=300){finish();return}
 const playDt=dt*TUNING.pace;control(dt);updatePassLock();ai(playDt);physics(playDt);if(advantage&&state==='play'&&!restart){advantage.t+=dt;const ow=owner();if(ow&&ow.team!==advantage.team){const a=advantage;stoppage('FALTA',a.team,a.pos,1.2)}else if(advantage.t>2)advantage=null}if(pendingNote&&!advantage&&freeze===0){notify(pendingNote,1.6);pendingNote=null}if(selected.sentOff){selected=nearest(0);status()}
 if(!owner()&&!passTarget&&selectionLock===0&&!input().active){const p=nearest(0);if(p!==selected&&dist(selected,ball)>dist(p,ball)+90){selected=p;selectionLock=.7}}
 if(passTarget&&(owner()||dist(passTarget,ball)>390))passTarget=null;camera();if(Math.floor(sim*4)!==Math.floor((sim-dt)*4)){status();debug();crowdUpdate()}}
// Shoot-out odds lean on the takers' and keepers' ratings (no penalty gameplay yet).
let pens=null;
// Playable shoot-out: 5 kicks each (early finish when out of reach), then sudden
// death. Each side kicks at the goal it attacks; takers go by rating. You aim
// and shoot like a normal shot; on CPU kicks, hold W/S (arrows) to choose your
// keeper's dive. Goals here count only for the shoot-out tally.
let so=null;
function soTakers(t){return players.filter(p=>p.team===t&&!p.gk&&active(p)).sort((a,b)=>(b.rating??80)-(a.rating??80))}
function startShootout(){so={tally:[0,0],marks:[[],[]],k:0,first:rnd()<.5?0:1,live:false,t:0,guess:null,result:null,wait:0};pens=[0,0];period=4;whistle(true);notify('PÊNALTIS',2);for(const p of players){p.vx=p.vy=0}soSetup()}
function soTeam(){return so.k%2===0?so.first:1-so.first}
function soSetup(){const t=soTeam(),list=soTakers(t),taker=list[Math.floor(so.k/2)%list.length],spot={x:gx(t)-dir(t)*110,y:MID};so.live=false;so.t=0;so.guess=null;so.result=null;
 restart={label:'PÊNALTI',team:t,pos:spot,ready:false,taker:players.indexOf(taker)};freeze=1.1;ball.owner=null;ball.vx=ball.vy=ball.vz=0;ball.z=0;offside=null;passTarget=null}
function soDone(){const [a,b]=so.tally,na=so.marks[0].length,nb=so.marks[1].length;if(na<=5&&nb<=5){const leftA=5-na,leftB=5-nb;if(a+leftA<b||b+leftB<a)return true;if(na===5&&nb===5)return a!==b;return false}return na===nb&&a!==b}
function soResolve(result){if(!so||!so.live)return;so.live=false;const t=soTeam(),goalScored=result==='goal';so.marks[t].push(goalScored);if(goalScored)so.tally[t]++;pens=[...so.tally];
 notify(goalScored?'GOL!':result==='save'?'DEFENDEU!':'PRA FORA!',1.2);if(goalScored){cheer();whistle()}so.wait=1.6;so.k++}
function soUpdate(dt){so.t+=dt;if(so.wait>0){so.wait-=dt;if(so.wait<=0){if(soDone()){const r=so.tally;so=null;pens=r;finish();return}soSetup()}return}
 if(!so.live)return;const k=players.find(p=>p.gk&&p.team!==soTeam());
 if(owner()&&owner()===k){soResolve('save');return}
 const sp=Math.hypot(ball.vx,ball.vy),away=ball.vx*dir(soTeam())<0;if(so.t>3.2||so.t>.6&&(sp<30||away)){soResolve(ball.last!==soTeam()||sp<30&&k&&dist(k,ball)<40?'save':'miss');return}}
function shootout(){const avg=t=>ratings[t].slice(1).reduce((a,b)=>a+b,0)/10,gk=t=>ratings[t][0],p=t=>clamp(.74+(avg(t)-gk(1-t))*.006,.55,.9),r=[0,0];
 for(let k=0;k<5;k++)for(const t of [0,1])if(rnd()<p(t))r[t]++;let extra=0;while(r[0]===r[1]&&extra<10){extra++;const a=rnd()<p(0),b=rnd()<p(1);r[0]+=a;r[1]+=b}if(r[0]===r[1])r[rnd()<.5?0:1]++;return r}
function finish(){if(matchCfg?.knockout&&score[0]===score[1]&&period<3){period=3;whistle(true);kickoff(rnd()<.5?0:1,false);notify('PRORROGAÇÃO · GOL DE OURO',2.4);status();return}
 if(matchCfg?.knockout&&score[0]===score[1]&&!pens){if(matchCfg.simShootout)pens=shootout();else{startShootout();return}}
 if(matchCfg){state='finished';keys={};charging=false;charge=0;whistle(true);const won=score[0]>score[1]||!!pens&&pens[0]>pens[1];debug();const result={energy:energyReport(),subs:subsOut.length,score:[...score],pens,won,goldenGoal:period===3&&!pens,stats:stats.map(x=>({...x}))};if(won&&matchCfg.final){startChampion(()=>{try{matchCfg?.onEnd?.(result)}catch(e){console.error(e)}});return}try{matchCfg.onEnd?.({energy:energyReport(),subs:subsOut.length,score:[...score],pens,won,goldenGoal:period===3&&!pens,stats:stats.map(x=>({...x}))})}catch(e){console.error(e)}return}
 state='finished';keys={};charging=false;charge=0;whistle(true);$('eyebrow').textContent='APITO FINAL';$('title').innerHTML=score[0]>score[1]?`Deu ${teamMeta[0].name[0]+teamMeta[0].name.slice(1).toLowerCase()}.<br><em>Joga bonito.</em>`:score[0]<score[1]?`Deu ${teamMeta[1].name[0]+teamMeta[1].name.slice(1).toLowerCase()}.<br><em>Tem revanche.</em>`:'Tudo igual.<br><em>Grande clássico.</em>';
 const s=stats[0],pos=Math.round(s.possession/(stats[0].possession+stats[1].possession||1)*100);$('description').textContent=`${teamMeta[0].name} ${score[0]} × ${score[1]} ${teamMeta[1].name} · ${s.completed}/${s.passes} passes · ${s.shots} chutes · ${pos}% de posse.`;$('play').textContent='JOGAR NOVAMENTE ▶';$('menu').classList.remove('hidden');$('status').textContent='Fim de jogo. A revanche começa com placar e cartões zerados.';debug()}
// Pause menu: continue or leave. In the Draft, leaving abandons the run (second click confirms).
const reportOf=p=>({name:p.name,energy:+(p.energy??1).toFixed(3),cards:p.cards||0,red:!!p.sentOff,injured:!!p.injured});
function energyReport(){return [...players.filter(p=>p.team===0).map(reportOf),...subsOut]}
function substitute(i,j){const p=players.find(q=>q.team===0&&q.i===i),b=bench0[j];if(!subsLeft||!p||p.gk||!b||!active(p))return false;subsOut.push(reportOf(p));bench0.splice(j,1);subsLeft--;
 names[0][i]=p.name=b.name;ratings[0][i]=p.rating=b.rating??80;attrsT[0][i]={vel:b.vel,chu:b.chu,pas:b.pas,des:b.des};Object.assign(p,attrsT[0][i]);p.injured=false;energies[0][i]=p.energy=b.energy??1;p.cards=0;p.stamina=1;notify('SUBSTITUIÇÃO · '+b.name,1.6);log('sub',0,b.name);return true}
function subsHtml(){const box=$('pSubs');if(!box)return;if(!matchCfg||!bench0.length&&!subsOut.length){box.innerHTML='';return}
 const bar=e=>`<i class="en" style="--e:${Math.round((e??1)*100)}%"></i>`,on=players.filter(p=>p.team===0&&!p.gk&&active(p));
 box.innerHTML=`<div class="eyebrow">SUBSTITUIÇÕES · ${subsLeft} RESTANTE${subsLeft===1?'':'S'}</div><div class="subs"><div class="col"><span>EM CAMPO</span>${on.map(p=>`<button class="sub ${subPick===p.i?'on':''}" data-out="${p.i}" ${subsLeft?'':'disabled'}>${p.name}${bar(p.energy)}</button>`).join('')}</div><div class="col"><span>BANCO</span>${bench0.map((b,j)=>`<button class="sub" data-in="${j}" ${subPick==null||!subsLeft?'disabled':''}>${b.name} <small>${b.rating}</small>${bar(b.energy)}</button>`).join('')||'<em>vazio</em>'}</div></div>`;
 box.querySelectorAll('[data-out]').forEach(b=>b.onclick=()=>{subPick=+b.dataset.out;subsHtml()});
 box.querySelectorAll('[data-in]').forEach(b=>b.onclick=()=>{substitute(subPick,+b.dataset.in);subPick=null;subsHtml()})}
function pauseMenu(show){const box=$('pausebox');if(!box)return;if(show)box.classList.remove('hidden');else box.classList.add('hidden');if(!show)return;const ex=$('pExit');ex.dataset.armed='';ex.textContent=matchCfg?'ABANDONAR COPA':'SAIR PARA O MENU';$('pNote').textContent=matchCfg?'Sair encerra a Copa: o time e as moedas são perdidos.':'P ou Esc para continuar.';subPick=null;subsHtml();requestAnimationFrame(()=>$('pResume')?.focus())}
function exitToMenu(){const ex=$('pExit');if(matchCfg&&!ex.dataset.armed){ex.dataset.armed='1';ex.textContent='CLIQUE DE NOVO PARA ABANDONAR';return}pauseMenu(false);$('pause').textContent='Pausar';const wasDraft=!!matchCfg;window.COPA94.stop();champion=null;$('eyebrow').textContent='COPA DRAFT · 7 JOGOS ELIMINATÓRIOS';$('menu').classList.remove('hidden');$('status').textContent=wasDraft?'Copa abandonada.':'Partida encerrada.';document.dispatchEvent(new Event('copa94-exit'));debug()}
function pause(){if(state==='play'){state='paused';keys={};charging=false;charge=0;$('pause').textContent='Continuar';pauseMenu(true)}else if(state==='paused'){state='play';$('pause').textContent='Pausar';pauseMenu(false);canvas.focus()}status();debug()}
function camera(snap=false){if(!ball||!selected)return;const focus=replay&&replay.time>0&&freeze>0?players[replay.scorer]:champion?{x:L/2,y:MID}:null,overview=!focus&&(wide||['menu','loading','finished'].includes(state)),target=focus?project(focus.x,focus.y):overview?project(L/2,MID):project(clamp(ball.x*.75+selected.x*.25+ball.vx*.065*TUNING.pace,90,L-90),clamp(ball.y*.8+selected.y*.2+ball.vy*.04*TUNING.pace,60,B-60));
 const zoom=champion ? 1.3 : wide ? .38 : ['menu','loading'].includes(state) ? .85 : state==='finished' ? .6 : 1.6;
 const f=snap?1:1-Math.exp(-STEP*5.5);cam.x=mix(cam.x,target.x,f);cam.y=mix(cam.y,target.y-13,f);cam.zoom=mix(cam.zoom,zoom,snap?1:1-Math.exp(-STEP*4));if(snap){cam.prevX=cam.x;cam.prevY=cam.y;cam.prevZoom=cam.zoom}}
function cameraPose(){return{x:mix(cam.prevX??cam.x,cam.x,renderAlpha),y:mix(cam.prevY??cam.y,cam.y,renderAlpha),zoom:mix(cam.prevZoom??cam.zoom,cam.zoom,renderAlpha)}}
function pose(p){return{x:mix(p.prevX??p.x,p.x,renderAlpha),y:mix(p.prevY??p.y,p.y,renderAlpha),z:mix(p.prevZ??p.z??0,p.z??0,renderAlpha)}}
function rememberPose(){for(const p of [...players,referee,...lines,ball])if(p){p.prevX=p.x;p.prevY=p.y;p.prevZ=p.z??0}cam.prevX=cam.x;cam.prevY=cam.y;cam.prevZoom=cam.zoom}
function screen(x,y,z=0){const p=project(x,y,z),v=cameraPose();return{x:W/2+(p.x-v.x)*v.zoom,y:H/2+22+(p.y-v.y)*v.zoom}}
function frame(id){return A.frames['SHAPES_'+String(id).padStart(4,'0')]}
// Source anchors are signed bytes (255 = -1, 240 = -16); e.g. 339 and the
// card overlays 1161/1166 were drawn 256 px away when read as unsigned.
const signed=v=>v>127?v-256:v;
// Kits: palette swap on the original index atlas (assets/kits.js), like the
// original engine: indices 128..152 take the 25 colours of the chosen kit.
// Referee (no own palette slot for shorts/socks): black shades 183-185 are
// recoloured on the torso and socks by height in each frame; shorts/boots stay black.
// Kit by clash: red/black by default; black if a team wears a red shirt; baby
// blue if one team is in red and the other in black.
const KITS=window.MATCH_KITS,kitAtlases={},REF_RED={183:[150,12,18],184:[192,26,32],185:[226,66,58]},REF_KITS={red:REF_RED,blue:{183:[104,162,206],184:[146,196,232],185:[192,226,248]},black:null};let refMode='red';let kitIndex=null,kitImage=null,refRed=null;
function kitColors(id){const k=KITS?.kits[id]||KITS?.derived[id];if(!k)return null;const c=KITS.base.map(x=>x);for(let i=0;i<25;i++)c[KITS.teamStart+i]=k[i];return c}
function prepareKits(){if(!kitImage?.naturalWidth)return;const c=document.createElement('canvas');c.width=kitImage.naturalWidth;c.height=kitImage.naturalHeight;const g=c.getContext('2d');g.drawImage(kitImage,0,0);
 try{kitIndex=g.getImageData(0,0,c.width,c.height)}catch{kitIndex=null}if(!kitIndex?.data){kitIndex=null;return}const W2=c.width,d=kitIndex.data;refRed=new Uint8Array(W2*c.height);
 for(let id=1155;id<=1382;id++){const f=frame(id);if(!f)continue;const [x0,y0,w,h]=f.rect,feet=signed(f.anchor[1]);let top=-1;
  for(let y=0;y<h&&top<0;y++)for(let x=0;x<w;x++)if(d[((y0+y)*W2+x0+x)*4+3]){top=y;break}if(top<0||feet<=top+8)continue;
  for(let y=0;y<h;y++){const t=(y-top)/(feet-top),red=t>=.18&&t<.55||t>=.78&&t<=1;if(!red)continue;for(let x=0;x<w;x++){const i=(y0+y)*W2+x0+x;if(d[i*4+3]&&REF_RED[d[i*4]])refRed[i]=1}}}}
// Celebration bank (1511-1684): the stored x anchors carry the original
// sequence's travel (up to -16 px), which pulled the body off its shadow/ring.
// Recentre x on the feet (bottom opaque rows); keep y (it holds the jump height).
const footX={},footY={};
function prepareFootAnchors(){if(!kitIndex)return;const {width:W2,data:d}=kitIndex;for(let id=1511;id<=1684;id++){const f=frame(id);if(!f)continue;const [x0,y0,w,h]=f.rect;let sum=0,n=0;
 let rows=0,bottom=-1;for(let y=h-1;y>=0&&rows<6&&n<10;y--){let row=0,c=0;for(let x=0;x<w;x++)if(d[((y0+y)*W2+x0+x)*4+3]){row+=x;c++}if(c){if(bottom<0)bottom=y;sum+=row;n+=c;rows++}}
  // Grounded frames: feet 3 px below the anchor like normal frames; jumps keep their lift.
  if(bottom>=0)footY[id]=Math.max(signed(f.anchor[1]),bottom-3);if(n)footX[id]=Math.round(sum/n)}}
function kitAtlas(id){if(kitAtlases[id])return kitAtlases[id];const cols=kitColors(id);if(!kitIndex||!cols)return null;const {width:w,height:h,data:d}=kitIndex,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),out=g.createImageData(w,h),o=out.data;
 for(let i=0,p=0;i<d.length;i+=4,p++){if(!d[i+3])continue;const rgb=cols[d[i]];o[i]=rgb[0];o[i+1]=rgb[1];o[i+2]=rgb[2];o[i+3]=255}g.putImageData(out,0,0);return kitAtlases[id]=c}
// One frame in a kit (cards, kit picker), without building a whole atlas.
function kitFrame(fid,id){const f=frame(fid),cols=kitColors(id);if(!f||!cols||!kitIndex)return null;const [x0,y0,w,h]=f.rect,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),out=g.createImageData(w,h),d=kitIndex.data,W2=kitIndex.width;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=((y0+y)*W2+x0+x)*4,j=(y*w+x)*4;if(!d[i+3])continue;const rgb=cols[d[i]];out.data[j]=rgb[0];out.data[j+1]=rgb[1];out.data[j+2]=rgb[2];out.data[j+3]=255}g.putImageData(out,0,0);return c}
const shirtOf=id=>kitColors(id)?.[KITS.teamStart+7],isRed=c=>c&&c[0]>120&&c[1]<75&&c[2]<75,isBlack=c=>c&&Math.max(...c)<75;
function refereeMode(ids){const sh=ids.map(shirtOf),red=sh.some(isRed);return red&&sh.some(isBlack)?'blue':red?'black':'red'}
const refAtlases={};
function refAtlas(mode){if(refAtlases[mode])return refAtlases[mode];if(!kitIndex)return null;const cols=kitColors('Brazil'),map=REF_KITS[mode],{width:w,height:h,data:d}=kitIndex,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),out=g.createImageData(w,h),o=out.data;
 for(let id=1155;id<=1382;id++){const f=frame(id);if(!f)continue;const [x0,y0,fw,fh]=f.rect;for(let y=y0;y<y0+fh;y++)for(let x=x0;x<x0+fw;x++){const p=y*w+x,i=p*4;if(!d[i+3])continue;const rgb=map&&refRed[p]?map[d[i]]:cols[d[i]];o[i]=rgb[0];o[i+1]=rgb[1];o[i+2]=rgb[2];o[i+3]=255}}
 g.putImageData(out,0,0);return refAtlases[mode]=c}
function useKits(ids){for(let t=0;t<2;t++){const a=kitAtlas(ids[t]);if(a)assets.teams[t]=a}refMode=kitIndex?refereeMode(ids):'black';assets.ref=refAtlas(refMode)}
function sprite(id,x,y,team=0,scale=cameraPose().zoom,flip=false){const f=frame(id);if(!f)return;const img=team==='ref'?(assets.ref||assets.teams[0]):assets.teams[team],[sx,sy,w,h]=f.rect,ax=(footX[id]??signed(f.anchor[0]))*scale,ay=(footY[id]??signed(f.anchor[1]))*scale;
 if(!flip){ctx.drawImage(img,sx,sy,w,h,x-ax,y-ay,w*scale,h*scale);return}ctx.save();ctx.translate(x,y);ctx.scale(-1,1);ctx.drawImage(img,sx,sy,w,h,-ax,-ay,w*scale,h*scale);ctx.restore()}
// Paced speed picks jog / run / sprint stride.
const stride=v=>v<60?0:v<118?1:2;
function backpedalTarget(p){if(p.i==null||p.gk||!ball||!players.length)return null;const o=owner();if(o===p||o&&o.team===p.team)return null;
 if(p===selected)return null;const t=o||ball,sp=Math.hypot(p.vx,p.vy);if(dist(p,t)>BACKPEDAL.range||sp<BACKPEDAL.minSpeed||sp>BACKPEDAL.maxSpeed)return null;
 const v=unit(p.vx,p.vy),n=unit(t.x-p.x,t.y-p.y);return v.x*n.x+v.y*n.y<(p.back?-.1:BACKPEDAL.enter)?n:null}
function advanceAnimation(p,dt){const look=backpedalTarget(p);
 if(look){p.back=true;p.backHold=BACKPEDAL.hold;p.lookX=look.x;p.lookY=look.y}else if(p.back){p.backHold-=dt;if(p.backHold<=0)p.back=false}
 // Keepers keep their eyes on the ball while shuffling.
 const keeperLook=p.gk&&ball&&players.length&&owner()!==p&&p.dive<=0;const wanted=p.back?octant(p.lookX,p.lookY):keeperLook?octant(ball.x-p.x,ball.y-p.y):direction(p);if(p.animDir==null)p.animDir=wanted;
 if(wanted!==p.animDir){const diff=(wanted-p.animDir+12)%8-4;if(wanted!==p.pendingDir){p.pendingDir=wanted;p.turnAge=0;p.turnBig=Math.abs(diff)>1}p.turnAge+=dt;
  // One-octant changes keep the anti-flicker hold; real turns step quickly.
  if(p.turnAge>=(p.turnBig?TUNING.turnStep:TUNING.turnHold)){p.animDir=(p.animDir+Math.sign(diff)+8)%8;p.turnAge=0;if(p.animDir===wanted)p.pendingDir=null}}else{p.pendingDir=null;p.turnAge=0}
 const speed=Math.hypot(p.vx,p.vy)*TUNING.pace;if(speed>9)p.run+=dt*clamp(speed/TUNING.runFpsSpeed,TUNING.runFpsMin,TUNING.runFpsMax)*(p.back?-BACKPEDAL.cadence:1);
}
const cycleFrame=(cycle,run)=>cycle[(Math.floor(run)%cycle.length+cycle.length)%cycle.length];
// Throw-in taker waits holding the ball behind the head (the ball is in the art).
function isThrower(p){return restart?.ready&&restart.label==='LATERAL'&&owner()===p}
function celebrating(p){return replay&&replay.time>0&&p.team===replay.team&&!p.gk}
// Scorer swings the shirt; team-mates get the other sequences. Loops at 10 fps.
function trickFrame(p){const seq=TRICKS[p.trick];return seq[Math.min(seq.length-1,Math.floor(p.trickT*TRICK_FPS))%seq.length]}
function celebrationFrame(p){if(p.trick)return trickFrame(p);const sp=Math.hypot(p.vx,p.vy)*TUNING.pace;if(players.indexOf(p)===replay.scorer&&sp>9)return cycleFrame(CELEB_RUN,p.run);if(sp>9)return cycleFrame(runSets[stride(sp)][p.animDir??direction(p)],p.run);
 return celebrationIdle(p)}
function celebrationIdle(p){const seq=players.indexOf(p)===replay.scorer?CELEBRATIONS[0]:CELEBRATIONS[1+p.i%4],t=Math.floor((CELEB_TIME-replay.time)*10);return seq[t%seq.length]}
function keeperFrame(p,d){const has=owner()===p,seq=list=>list[clamp(Math.floor(list.length*(1-p.kick/TUNING.kickDuration)),0,list.length-1)];
 if(p.dive>0){const t=1-p.dive/DEFENSE.diveTime,k=clamp(Math.floor(t*5),0,4);if(p.diveHigh)return KEEPER.highCatch[has||k<2?k:1];return(has?KEEPER.diveCatch:KEEPER.diveMiss)[k]}
 if(p.kick>0)return seq(p.kickKind==='lob'?KEEPER.punt:KEEPER.throw);if(has)return KEEPER.hold[d];
 const near=ball&&dist(p,ball)<300;if(Math.hypot(p.vx,p.vy)*TUNING.pace>9)return cycleFrame([keeperReady[d],keeperStand[d]],p.run*.5);return(near?keeperReady:keeperStand)[d]}
function playerFrame(p){const d=p.animDir??direction(p);if(champion&&p.team===0&&!p.gk)return championFrame(p);if(celebrating(p))return celebrationFrame(p);
 if(p.fallen>0)return slideFrames[d];if(p.gk)return keeperFrame(p,d);
 if(p.slide>0)return slideFrames[d];if(p.head>0){const seq=(p.headDive?diveHeader:jumpHeader)[d];return seq[clamp(Math.floor((1-p.head/HEAD_TIME)*seq.length),0,seq.length-1)]}
 const tin=throwIn[d];if(isThrower(p)){if(p.throwWind>0)return tin[p.throwWind>THROW_WIND/2?3:4];return tin[clamp(Math.floor(restartAge/THROW_PICK*3),0,2)]}if(p.kick>0&&p.kickKind==='throw')return p.kick>TUNING.kickDuration/2?tin[5]:tin[6];if(p.lunge>0)return kickFrames[d][1];if(p.kick>0)return kickFrames[d][clamp(Math.floor((TUNING.kickDuration-p.kick)/TUNING.kickDuration*3),0,2)];const v=Math.hypot(p.vx,p.vy)*TUNING.pace;return v>9?cycleFrame(runSets[stride(v)][d],p.run):idle[d]}
// Celebrations and keeper dives keep their own art; directional poses mirror on the left.
// Side-view sequences face right: mirror when the action goes screen-left.
const screenLeft=(x,y)=>project(x,y).x-project(0,0).x<0;
function playerFlip(p){if(champion&&p.team===0&&!p.gk)return screenLeft(p.fx,p.fy);if(celebrating(p)){const sp=Math.hypot(p.vx,p.vy)*TUNING.pace;if(!p.trick&&sp>9&&!(players.indexOf(p)===replay.scorer))return flipped(p.animDir??direction(p));return screenLeft(p.fx,p.fy)}if(p.gk&&p.dive>0)return p.diveLeft;if(p.gk&&(p.kick>0||owner()===p))return screenLeft(p.fx,p.fy);return flipped(p.animDir??direction(p))}
// A sent-off player stays on screen until the red card gesture ends.
const visible=p=>active(p)||referee.cardT>=0&&players[referee.cardFor]===p;
function drawPlayer(p){if(!visible(p))return;const v=pose(p),s=screen(v.x,v.y);if(s.x<-100||s.x>W+100||s.y<-80||s.y>H+100)return;
 const z=cam.zoom;ctx.fillStyle='#102f2550';ctx.beginPath();ctx.ellipse(s.x+3*z,s.y+2*z,8*z,2.5*z,.2,0,Math.PI*2);ctx.fill();
 if(p===selected&&state!=='menu'&&state!=='finished'){ctx.strokeStyle='#f5dd67';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(s.x,s.y+2*z,9*z,3*z,.2,0,Math.PI*2);ctx.stroke();const yy=s.y-37*z;ctx.fillStyle='#f9df54';ctx.beginPath();ctx.moveTo(s.x-4,yy-4);ctx.lineTo(s.x+4,yy-4);ctx.lineTo(s.x,yy+2);ctx.fill()}
 sprite(playerFrame(p),s.x,s.y,p.team,undefined,playerFlip(p));if(charging&&p===selected){ctx.fillStyle='#14281d';ctx.fillRect(s.x-14,s.y-43*z,28,4);ctx.fillStyle=charge>.7?'#f5ab48':'#f5df68';ctx.fillRect(s.x-13,s.y-43*z+1,26*charge,2)}}
// 0..4 pose of the card gesture (raise, hold arm up, lower), or -1.
function cardPose(r=referee){if(r.cardT<CARD.approach)return -1;const t=r.cardT-CARD.approach;if(t<CARD.raise)return clamp(Math.floor(t/CARD.raise*5),0,4);
 if(t<CARD.raise+CARD.hold)return 4;return clamp(4-Math.floor((t-CARD.raise-CARD.hold)/CARD.lower*5),0,4)}
function cardTotal(){return CARD.approach+CARD.raise+CARD.hold+CARD.lower}
function cardUpdate(dt){const r=referee;if(r.cardT<0)return;r.cardT+=dt;if(r.cardT>=cardTotal()){r.cardT=-1;r.cardFor=null;return}
 // Restart waits for the gesture to finish.
 if(freeze>0&&freeze<.3)freeze=.3;const q=players[r.cardFor];
 // Walk up to the offender first (open-ended), then the gesture timeline starts.
 if(r.cardWalk&&q){const spot={x:q.x+16,y:q.y+34};r.cardWalkT=(r.cardWalkT||0)+dt;if(dist(r,spot)<8||r.cardWalkT>CARD.walkMax){r.cardWalk=false;r.vx=r.vy=0;if(!r.cardShow){r.cardT=-1;r.cardFor=null;return}r.cardT=CARD.approach;return}r.cardT=Math.min(r.cardT,CARD.approach-.01);move(r,spot.x,spot.y,CARD.walkSpeed,dt);r.x+=r.vx*dt*TUNING.pace;r.y+=r.vy*dt*TUNING.pace;advanceAnimation(r,dt)}else{r.vx=r.vy=0}}
function drawRef(){const r=referee,v=pose(r),s=screen(v.x,v.y),k=cardPose(r);
 if(k>=0){sprite(1155+k,s.x,s.y,'ref');sprite((r.cardRed?1165:1160)+k,s.x,s.y,'ref');return}
 const d=r.animDir??direction(r),sp=Math.hypot(r.vx,r.vy)*TUNING.pace;sprite(sp>9?cycleFrame(refereeSets[stride(sp)][d],r.run):refereeIdle[d],s.x,s.y,'ref',undefined,flipped(d))}
// Linesmen follow the offside line (second-last defender or the ball) in their half.
function linesUpdate(dt){for(const l of lines){const t=[0,1].find(k=>(defX(k)<L/2)===(l.half===0)),xs=players.filter(q=>q.team===t&&active(q)).map(q=>q.x).sort((a,b)=>l.half===0?a-b:b-a),sec=xs[1]??L/2,tx=l.half===0?clamp(Math.min(sec,ball.x),30,L/2):clamp(Math.max(sec,ball.x),L/2,L-30);
 if(l.flagT>=0){l.vx*=.8;l.vy=0}else move(l,tx,l.y,150,dt);l.vy=0;l.x+=l.vx*dt;if(Math.abs(l.vx)<8){l.fx=0;l.fy=l.half===0?1:-1}advanceAnimation(l,dt/TUNING.pace)}}
function flagPose(l){if(l.flagT<0)return -1;const t=l.flagT;if(t<.3)return clamp(Math.floor(t/.3*5),0,4);if(t<1.9)return 4;return clamp(4-Math.floor((t-1.9)/.3*5),0,4)}
function drawLine(l){const v=pose(l),s=screen(v.x,v.y),k=flagPose(l);if(k>=0){sprite(1155+k,s.x,s.y,'ref');sprite(1160+k,s.x,s.y,'ref');return}
 const d=l.animDir??direction(l),sp=Math.hypot(l.vx,l.vy)*TUNING.pace;sprite(sp>9?cycleFrame(refereeSets[stride(sp)][d],l.run):refereeIdle[d],s.x,s.y,'ref',undefined,flipped(d))}
// Rain modifier: thin falling streaks over the pitch (screen-space effect, no sprites).
function rainDraw(){ctx.save();ctx.strokeStyle='rgba(205,220,235,.32)';ctx.lineWidth=1;ctx.beginPath();for(let i=0;i<150;i++){const x=((i*97.3+sim*40)%(W+40))-20,y=((i*53.1+sim*520)%(H+20))-10;ctx.moveTo(x,y);ctx.lineTo(x-3,y+9)}ctx.stroke();ctx.restore()}
function drawBall(){if(owner()&&isThrower(owner()))return;const v=pose(ball),s=screen(v.x,v.y),b=screen(v.x,v.y,v.z);ctx.fillStyle='#14311b66';ctx.beginPath();ctx.ellipse(s.x+2,s.y+1,3.5*cam.zoom,1.4*cam.zoom,0,0,Math.PI*2);ctx.fill();sprite(1461+Math.floor(ball.spin)%8,b.x,b.y)}
function drawNet(x){const s=screen(x,MID),right=x===L,base=right?1476:1473,hit=freeze>0&&restart?.kickoff&&((gx(replay?.team??0)===x));sprite(base+(hit?1+Math.floor(sim*11)%2:0),s.x,s.y)}
function targetMarker(){if(state!=='play'||!selected||owner()!==selected||selected.gk)return;const q=passLock;if(!q||!active(q))return;const s=screen(q.x,q.y);const z=cam.zoom;ctx.strokeStyle='#f4f1dccc';ctx.lineWidth=1.5;ctx.setLineDash([3,2]);ctx.beginPath();ctx.ellipse(s.x,s.y+2,11*z,4*z,.2,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);const yy=s.y-38*z;ctx.fillStyle='#f4f1dcdd';ctx.beginPath();ctx.moveTo(s.x-3,yy-3);ctx.lineTo(s.x+3,yy-3);ctx.lineTo(s.x,yy+1);ctx.fill()}
function text(s,x,y,size=11,color='#f3ecd3',align='left'){ctx.font=`bold ${size}px monospace`;ctx.textAlign=align;ctx.textBaseline='top';ctx.fillStyle=color;ctx.fillText(s,x,y)}
// Flags: Brazil/Argentina drawn by hand; others from {h|v|cross:[colors]}.
function flag(t,x,y){const f=teamMeta[t].flag;if(f&&typeof f==='object'){const [kind,cols]=Object.entries(f)[0];ctx.fillStyle=cols[0];ctx.fillRect(x,y,20,12);if(kind==='cross'){ctx.fillStyle=cols[1];ctx.fillRect(x+5,y,3,12);ctx.fillRect(x,y+5,20,2)}else cols.forEach((c,i)=>{ctx.fillStyle=c;if(kind==='v')ctx.fillRect(x+Math.round(i*20/cols.length),y,Math.ceil(20/cols.length),12);else ctx.fillRect(x,y+Math.round(i*12/cols.length),20,Math.ceil(12/cols.length))});return}t=f==='arg'?1:0;ctx.fillStyle=t===0?'#25804b':'#87c3df';ctx.fillRect(x,y,20,12);if(t===0){ctx.fillStyle='#edda49';ctx.beginPath();ctx.moveTo(x+10,y+1);ctx.lineTo(x+19,y+6);ctx.lineTo(x+10,y+11);ctx.lineTo(x+1,y+6);ctx.fill();ctx.fillStyle='#2556a3';ctx.beginPath();ctx.arc(x+10,y+6,3.5,0,7);ctx.fill()}else{ctx.fillStyle='#f2efe2';ctx.fillRect(x,y+4,20,4);ctx.fillStyle='#e9c65d';ctx.fillRect(x+9,y+5,2,2)}}
function radar(){const x=W/2-63,y=H-62,w=126,h=47;ctx.fillStyle='#082019b9';ctx.fillRect(x-5,y-5,w+10,h+10);ctx.strokeStyle='#c3d6ad77';ctx.lineWidth=1;ctx.strokeRect(x,y,w,h);ctx.beginPath();ctx.moveTo(x+w/2,y);ctx.lineTo(x+w/2,y+h);ctx.stroke();ctx.beginPath();ctx.ellipse(x+w/2,y+h/2,10,6,0,0,7);ctx.stroke();for(const p of players)if(active(p)){ctx.fillStyle=p.team===0?'#f4db4a':'#e4f0ec';ctx.fillRect(Math.round(x+p.x/L*w)-1,Math.round(y+p.y/B*h)-1,p===selected?4:2,p===selected?4:2)}ctx.fillStyle='#f89453';ctx.fillRect(x+clamp(ball.x/L,0,1)*w-1,y+clamp(ball.y/B,0,1)*h-1,3,3)}
// GOOOOOOOOOOOL banner: the Os stretch out, the word pulses; DO BRASIL only for Brazil.
// GOOOOOOOOOOOOOOOOOOOOOOOOL: the Os keep stretching (the font shrinks to fit), then
// the scorer's name drops in underneath (own goals say so).
function goalBanner(){if(!replay||replay.time<=0||state!=='play')return;const e=CELEB_TIME-replay.time,os=Math.min(24,1+Math.floor(e*30)),word='G'+'O'.repeat(os)+'L';
 const enter=clamp(e/.25,0,1),pulse=1+Math.sin(e*14)*.04*(e>.8?1:0),size=Math.round(Math.min(46,(W-36)/(word.length*.6))*pulse),y=H-176,fade=clamp(replay.time/.35,0,1);
 const sc=players[replay.toucher],own=sc&&sc.team!==replay.team,name=sc?(own?'GOL CONTRA · ':'')+sc.name:'',tm=teamMeta[replay.team].name;
 ctx.save();ctx.globalAlpha=fade;ctx.fillStyle='#06180fb8';ctx.fillRect(0,y-14,W,124);ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+size+'px monospace';
 const x=W/2+(1-enter)*W,cy=y+22;ctx.fillStyle='#0b2a16';ctx.fillText(word,x+4,cy+4);ctx.fillStyle=Math.floor(e*8)%2?'#f6de3c':'#ffffff';ctx.fillText(word,x,cy);
 if(name&&e>.35){const drop=clamp((e-.35)/.2,0,1),ny=y+60-(1-drop)*14;ctx.globalAlpha=fade*drop;ctx.font='bold 30px monospace';ctx.fillStyle='#0b2a16';ctx.fillText(name,W/2+3,ny+3);ctx.fillStyle=own?'#ff9d8c':'#f6de3c';ctx.fillText(name,W/2,ny);
  ctx.font='bold 12px monospace';ctx.fillStyle='#8fd99c';ctx.fillText(tm,W/2,ny+27)}ctx.restore()}
// The menu backdrop is a silent demo: no scoreboard.
function soHud(){ctx.fillStyle='#0b2018e8';ctx.fillRect(14,52,290,30);for(let t=0;t<2;t++){text(teamMeta[t].code,22,56+t*12,8,t?'#c9e4e7':'#eadd76');const m=so.marks[t];for(let i=0;i<Math.max(5,m.length);i++){const x=62+i*14,y=56+t*12;ctx.fillStyle=i<m.length?(m[i]?'#7fd06a':'#e0574a'):'#3c5442';ctx.fillRect(x,y+1,8,8)}}text(`${so.tally[0]} — ${so.tally[1]}`,250,60,12)}
function hud(){if(state==='menu'||state==='loading'){goalBanner();return}ctx.fillStyle='#0b2018e8';ctx.fillRect(14,13,290,36);ctx.fillStyle='#d4c254';ctx.fillRect(14,13,3,36);flag(0,25,24);text(teamMeta[0].code,53,23,12,'#eadd76');text(`${score[0]} — ${score[1]}`,103,23,14);flag(1,164,24);text(teamMeta[1].code,192,23,12,'#c9e4e7');const ft=Math.floor(Math.min(time,240)*22.5),m=String(Math.floor(ft/60)).padStart(2,'0'),s=String(ft%60).padStart(2,'0');text(`${m}:${s}`,248,19,10);text(period===4?'PÊNALTIS':period===3?'GOL DE OURO':`${period}º TEMPO`,248,34,7,'#93aa90');if(so)soHud();
 ctx.fillStyle='#0b2018c9';ctx.fillRect(W-99,13,85,22);text('COPA 94',W-56,20,10,'#d2dab5','center');
 if(state!=='menu'&&state!=='loading'&&state!=='finished'){radar();ctx.fillStyle='#0a231ace';ctx.fillRect(14,H-37,180,23);ctx.fillStyle='#f1d55c';ctx.fillRect(14,H-37,3,23);text(`${selected.num}  ${selected.name}`,24,H-29,9);ctx.fillStyle='#203c27';ctx.fillRect(24,H-17,60,2);ctx.fillStyle=selected.stamina>.3?'#abca67':'#e79d4e';ctx.fillRect(24,H-17,60*selected.stamina,2);
 const total=stats[0].possession+stats[1].possession,pos=Math.round(stats[0].possession/(total||1)*100);text(`POSSE ${pos}%  ·  PASSES ${stats[0].completed}/${stats[0].passes}`,W-18,H-24,8,'#e2e7c3','right')}
 drawChampion();goalBanner();if(noticeTime>0&&state==='play'){const width=Math.min(W-60,noticeText.length*8+32);ctx.fillStyle='#10281de8';ctx.fillRect((W-width)/2,65,width,27);text(noticeText,W/2,74,11,'#f1df6a','center')}
 if(state==='paused'){ctx.fillStyle='#06180fc0';ctx.fillRect(0,0,W,H);if(!$('pausebox')){text('PAUSA',W/2,H/2-22,28,'#eee078','center');text('P PARA CONTINUAR',W/2,H/2+18,10,'#d1dcc0','center')}}
 if(selected&&state==='play'){const a=screen(selected.x,selected.y);if(a.x<10||a.x>W-10||a.y<60||a.y>H-8){text('▼',clamp(a.x,12,W-12),clamp(a.y,65,H-10),14,'#f4dc60','center')}}}
// Goal: the stands jump. Thin vertical strips of the original crowd pixels bob up
// to 3 px, clipped to the stands (above the far boards, below the near boards).
const STANDS=[[[-40,290],[1256,-22],[2048,176],[2048,-60],[-40,-60]],[[-40,379],[761,575],[2048,258],[2048,640],[-40,640]]];
// Grass a touch darker (multiply ~9%), clipped to the pitch between the board bands
// so stands and boards keep their colours. GRASS_TONE = multiply colour.
const GRASS=[[-40,329],[1256,19],[2048,216],[761,526]],GRASS_TONE='rgb(230,234,230)';
function darkenGrass(ox,oy,z){ctx.save();ctx.beginPath();GRASS.forEach(([x,y],i)=>i?ctx.lineTo(ox+x*z,oy+y*z):ctx.moveTo(ox+x*z,oy+y*z));ctx.closePath();ctx.clip();ctx.globalCompositeOperation='multiply';ctx.fillStyle=GRASS_TONE;ctx.fillRect(0,0,W,H);ctx.restore()}
function crowdJump(ox,oy,z,t){ctx.save();ctx.beginPath();for(const poly of STANDS){poly.forEach(([x,y],i)=>i?ctx.lineTo(ox+x*z,oy+y*z):ctx.moveTo(ox+x*z,oy+y*z));ctx.closePath()}ctx.clip();
 const w=6,a=Math.max(0,Math.floor(-ox/z/w)),b=Math.min(Math.ceil(2008/w),Math.ceil((W-ox)/z/w));
 for(let i=a;i<b;i++){const up=Math.round(Math.max(0,Math.sin(t*13+i*.9+(i%3)*2))*3);if(up)ctx.drawImage(assets.field,i*w,0,w,528,ox+i*w*z,oy-up*z,w*z,528*z)}ctx.restore()}
function render(){ctx.imageSmoothingEnabled=false;ctx.fillStyle='#15271a';ctx.fillRect(0,0,W,H);if(!loaded)return;ctx.save();if(goalShake>0)ctx.translate(Math.sin(sim*90)*goalShake*5,Math.cos(sim*60)*goalShake*3);
 const view=cameraPose(),z=view.zoom,ox=W/2-view.x*z,oy=H/2+22-view.y*z;ctx.drawImage(assets.field,ox,oy,2008*z,528*z);darkenGrass(ox,oy,z);if(boards){if(boards.draw)boards.draw(ctx,ox,oy,2008*z,528*z,performance.now()/1000);else ctx.drawImage(boards,ox,oy,2008*z,528*z)}if(replay&&replay.time>0)crowdJump(ox,oy,z,CELEB_TIME-replay.time);else if(champion)crowdJump(ox,oy,z,champion.t);targetMarker();
 const objects=players.filter(visible).map(p=>({d:project(p.x,p.y).y,draw:()=>drawPlayer(p)}));objects.push({d:project(referee.x,referee.y).y,draw:drawRef},...lines.map(l=>({d:project(l.x,l.y).y,draw:()=>drawLine(l)})),{d:project(0,MID).y+16,draw:()=>drawNet(0)},{d:project(L,MID).y+16,draw:()=>drawNet(L)},{d:project(ball.x,ball.y).y+1+(ball.x<0||ball.x>L?40:0),draw:drawBall});objects.sort((a,b)=>a.d-b.d).forEach(o=>o.draw());if(matchCfg?.mods?.rain)rainDraw();ctx.restore();hud()}
function debug(){canvas.dataset.state=state;canvas.dataset.players=players.filter(active).length;canvas.dataset.sprites='FIFA DOS DEMO';canvas.dataset.score=score.join('-');canvas.dataset.time=time.toFixed(2);canvas.dataset.period=period;canvas.dataset.player=selected?`${selected.name}:${selected.x.toFixed(1)},${selected.y.toFixed(1)}`:'';canvas.dataset.ball=ball?`${ball.x.toFixed(1)},${ball.y.toFixed(1)},${ball.z.toFixed(1)}`:'';canvas.dataset.owner=owner()?.name||'livre';canvas.dataset.passes=stats?.[0].passes||0;canvas.dataset.completed=stats?.[0].completed||0;canvas.dataset.shots=stats?.[0].shots||0;canvas.dataset.restart=restart?.label||'';canvas.dataset.fouls=stats?.[0].fouls||0;canvas.dataset.pace=TUNING.pace;canvas.dataset.frame=selected?playerFrame(selected):'';canvas.dataset.boards=boards?'Ypioca / Marlboro / Marabraz / Dolly / Sonda':'';canvas.dataset.tackles=stats?.[0].tackles||0;canvas.dataset.tackleAttempts=stats?.[0].tackleAttempts||0;canvas.dataset.lunge=selected?.lunge?.toFixed(2)||'0';canvas.dataset.keeperRebounds=stats?.reduce((n,s)=>n+s.rebounds,0)||0;canvas.dataset.keeperErrors=stats?.reduce((n,s)=>n+s.keeperErrors,0)||0}
function onDown(e){if(!['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyC','KeyZ','KeyP','Space','Enter','Escape','ShiftLeft','ShiftRight'].includes(e.code))return;if(['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;if(e.target.tagName==='BUTTON'&&(state!=='play'&&state!=='paused'||['Enter','Space'].includes(e.code)&&e.target.closest?.('#pausebox')))return;e.preventDefault();if(e.repeat)return;keys[e.code]=true;
 if(state==='play'&&freeze>0&&replay&&replay.time>0&&celebrateKey(e.code))return;
 if(e.code==='Enter'&&['menu','finished'].includes(state)&&!matchCfg&&!$('menu').classList.contains('hidden'))$('draftBtn')?.click();if(e.code==='KeyP'||e.code==='Escape')pause();if(state!=='play'||freeze>0)return;
 if((e.code==='ShiftLeft'||e.code==='ShiftRight')&&owner()===selected&&!selected.gk){if(performance.now()/1000-lastShift<KNOCK.tap)knockOn(selected);lastShift=performance.now()/1000}
 if(e.code==='KeyC')pass();if(e.code==='KeyZ'){if(owner()===selected){if(selected.gk)punt(selected);else pass(selected,true)}else if(oneTwo&&sim<oneTwo.until&&ball.owner==null&&passTarget===selected){oneTwo.req=true;notify('UM-DOIS',.4)}else standingTackle(selected)}if(e.code==='Space'){if(owner()===selected){charging=true;charge=0}else header(selected)}debug()}
function onUp(e){keys[e.code]=false;if(e.code==='Space'&&charging){if(state==='play')shot();else{charging=false;charge=0}}debug()}
function loop(now){if(!last)last=now;acc+=Math.min(.1,(now-last)/1000);last=now;while(acc>=STEP){rememberPose();update(STEP);acc-=STEP}renderAlpha=clamp(acc/STEP,0,1);render();requestAnimationFrame(loop)}
addEventListener('keydown',onDown);addEventListener('keyup',onUp);addEventListener('blur',()=>{keys={};if(state==='play')pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='play')pause()});
$('play').onclick=()=>begin();if($('pResume'))$('pResume').onclick=()=>{if(state==='paused')pause()};if($('pExit'))$('pExit').onclick=exitToMenu;$('pause').onclick=pause;canvas.onclick=()=>{canvas.focus();if(state==='paused')pause()};$('camera').onclick=()=>{wide=!wide;$('camera').textContent=wide?'Visão próxima':'Visão ampla';$('camera').setAttribute('aria-pressed',String(wide));canvas.focus()};
$('sound').onclick=()=>{sound=!sound;$('sound').textContent=sound?'Som ligado':'Som desligado';$('sound').setAttribute('aria-pressed',String(sound));if(sound)audioStart();if(crowd)crowd.gain.value=sound?.045:0;canvas.focus()};
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('viewport').requestFullscreen();canvas.focus()}catch{$('status').textContent='Tela cheia não está disponível neste navegador.'}};
window.COPA94={get lines(){return lines},get advantage(){return advantage},get bench(){return bench0},substitute,get oneTwo(){return oneTwo},get shootout(){return so},FORMS,get champion(){return !!champion},kitFrame,kitAtlas,refAtlas,refereeMode,get refMode(){return refMode},get kits(){return KITS?Object.keys(KITS.kits):[]},kitColors,get ready(){return loaded},start(cfg){begin(cfg)},get state(){return state},stop(){state='menu';matchCfg=null;applyTeams(null);makePlayers();ball=emptyBall();kickoff(0);freeze=0;restart=null;replay=null;debug()}};
async function load(){if(!A)throw Error('O arquivo assets/sprites.js não foi encontrado.');if(KITS){kitImage=new Image();kitImage.src=KITS.atlas}const paths=[[assets.field,'assets/field.png?v=2'],[assets.teams[0],'assets/team-0.png'],[assets.teams[1],'assets/team-1.png']];await Promise.all(paths.map(([im,path])=>new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(Error('Não foi possível carregar '+path));im.src=path})));boards=window.createMatchBoards?.()??null;if(kitImage){if(!kitImage.complete)await new Promise(ok=>{kitImage.onload=kitImage.onerror=ok});prepareKits();prepareFootAnchors();useKits(['Brazil','Argentina'])}loaded=true;stats=freshStats();makePlayers();ball=emptyBall();kickoff(0);freeze=0;state='menu';camera(true);$('play').disabled=false;$('play').textContent='AMISTOSO ▶';document.dispatchEvent(new Event('copa94-ready'));$('status').textContent='Monte sua seleção no Draft: C toca a bola; segure espaço e solte para chutar.';debug()}
load().catch(e=>{$('play').textContent='ERRO AO CARREGAR';$('status').textContent=e.message;canvas.dataset.error=e.message});requestAnimationFrame(loop);
})();
