/* Draft 94 mode: pick 11 cards (one per position), then win four knockout games.
   Line-ups are approximations of the 1994 World Cup squads; ratings are ours.
   Talks to the engine only through window.COPA94 (match.js). */
(() => {
'use strict';
const $=id=>document.getElementById(id);
// Slot layout follows the engine formation: 0 GK, 1-4 defence, 5-8 midfield, 9-10 attack.
const SLOTS=['GOL','LD','ZAG','ZAG','LE','MEI','MEI','MEI','MEI','ATA','ATA'],GROUP=['GK','DEF','DEF','DEF','DEF','MID','MID','MID','MID','FWD','FWD'];
// Run formations: three random cards at the start; slots (labels/groups) follow the pick.
const FORM_LIST=['4-4-2','4-3-3','3-5-2','4-5-1','5-3-2','3-4-3'];
const DEF_LABELS={3:['ZAG','ZAG','ZAG'],4:['LD','ZAG','ZAG','LE'],5:['ALD','ZAG','ZAG','ZAG','ALE']},FWD_LABELS={1:['CA'],2:['ATA','ATA'],3:['PD','CA','PE']};
function formSlots(id){const [d,m,f]=id.split('-').map(Number);return{labels:['GOL',...DEF_LABELS[d],...Array(m).fill('MEI'),...FWD_LABELS[f]],groups:['GK',...Array(d).fill('DEF'),...Array(m).fill('MID'),...Array(f).fill('FWD')]}}
const slotLabel=i=>formSlots(run?.form||'4-4-2').labels[i],slotGroup=i=>formSlots(run?.form||'4-4-2').groups[i];
const NUMS=[1,2,3,4,6,5,8,10,9,7,11],COINS_PER_GOAL=3,REROLL_COST=1,STARS=5,MARKET_STAR=.45;
// Market price from rating: 96 -> 12, 94 -> 11, 90 -> 9, 85 -> 7, 80 -> 4, 76 -> 2.
const price=p=>Math.max(1,Math.min(12,Math.round((p.rating-72)/2)));
// Seven knockout games: three qualifiers before the round of 16.
const ROUNDS=['ELIMINATÓRIA 1','ELIMINATÓRIA 2','ELIMINATÓRIA 3','OITAVAS','QUARTAS','SEMIFINAL','FINAL'],LAST=ROUNDS.length-1;
// Early opponents are weaker teams but press harder; pressure eases as they get stronger.
const PRESS=[1,.9,.8,.65,.5,.4,.3];
// [name, rating] in slot order. Flags: {h|v|cross:[colors]} or the hand-drawn 'bra'/'arg'.
// 1994 and 1998 World Cup squads (approximate line-ups; ratings are ours).
const Y98=new Set(['FRA','BR8','CRO','HO8','AR8','IT8','ING','AL8','DIN','CHI','PAR']);
const TEAMS=[
 ['BRA','BRASIL','bra',[['TAFFAREL',85],['JORGINHO',84],['ALDAIR',85],['MARCIO SANTOS',81],['BRANCO',82],['MAURO SILVA',84],['DUNGA',86],['MAZINHO',82],['ZINHO',82],['BEBETO',90],['ROMARIO',96]]],
 ['ARG','ARGENTINA','arg',[['ISLAS',80],['SENSINI',81],['RUGGERI',83],['CACERES',79],['CHAMOT',80],['SIMEONE',85],['REDONDO',87],['CANIGGIA',87],['ORTEGA',81],['MARADONA',93],['BATISTUTA',91]]],
 ['ITA','ITALIA',{v:['#009246','#f4f5f0','#ce2b37']},[['PAGLIUCA',86],['MUSSI',78],['BARESI',90],['COSTACURTA',85],['MALDINI',91],['DONADONI',83],['D. BAGGIO',82],['ALBERTINI',85],['BERTI',81],['R. BAGGIO',94],['SIGNORI',85]]],
 ['ALE','ALEMANHA',{h:['#111111','#dd0000','#ffce00']},[['ILLGNER',85],['BERTHOLD',79],['KOHLER',85],['HELMER',82],['BREHME',84],['HASSLER',85],['MATTHAUS',90],['SAMMER',87],['MOLLER',84],['KLINSMANN',90],['VOLLER',85]]],
 ['HOL','HOLANDA',{h:['#ae1c28','#f4f5f0','#21468b']},[['DE GOEY',80],['WINTER',79],['KOEMAN',86],['VALCKX',78],['F. DE BOER',84],['JONK',82],['RIJKAARD',88],['WOUTERS',80],['OVERMARS',85],['BERGKAMP',90],['ROY',80]]],
 ['ROM','ROMENIA',{v:['#002b7f','#fcd116','#ce1126']},[['PRUNEA',76],['PETRESCU',82],['PRODAN',79],['BELODEDICI',83],['SELYMES',77],['LUPESCU',81],['POPESCU',85],['MUNTEANU',78],['HAGI',92],['DUMITRESCU',86],['RADUCIOIU',84]]],
 ['BUL','BULGARIA',{h:['#f4f5f0','#00966e','#d62612']},[['MIHAYLOV',80],['KREMENLIEV',77],['HUBCHEV',79],['IVANOV',80],['TSVETANOV',79],['LECHKOV',86],['YANKOV',80],['BALAKOV',87],['SIRAKOV',81],['STOICHKOV',93],['KOSTADINOV',85]]],
 ['SUE','SUECIA',{cross:['#006aa7','#fecc00']},[['RAVELLI',82],['R. NILSSON',80],['P. ANDERSSON',81],['BJORKLUND',79],['LJUNG',77],['THERN',82],['SCHWARZ',83],['INGESSON',79],['BROLIN',88],['DAHLIN',86],['K. ANDERSSON',83]]],
 ['COL','COLOMBIA',{h:['#fcd116','#fcd116','#003893','#ce1126']},[['CORDOBA',80],['HERRERA',78],['PEREA',79],['ESCOBAR',82],['PEREZ',77],['VALDERRAMA',89],['ALVAREZ',81],['RINCON',86],['GAVIRIA',78],['ASPRILLA',88],['VALENCIA',83]]],
 ['ESP','ESPANHA',{h:['#aa151b','#f1bf00','#f1bf00','#aa151b']},[['ZUBIZARRETA',85],['FERRER',81],['ALKORTA',80],['NADAL',83],['SERGI',80],['GOIKOETXEA',80],['HIERRO',87],['GUARDIOLA',85],['CAMINERO',84],['LUIS ENRIQUE',85],['SALINAS',82]]],
 ['NGA','NIGERIA',{v:['#008751','#f4f5f0','#008751']},[['RUFAI',76],['EGUAVOEN',78],['OKECHUKWU',79],['NWANU',77],['EMENALO',76],['FINIDI',84],['OLISEH',82],['OKOCHA',85],['AMUNIKE',83],['YEKINI',85],['AMOKACHI',84]]],
 ['MEX','MEXICO',{v:['#006847','#f4f5f0','#ce1126']},[['CAMPOS',85],['SUAREZ',79],['RAMIREZ PERALES',77],['J. RAMIREZ',76],['DEL OLMO',76],['GARCIA ASPE',83],['AMBRIZ',80],['BERNAL',81],['ZAGUE',79],['L. GARCIA',83],['H. SANCHEZ',82]]],
 ['EUA','EUA',{h:['#b22234','#f4f5f0','#3c3b6e']},[['MEOLA',79],['CALIGIURI',76],['BALBOA',79],['LALAS',80],['DOOLEY',78],['HARKES',80],['RAMOS',81],['SORBER',75],['JONES',77],['STEWART',77],['WYNALDA',79]]],
 ['BEL','BELGICA',{v:['#111111','#fdda24','#ef3340']},[['PREUDHOMME',89],['DE WOLF',78],['GRUN',79],['ALBERT',84],['SMIDTS',77],['STAELENS',79],['SCIFO',85],['VAN DER ELST',80],['BOFFIN',77],['WEBER',81],['DEGRYSE',82]]],
 ['IRL','IRLANDA',{v:['#169b62','#f4f5f0','#ff883e']},[['BONNER',79],['IRWIN',82],['MCGRATH',84],['BABB',78],['PHELAN',77],['HOUGHTON',80],['KEANE',85],['TOWNSEND',81],['STAUNTON',80],['COYNE',77],['ALDRIDGE',81]]],
 // ---- France 98 ----
 ['FRA','FRANCA',{v:['#0055a4','#f4f5f0','#ef4135']},[['BARTHEZ',87],['THURAM',87],['DESAILLY',89],['BLANC',86],['LIZARAZU',86],['DESCHAMPS',86],['PETIT',85],['KAREMBEU',81],['ZIDANE',95],['DJORKAEFF',86],['HENRY',84]]],
 ['BR8','BRASIL 98','bra',[['TAFFAREL',84],['CAFU',88],['ALDAIR',84],['JUNIOR BAIANO',80],['ROBERTO CARLOS',90],['CESAR SAMPAIO',82],['DUNGA',85],['LEONARDO',86],['RIVALDO',91],['BEBETO',86],['RONALDO',97]]],
 ['CRO','CROACIA',{h:['#ff0000','#f4f5f0','#171796']},[['LADIC',80],['SIMIC',79],['BILIC',81],['STIMAC',80],['JARNI',82],['ASANOVIC',82],['SOLDO',78],['STANIC',80],['PROSINECKI',85],['BOBAN',87],['SUKER',91]]],
 ['HO8','HOLANDA 98',{h:['#ae1c28','#f4f5f0','#21468b']},[['VAN DER SAR',87],['REIZIGER',82],['STAM',88],['F. DE BOER',86],['COCU',84],['JONK',81],['DAVIDS',88],['SEEDORF',87],['OVERMARS',87],['BERGKAMP',92],['KLUIVERT',88]]],
 ['AR8','ARGENTINA 98','arg',[['ROA',80],['ZANETTI',87],['AYALA',86],['CHAMOT',81],['VIVAS',79],['SIMEONE',86],['ALMEYDA',82],['VERON',87],['ORTEGA',86],['BATISTUTA',91],['C. LOPEZ',84]]],
 ['IT8','ITALIA 98',{v:['#009246','#f4f5f0','#ce2b37']},[['PAGLIUCA',85],['COSTACURTA',85],['NESTA',88],['CANNAVARO',87],['MALDINI',91],['MORIERO',80],['D. BAGGIO',82],['ALBERTINI',85],['DI LIVIO',80],['DEL PIERO',90],['VIERI',89]]],
 ['ING','INGLATERRA',{cross:['#f4f5f0','#ce1124']},[['SEAMAN',86],['G. NEVILLE',82],['ADAMS',85],['CAMPBELL',85],['LE SAUX',81],['BECKHAM',87],['INCE',85],['SCHOLES',85],['ANDERTON',81],['OWEN',88],['SHEARER',90]]],
 ['AL8','ALEMANHA 98',{h:['#111111','#dd0000','#ffce00']},[['KOPKE',82],['WORNS',80],['KOHLER',82],['HEINRICH',80],['BABBEL',82],['HAMANN',82],['JEREMIES',79],['MATTHAUS',84],['HASSLER',83],['KLINSMANN',86],['BIERHOFF',87]]],
 ['DIN','DINAMARCA',{cross:['#c8102e','#f4f5f0']},[['SCHMEICHEL',90],['COLDING',77],['HOGH',79],['RIEPER',80],['HEINTZE',78],['HELVEG',80],['A. NIELSEN',79],['M. LAUDRUP',89],['JORGENSEN',80],['B. LAUDRUP',87],['SAND',82]]],
 ['CHI','CHILE',{h:['#f4f5f0','#d52b1e']},[['TAPIA',78],['REYES',77],['FUENTES',76],['MARGAS',79],['ROJAS',76],['C. ACUNA',79],['PARRAGUEZ',76],['ESTAY',80],['SIERRA',81],['SALAS',88],['ZAMORANO',88]]],
 ['PAR','PARAGUAI',{h:['#d52b1e','#f4f5f0','#0038a8']},[['CHILAVERT',89],['ARCE',82],['GAMARRA',85],['C. AYALA',82],['SARABIA',77],['ENCISO',79],['PAREDES',77],['R. ACUNA',79],['BENITEZ',78],['CARDOZO',82],['JL CAMPOS',77]]]
].map(([code,name,flag,list])=>({code,name,flag,year:Y98.has(code)?98:94,players:list.map(([n,r],i)=>({name:n,rating:r,num:NUMS[i],group:GROUP[i],team:code}))}));
const POOL=TEAMS.flatMap(t=>t.players),teamOf=code=>TEAMS.find(t=>t.code===code),avg=t=>t.players.reduce((a,p)=>a+p.rating,0)/11;
const MY_TEAM={code:'D94',name:'DRAFT 94',flag:{h:['#efdc68','#25804b']}};
// Kits: original demo palettes (assets/kits.js) swapped by the engine, like the
// 1994 game. Each nation has its kit; the player picks one of three per run.
// If the opponent's shirt is too close to yours, it switches to a contrasting kit.
const TEAM_KIT={BRA:'Brazil',ARG:'Argentina',ITA:'!B2E',ALE:'!A2W',HOL:'!A6L',ROM:'!A4L',BUL:'!B0B',SUE:'!A4W',COL:'!A4T',ESP:'!A3S',NGA:'!A0D',MEX:'!A0M',EUA:'!A2E',BEL:'!A3B',IRL:'!B2S',
 FRA:'!A5S',BR8:'Brazil',CRO:'!A3Y',HO8:'!A6L',AR8:'Argentina',IT8:'!B2E',ING:'!A2E',AL8:'!A2W',DIN:'!A3L',CHI:'!A3S',PAR:'!A3W'};
const HOME_KITS={'Brazil':'Amarelo e azul','!A3L':'Vermelho e branco','!A5W':'Azul-marinho','!A7Q':'Preto','!A6L':'Laranja','!B2E':'Azul e branco','!A2W':'Branco e preto','!A0M':'Verde e branco','!A1S':'Azul-aço','!B4W':'Verde-água','!B5S':'Roxo','!A3S':'Vermelho e azul','!B0B':'Branco e verde','!B2I':'Grená'};
const ALT_KITS=['!A2B','!A7Q','!A3L','!B2E'];
const shirt=id=>window.COPA94?.kitColors(id)?.[128+7]||[128,128,128],far=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function awayKit(home,kit){const h=shirt(home);if(far(h,shirt(kit))>=110)return kit;return [...ALT_KITS].sort((a,b)=>far(h,shirt(b))-far(h,shirt(a)))[0]}
const artCache={};
function art(kit,gk){const key=kit+(gk?':gk':'');if(artCache[key])return artCache[key];const c=window.COPA94?.kitFrame(gk?633:3,kit);return c?artCache[key]=c:null}
function paintArt(root){root.querySelectorAll('canvas.spr').forEach(cv=>{const src=art(cv.dataset.kit,cv.dataset.gk==='1');if(!src)return;cv.width=src.width;cv.height=src.height;cv.getContext('2d').drawImage(src,0,0)})}
const rand=n=>Math.floor(Math.random()*n),shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};

let run=null,pending=null;
// Each run lives only in memory: nothing is saved. Leaving to the menu ends it.
function save(){}
function newRun(){const tiers=[...TEAMS].sort((a,b)=>avg(a)-avg(b)),pick=(from,to)=>{const opts=tiers.slice(from,to).filter(t=>!opp.includes(t.code));return opts[rand(opts.length)].code},opp=[];
 // Opponents get stronger each round, drawn from overlapping strength bands.
 for(let i=0;i<ROUNDS.length;i++){const a=Math.round(i*(tiers.length-5)/(ROUNDS.length-1));opp.push(pick(a,a+5))}
 run={econ:2,market:{},lastEarned:null,slots:Array(11).fill(null),coins:0,round:0,opponents:opp,results:[],status:'initials',code:null,form:null,formOptions:shuffle([...FORM_LIST]).slice(0,3),kitOptions:shuffle(Object.keys(HOME_KITS)).slice(0,3),kit:null,bench:[],energy:{},susp:{},inj:{},yellows:{},tactics:{press:'normal',width:'balanced'},mod:Object.keys(MODS)[rand(Object.keys(MODS).length)]};save()}
// A player who went to both Cups (Bebeto, Batistuta, Maldini...) can only be drafted once.
const used=()=>new Set([...run.slots.filter(Boolean),...(run.bench||[])].map(p=>p.name));
// Bench: three reserves (DEF, MID, FWD) drawn from the mid-rated pool once the XI is set.
// Run modifier: one per Copa, drawn at the start.
const MODS={chuva:['CHUVA','Gramado molhado: a bola corre mais.'],goleiro:['GOLEIRO ILUMINADO','Seu goleiro alcança e reage melhor.'],calor:['CALOR','O fôlego cai 40% mais rápido, para os dois times.'],artilheiro:['ARTILHEIRO','Cada gol vale 4 moedas.'],torcida:['TORCIDA A FAVOR','Seu time corre 3% mais.']};
const cpg=()=>run?.mod==='artilheiro'?4:COINS_PER_GOAL,clampN=(v,a,b)=>Math.min(b,Math.max(a,v));
// Attributes from rating + position + a fixed per-name variation: VEL, CHU, PAS, DES.
const ATTR_OFF={GK:[-6,-15,-5,0],DEF:[-2,-8,-3,5],MID:[0,-2,4,-2],FWD:[2,4,-2,-10]};
function hashN(s,k){let h=2166136261^(k*7919);for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return((h>>>0)%9)-4}
function attrs(p,bonus=0){const o=ATTR_OFF[p.group]||[0,0,0,0],[vel,chu,pas,des]=o.map((v,k)=>clampN(Math.round(p.rating+bonus+v+hashN(p.name,k)),45,99));return{vel,chu,pas,des}}
// Chemistry: 3+ from one nation = +1 each (5+ = +2); 8+ from the same Cup = +1 to them. Max +3.
function chem(){const xi=run.slots.filter(Boolean),by={},yr={},notes=[],bonus={};for(const p of xi){by[p.team]=(by[p.team]||0)+1;const y=teamOf(p.team).year;yr[y]=(yr[y]||0)+1}
 for(const [c,n] of Object.entries(by))if(n>=3){const b=n>=5?2:1;notes.push(teamOf(c).name+' ×'+n+' +'+b);for(const p of xi)if(p.team===c)bonus[p.name]=(bonus[p.name]||0)+b}
 for(const [y,n] of Object.entries(yr))if(n>=8){notes.push('Copa de '+y+' ×'+n+' +1');for(const p of xi)if(String(teamOf(p.team).year)===y)bonus[p.name]=(bonus[p.name]||0)+1}
 for(const k in bonus)bonus[k]=Math.min(3,bonus[k]);return{bonus,notes}}
// Suspensions (red, or 2 yellows across games) and injuries keep a player out; a reserve steps in.
const isOut=n=>(run.susp?.[n]||0)>0||(run.inj?.[n]||0)>0;
function lineup(){const taken=new Set(),swaps=[];const xi=run.slots.map((p,i)=>{if(i===0||!isOut(p.name))return p;const cands=(run.bench||[]).filter(b=>!taken.has(b.name)&&!isOut(b.name)),b=cands.find(b=>b.group===slotGroup(i))||cands[0];if(!b)return p;taken.add(b.name);swaps.push(p.name+' → '+b.name);return b});
 return{xi,bench:(run.bench||[]).filter(b=>!taken.has(b.name)&&!isOut(b.name)),swaps}}
const TACT={press:[['high','PRESSÃO ALTA'],['normal','NORMAL'],['low','RECUADO']],width:[['wide','PONTAS'],['balanced','EQUILIBRADO'],['narrow','PELO MEIO']]};
function tacticsHtml(){const t=run.tactics||(run.tactics={press:'normal',width:'balanced'});return `<div class="tactics"><span class="lbl">TÁTICA</span>${Object.entries(TACT).map(([k,list])=>`<div class="seg">${list.map(([v,l])=>`<button class="${t[k]===v?'on':''}" data-tk="${k}" data-tv="${v}">${l}</button>`).join('')}</div>`).join('')}</div>`}
function badge(p){if(!run)return '';if(run.susp?.[p.name])return '<em class="badge">SUSPENSO</em>';if(run.inj?.[p.name])return '<em class="badge inj">LESIONADO</em>';if(run.yellows?.[p.name])return '<em class="badge yel">1 AMARELO</em>';return ''}
function attrLine(p){if(!p.group)return '';const a=attrs(p);return `<span class="at" title="Velocidade, chute, passe, desarme">VEL ${a.vel} CHU ${a.chu}<br>PAS ${a.pas} DES ${a.des}</span>`}
function makeBench(){if(run.bench?.length)return;const u=used();run.bench=['DEF','MID','FWD'].map(g=>{const list=POOL.filter(p=>p.group===g&&!u.has(p.name)&&p.rating>=76&&p.rating<=83),p=list[rand(list.length)];if(p)u.add(p.name);return p}).filter(Boolean)}
const energyBar=p=>{const e=run?.energy?.[p.name];return e!=null&&e<.995?`<i class="en" style="--e:${Math.round(e*100)}%" title="Fôlego ${Math.round(e*100)}%"></i>`:''};
function benchHtml(){if(!run.bench?.length)return '';return `<div class="bench"><span class="lbl">BANCO</span><small>Troca grátis no mercado ou na pausa do jogo.</small><div class="row">${run.bench.map(p=>cardHtml(p,-1,'tabindex="-1" disabled','RES')).join('')}</div></div>`}
// First pick: stars of that position (best five, three shown). Later: three random cards.
function offer(slot,first){const g=slotGroup(slot),u=used(),list=POOL.filter(p=>p.group===g&&!u.has(p.name));
 if(first){const top=[];for(const p of [...list].sort((a,b)=>b.rating-a.rating))if(top.length<STARS&&!top.some(q=>q.name===p.name))top.push(p);return shuffle(top).slice(0,3)}return weighted(list,3)}
// Draft odds lean to weaker players: a 90+ card has 8% of a normal card weight, 85-89 30%, 82-84 65%.
const cardWeight=p=>p.rating>=90?.08:p.rating>=85?.3:p.rating>=82?.65:1;
// One card per person: a 94 and a 98 version never show side by side.
function weighted(list,n){const pool=[...list],out=[];while(out.length<n&&pool.length){let r=Math.random()*pool.reduce((a,p)=>a+cardWeight(p),0),i=0;for(;i<pool.length-1;i++){r-=cardWeight(pool[i]);if(r<=0)break}const got=pool.splice(i,1)[0];if(!out.some(q=>q.name===got.name))out.push(got)}return out}

// ---------- rendering ----------
function flagHtml(code){const t=teamOf(code)||MY_TEAM,f=t.flag;if(f==='bra')return '<i class="flag" style="background:#25804b;box-shadow:inset 0 0 0 3px #25804b,inset 0 0 0 6px #edda49"></i>';if(f==='arg')return '<i class="flag" style="background:linear-gradient(#87c3df 33%,#f2efe2 33% 66%,#87c3df 66%)"></i>';
 const [k,c]=Object.entries(f)[0];if(k==='cross')return `<i class="flag" style="background:linear-gradient(90deg,transparent 25%,${c[1]} 25% 40%,transparent 40%),linear-gradient(transparent 40%,${c[1]} 40% 60%,transparent 60%),${c[0]}"></i>`;
 const step=100/c.length,stops=c.map((x,i)=>`${x} ${i*step}% ${(i+1)*step}%`).join(',');return `<i class="flag" style="background:linear-gradient(${k==='v'?'90deg':'180deg'},${stops})"></i>`}
function cardHtml(p,slot,extra='',label){if(!p)return `<button class="card back" data-slot="${slot}" ${extra}><span class="pos">${slotLabel(slot)}</span><b>?</b><small>ABRIR</small></button>`;
 const tier=p.rating>=90?'gold':p.rating>=84?'silver':'bronze';return `<button class="card ${tier}" data-slot="${slot}" ${extra}><span class="pos">${label??slotLabel(slot)}</span><b class="ovr">${p.rating}</b><canvas class="spr" data-kit="${TEAM_KIT[p.team]}" data-gk="${slot===0?1:0}" width="18" height="33"></canvas><span class="nm">${p.name}</span><span class="ct">${flagHtml(p.team)}${teamOf(p.team).code}</span>${attrLine(p)}${energyBar(p)}${badge(p)}</button>`}
function formationHtml(clickable){const g=formSlots(run.form||'4-4-2').groups,line=k=>g.map((x,i)=>x===k?i:-1).filter(i=>i>=0),rows=[line('FWD'),line('MID'),line('DEF'),[0]];return '<div class="pitch">'+rows.map(r=>'<div class="row">'+r.map(i=>cardHtml(run.slots[i],i,clickable?'':'tabindex="-1"')).join('')+'</div>').join('')+'</div>'}
function show(html){const el=$('draft');el.innerHTML=html;paintArt(el);el.classList.remove('hidden');$('menu').classList.add('hidden')}
function hide(){$('draft').classList.add('hidden')}
function teamRating(){const ps=run.slots.filter(Boolean);return ps.length?Math.round(ps.reduce((a,p)=>a+p.rating,0)/ps.length):0}

const cleanCode=v=>(v||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,3);
function initialsScreen(){const last='';
 show(`<div class="result initials"><div class="eyebrow">DRAFT 94 · NOVA COPA</div><h2>Suas iniciais</h2><p>Três letras. Elas viram o nome do seu time no placar e na festa de campeão.</p><form id="dIni" autocomplete="off"><input id="dIniIn" maxlength="3" value="${cleanCode(last)}" aria-label="Três iniciais" spellcheck="false" inputmode="text"><button class="play" id="dIniGo" disabled>CONTINUAR ▶</button></form><p class="tot" id="dIniHint">Use letras de A a Z.</p></div>`);
 const inp=$('dIniIn'),go=$('dIniGo'),sync=()=>{inp.value=cleanCode(inp.value);go.disabled=inp.value.length!==3};sync();inp.oninput=sync;setTimeout(()=>inp.focus(),30);
 $('dIni').onsubmit=e=>{e.preventDefault();sync();if(go.disabled)return;run.code=inp.value;run.status='formation';formationScreen();return;draftScreen()}}
const myTeam=()=>({...MY_TEAM,code:run.code||MY_TEAM.code,name:run.code||MY_TEAM.name});
// Formation cards: a mini pitch per option (attack upwards), from the engine's coordinates.
function formDiagram(id){const pts=window.COPA94?.FORMS?.[id]||[];return '<div class="fdia">'+pts.map(([x,y],i)=>`<i class="${i===0?'gk':''}" style="left:${(y/680*100).toFixed(1)}%;bottom:${(x/540*92+2).toFixed(1)}%"></i>`).join('')+'</div>'}
function formationScreen(){if(!run.formOptions)run.formOptions=shuffle([...FORM_LIST]).slice(0,3);
 show(`<div class="dhead"><div><div class="eyebrow">DRAFT 94 · FORMAÇÃO</div><h2>Escolha o esquema</h2><p>Três formações sorteadas. As 11 cartas do draft seguem o esquema escolhido, e o time entra em campo nele.</p></div></div><div class="choices">${run.formOptions.map(f=>{const [d,m,a]=f.split('-');return `<button class="card form" data-form="${f}"><span class="pos">ESQUEMA</span><b class="fname">${f}</b>${formDiagram(f)}<span class="nm">${d} DEF · ${m} MEI · ${a} ATA</span></button>`}).join('')}</div>`);
 $('draft').querySelectorAll('[data-form]').forEach(b=>b.onclick=()=>{run.form=b.dataset.form;run.status='draft';save();draftScreen()})}
function draftScreen(){const filled=run.slots.filter(Boolean).length,first=filled===0;
 show(`<div class="dhead"><div><div class="eyebrow">DRAFT 94 · ${filled}/11 CARTAS</div><h2>${first?'Escolha a primeira posição':filled<11?'Abra a próxima carta':'Seleção montada'}</h2><p>${first?'A primeira carta aberta traz só craques da posição. As outras trazem três jogadores aleatórios.':filled<11?'Clique numa carta fechada para ver três opções.':'Média '+teamRating()+'. São 7 jogos eliminatórios: 3 eliminatórias, oitavas, quartas, semifinal e final.'}</p></div><div class="dside">${filled===11?'<button class="play" id="dStart">IR PARA A COPA ▶</button>':''}<button class="ghost" id="dQuit">Sair</button></div></div>${formationHtml(true)}`);
 $('draft').querySelectorAll('.card.back').forEach(b=>b.onclick=()=>pickScreen(+b.dataset.slot,first));
 $('dQuit').onclick=quit;if($('dStart'))$('dStart').onclick=()=>{run.status='kit';save();kitScreen()}}
function kitScreen(){makeBench();if(!run.kitOptions)run.kitOptions=shuffle(Object.keys(HOME_KITS)).slice(0,3);
 show(`<div class="dhead"><div><div class="eyebrow">UNIFORME DA RUN</div><h2>Escolha o uniforme do seu time</h2><p>Paletas originais da demo de 1994. O uniforme vale para a Copa inteira; se o adversário usar cores parecidas, ele troca para um uniforme reserva.</p></div></div><div class="choices">${run.kitOptions.map(k=>`<button class="card kit" data-kit="${k}"><span class="pos">KIT</span><canvas class="spr" data-kit="${k}" data-gk="0" width="18" height="33"></canvas><span class="nm">${HOME_KITS[k]||k}</span></button>`).join('')}</div>`);
 $('draft').querySelectorAll('[data-kit].card').forEach(b=>b.onclick=()=>{run.kit=b.dataset.kit;run.status='hub';save();hub()})}
const coin=(cls='')=>`<i class="coin ${cls}" aria-hidden="true"></i>`;
function pickScreen(slot,first){pending={slot,cards:offer(slot,first)};
 show(`<div class="dhead"><div><div class="eyebrow">${first?'PRIMEIRA CARTA · CRAQUES':'CARTA '+(run.slots.filter(Boolean).length+1)+'/11'}</div><h2>${slotLabel(slot)}: escolha um jogador</h2><p>Clique na carta que quer no seu time.</p></div></div>
 <div class="choices">${pending.cards.map((p,i)=>cardHtml(p,slot,`data-pick="${i}"`)).join('')}</div>`);
 $('draft').querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{run.slots[slot]=pending.cards[+b.dataset.pick];pending=null;save();draftScreen()})}
