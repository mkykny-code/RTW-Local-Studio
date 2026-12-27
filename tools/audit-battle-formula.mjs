// Kullanım: node tools/audit-battle-formula.mjs <vault>   (yalnız okur)
// Özgün raporun vuruşlarını, oranları istemci tablosundan alarak yeniden hesaplar. Vuruş veya yetenek başına ayar yoktur; komutan başına tek taban katsayı (hedefin savunması ve hazırlık etkileri) vardır.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {detailValue} from '../combat-bonuses.mjs';
import * as F from '../battle-formula.mjs';
const root=process.argv[2];if(!root)throw Error('RTW-Asset-Vault yolu gerekli');
const json=p=>JSON.parse(readFileSync(join(root,p),'utf8')),list=json('catalog/tables/summary.json').tables,T=n=>json(list.find(t=>t.module.endsWith('db_data/cfg/tb_cfg_'+n+'.py')).path).rows,skill=T('skill'),detail=T('skill_detail');
const H=JSON.parse(readFileSync(new URL('../fixtures/battle-hits.json',import.meta.url))),value=(id,level,property)=>detailValue(detail[id],{level,max:skill[Math.floor(id/100)].max_level,property})/100;
// [satır, seviye]: Cull iki komutanda farklı seviyededir (7/7 ve 1/7).
const ROW={Raid:[11002001,7],Precise:[11001212,7],Anduril:[11017801,15],Cleave:[30019201,6],basic:[29000101,1]},bad=[],worst={};let n=0;
for(const [round,side,name,rate,soldiers,sum,seen] of H.physical){
 const [id,level]=ROW[name]||[11001501,side==='A'?7:1],table=value(id,level,0);if(Math.abs(table-rate)>1e-9)bad.push(name+' oranı tabloda '+table+', raporda '+rate);
 const got=F.commanderPhysical({might:H.might[side],command:soldiers/100,rate:table,coefficient:Math.max(.1,H.base[side]+sum),normal:name==='basic'}),off=Math.abs(got/seen-1);n++;worst[name]=Math.max(worst[name]||0,off);if(off>.0032)bad.push('tur '+round+' '+name+' '+got+' / '+seen);
}
const sustain=value(30003101,6,H.focus.focus);for(const [soldiers,seen] of H.healing.hits){n++;if(Math.abs(F.healing({command:soldiers/H.healing.perCommand,rate:sustain})/seen-1)>.0004)bad.push('iyileştirme '+seen)}
for(const [soldiers,seen] of H.focus.hits){n++;if(Math.abs(F.commanderFocus({focus:H.focus.focus,command:soldiers/H.focus.perCommand,coefficient:H.focus.coefficient})/seen-1)>.0004)bad.push('odak '+seen)}
const expect=(id,level,want,property=0)=>{const v=value(id,level,property);if(Math.abs(v-want)>1e-9)bad.push(id+' '+v+' ≠ '+want)};
expect(11006201,7,.5);expect(29000501,10,.2);expect(11005901,7,.7);expect(30003601,3,.15);expect(11017901,12,.16);
if(detail[11005901].delay_round!==4||detail[30003601].delay_round!==5)bad.push('başlama turu');
console.log(n+' vuruş; en büyük sapma: '+Object.entries(worst).map(([k,v])=>k+' %'+(v*100).toFixed(3)).join(', ')+'; Sustain oranı '+sustain.toFixed(3));
console.log(bad.length?'KALDI '+bad.slice(0,8).join(' | '):'GEÇTİ');process.exit(bad.length?1:0);
