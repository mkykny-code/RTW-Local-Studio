// Kullanım: node tools/check-integration-doc.mjs <vault>   (yalnız okur)
// docs/entegrasyon.md içindeki js bloklarını sırayla, tek kapsamda ve gerçek tablolarla çalıştırır.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import * as G from '../game-rules.mjs';
import * as E from '../economy-rules.mjs';
import * as C from '../combat-bonuses.mjs';
import * as B from '../battle-report.mjs';
import * as F from '../battle-flow.mjs';
import * as K from '../commander-desk.mjs';
import * as D from '../battle-formula.mjs';
import * as R from '../realm.mjs';
const root=process.argv[2];if(!root)throw Error('RTW-Asset-Vault yolu gerekli');
const doc=readFileSync(new URL('../docs/entegrasyon.md',import.meta.url),'utf8'),T={};
for(const [,name,id] of doc.matchAll(/\| ([a-z_]+) \| ([0-9a-f]{8}) (?=\|)/g)){const t=JSON.parse(readFileSync(join(root,'catalog/tables/table-'+id+'.json'),'utf8')),real=JSON.parse(readFileSync(join(root,'catalog/tables/summary.json'),'utf8')).tables.find(x=>x.module.endsWith('db_data/cfg/tb_cfg_'+name+'.py'));if(!real?.path.includes(id))throw Error('Tablo kimliği yanlış: '+name);T[name]=t.rows}
const code=[...doc.matchAll(/```js\n([\s\S]*?)```/g)].map(m=>m[1]),scope={...G,...E,...C,...B,...F,...K,...D,...R,T,show:(...a)=>console.log(JSON.stringify(a).slice(0,400))};
new Function(...Object.keys(scope),code.join('\n'))(...Object.values(scope));
console.log('GEÇTİ',Object.keys(T).length+' tablo, '+code.length+' örnek');