// Market: per round and position, three priced cards (sometimes a star). Buying
// replaces your player; cards you cannot afford are shown in red. Re-roll: 1 coin.
function marketOffer(slot){const g=slotGroup(slot),u=used(),list=POOL.filter(p=>p.group===g&&!u.has(p.name)),stars=[...list].sort((a,b)=>b.rating-a.rating).slice(0,STARS),out=[];
 if(Math.random()<MARKET_STAR&&stars.length)out.push(stars[rand(stars.length)]);for(const p of shuffle([...list]))if(out.length<3&&!out.some(q=>q.name===p.name))out.push(p);return shuffle(out)}
function marketFor(slot){run.market??={};const key=run.round+':'+slot;if(!run.market[key]){run.market[key]=marketOffer(slot);save()}return run.market[key]}
function priceTag(p){const c=price(p),short=c-run.coins;return `<span class="tag ${short>0?'no':''}">${coin()}${c}${short>0?`<em>FALTA ${short}</em>`:''}</span>`}
// Upgrades within reach: players of the slot's position, better than the current one,
// that the current coins can pay (for the 'market open' notices and the card glow).
function buy(slot,p){const c=price(p);if(c>run.coins)return false;run.coins-=c;run.slots[slot]=p;delete run.market[run.round+':'+slot];run.lastBuy={name:p.name,cost:c};save();return true}
// Signing reveal (market purchases only): black blurred backdrop, the card flips
// open and the new player celebrates with original frames for 4.3 s (arms up,
// cartwheel, backflip, dance) in your team's kit. Click / Enter / Space skips.
const seqOf=(a,z)=>Array.from({length:z-a+1},(_,i)=>a+i),REVEAL_TIME=4.3,REVEAL_SEQ=[[seqOf(488,499),1.2],[[575,576,577,578,580],.6],[[586,587,588,589,591],.6],[seqOf(618,626),1.9]];
function revealFrame(t){let acc=0;for(let i=0;i<REVEAL_SEQ.length;i++){const [seq,dur]=REVEAL_SEQ[i],last=i===REVEAL_SEQ.length-1;if(t<acc+dur||last){const k=Math.floor((t-acc)*10);return last?seq[k%seq.length]:seq[Math.min(k,seq.length-1)]}acc+=dur}}
function signingReveal(p,slot,cost,done){const vp=$('viewport'),kit=run.kit||TEAM_KIT[p.team],tier=p.rating>=90?'gold':p.rating>=84?'silver':'bronze',box=document.createElement('div');
 box.className='reveal';box.setAttribute('role','dialog');box.setAttribute('aria-label','Contratação de '+p.name);
 box.innerHTML=`<div class="rv-head"><span>CONTRATADO!</span></div><div class="rv-card"><div class="rv-inner"><div class="rv-back"><b>?</b></div><div class="rv-front card ${tier}"><span class="pos">${slotLabel(slot)}</span><b class="ovr">${p.rating}</b><canvas class="rv-stage" width="64" height="60"></canvas><span class="nm">${p.name}</span><span class="ct">${flagHtml(p.team)}${teamOf(p.team).name}</span></div></div></div><div class="rv-foot">${coin()} ${cost} · ${slotLabel(slot)}</div><div class="rv-skip">clique para continuar</div>`;
 vp.appendChild(box);const cv=box.querySelector('.rv-stage'),g=cv.getContext('2d'),F=window.MATCH_ASSETS.frames,cache={},t0=performance.now();g.imageSmoothingEnabled=false;let over=false;
 const frameArt=id=>cache[id]??=window.COPA94.kitFrame(id,kit);
 const finish=()=>{if(over)return;over=true;removeEventListener('keydown',key,true);box.classList.add('out');setTimeout(()=>{box.remove();done()},220)},key=e=>{if(['Enter','Space','Escape'].includes(e.code)){e.preventDefault();e.stopPropagation();finish()}};
 box.onclick=finish;addEventListener('keydown',key,true);requestAnimationFrame(()=>box.classList.add('open'));
 (function tick(){if(over)return;const t=(performance.now()-t0)/1000;if(t>=REVEAL_TIME){finish();return}
  const id=revealFrame(Math.max(0,t-.55)),f=F['SHAPES_'+String(id).padStart(4,'0')],art=frameArt(id);g.clearRect(0,0,64,60);
  g.fillStyle='rgba(0,0,0,.18)';g.beginPath();g.ellipse(32,55,11,3,0,0,Math.PI*2);g.fill();
  if(art&&f){const ax=f.anchor[0]>127?f.anchor[0]-256:f.anchor[0],ay=f.anchor[1]>127?f.anchor[1]-256:f.anchor[1];g.drawImage(art,32-ax,55-ay)}
  requestAnimationFrame(tick)})()}
