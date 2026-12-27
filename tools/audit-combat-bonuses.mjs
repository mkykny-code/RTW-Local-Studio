// Kullanım: node tools/audit-combat-bonuses.mjs <vault>   (yalnız okur)
// Yetenek, etki, ekipman ve birlik tablolarının tamamını çözer; oyunun kendi adları ve metinleriyle karşılaştırır.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {activeRounds,commanderBonus,decodeEffect,describeDetail,effectKind,equipmentBonuses,scopeMatches,subEffectPool} from '../combat-bonuses.mjs';
import {MODIFIERS} from '../battle-report.mjs';
const root=process.argv[2];if(!root)throw Error('RTW-Asset-Vault yolu gerekli');
const json=p=>JSON.parse(readFileSync(join(root,p),'utf8')),tables=json('catalog/tables/summary.json').tables,load=(n,l)=>json(tables.find(t=>t.module.endsWith((l?'locale/cfg/'+l:'db_data/cfg')+'/tb_cfg_'+n+'.py')).path).rows,T=n=>Object.values(load(n));
let failed=0;const check=(name,ok,note='')=>{if(!ok)failed++;console.log((ok?'GEÇTİ ':'KALDI ')+name+(note?' | '+note:''))};
const skills=load('skill'),details=load('skill_detail'),effects=load('skill_effect'),multi=load('multiple_effect'),en=load('skill','en'),troops=T('troop'),items=T('equipment');
// 1. Etki türleri, oyundaki adların yönüyle.
const bad=Object.values(effects).filter(e=>{const k=effectKind(e.effect_id);if(k.kind==='bilinmiyor')return true;if(k.kind==='nitelik')return e.name.includes('降低')!==(k.sign<0)||e.name.includes('百分比')!==k.percent;if(k.side){const taken=/受到|受(.*)恢复/.test(e.name),down=e.name.includes('降低');return down!==(k.sign<0)||taken!==(k.side==='alınan')}return false});
check('yetenek etkileri',!bad.length,Object.keys(effects).length+' etki, uyuşmayan: '+bad.map(e=>e.effect_id+' '+e.name).join('; '));
const mods=Object.keys(effects).map(Number).map(effectKind).filter(k=>k.side);check('raporun saydığı her değiştirici tabloda var',mods.length>=Object.keys(MODIFIERS).length,mods.length+' tablo / '+Object.keys(MODIFIERS).length+' rapor');
// 2. Yetenek ayrıntıları.
const open=new Map();for(const d of Object.values(details)){const x=describeDetail(d);for(const k of ['target','trigger'])if(x[k]===null)open.set(k+' '+(k==='target'?d.target_type:d.calc_pos),(open.get(k)||0)+1);if(d.select_type&&!x.select)open.set('seçim '+d.select_type,1);if(x.kind==='bilinmiyor')open.set('etki '+d.effect_id,1);if(!Number.isFinite(x.value)||!Number.isFinite(x.chance))open.set('değer '+d.detail_id,1)}
check('yetenek ayrıntıları',!open.size,Object.keys(details).length+' kayıt, açık: '+[...open.keys()].join(', '));
// 3. Metinde tur numarası yazan yetenekler.
let rounds=0,wrong=[];for(const [id,s] of Object.entries(skills)){const text=(en[id]||[''])[0],m=/[Rr]ounds? (\d+(?:(?:, (?:and )?| and )\d+)*)/.exec(text);if(!m)continue;const want=m[1].match(/\d+/g).map(Number),first=Object.keys(details).find(k=>k.startsWith(id)),got=s.skill_type===3?activeRounds(s):first?[details[first].delay_round+1]:[];rounds++;if(want.join()!==got.join())wrong.push(id+': '+want+' ≠ '+got)}
check('metindeki tur numaraları',rounds>=4&&!wrong.length,rounds+' yetenek '+wrong.join('; '));
// 4. Komutan katkısı metni: "For every 20 …, 1%".
const c=commanderBonus({power:20,focus:20,speed:20},details);check('komutan katkısı',c.damageDealt===1&&c.damageTaken===-1&&c.speed===1&&[290997,290998,290999].every(i=>/every 20 .*[+-]1%/.test(en[i][0])),JSON.stringify(c));
// 5. Bonus numaraları, oyundaki adların yönüyle.
const numbered=T('effect').filter(e=>decodeEffect(e.effect_id)),off=numbered.filter(e=>{const x=decodeEffect(e.effect_id,0,100),t=e.relics_description;return t.includes('+{')!==(x.value>0)||t.includes('{1}')!==x.percent||e.name.includes('指定')!==x.limited||x.name===null});
check('bonus numaraları',numbered.length>70&&!off.length,numbered.length+' etki, uyuşmayan: '+off.map(e=>e.effect_id).join(','));
// 6. Ekipman: her seviye ve her alt özellik çözülür, kapsamlar en az bir birliğe uyar.
let n=0,subs=0,un=new Set(),scopes=new Set();for(const item of items){for(let s=0;s<Math.max(1,item.attributes.length);s++){const r=equipmentBonuses(item,{strengthen:item.attributes[s]?.[0]??0,subs:subEffectPool(item).map(x=>({id:x.id,refine:5}))},multi);n+=r.bonuses.length;for(const b of r.bonuses){if(b.effect)un.add(b.effect);else if(b.scope)scopes.add(b.scope)}for(const b of r.battle)if(!skills[b.skill])un.add('yetenek '+b.skill)}subs+=item.special_effect.length}
const empty=[...scopes].filter(p=>!troops.some(t=>scopeMatches(p,t)));check('ekipman',n>1000&&![...un].some(x=>typeof x==='string')&&!empty.length,items.length+' ekipman, '+n+' bonus, '+subs+' alt özellik; nitelik dışı etki: '+[...un].join(',')+'; birliği olmayan kapsam: '+empty.join(','));
// 7. Birlik özellikleri.
const traits=troops.flatMap(t=>t.troop_skill),lost=traits.filter(i=>!skills[i]||!details[skills[i].main_detail]);check('birlik özellikleri',!lost.length,troops.length+' birlik, '+traits.length+' özellik, eksik '+lost.join(','));
process.exit(failed?1:0);
