/* Stadium boards: rotating 16-bit sponsor panels (assets/boards, made by
   scripts/prepare_boards.py from the logos in assets/boards/src). They cover the
   old advertising bands of FIELD.PCX; panels right behind each goal stay plain
   and dark so the net reads clearly. 12 sponsors; every 6 s the panels step to the next
   sponsor with a 4-step dissolve, like the rotating boards of the era. */
window.createMatchBoards=function(){
 'use strict';
 const BRANDS=['ypioca','marlboro','marabraz','dolly','sonda','tim','borracharia','tabacaria','espetos','shopee','guaravita','anuncie'],PERIOD=6,SWAP=.5;
 const P=(x,y)=>({x,y}),lerp=(a,b,t)=>P(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);
 // Board bands in native FIELD.PCX coordinates (outside the playing surface).
 const sides=[
  [P(-40,295),P(1256,-17),P(1256,16),P(-40,328),7],
  [P(1256,-17),P(2048,181),P(2048,220),P(1256,22),5],
  [P(-40,330),P(761,526),P(761,570),P(-40,374),5],
  [P(761,526),P(2048,209),P(2048,253),P(761,570),7]
 ];
 // Goal mouths in FIELD.PCX space: x~1610 (far band) / x~398 (near band).
 const behindGoal=(side,x0,x1)=>side===1&&x1>1540&&x0<1680||side===2&&x1>330&&x0<470;
 const panels=[];let side=-1;
 for(const [a,b,d,e,count] of sides){side++;for(let i=0;i<count;i++){const p=lerp(a,b,i/count),q=lerp(a,b,(i+1)/count),r=lerp(e,d,i/count);panels.push({p,q,r,plain:behindGoal(side,Math.min(p.x,q.x),Math.max(p.x,q.x))})}}
 function plainPanel(){const c=document.createElement('canvas');c.width=320;c.height=64;const g=c.getContext('2d');g.fillStyle='#0d1f19';g.fillRect(0,0,320,64);g.fillStyle='#1d3a2e';g.fillRect(0,3,320,2);g.fillRect(0,59,320,2);return c}
 function brandPanel(img){const c=document.createElement('canvas');c.width=320;c.height=64;const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(img,0,0,320,64);g.fillStyle='#071712';g.fillRect(0,0,320,2);g.fillRect(0,62,320,2);g.fillRect(0,0,3,64);g.fillRect(317,0,3,64);return c}
 const plain=plainPanel();
 function layer(pick){const L=document.createElement('canvas');L.width=2008;L.height=528;const c=L.getContext('2d');c.imageSmoothingEnabled=false;
  panels.forEach((pn,i)=>{const art=pn.plain?plain:pick(i);c.save();c.setTransform((pn.q.x-pn.p.x)/320,(pn.q.y-pn.p.y)/320,(pn.r.x-pn.p.x)/64,(pn.r.y-pn.p.y)/64,pn.p.x,pn.p.y);c.drawImage(art,0,0);c.restore()});return L}
 // Until the sponsor art loads, plain panels keep the old logos hidden.
 // Phase layers are built on demand and only the last three kept (12 full layers would be ~50 MB).
 const cache=new Map(),phase=k=>{if(!arts.length)return blank;if(!cache.has(k)){cache.set(k,layer(i=>arts[(i+k)%arts.length]));while(cache.size>3)cache.delete(cache.keys().next().value)}return cache.get(k)};
 let arts=[];const blank=layer(()=>plain);
 const api={get layers(){return arts.length?arts.map((_,k)=>k):[0]},ready:false,
  draw(ctx,x,y,w,h,t){const n=arts.length||1,k=Math.floor(t/PERIOD)%n,into=t%PERIOD;ctx.drawImage(phase(k),x,y,w,h);if(n>1&&into>2)phase((k+1)%n);
   if(n>1&&into>PERIOD-SWAP){const a=Math.ceil((into-(PERIOD-SWAP))/SWAP*4)/4;ctx.save();ctx.globalAlpha=Math.min(1,a);ctx.drawImage(phase((k+1)%n),x,y,w,h);ctx.restore()}}};
 Promise.all(BRANDS.map(b=>new Promise(ok=>{const im=new Image();im.onload=()=>ok(im);im.onerror=()=>ok(null);im.src='assets/boards/'+b+'.png?v=2'}))).then(imgs=>{
  // Phase k shows sponsor (panel + k): neighbours differ and every panel rotates.
  arts=imgs.filter(Boolean).map(brandPanel);api.ready=arts.length>0});
 return api;
};
