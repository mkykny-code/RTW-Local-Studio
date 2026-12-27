// Orijinal istemcideki hesapların saf karşılıkları. Veri içermez; satırlar Vault tablolarından gelir.
// Kaynak işlev her kuralın üstünde yazar. Kanıt: statik APK çözümü; çalışan istemciyle karşılaştırılmadı.
// Hasar formülü burada YOKTUR: istemci savaşı hesaplamaz, sunucudan hazır rapor alır.
const num=v=>{if(typeof v!=='number'||!Number.isFinite(v))throw Error('Sayı gerekli');return v};
const count=v=>{if(!Number.isSafeInteger(v)||v<0)throw Error('Negatif olmayan tam sayı gerekli');return v};
const int=Math.trunc; // Python int()
export const LIMITS=Object.freeze({respectLevel:25,heroLevel:50,titleSkillLevel:15,skillLevel:7,vitalityMax:1200000,vitalityPerSecond:55,vitalityMove:200000,marchRatio:2,reinforceRatio:5,taxInterval:7200,taxMax:5});

// HeroData.getHeroSkillPointStage / getHeroSkillPointNeedRespect / getTotalNumBySkillLevel
export function respectThreshold(hero,points,level){
 if(count(level)>LIMITS.respectLevel)level=LIMITS.respectLevel;
 if(level===0)return hero.respect;
 const row=points[hero.require_influence_level*100+level];if(!row)throw Error('Saygı kademesi yok');
 return hero.respect+row.respect_add_count;
}
export function respectLevel(hero,points,respect){
 num(respect);if(!hero.require_influence_level)return null; // yayınlanmamış komutan
 for(let i=0;i<LIMITS.respectLevel;i++)if(respectThreshold(hero,points,i+1)>respect)return i;
 return LIMITS.respectLevel;
}
export function respectProgress(hero,points,respect){
 const level=respectLevel(hero,points,respect);if(level===null)return null;
 const actions=[];for(let i=1;i<=level;i++){const a=points[hero.require_influence_level*100+i].action;if(a)actions.push(Number(a))}
 const next=level<LIMITS.respectLevel?respectThreshold(hero,points,level+1):null;
 return {recruited:respect>=hero.respect,level,next,missing:next===null?0:next-respect,actions};
}
// ArmyDetailUI._initPropertyListByArmyInfo: ayrıntı penceresindeki iki sayı. serverAdd, sunucunun gönderdiği toplam ektir (seviye artışı + ekipman + yetenek, 100 katı).
// Ek iki ondalıkla gösterilir; bir ekipmanın gerçekte ne kattığı, takılmadan önceki ve sonraki farktan okunur.
const round2=v=>{const n=Math.round(Math.abs(v)*100+1e-7)/100;return v<0&&n?-n:n};
export function attributeShown(base,grow,level,serverAdd=0){if(count(level)<1||level>LIMITS.heroLevel)throw Error('Komutan seviyesi');const up=grow/100*(level-1);return {base:int(num(base)/100+up),add:round2(num(serverAdd)/100-up)}}
// HeroData.getHeroCommandBase; diğer üç nitelikte sunucunun gönderdiği ek değer ayrıca toplanır.
export function commandAtLevel(hero,level){if(count(level)<1||level>LIMITS.heroLevel)throw Error('Komutan seviyesi');return int(hero.command_base/100+(level-1)*hero.command_grow/100)}
// HeroData.get{Strength,Mind,Speed}ByInfo
export const attribute=(base,add=0)=>Math.max(0,int(num(base)/100+num(add)/100));
export function heroLevelForExp(levels,quality,exp){num(exp);let level=1;for(let i=2;i<=LIMITS.heroLevel;i++){const r=levels[quality*100+i];if(!r||r.total_exp>exp)break;level=i}return level}
// HeroData.getSkillMaxLevelByCfgId, getPointToUnlockTitle, getRemainSkillPoint
export const titlePointsMissing=(title,used)=>[5-used[1],5-used[0],15-(used[0]+used[1]),25-(used[0]+used[1]+used[2])][title];
export const freeSkillPoints=({level,extra=0,buff=0,used})=>level+extra+buff-used.reduce((a,b)=>a+b,0);

