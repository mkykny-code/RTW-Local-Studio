// Oynanabilir şehir durumu: inşaat, üretim, eğitim, vergi, ordu ve yürüyüş. Bütün sayılar özgün kurallardan (game-rules, economy-rules) ve Vault tablolarından gelir.
// Saf ve belirlenimci: saat, ağ, rastgelelik yoktur; zamanı çağıran verir (tam saniye). SAVAŞ HESAPLANMAZ: dolu kareye varan ordu "savaş bekliyor" durumunda kalır.
// Çıkarımlar (istemcide açık yazmaz): Meclis 1. seviyede başlar; vergi toplama tek hak harcar; karelerin gelirini çağıran verir.
import * as G from './game-rules.mjs';
import * as E from './economy-rules.mjs';
import {MAX_TROOPS} from './combat-bonuses.mjs';
const NAMES={1:'lumber',2:'stone',3:'iron',4:'food'},GOLD=25,int=Math.trunc,no=(reason,more={})=>({ok:false,reason,...more}),whole=v=>Number.isSafeInteger(v);
export const REALM_VERSION=1,MARCH_RANGE=50,HALL=10;
// UserData.getFaction…Rate: her fraksiyonun ilk etkisi; değer 10000 = %100.
const factionRate=(f,id)=>f.effect[0]?.[0]===id?f.effect[0][1]/10000:0;
// BuildData.isOwnBuild: ortak bina ya da kendi fraksiyonu.
export const ownBuild=(b,factionId)=>b.faction_id.includes(0)||b.faction_id.includes(factionId);
const pairs=t=>String(t).split(';').filter(Boolean).map(x=>x.split(',').map(Number));
export function createRealm({tables,factionId,home,now,heroes=[],field=()=>({})}){
 const {build,build_level:levels,faction,troop,hero}=tables,f=faction[factionId];
 if(!f||f.open_status!==1)throw Error('Fraksiyon açık değil');if(!whole(now)||now<0)throw Error('Zaman tam saniye olmalı');if(!whole(home)||home<10001)throw Error('Konum');
 let s;const reset=()=>{
  const start=Object.fromEntries(pairs(f.init_res));
  s={version:REALM_VERSION,faction:factionId,home,now,stock:{},gold:start[GOLD]||0,builds:{[HALL]:1,...Object.fromEntries(pairs(f.initial_buildings))},building:[],training:[],troops:Object.fromEntries(f.init_troops.map(([id,n])=>[id,n])),armies:[],heroes:{},taxAt:now-3*G.LIMITS.taxInterval,nextId:1};
  for(const [k,n] of Object.entries(NAMES))s.stock[n]={amount:start[k]||0,at:now};
  for(const h of heroes)addHero(h);
 };
 function addHero({heroid,level=1}){const h=hero[heroid];if(!h?.is_release)throw Error('Komutan yayınlanmamış '+heroid);G.commandAtLevel(h,level);s.heroes[heroid]={level,vitality:G.LIMITS.vitalityMax,at:s.now}}
 // BuildData.getRealEffectValue: eğitim kuyruğu ve tek seferlik eğitim komutası, bina etkisine taban eklenerek bulunur (1 ve 100).
 const city=()=>{const c=E.cityEffects(s.builds,levels);return {...c,storage:c.storage||0,recruitQueues:(c.recruitQueue||0)+E.ECONOMY.recruitQueues,recruitCommand:(c.recruitCommand||0)+E.ECONOMY.recruitCommandBase,barracks:c.barracks||0}};
 const perHour=(name,c)=>G.productionPerHour({field:field(s)[name]||0,build:c[name]||0,faction:factionRate(f,8019)*100});
 const amount=(name,c=city(),at=s.now)=>G.stockAfter(s.stock[name].amount,perHour(name,c),at-s.stock[name].at,c.storage);
 const settle=()=>{const c=city();for(const n of Object.values(NAMES))s.stock[n]={amount:amount(n,c),at:s.now}};
 const spend=cost=>{settle();for(const [n,v] of Object.entries(cost))if(n==='gold')s.gold-=v;else s.stock[n].amount-=v};
 const short=cost=>Object.entries(cost).filter(([n,v])=>(n==='gold'?s.gold:amount(n))<v).map(([n,v])=>({resource:n,missing:Math.ceil(v-(n==='gold'?s.gold:amount(n)))}));
 const refund=cost=>{settle();const c=city();for(const [n,v] of Object.entries(cost)){const back=int(v*E.ECONOMY.cancelRefund);if(n==='gold')s.gold+=back;else s.stock[n].amount=Math.max(s.stock[n].amount,Math.min(Math.max(c.storage,s.stock[n].amount),s.stock[n].amount+back))}};
 // Kışlada yer tutanlar: bekleyen, eğitimdeki ve ordudaki askerler (TroopData.getUsedCommand).
 const used=()=>E.usedCommand([...Object.entries(s.troops),...s.training.map(t=>[t.troop,t.soldiers]),...s.armies.flatMap(a=>Object.entries(a.troops))].map(([id,soldiers])=>({troop:troop[id],soldiers})));
 const unlocked=()=>{const out=new Set();for(const [id,lv] of Object.entries(s.builds))for(let l=1;l<=lv;l++)for(const [e,p] of levels[id*100+l]?.effect||[])if(e===2002)out.add(p);return out};
 const vit=(h,at=s.now)=>Math.min(G.vitalityMax(),h.vitality+(at-h.at)*G.vitalityRate(G.LIMITS.vitalityPerSecond,factionRate(f,8021)));
 // Olaylar bitiş zamanına göre, eşitse kayıt sırasına göre işlenir; üretim her olayda o ana kadar kapatılır.
 function advance(to){
  if(!whole(to)||to<s.now)throw Error('Zaman geri gidemez');const done=[];
  for(;;){
   const next=[...s.building.map(x=>['bina',x,x.end]),...s.training.map(x=>['eğitim',x,x.end]),...s.armies.filter(a=>a.march).map(x=>['varış',x,x.march.end])].filter(x=>x[2]<=to).sort((a,b)=>a[2]-b[2]||a[1].id-b[1].id)[0];if(!next)break;
   const [kind,x,end]=next;s.now=end;
   if(kind==='bina'){settle();s.builds[x.build]=x.level;s.building=s.building.filter(q=>q!==x);done.push({kind,at:end,build:x.build,level:x.level})}
   else if(kind==='eğitim'){s.troops[x.troop]=(s.troops[x.troop]||0)+x.soldiers;s.training=s.training.filter(q=>q!==x);done.push({kind,at:end,troop:x.troop,soldiers:x.soldiers})}
   else{const m=x.march;x.at=m.to;x.march=null;x.state=m.to===s.home?'evde':m.occupied?'savaş bekliyor':'vardı';done.push({kind,at:end,army:x.id,to:m.to,state:x.state})}
  }
  s.now=to;return done;
 }
 function buildOption(id){
  const b=build[id];if(!b||b.city_type!==1)return no('bina yok');if(s.building.some(q=>q.build===b.build_id))return no('bu bina zaten yapılıyor');
  const step=E.nextBuildStep(b,levels,s.builds,f);if(!step.allowed)return no(step.reason,{missing:step.missing});
  const c=G.buildCost(levels,b.build_id,step.level,{ownFaction:ownBuild(b,factionId),costReduction:factionRate(f,1115),timeReduction:factionRate(f,8017)}),cost={};
  for(const [t,n] of c.resources){const name=t===GOLD?'gold':NAMES[t];if(!name)return no('bilinmeyen kaynak '+t);if(n)cost[name]=n}
  const missing=short(cost),option={level:step.level,cost,seconds:Math.ceil(c.seconds)};if(s.building.length>=E.ECONOMY.buildQueues)return no('inşaat kuyruğu dolu',option);return missing.length?no('kaynak yetersiz',{...option,missing}):{ok:true,...option};
 }
 function startBuild(id){const o=buildOption(id);if(!o.ok)return o;spend(o.cost);const q={id:s.nextId++,build:Number(id),level:o.level,cost:o.cost,start:s.now,end:s.now+o.seconds};s.building.push(q);return {ok:true,id:q.id,end:q.end}}
 function cancelBuild(id){const q=s.building.find(q=>q.id===id);if(!q)return no('kuyrukta yok');s.building=s.building.filter(x=>x!==q);refund(q.cost);return {ok:true}}
 function trainOption(id){
  const t=troop[id];if(!t)return no('birlik yok');if(!unlocked().has(t.troop_id))return no('birlik kilitli');const c=city();if(s.training.some(q=>q.troop===t.troop_id))return no('bu birlik zaten eğitiliyor');
  const cut=factionRate(f,8018),stock={gold:s.gold};for(const n of Object.values(NAMES))stock[n]=amount(n,c);
  const max=E.maxRecruit(t,stock,{room:E.barracksRoom(t,c.barracks,used()),commandMax:c.recruitCommand,factionReduction:cut});return s.training.length>=c.recruitQueues?no('eğitim kuyruğu dolu',{max}):max<1?no('kaynak veya kışla yetersiz',{max}):{ok:true,max};
 }
 function train(id,soldiers){
  const o=trainOption(id);if(!o.ok)return o;if(!whole(soldiers)||soldiers<1||soldiers>o.max)return no('asker sayısı',{max:o.max});const t=troop[id],c=city();
  // İstemci bedeli kesirli gösterir; sunucunun yuvarlaması bilinmiyor. Oyuncu lehine olmayan yön seçildi: yukarı.
  const cost=Object.fromEntries(Object.entries(E.recruitCost(t,soldiers,factionRate(f,8018))).filter(([,v])=>v>0).map(([n,v])=>[n,Math.ceil(v-1e-6)])),missing=short(cost);if(missing.length)return no('kaynak yetersiz',{missing,max:o.max});
  const seconds=E.trainingSeconds(G.recruitSeconds(t,soldiers,[(c.recruitTimeLess||0)/10000,E.troopTimeReduction(s.builds,levels,t.troop_id),factionRate(f,8016)]),soldiers);
  spend(cost);const q={id:s.nextId++,troop:t.troop_id,soldiers,cost,start:s.now,end:s.now+seconds};s.training.push(q);return {ok:true,id:q.id,end:q.end};
 }
 function cancelTraining(id){const q=s.training.find(q=>q.id===id);if(!q)return no('kuyrukta yok');s.training=s.training.filter(x=>x!==q);refund(q.cost);return {ok:true}}
 // TaxData.update: yarım saniye payı vardır; en çok 5 hak birikir.
 const taxes=()=>G.taxCount(Math.max(0,s.now-s.taxAt-.5));
 function collectTax(){const n=taxes(),gold=city().taxGold||0;if(!n)return no('vergi hazır değil',{wait:Math.ceil(s.taxAt+.5+G.LIMITS.taxInterval-s.now)});if(!gold)return no('vergi binası yok');s.taxAt=n>=G.LIMITS.taxMax?s.now-(n-1)*G.LIMITS.taxInterval-1:s.taxAt+G.LIMITS.taxInterval;s.gold+=gold;return {ok:true,gold,left:taxes()}}
 function commandOf(heroid){return G.commandAtLevel(hero[heroid],s.heroes[heroid].level)+int((city().heroCommand||0)/100)}
 function createArmy(heroid,troops){
  if(!s.heroes[heroid])return no('komutan yok');if(s.armies.some(a=>a.hero===Number(heroid)))return no('komutanın ordusu var');const list=Object.entries(troops||{});
  if(!list.length||list.length>MAX_TROOPS)return no('1–'+MAX_TROOPS+' birlik gerekli');if(list.some(([id,n])=>!troop[id]||!whole(n)||n<1||n>(s.troops[id]||0)))return no('asker sayısı');
  const need=list.reduce((n,[id,c])=>n+G.commandCost(c,troop[id]),0),have=commandOf(heroid);if(need>have)return no('komuta yetersiz',{need,have});
  for(const [id,n] of list){s.troops[id]-=n;if(!s.troops[id])delete s.troops[id]}const a={id:s.nextId++,hero:Number(heroid),troops:Object.fromEntries(list),at:s.home,state:'evde',march:null};s.armies.push(a);return {ok:true,id:a.id,need,have};
 }
 // Komutan ekranındaki seviye şehre buradan geçer. Ordunun askeri yeni komutaya sığmıyorsa seviye düşmez.
 function hireHero(heroid,level=1){if(s.heroes[heroid])return no('komutan zaten var');try{addHero({heroid,level})}catch(e){return no(e.message)}return {ok:true}}
 function setHeroLevel(heroid,level){const h=s.heroes[heroid];if(!h)return no('komutan yok');if(!Number.isSafeInteger(level)||level<1||level>G.LIMITS.heroLevel)return no('seviye 1–'+G.LIMITS.heroLevel);const old=h.level;h.level=level;const a=s.armies.find(a=>a.hero===Number(heroid));if(a&&Object.entries(a.troops).reduce((n,[t,c])=>n+G.commandCost(c,troop[t]),0)>commandOf(heroid)){h.level=old;return no('ordu bu seviyenin komutasını aşıyor')}return {ok:true,command:commandOf(heroid)}}
 // Şehirdeki ordunun askerini değiştirir; yeni diziliş geçersizse eskisi olduğu gibi kalır.
 function setTroops(id,troops){const i=s.armies.findIndex(a=>a.id===id);if(i<0)return no('ordu yok');const a=s.armies[i];if(a.march||a.at!==s.home)return no('ordu şehirde değil');const keep=clone(),r=(dissolve(id),createArmy(a.hero,troops));if(!r.ok){s=keep;return r}const made=s.armies.pop();s.armies.splice(i,0,{...made,id});s.nextId=keep.nextId;return {ok:true,id}}
 function dissolve(id){const a=s.armies.find(a=>a.id===id);if(!a)return no('ordu yok');if(a.march||a.at!==s.home)return no('ordu şehirde değil');for(const [t,n] of Object.entries(a.troops))s.troops[t]=(s.troops[t]||0)+n;s.armies=s.armies.filter(x=>x!==a);return {ok:true}}
 // speed verilmezse en yavaş birliğin tablo hızı kullanılır. Oyunda ordunun hızı komutan ve fraksiyon ekleriyle sunucudan gelir; bu yüzden estimated:true döner.
 function marchOption(id,to,{speed,transfer=false,ownTerritory=false}={}){
  const a=s.armies.find(a=>a.id===id);if(!a)return no('ordu yok');if(a.march)return no('ordu yolda');if(!whole(to)||to<10001||to===a.at)return no('hedef');// OpPanelBase.isInRange: menzil ordunun bağlı olduğu şehirden ölçülür, bulunduğu yerden değil.
  const d=G.distance(s.home,to);if(Math.ceil(d*10)/10>MARCH_RANGE)return no('menzil dışında',{distance:d,range:MARCH_RANGE});
  const h=s.heroes[a.hero];if(!G.canMove(int(vit(h)/10000)))return no('zindelik yetersiz',{wait:Math.ceil(G.secondsUntilMove(vit(h),G.vitalityRate(G.LIMITS.vitalityPerSecond,factionRate(f,8021))))});
  const raw=speed??Math.min(...Object.keys(a.troops).map(t=>troop[t].speed_base)),seconds=G.marchSeconds(a.at,to,raw,{transfer,ownTerritory});return seconds?{ok:true,seconds,distance:G.distance(a.at,to),estimated:speed===undefined}:no('hız yok');
 }
 function march(id,to,options={}){const o=marchOption(id,to,options);if(!o.ok)return o;const a=s.armies.find(a=>a.id===id),h=s.heroes[a.hero];h.vitality=vit(h)-G.vitalityCost();h.at=s.now;a.march={from:a.at,to,start:s.now,end:s.now+o.seconds,occupied:options.occupied===true};a.state='yolda';return {ok:true,end:a.march.end,estimated:o.estimated}}
 const clone=()=>JSON.parse(JSON.stringify(s));
 function view(){
  const c=city();return {now:s.now,faction:factionId,storage:c.storage,gold:s.gold,resources:Object.fromEntries(Object.values(NAMES).map(n=>[n,{amount:amount(n,c),perHour:perHour(n,c)}])),builds:{...s.builds},building:clone().building,training:clone().training,troops:{...s.troops},unlocked:[...unlocked()],
   barracks:{used:used(),total:(E.ECONOMY.barracksBase+c.barracks)/100},queues:{build:E.ECONOMY.buildQueues,train:c.recruitQueues},taxes:{ready:taxes(),gold:c.taxGold||0},
   heroes:Object.fromEntries(Object.entries(s.heroes).map(([id,h])=>[id,{level:h.level,command:commandOf(id),vitality:int(vit(h)/10000)}])),
   armies:s.armies.map(a=>{const p=a.march?(s.now-a.march.start)/(a.march.end-a.march.start):0,m=a.march&&[G.widToXY(a.march.from),G.widToXY(a.march.to)];return {...a,troops:{...a.troops},march:a.march&&{...a.march},x:m?m[0].x+(m[1].x-m[0].x)*p:G.widToXY(a.at).x,y:m?m[0].y+(m[1].y-m[0].y)*p:G.widToXY(a.at).y}})};
 }
 // Kayıt, uygulanmadan önce bütünüyle denetlenir; tek bozuk alan bütün kaydı reddettirir ve eldeki durum değişmez.
 function restore(d){
  const nat=(v,max=Number.MAX_SAFE_INTEGER)=>whole(v)&&v>=0&&v<=max,obj=o=>o&&typeof o==='object'&&!Array.isArray(o),each=(o,fn)=>obj(o)&&Object.entries(o).every(([k,v])=>/^\d+$/.test(k)&&fn(k,v)),cost=o=>obj(o)&&Object.entries(o).every(([k,v])=>(k==='gold'||Object.values(NAMES).includes(k))&&nat(v)),ids=new Set(),id=v=>nat(v,d.nextId-1)&&v>0&&!ids.has(v)&&!!ids.add(v),span=q=>nat(q.start,d.now)&&nat(q.end)&&q.end>d.now;
  const good=obj(d)&&d.version===REALM_VERSION&&d.faction===factionId&&nat(d.now)&&whole(d.home)&&d.home===home&&nat(d.gold)&&whole(d.nextId)&&d.nextId>0&&Number.isFinite(d.taxAt)&&d.taxAt<=d.now&&obj(d.stock)&&Object.values(NAMES).every(n=>nat(d.stock[n]?.amount)&&nat(d.stock[n].at,d.now))
   &&each(d.builds,(k,v)=>build[k]?.city_type===1&&nat(v,build[k].max_level))&&each(d.troops,(k,v)=>troop[k]&&nat(v))&&each(d.heroes,(k,v)=>hero[k]?.is_release&&whole(v.level)&&v.level>0&&v.level<=G.LIMITS.heroLevel&&Number.isFinite(v.vitality)&&v.vitality>=0&&v.vitality<=G.vitalityMax()&&nat(v.at,d.now))
   &&[d.building,d.training,d.armies].every(Array.isArray)&&d.building.length<=E.ECONOMY.buildQueues&&d.building.every(q=>obj(q)&&id(q.id)&&levels[q.build*100+q.level]&&q.level===(d.builds[q.build]||0)+1&&cost(q.cost)&&span(q))&&new Set(d.building.map(q=>q.build)).size===d.building.length
   &&d.training.every(q=>obj(q)&&id(q.id)&&troop[q.troop]&&nat(q.soldiers)&&q.soldiers>0&&cost(q.cost)&&span(q))&&new Set(d.training.map(q=>q.troop)).size===d.training.length
   &&d.armies.every(a=>obj(a)&&id(a.id)&&d.heroes[a.hero]&&each(a.troops,(k,v)=>troop[k]&&nat(v)&&v>0)&&Object.keys(a.troops).length>=1&&Object.keys(a.troops).length<=MAX_TROOPS&&whole(a.at)&&['evde','yolda','vardı','savaş bekliyor'].includes(a.state)&&(a.march===null?a.state!=='yolda':a.state==='yolda'&&obj(a.march)&&span(a.march)&&whole(a.march.to)&&a.march.from===a.at))&&new Set(d.armies.map(a=>a.hero)).size===d.armies.length;
  if(!good)return false;s=JSON.parse(JSON.stringify(d));return true;
 }
 s={now};reset();
 return {advance,view,buildOption,startBuild,cancelBuild,trainOption,train,cancelTraining,collectTax,createArmy,dissolve,setTroops,hireHero,setHeroLevel,marchOption,march,snapshot:clone,restore};
}
