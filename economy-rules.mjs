// Bina, teknoloji, üretim ve tüketim kuralları. Veri içermez; satırlar Vault tablolarından gelir. game-rules.mjs dosyasını tamamlar.
// Kaynak işlev her kuralın üstünde. Sunucunun gerçekte uyguladığı sonuç ölçülmedi; bunlar istemcinin gösterdiği ve denetlediği değerlerdir.
const int=Math.trunc,num=v=>{if(typeof v!=='number'||!Number.isFinite(v))throw Error('Sayı gerekli');return v};
export const ECONOMY=Object.freeze({buildQueues:2,techQueues:1,recruitQueues:1,paidQueueSeconds:2592000,cancelRefund:.8,gatherSeconds:1800,gatherMinSeconds:60,gatherMinLandLevel:2,manoeuvreUnitSeconds:10,marchOrders:1000,barracksBase:2000,recruitCommandBase:100,ringPowerSeconds:86400});
export const RES=Object.freeze({lumber:1,stone:2,iron:3,food:4,power:5});
const level=(owned,id)=>owned[id]||0,pairs=(row,from)=>{const o=[];for(let i=from;i+1<row.length;i+=2)o.push([row[i],row[i+1]]);return o};
// BuildData.checkPreLimit: her koşul. checkFactionLimit: yalnız kendi fraksiyon satırları, satırdaki her çift.
// checkchooseLimt: kendi satırı varsa çiftlerden EN AZ BİRİ; satır yoksa koşul yoktur.
export function missingConditions({all=[],faction=[],choose=[]},owned,factionId){
 const missing=all.filter(([id,lv])=>level(owned,id)<lv).map(([build,lv])=>({build,level:lv}));
 for(const row of faction)if(row[0]===factionId)for(const [build,lv] of pairs(row,1))if(level(owned,build)<lv)missing.push({build,level:lv});
 const own=choose.filter(r=>r[0]===factionId);
 if(own.length&&!own.some(r=>pairs(r,1).some(([id,lv])=>level(owned,id)>=lv)))missing.push({anyOf:own.flatMap(r=>pairs(r,1)).map(([build,lv])=>({build,level:lv}))});
 return missing;
}
// BuildData.isNeedShow: 0 ortak bina; kendi fraksiyonu; ilişkili fraksiyonun binası, relate_troop/10 = 1 değilse.
export function buildVisible(build,faction){const f=build.faction_id;return f.includes(0)||f.includes(faction.faction_id)||(Math.floor(build.relate_troop/10)!==1&&faction.relate_faction_id.some(x=>f.includes(x)))}
// BuildData.canBuild / canUpgrade. owned: {bina: seviye} (tek şehir için). İnşa kuyruğu ve kaynak ayrıca denetlenir.
export function nextBuildStep(build,levels,owned,faction){
 const now=level(owned,build.build_id);if(!buildVisible(build,faction))return {allowed:false,reason:'fraksiyon',missing:[]};
 if(now>=build.max_level)return {allowed:false,reason:'en yüksek seviye',missing:[]};
 const row=levels[build.build_id*100+now+1];if(!row)throw Error('Bina seviyesi yok');
 const c=now===0?{all:build.pre_condition,faction:build.faction_pre_condition,choose:build.faction_choose_condition}:{all:row.upgrade_condition,faction:row.faction_pre_condition,choose:row.faction_choose_condition},missing=missingConditions(c,owned,faction.faction_id);
 return {allowed:!missing.length,level:now+1,reason:missing.length?'ön koşul':null,missing};
}
// TroopTechData.isPreConditionSatisfied, isUpgradeConditionSatisfied, getTechBuildCondition.
// Koşul satırı aynı binayı iki yerde isterse istemci sözlüğü seviye satırıyla ezer; burada da öyledir.
export function nextTechStep(tech,levels,techs,owned){
 const now=level(techs,tech.tech_id);if(now>=tech.max_level)return {allowed:false,reason:'en yüksek seviye',missing:[]};
 const row=levels[tech.tech_id*100+now+1];if(!row)throw Error('Teknoloji seviyesi yok');
 const need=new Map(tech.build_condition);if(now)for(const [b,l] of row.build_condition)need.set(b,l);
 const missing=[...tech.pre_condition,...(now?row.upgrade_condition:[])].filter(([id,l])=>level(techs,id)<l).map(([id,l])=>({tech:id,level:l}));
 for(const [build,l] of need)if(level(owned,build)<l)missing.push({build,level:l});
 return {allowed:!missing.length,level:now+1,reason:missing.length?'ön koşul':null,missing,resources:row.res_cost,seconds:row.time_cost};
}
// Hedef seviyeye en kısa bağımlılık zinciri. "Biri yeterli" koşulunda ek adımı en az olan seçilir. Eldeki seviyeler değişmez.
export function buildPlan(target,want,builds,levels,faction,owned={}){
 const run=(id,lv,have,path)=>{const steps=[];while(level(have,id)<lv){const key=id+':'+(level(have,id)+1);if(path.includes(key))return null;if(!builds[id])return null;const s=nextBuildStep(builds[id],levels,have,faction);
   if(s.allowed){have[id]=s.level;steps.push([id,s.level]);continue}if(s.reason!=='ön koşul')return null;
   for(const m of s.missing){let best=null;for(const o of m.anyOf||[m]){const copy={...have},r=run(o.build,o.level,copy,[...path,key]);if(r&&(!best||r.length<best.r.length))best={r,copy}}if(!best)return null;steps.push(...best.r);Object.assign(have,best.copy)}}
  return steps};
 return run(target,want,{...owned},[]);
}
export function planTotals(steps,levels){const total={};let seconds=0;for(const [id,lv] of steps){const r=levels[id*100+lv];seconds+=r.time_cost;for(const [t,n] of r.res_cost)total[t]=(total[t]||0)+n}return {resources:total,seconds}}
// *_CANCEL_RES_RETURN_RATIO: bina, araştırma, asker eğitimi ve tedavi iptalinde %80 döner. Yuvarlama sunucudadır.
export const cancelRefund=cost=>cost.map(([t,n])=>[t,n*ECONOMY.cancelRefund]);