function marketScreen(slot){const cur=run.slots[slot],cards=marketFor(slot);
 show(`<div class="dhead"><div><div class="eyebrow">MERCADO · ${ROUNDS[run.round]} · ${slotLabel(slot)}</div><h2>Trocar ${cur.name}?</h2><p>Compre uma das cartas para substituir o atual. O preço vem da nota do jogador. O que você não pode pagar fica em vermelho.</p></div><div class="dside"><div class="coins">${coin('lg')} ${run.coins}<small>SUAS MOEDAS</small></div></div></div>
 <div class="market"><div class="current"><span class="lbl">ATUAL</span>${cardHtml(cur,slot,'tabindex="-1" disabled')}</div><div class="arrow">→</div>
 <div class="offers">${cards.map((p,i)=>{const ok=price(p)<=run.coins;return `<div class="offer ${ok?'':'cant'}">${cardHtml(p,slot,`data-buy="${i}" ${ok?'':'aria-disabled="true"'}`)}${priceTag(p)}</div>`}).join('')}</div></div>
 ${slot&&run.bench?.length?`<div class="benchswap"><span class="lbl">DO BANCO · GRÁTIS</span><div class="offers">${run.bench.map((p,j)=>`<div class="offer">${cardHtml(p,slot,`data-bench="${j}"`,'RES')}<span class="tag free">TROCAR</span></div>`).join('')}</div></div>`:''}
 <div class="mfoot"><button class="ghost" id="dReroll" ${run.coins<REROLL_COST?'disabled':''}>Re-sortear cartas · ${coin()} ${REROLL_COST}</button><button class="play" id="dBack">VOLTAR</button></div>`);
 $('draft').querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{const p=cards[+b.dataset.buy],c=price(p),box=b.closest('.offer');if(c>run.coins){box.classList.remove('shake');void box.offsetWidth;box.classList.add('shake');return}
  if(buy(slot,p))signingReveal(p,slot,c,hub)});
 $('draft').querySelectorAll('[data-bench]').forEach(b=>b.onclick=()=>{const j=+b.dataset.bench,inn=run.bench[j];run.bench[j]=run.slots[slot];run.slots[slot]=inn;hub()});
 $('dReroll').onclick=()=>{if(run.coins<REROLL_COST)return;run.coins-=REROLL_COST;run.market[run.round+':'+slot]=marketOffer(slot);save();marketScreen(slot)};$('dBack').onclick=hub}