// SkillUtil.getEffectStr + HeroData.getPropArmyAddtion. İstemci açıklamada niteliği 80 varsayar.
export function skillEffect(detail,level,maxLevel,property=80){
 if(count(level)<1||level>maxLevel)throw Error('Yetenek seviyesi');
 const ratio=(detail.init_effect_ratio+(100-detail.init_effect_ratio)*level/maxLevel)/100;
 return ratio*(detail.constant_param+detail.attribute_param/200*num(property));
}
export const skillEffectShown=(detail,level,maxLevel)=>{const v=skillEffect(detail,level,maxLevel);return Math.floor([11,21].includes(detail.effect_id)?v/100*10:v*10)/10};
// SkillUtil.getProbParamStr
export const skillChance=(detail,level,maxLevel)=>detail.prob_init_param+level/maxLevel*(detail.prob_max_param-detail.prob_init_param);

// TroopTechData.getTroopProperty
export const troopStats=t=>({hp:t.hp,damageMin:int(t.damage_base/100)+1,damageMax:int(t.damage_base/100)+int(t.damage_range/100),defense:int(t.defense_base/100),resistance:int(t.resistance_base/100),speed:int(t.speed_base/100),siege:int(t.siege_base/100)});
// ArmyTroop.getBattleSoldierLimit / getCommandCost
export const troopCapacity=(command,t)=>Math.max(0,int(num(command)*t.command_cost/100));
export const commandCost=(soldiers,t)=>Math.ceil(count(soldiers)/(t.command_cost/100));
// Troop.getRecruitTimeCost: indirimler toplanmaz, çarpılır.
export const recruitSeconds=(t,soldiers,reductions=[])=>int(t.recruit_time*Math.max(0,reductions.reduce((a,r)=>a*(1-num(r)),1))*count(soldiers));

// EquipmentData.getMasteryLevelInfo, EquipmentUtil.setEquipmentEffect
export function equipmentMastery(item,progress,levels){
 const percent=int(num(progress)/item.mastery);let row=levels[1];
 for(const id of Object.keys(levels).map(Number).sort((a,b)=>a-b)){if(levels[id].min_percent>percent)break;row=levels[id]}
 return {percent,addPercent:row.add_percent};
}
export function equipmentAttributes(item,strengthen=0,addPercent=100){
 const row=item.attributes.find(r=>r[0]===strengthen);if(!row)throw Error('Güçlendirme seviyesi');
 const out=[];for(let i=1;i+2<row.length;i+=3)out.push({effect:row[i],param:row[i+1],value:int(row[i+2]*addPercent/100)});return out;
}
// EquipmentUtil.setEquipmentEffect: ustalık oranı ekranda YAZAN tam sayıya uygulanır, ham değere değil. Sunucunun savaşta hangisini kullandığı bilinmiyor.
// raw 100 katı saklanır; hp:true ise can değeridir ve bölünmez (SkillUtil.handleEffectValue).
export const equipmentShown=(raw,addPercent=100,{hp=false}={})=>int((hp?num(raw):Math.floor(num(raw)/100))*addPercent/100);
// EquipmentData.getRefineCost, getNumberForRefining. rarity: tb_cfg_equipment_rarity satırı.
export const refineStep=(rarity,refine)=>refine>=rarity.refine_level_max?null:rarity.refine_cost.find(([l])=>l===count(refine)+1)?.[1]??0;
export const refineTotal=(rarity,refine)=>1+rarity.refine_cost.filter(([l])=>l<=count(refine)).reduce((n,[,c])=>n+c,0);
// EquipmentData.getHeroEquipmentEffect: alt özellik, arıtma seviyesi + 1 ile çarpılır.
export const refinedEffect=(value,refine=0)=>num(value)*(count(refine)+1);

