// Kullanım: node tools/audit-economy.mjs /yol/RTW-Asset-Vault   (yalnız okur)
// Bütün fraksiyonlarda bina ağacının boş şehirden en yüksek seviyeye kadar kilitlenmeden tamamlandığını sınar.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {nextBuildStep,nextTechStep,buildVisible,buildPlan,planTotals,gatherOutput,gatherSeconds,landOutput} from '../economy-rules.mjs';
import {tableName} from '../config-variants.mjs';
const root=process.argv[2];if(!root)throw Error('RTW-Asset-Vault yolu gerekli');
const json=p=>JSON.parse(readFileSync(join(root,p),'utf8')),paths=new Map(json('catalog/tables/summary.json').tables.filter(t=>!t.module.includes('locale')).map(t=>[t.module.split('/').pop().replace(/\.py$/,''),t.path])),have=new Set(paths.keys());
let failed=0;
for(const id of [1,11,9001]){
 const rows=n=>json(paths.get(tableName(n,id,have))).rows,builds=rows('tb_cfg_build'),levels=rows('tb_cfg_build_level'),techs=rows('tb_cfg_tech'),techLevels=rows('tb_cfg_tech_level');
 for(const f of Object.values(rows('tb_cfg_faction')).filter(f=>f.open_status===1)){
  const city=Object.values(builds).filter(b=>b.city_type===1&&buildVisible(b,f)),owned={},done={};let steps=0,moved=true;
  while(moved){moved=false;for(const b of city)while(nextBuildStep(b,levels,owned,f).allowed){owned[b.build_id]=(owned[b.build_id]||0)+1;steps++;moved=true}}
  const stuck=city.filter(b=>(owned[b.build_id]||0)<b.max_level);
  let t=0;moved=true;while(moved){moved=false;for(const x of Object.values(techs))while(nextTechStep(x,techLevels,done,owned).allowed){done[x.tech_id]=(done[x.tech_id]||0)+1;t++;moved=true}}
  const plan=buildPlan(10,10,builds,levels,f),total=plan&&planTotals(plan,levels);if(!plan||stuck.some(b=>b.faction_id.includes(0)||b.faction_id.includes(f.faction_id)))failed++;
  console.log(id,'fraksiyon',f.faction_id,'| bina',city.length,'adım',steps,'| kapalı kalan',stuck.map(b=>b.build_id+':'+(owned[b.build_id]||0)+'/'+b.max_level).join()||'yok','| teknoloji adımı',t,'| Meclis 10:',plan?plan.length+' adım, '+Math.round(total.seconds/3600)+' saat (tek kuyruk)':'KİLİT');
 }
 const land=Object.values(rows('tb_cfg_res_output')).find(r=>r.gather_output.length);if(id===1)console.log('örnek arazi',land.res_type,landOutput(land),gatherOutput(land,{ring:.1}),'komuta 40 →',gatherSeconds(40),'sn');
}
// Araştırma binası (32) hiçbir yapılandırmada yok: teknoloji ağacı bu sürümde kullanılmayan kalıntıdır.
{const b=json(paths.get('tb_cfg_build')).rows,t=Object.values(json(paths.get('tb_cfg_tech')).rows);console.log('bina 32 tabloda',b[32]?'VAR':'YOK','| onu isteyen teknoloji',t.filter(x=>x.build_condition.some(c=>c[0]===32)).length+'/'+t.length)}
if(failed)process.exitCode=1;