// Market explanation modal: how swapping works, nothing about whom to buy.
function marketTip(){run.showTip=false;const m=document.createElement('div');m.className='tipmodal';m.setAttribute('role','dialog');m.setAttribute('aria-label','Mercado');
 m.innerHTML=`<div class="tipbox"><div class="eyebrow">MERCADO ABERTO</div><h3>Você pode trocar jogadores</h3><p>Clique numa carta do seu time para ver três jogadores à venda naquela posição. Comprar substitui o jogador atual; o preço depende da nota.</p><p>Você tem ${coin()} <b>${run.coins}</b>. Cada gol vale ${coin()} ${cpg()}, e re-sortear as cartas de uma posição custa ${coin()} ${REROLL_COST}.</p><label><input type="checkbox" id="tipHide"> Não mostrar de novo nesta Copa</label><button class="play" id="tipOk">ENTENDI</button></div>`;
 $('draft').appendChild(m);const close=()=>{if($('tipHide')?.checked)run.hideTip=true;m.remove();removeEventListener('keydown',key,true)},key=e=>{if(['Enter','Escape','Space'].includes(e.code)&&e.target?.id!=='tipHide'){e.preventDefault();e.stopPropagation();close()}};
 $('tipOk').onclick=close;m.onclick=e=>{if(e.target===m)close()};addEventListener('keydown',key,true);requestAnimationFrame(()=>$('tipOk')?.focus())}
