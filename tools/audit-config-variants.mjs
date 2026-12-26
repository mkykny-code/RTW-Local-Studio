// Kullanım: node tools/audit-config-variants.mjs /yol/RTW-Asset-Vault   (yalnız okur)
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tableName,classifyFactions,diffTables,VARIANTS} from '../config-variants.mjs';
const root=process.argv[2];if(!root)throw Error('RTW-Asset-Vault yolu gerekli');
const json=p=>JSON.parse(readFileSync(join(root,p),'utf8')),tables=new Map(json('catalog/tables/summary.json').tables.filter(t=>!t.module.includes('locale')).map(t=>[t.module.split('/').pop().replace(/\.py$/,''),t.path]));
const rows=n=>json(tables.get(n)).rows,have=new Set(tables.keys());let failed=0;
for(const id of [1,11,9001]){const c=classifyFactions(rows(tableName('tb_cfg_faction',id,have)));if(c.kind!==id)failed++;console.log(id,VARIANTS[id],'| açık iyi',c.good,'açık kötü',c.evil,c.kind===id?'TAMAM':'UYUŞMAZ')}
for(const n of [...have].filter(n=>have.has(n+'_11')||have.has(n+'_9001')).sort())for(const id of [11,9001]){const name=tableName(n,id,have);if(name===n)continue;const d=diffTables(rows(n),rows(name));if(d.added||d.removed||d.changed)console.log(name,'+'+d.added,'-'+d.removed,'~'+d.changed,Object.entries(d.fields).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([k,v])=>k+':'+v).join(' '))}
if(failed)process.exitCode=1;
