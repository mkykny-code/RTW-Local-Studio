// Kullanım: node tools/audit-game-rules.mjs /yol/RTW-Asset-Vault   (yalnız okur)
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import * as g from '../game-rules.mjs';
const root=process.argv[2];if(!root)throw Error('RTW-Asset-Vault yolu gerekli');
const table=h=>JSON.parse(readFileSync(join(root,'catalog/tables/table-'+h+'.json'),'utf8')).rows;
const hero=table('357954bd'),points=table('240087a5'),levels=table('cafbc63b'),troop=table('d41d7740'),skill=table('a430a666'),detail=table('e9569cad'),item=table('981964b5'),mastery=table('a9283dbc'),build=table('47f05133'),rarity=table('16d7d3ad');
let failed=0;const check=(name,ok,info)=>{if(!ok)failed++;console.log((ok?'GEÇTİ ':'KALDI ')+name+' | '+info)};
const released=Object.values(hero).filter(h=>h.is_release),tiers=[1,2,3];
check('Saygı: 3 kademe × 25 seviye, sürekli artan',Object.keys(points).length===75&&tiers.every(t=>Array.from({length:25},(_,i)=>points[t*100+i+1].respect_add_count).every((v,i,a)=>!i||v>a[i-1])),Object.keys(points).length+' satır');
check('Saygı: her yayınlanmış komutanda R0–R25 sınırları tutuyor',released.every(h=>Array.from({length:25},(_,i)=>g.respectThreshold(h,points,i+1)).every((v,i)=>g.respectLevel(h,points,v)===i+1&&g.respectLevel(h,points,v-1)===i)),released.length+' komutan; R25 toplamları '+tiers.map(t=>{const h=released.find(h=>h.require_influence_level===t);return 'kademe '+t+': '+g.respectThreshold(h,points,25)}).join(', '));
check('Komutan deneyimi: toplam = önceki toplam + basamak',[1,2].every(q=>Array.from({length:49},(_,i)=>i+2).every(l=>levels[q*100+l].total_exp===levels[q*100+l-1].total_exp+levels[q*100+l].exp&&g.heroLevelForExp(levels,q,levels[q*100+l].total_exp)===l)),'2 nitelik × 50 seviye');
const owner=Object.entries(detail).map(([id,d])=>[d,skill[id.slice(0,-2)]]),usable=owner.filter(([,s])=>s);
check('Yetenek: bütün ayrıntılar her seviyede sonlu değer veriyor',usable.every(([d,s])=>{for(let l=1;l<=s.max_level;l++)if(!Number.isFinite(g.skillEffect(d,l,s.max_level))||g.skillChance(d,l,s.max_level)>100)return false;return true}),usable.length+'/'+owner.length+' ayrıntı bir yeteneğe bağlı');
check('Asker: hasar aralığı ve kapasite geçerli',Object.values(troop).every(t=>{const s=g.troopStats(t);return s.hp>0&&s.damageMax>=s.damageMin&&g.troopCapacity(100,t)>0}),Object.keys(troop).length+' asker');
check('Ekipman: izin verilen seviyelerde değerler azalmıyor, üstü sıfır',Object.values(item).every(e=>{const max=rarity[e.rarity].strengthen_level_max;return e.attributes.every((r,i)=>r[0]===i&&(r.length-1)%3===0&&g.equipmentAttributes(e,i).every((v,k)=>i>max?v.value===0:!i||v.value>=g.equipmentAttributes(e,i-1)[k].value))}),Object.keys(item).length+' ekipman');
check('Ekipman: ustalık %99 → yarım, %100 → tam etki',g.equipmentMastery(item[300001],99*item[300001].mastery,mastery).addPercent===50&&g.equipmentMastery(item[300001],100*item[300001].mastery,mastery).addPercent===100,'2 basamak');
check('Şehir: bütün bina seviyeleri maliyet üretiyor',Object.keys(build).every(k=>{const c=g.buildCost(build,Math.floor(k/100),k%100);return c&&c.seconds>=1&&c.resources.every(([,n])=>n>=0)}),Object.keys(build).length+' seviye');
if(failed)process.exitCode=1;