function hubNotes(){const c=chem(),l=lineup(),m=MODS[run.mod];return (m?`<div class="news mod"><b>${m[0]}</b> · ${m[1]}</div>`:'')+(c.notes.length?`<div class="news">Química: ${c.notes.join(' · ')}</div>`:'')+(l.swaps.length?`<div class="news warn">Fora do próximo jogo: ${l.swaps.join(' · ')}</div>`:'')}
function hub(){const r=run.round,opp=teamOf(run.opponents[r]);
 const bracket=ROUNDS.map((name,i)=>{const res=run.results[i],o=teamOf(run.opponents[i]);return `<li class="${i<r?'done':i===r?'now':''}"><span>${name}</span>${flagHtml(o.code)}<b>${i<=r?o.name:'???'}</b><em>${res?res.text:i===r?'PRÓXIMO':''}</em></li>`}).join('');
 const news=run.lastBuy?`<div class="news">Contratado: <b>${run.lastBuy.name}</b> por ${coin()} ${run.lastBuy.cost}</div>`:run.lastEarned!=null?`<div class="news">Último jogo: <b>+${run.lastEarned}</b> ${coin()}</div>`:'';run.lastBuy=null;
 show(`<div class="dhead"><div><div class="eyebrow">COPA DRAFT 94 · ${ROUNDS[r]}</div><h2>Próximo: ${opp.name}</h2><p>Média do seu time ${teamRating()} × ${Math.round(avg(opp))} do adversário. Cada gol vale ${coin()} ${cpg()}.</p>${news}${hubNotes()}</div><div class="dside"><div class="coins">${coin('lg')} ${run.coins}<small>MOEDAS</small></div><button class="play" id="dPlay">JOGAR ${ROUNDS[r]} ▶</button><button class="ghost" id="dQuit">Abandonar</button></div></div>
 <div class="hubgrid"><div class="lcol"><ol class="bracket">${bracket}</ol>${tacticsHtml()}${benchHtml()}</div>${formationHtml(true)}</div>`);
 $('draft').querySelectorAll('.pitch .card').forEach(b=>{b.onclick=()=>marketScreen(+b.dataset.slot)});
 $('draft').querySelectorAll('[data-tk]').forEach(b=>b.onclick=()=>{run.tactics[b.dataset.tk]=b.dataset.tv;hub()});$('dPlay').onclick=play;if(run.showTip)marketTip();$('dQuit').onclick=()=>{if(confirm('Abandonar esta Copa? O time e as moedas serão perdidos.'))quit()}}