// TroopData.getTotalCommand / getLeftTroopCommand / Troop.getMaxSoldiersCount: kışla kapasitesinden kalan yer; kapasite aşılmışsa istemcideki gibi eksi döner, maxRecruit bunu 0 sayar. baseCommand REDIF_COMMAND_BASE.
export const barracksRoom=(t,barracks,used=0)=>int((ECONOMY.barracksBase/100+num(barracks)/100-num(used))*t.command_cost/100+1e-7);
// TroopData.getUsedCommand: ordudaki, kışladaki, eğitimdeki, yaralı ve tedavideki askerlerin hepsi yer kaplar.
export const usedCommand=rows=>rows.reduce((n,{troop,soldiers})=>n+soldiers*100/troop.command_cost,0);
// Troop.getConscriptionTimeCost: hesap 0 çıkarsa bile 1 saniye sürer.
export const trainingSeconds=(seconds,soldiers)=>soldiers>0?Math.max(1,seconds):0;
// NewTroopListView.getConscriptOneRes + Troop.getMaxRecruitSoldiers
const KEYS=['food','iron','lumber','gold'];
export const recruitCost=(t,soldiers,factionReduction=0)=>Object.fromEntries(KEYS.map(k=>[k,t['recruit_'+k+'_cost']*(1-num(factionReduction))*soldiers]));
export function maxRecruit(t,stock,{room,commandMax,factionReduction=0}){
 const limits=KEYS.filter(k=>t['recruit_'+k+'_cost']>0).map(k=>int((stock[k]||0)/(t['recruit_'+k+'_cost']*(1-factionReduction))));
 return Math.max(0,int(Math.min(...limits,num(room),num(commandMax)/100*t.command_cost/100)));
}
// BattleResultView._updateInfoPanel: savaşın kaynak karşılığı. Ölen asker eğitim, yaralı asker tedavi maliyetiyle sayılır.
export const battleLoss=(rows,factionReduction=0)=>rows.reduce((o,{troop,dead,wounded})=>{for(const k of KEYS)o[k]+=dead*troop['recruit_'+k+'_cost']*(1-factionReduction)+wounded*troop['treat_'+k+'_cost'];return o},{food:0,iron:0,lumber:0,gold:0});