// ArmyOpUtils.getDistance, ArmyData.getMoveShowInfo, ArmyOpUtils.getArmyOpMoveTime
export const widToXY=wid=>({x:Math.floor(wid/10000),y:wid%10000});
export function distance(a,b){const p=widToXY(a),q=widToXY(b);return Math.sqrt((p.x-q.x)**2+(p.y-q.y)**2)}
// ringTransfer: yüzüğün aktarım hızı eki (0-1), yalnız aktarım panelinde orana eklenir (OpPanelTransfer.updateView).
export function marchSeconds(from,to,rawSpeed,{transfer=false,ownTerritory=false,ringTransfer=0}={}){
 let speed=num(rawSpeed);if(speed<0)throw Error('Yürüyüş hızı');if(transfer)speed*=(ownTerritory?3:2)+num(ringTransfer);speed*=LIMITS.marchRatio;
 return int(speed)<1?0:int( // istemci 1'in altındaki hızda sıfıra bölerdi; hız yoksa süre de yoktur
  distance(from,to)/(int(speed)/100)*3600);
}
// ArmyData.getReinforceMoveShowInfo: takviye 5 kat hızlıdır. Hız burada tam kareye, normal yürüyüşte yüzde bire yuvarlanır; iki kural istemcide de farklıdır.
export function reinforceSeconds(from,to,shownSpeed){
 const speed=int(num(shownSpeed))*100*LIMITS.marchRatio*LIMITS.reinforceRatio,tiles=int(speed/100);return tiles?int(distance(from,to)/tiles*3600):0;
}
// HeroData.getHeroVitalityMax, getHeroVitalityAdd: yüzük üst sınıra puan, fraksiyon saniyelik artışa oran ekler.
export const vitalityMax=(ringPoints=0)=>LIMITS.vitalityMax+num(ringPoints)*10000;
export const vitalityRate=(perSecond=LIMITS.vitalityPerSecond,factionRate=0)=>num(perSecond)*(1+num(factionRate));
// OpPanelBase.getMoveVitalityCost ve HeroData.isHeroVitalityNotEnough. buff: etkinlik yüzdesi, eksi olabilir.
export const vitalityCost=(buff=0)=>Math.floor(LIMITS.vitalityMove*(100+num(buff))/100);
// Keşif ve tatbikat: yüzük önce taban 20 puandan düşer, sonra yukarı yuvarlanır (calVitalityCost). Puan döner.
export const eventVitalityCost=(ringReduction=0,buff=0)=>Math.ceil((LIMITS.vitalityMove/10000-num(ringReduction))*(1+num(buff)/100));
// Ekranda görülen tam puan, bedelin tam puanından azsa hareket edilemez.
export const canMove=(points,buff=0)=>num(points)>=Math.floor(vitalityCost(buff)/10000);
// HeroData.getHeroVitality / getHeroEnoughVitalityLeftTime (10000 = 1 puan)
export const vitality=(stored,elapsed,perSecond=LIMITS.vitalityPerSecond,max=LIMITS.vitalityMax)=>int(Math.min(num(stored)+num(elapsed)*perSecond,max)/10000);
export const secondsUntilMove=(stored,perSecond=LIMITS.vitalityPerSecond,{elapsed=0,buff=0}={})=>Math.max(0,(vitalityCost(buff)-num(stored)-num(elapsed)*perSecond)/perSecond);

// UserResData.getResAmount: saatlik üretim. Yüzük katkısı yalnız bina üretimine uygulanır.
export const productionPerHour=({field=0,build=0,city=0,legion=0,buff=0,ring=0,faction=0,ringBuild=0})=>(field+build+city+legion)*(100+buff+ring+faction)/100+build*ringBuild/100;
export const stockAfter=(stock,perHour,seconds,max)=>stock>=max?stock:Math.max(0,Math.min(max,stock+int(perHour*seconds/3600)));
// TaxData.update
export const taxCount=seconds=>Math.min(LIMITS.taxMax,Math.max(0,int(num(seconds)/LIMITS.taxInterval)));
// BuildData.getBuildResNeed / getBuildTimeCost
export function buildCost(levels,build,level,{ownFaction=true,costReduction=0,timeReduction=0}={}){
 const r=levels[build*100+level];if(!r)return null;
 return {resources:(ownFaction?r.res_cost:r.other_faction_res_cost).map(([type,n])=>[type,int(n*(1-costReduction))]),seconds:Math.max(1,(ownFaction?r.time_cost:r.other_faction_time_cost)*(1-timeReduction))};
}