function play(){const opp=teamOf(run.opponents[run.round]),l=lineup(),c=chem(),en=n=>run.energy?.[n]??1;hide();
 // the absent serve this game
 for(const k of ['susp','inj'])for(const n in run[k]||{}){if(--run[k][n]<=0)delete run[k][n]}
 window.COPA94.start({knockout:true,final:run.round===LAST,press:PRESS[run.round]??.3,round:ROUNDS[run.round],tactics:{...run.tactics},mods:{rain:run.mod==='chuva',keeper:run.mod==='goleiro',heat:run.mod==='calor',crowd:run.mod==='torcida'},teams:[{...myTeam(),formation:run.form||'4-4-2',kit:run.kit||'Brazil',players:l.xi.map((p,i)=>{const b=c.bonus[p.name]||0;return{name:p.name,rating:p.rating+b,num:NUMS[i],energy:en(p.name),...attrs(p,b)}}),bench:l.bench.map(p=>({name:p.name,rating:p.rating,energy:en(p.name),...attrs(p)}))},{code:opp.code,name:opp.name,flag:opp.flag,kit:awayKit(run.kit||'Brazil',TEAM_KIT[opp.code]),players:opp.players.map(p=>({...p,...attrs(p)}))}],onEnd:ended});$('game').focus()}
