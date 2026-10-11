// Ball-control extras: curl, cross, keeper distribution, knock-on, one-two, shielding.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path'),root=path.resolve(__dirname,'..');
const draw=new Proxy({}, {get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)}),els=new Map();
const el=()=>({dataset:{},style:{},classList:{add(){},remove(){}},getContext:()=>draw,setAttribute(){},focus(){},blur(){}});
const document={getElementById(id){if(!els.has(id))els.set(id,el());return els.get(id)},addEventListener(){},dispatchEvent(){}};
const rt={document,window:{},Image:class{set src(s){queueMicrotask(()=>this.onload())}},queueMicrotask,addEventListener(){},requestAnimationFrame(){},console,Math,performance:{now:()=>clock}};let clock=1000;
vm.createContext(rt);vm.runInContext(fs.readFileSync(path.join(root,'assets/sprites.js'),'utf8'),rt);
const code=fs.readFileSync(path.join(root,'match.js'),'utf8').replace('async function load(){',`globalThis.c={begin,get:()=>({players,ball,get selected(){return selected},passTarget,state}),noFreeze:()=>{freeze=0;restart=null},release,physics,control,ai,receive,pass,shot,onDown,onUp,canReachBall,inCrossZone,gx,dir,MID,L,B,CURL,setSel:p=>{selected=p},foul,update,get restart(){return restart},get advantage(){return advantage},get lines(){return lines},move,energyReport,substitute,setFreeze:v=>{freeze=v},setOff:v=>{offside=v}};async function load(){`);
vm.runInContext(code,rt);const key=k=>({code:k,target:{tagName:'CANVAS'},preventDefault(){}});
setImmediate(()=>{const c=rt.c,step=n=>{for(let i=0;i<n;i++){c.control(1/120);c.physics(1/120*.58)}};
const fresh=()=>{c.begin();c.noFreeze();const g=c.get();return g};
// Curl: same strike, holding a side key bends the ball.
const flight=side=>{const g=fresh(),p=g.selected;p.x=700;p.y=c.MID;p.fx=1;p.fy=0;g.ball.owner=g.players.indexOf(p);if(side)c.onDown(key(side));c.release(p,{x:1,y:0},500,10,'shot');for(let i=0;i<60;i++)c.physics(1/120*.58);if(side)c.onUp(key(side));return g.ball.y-c.MID};
const straight=flight(null),up=flight('KeyW'),down=flight('KeyS');assert.ok(Math.abs(straight)<1,'no input, no curl');assert.ok(up<-3&&down>3,`curl bends both ways (${up.toFixed(1)}, ${down.toFixed(1)})`);
// Cross: Z in the crossing zone lofts the ball into the box.
let g=fresh(),p=g.selected;p.x=c.gx(0)-c.dir(0)*120;p.y=c.MID+200;g.ball.owner=g.players.indexOf(p);assert.ok(c.inCrossZone(p));c.pass(p,true);assert.equal(g.ball.owner,null);assert.ok(g.ball.vz>100,'cross is lofted');assert.ok(g.ball.vy<0,'aimed back into the middle');
// Keeper: receives -> becomes selected; Space punts long, auto release after 6 s.
g=fresh();const gk=g.players.find(q=>q.team===0&&q.gk);c.receive(gk);assert.equal(c.get().selected,gk,'your keeper is controllable with the ball');c.onDown(key('Space'));c.onUp(key('Space'));c.shot(.5,gk);assert.equal(g.ball.owner,null,'punt releases');assert.ok(g.ball.vz>100);
g=fresh();const gk2=g.players.find(q=>q.team===0&&q.gk);c.receive(gk2);for(let i=0;i<120*6.2;i++)c.control(1/120);assert.equal(g.ball.owner,null,'keeper must release within 6 s');
// Knock-on: double Shift pushes the ball ahead.
g=fresh();p=g.selected;g.ball.owner=g.players.indexOf(p);p.fx=1;p.fy=0;c.onDown(key('ShiftLeft'));clock+=100;c.onDown(key('ShiftLeft'));assert.equal(g.ball.owner,null,'knock-on releases the ball');assert.ok(g.ball.vx>200);
// One-two: pass, Z during flight, receiver returns first time to the passer.
g=fresh();p=g.selected;const from=p;g.ball.owner=g.players.indexOf(p);c.pass(p);const mate=c.get().selected;assert.notEqual(mate,from);c.onDown(key('KeyZ'));c.receive(mate);assert.equal(c.get().selected,from,'ball comes back to the passer');assert.equal(g.ball.owner,null);
// Shielding: a slow carrier blocks a wider tackle angle.
g=fresh();const v=g.players[5],t=g.players[16];v.x=500;v.y=300;g.ball.x=508;g.ball.y=300;t.x=520;t.y=311;t.fx=-1;t.fy=-.5;v.vx=v.vy=0;const slow=c.canReachBall(t,v,40);v.vx=150;const fast=c.canReachBall(t,v,40);assert.ok(!slow||fast,'shielding never makes a tackle easier');
// Advantage: fouled side keeps the ball nearby -> play on; losing it within 2 s brings the foul back.
g=fresh();{const vic=g.players[6],mate=g.players[7],off=g.players[17];for(const q of g.players)if(q!==vic&&q!==mate&&q!==off){q.x=60+q.i*4;q.y=q.team?600:80}vic.x=700;vic.y=300;mate.x=740;mate.y=300;off.x=690;off.y=300;vic.fx=1;vic.fy=0;off.fx=1;off.fy=0;off.cards=0;g.ball.owner=g.players.indexOf(vic);g.ball.x=705;g.ball.y=300;
 off.fx=-1;c.foul(off,vic);assert.ok(c.advantage,'advantage given');assert.equal(c.restart,null,'play goes on');
 const thief=g.players[18];thief.x=g.ball.x;thief.y=g.ball.y;c.receive(thief);c.update(1/120);assert.equal(c.restart?.label,'FALTA','foul brought back when possession is lost');assert.equal(c.restart.team,0)}
// Linesman raises the flag (card gesture + yellow overlay) on offside.
g=fresh();assert.equal(c.lines.length,2);{const p=g.players.find(q=>q.team===0&&q.role==='FWD');const before=c.lines.map(l=>l.flagT);
 c.setOff({team:0,candidates:[g.players.indexOf(p)]});p.x=c.L*.8;c.receive(p);assert.equal(c.restart?.label,"IMPEDIMENTO");assert.equal(c.lines[1].flagT,0,"far-half linesman raises the flag");for(let i=0;i<60;i++)c.update(1/120);assert.ok(c.lines[1].flagT>0.4)}
// Energy drains with running and slows the player; substitution swaps in a fresh reserve.
g=fresh();{const p=g.players.find(q=>q.team===0&&q.role==='MID');p.energy=1;p.vx=180;p.vy=0;for(let i=0;i<120*60;i++){p.vx=180;c.ai(1/120)}assert.ok(p.energy<.9&&p.energy>.6,'about a minute of running costs energy ('+p.energy.toFixed(2)+')');
 const fast={...p,energy:1,x:0,y:0,vx:0,vy:0},slow={...p,energy:.2,x:0,y:0,vx:0,vy:0};for(let i=0;i<40;i++){c.move(fast,500,0,180,1/120);c.move(slow,500,0,180,1/120)}assert.ok(slow.vx<fast.vx*.92,'tired player is slower')}
rt.window.COPA94.start({knockout:true,teams:[{code:'A',name:'A',flag:'bra',players:Array.from({length:11},(_,i)=>({name:'P'+i,rating:80,energy:i===5?.5:1})),bench:[{name:'RES',rating:79,energy:1}]},{code:'B',name:'B',flag:'arg',players:Array.from({length:11},()=>({name:'X',rating:80}))}],onEnd(){}});
g=c.get();{const p=g.players.find(q=>q.team===0&&q.i===5);assert.equal(p.energy,.5,'energy carried in from the Draft');assert.ok(c.substitute(5,0));assert.equal(p.name,'RES');assert.equal(p.energy,1);assert.equal(rt.window.COPA94.bench.length,0);
 const rep=c.energyReport();assert.ok(rep.some(e=>e.name==='P5'&&e.energy===.5)&&rep.some(e=>e.name==='RES'),'report includes subbed-out and subbed-in')}
// Tactics: high line pushes team-0 defenders up; low line drops them. Rain: ball rolls further. Attributes: DES widens tackles.
{const run=press=>{rt.window.COPA94.start({tactics:{press,width:'balanced'},teams:[{code:'A',name:'A',flag:'bra',players:Array.from({length:11},()=>({name:'P',rating:80}))},{code:'B',name:'B',flag:'arg',players:Array.from({length:11},()=>({name:'X',rating:80}))}],onEnd(){}});c.noFreeze();const g=c.get(),o=g.players.find(q=>q.team===1&&q.role==='MID');g.ball.owner=g.players.indexOf(o);o.x=c.L/2;o.y=c.MID;const df=g.players.filter(q=>q.team===0&&q.role==='DEF');for(let i=0;i<240;i++){g.ball.owner=g.players.indexOf(o);o.x=c.L/2;o.y=c.MID;c.ai(1/120);c.physics(1/120)}return df.reduce((a,q)=>a+q.x*c.dir(0),0)/df.length};
 const high=run('high'),low=run('low');assert.ok(high>low+15,'high line sits higher ('+high.toFixed(0)+' vs '+low.toFixed(0)+')')}
{const roll=rain=>{rt.window.COPA94.start({mods:{rain},teams:[{code:'A',name:'A',flag:'bra',players:Array.from({length:11},()=>({name:'P',rating:80}))},{code:'B',name:'B',flag:'arg',players:Array.from({length:11},()=>({name:'X',rating:80}))}],onEnd(){}});c.noFreeze();const g=c.get(),p=g.players[5];g.ball.owner=g.players.indexOf(p);p.x=300;p.y=c.MID;c.release(p,{x:1,y:0},300,0,'pass');for(const q of g.players)if(q!==p){q.x=5;q.y=5}for(let i=0;i<120;i++)c.physics(1/120*.58);return g.ball.x};
 assert.ok(roll(true)>roll(false)+5,'rain: ball runs further')}
{const g=fresh(),v=g.players[5],t=g.players[16];v.x=500;v.y=300;g.ball.x=500;g.ball.y=300;v.vx=v.vy=0;t.fx=-1;t.fy=0;t.des=95;t.x=500+30*1.1;t.y=300;const strong=c.canReachBall(t,v,30*1.15);t.des=60;assert.ok(strong,'reach scales with DES')}
console.log('controls ok')});