// OpPanelGather: getTimeReduceRate, _genPredictRichText, _updatePredictGather, _checkCanGather. command: ordunun toplam komuta maliyeti.
export const gatherSeconds=command=>Math.max(ECONOMY.gatherMinSeconds,ECONOMY.gatherSeconds*(1-int(num(command))*.01));
export function gatherOutput(row,{heroSkill=0,equipment=0,ring=0,faction=0,buffPercent=0}={}){
 if(!row.gather_output.length)return null;const [type,base]=row.gather_output[0],rate=heroSkill+equipment+ring+faction;return {type,total:int(base*(1+rate)),bonus:int(base*buffPercent/100)};
}
export const canGather=(row,{orders,vitality},cost)=>row.gather_output.length>0&&orders>=cost.orders&&vitality>=cost.vitality;
// OpPanelExercise: her tekrar bir komut puanı harcar ve arazi satırındaki kaynağı tüketir. ringReduction 0-1.
export function manoeuvre(row,times,{commandOrders,expRate=0,ringReduction=0}){
 const [type,cost]=row.manoeuvre_cost[0];return {resource:type,cost:Math.ceil(cost*(1-ringReduction))*times,orders:commandOrders*times,exp:int(row.manoeuvre_exp_output*times*(1+expRate))};
}
// UserResData.getOrdersAmount / getTimeToAddOrder: birim 1000 = 1 komut.
export const ordersNow=({current,max,perHour,seconds})=>current>=max?current:Math.min(max,current+int(perHour*seconds/3600));
export const secondsToNextOrder=({current,max,perHour})=>current>=max?0:perHour?Math.ceil((1000-current%1000)*3600/perHour):Infinity;
// UserResData.getPowerAmount: yüzük gücü son toplamadan 24 saat sonra birikmeyi durdurur. Görünen değer 1/10.
export function ringPower({stored,perHour,updatedAt,collectedAt,now}){const until=Math.min(now,collectedAt+ECONOMY.ringPowerSeconds);return Math.max(0,stored+int(Math.max(0,until-updatedAt)*perHour/3600))/10}
// LandUtil.getResOutPut: arazi karesinin saatlik üretimi; güç 1/10 gösterilir.
export const landOutput=row=>row.res_output.map(([t,n])=>[t,t===RES.power?Math.floor(n/10):n]);
// BuildEffectId + tb_cfg_effect. Seviye satırındaki değer o seviyenin toplamıdır, önceki seviyelerle toplanmaz.
export const BUILD_EFFECT=Object.freeze({1421:'lumber',1431:'iron',1441:'stone',1451:'food',1471:'ringPower',1106:'storage',1102:'taxGold',1311:'recruitCommand',1312:'recruitQueue',1313:'hireQueue',1411:'barracks',1101:'durability',1104:'garrison',1107:'tradeRate',1108:'treatTimeLess',1109:'recruitTimeLess',1112:'hospital',1511:'heroCommand'});
// Yalnız bir birliği hızlandıran binalar: [1110, birlik, indirim]. İndirim 10000 = %100.
export function troopTimeReduction(owned,levels,troopId){let n=0;for(const [id,lv] of Object.entries(owned)){if(!lv)continue;for(const [e,p,v] of levels[id*100+lv].effect)if(e===1110&&p===troopId)n+=v}return n/10000}
// Farklı binaların aynı etkisi toplanır; UserResData bina üretimini tek alan olarak alır (build_effect_city). Sunucu toplamıyla karşılaştırılmadı.
export function cityEffects(owned,levels){const out={};for(const [id,lv] of Object.entries(owned)){if(!lv)continue;const r=levels[id*100+lv];if(!r)throw Error('Bina seviyesi yok');for(const [e,v] of r.effect){const k=BUILD_EFFECT[e];if(k)out[k]=(out[k]||0)+v}}return out}