// Fatigue between games: energy reported by the engine, +20% recovery for everyone.
function rest(res){run.energy??={};run.susp??={};run.inj??={};run.yellows??={};for(const e of res.energy||[]){run.energy[e.name]=e.energy;if(e.red){run.susp[e.name]=1;run.yellows[e.name]=0}else if(e.cards){run.yellows[e.name]=(run.yellows[e.name]||0)+e.cards;if(run.yellows[e.name]>=2){run.susp[e.name]=1;run.yellows[e.name]=0}}if(e.injured)run.inj[e.name]=1+(Math.random()<.3?1:0)}
 for(const n in run.yellows)if(!run.yellows[n])delete run.yellows[n];for(const k in run.energy)run.energy[k]=Math.min(1,run.energy[k]+.2)}
function ended(res){rest(res);const r=run.round,goals=res.score[0],earned=goals*cpg(),before=run.coins;run.coins+=earned;run.lastEarned=earned;
 const text=`${res.score[0]}×${res.score[1]}${res.pens?` (pên. ${res.pens[0]}×${res.pens[1]})`:res.goldenGoal?' (gol de ouro)':''}`;run.results[r]={text,won:res.won};
 const opp=teamOf(run.opponents[r]);let head,body,next;
 if(!res.won){run.status='out';head='Eliminado.';body=`Caiu ${/^(OITAVAS|QUARTAS)/.test(ROUNDS[r])?'nas':'na'} ${ROUNDS[r].toLowerCase()} para ${opp.name}: ${text}.`;next='NOVO DRAFT ▶'}
 else if(r===LAST){run.status='champion';head='Campeão!';body=`Final contra ${opp.name}: ${text}. Sua seleção venceu as ${ROUNDS.length} partidas.`;next='NOVO DRAFT ▶'}
 else{run.round++;run.showTip=!run.hideTip;head='Classificado.';body=`${text} contra ${opp.name}. Próxima fase: ${ROUNDS[run.round].toLowerCase()}.`;next='CONTINUAR ▶'}
 const noteHtml='';
 save();setTimeout(()=>{show(`<div class="result"><div class="eyebrow">${ROUNDS[r]} · FIM DE JOGO</div><h2>${head}</h2><p>${body}</p>
  <div class="earn"><div class="big">${coin('xl')}<b id="dEarn">+0</b></div><div class="calc">${goals} gol${goals===1?'':'s'} × ${coin()} ${cpg()} = <b>+${earned}</b></div><div class="calc">Saldo: ${coin()} ${before} → <b>${run.coins}</b></div></div>${noteHtml}
  <button class="play" id="dNext">${next}</button> <button class="ghost" id="dQuit">Menu</button></div>`);
  let k=0;const el=$('dEarn'),tick=()=>{if(!el||!el.isConnected)return;el.textContent='+'+k;if(k<earned){k++;setTimeout(tick,Math.max(40,500/(earned||1)))}};tick();
  $('dNext').onclick=()=>{if(run.status==='out'||run.status==='champion'){newRun();initialsScreen()}else hub()};$('dQuit').onclick=quit},1600)}
function quit(){run=null;pending=null;hide();window.COPA94.stop();$('menu').classList.remove('hidden')}
function open(){if(!window.COPA94?.ready)return;newRun();initialsScreen()}
function init(){try{localStorage.removeItem('copa94-draft');localStorage.removeItem('copa94-initials')}catch{}
 // Leaving a match from the pause menu ends the run.
 document.addEventListener('copa94-exit',()=>{run=null;pending=null;hide()});const b=$('draftBtn');if(!b)return;b.disabled=false;b.textContent='JOGAR ▶';b.onclick=open}
if(window.COPA94?.ready)init();else document.addEventListener('copa94-ready',init);
window.DRAFT94={attrs,chem,lineup,MODS,cpg,makeBench,rest,marketTip,formSlots,FORM_LIST,slotGroup,buy,ROUNDS,cardWeight,price,marketOffer,COINS_PER_GOAL,cleanCode,TEAM_KIT,HOME_KITS,awayKit,TEAMS,POOL,offer:(slot,first)=>offer(slot,first),newRun,get run(){return run},set run(v){run=v}};
})();
