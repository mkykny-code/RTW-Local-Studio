// Kullanım: node tools/audit-language.mjs <vault>   (yalnız okur)
// Türkçe ve İngilizce tabloları MODÜL ADIYLA eşler (metin benzerliğiyle değil), sonra kimlik kimlik karşılaştırır. Yeni çeviri üretmez.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const root=process.argv[2];if(!root)throw Error('RTW-Asset-Vault yolu gerekli');
const json=p=>JSON.parse(readFileSync(join(root,p),'utf8')),pairs=new Map();
for(const t of json('catalog/tables/summary.json').tables){const m=/^locale\/cfg\/(tr|en)\/(.+)\.py$/.exec(t.module);if(m)pairs.set(m[2],{...pairs.get(m[2]),[m[1]]:t})}
const marks=s=>(String(s).match(/#[a-z][a-z0-9_]*#|\{\d*\}|%[sd]/gi)||[]).sort().join(' '),total={modül:pairs.size,ortak:0,'yalnız EN':[],'yalnız TR':[],kimlik:0,'TR eksik kimlik':0,'EN eksik kimlik':0,'alan düzeni farklı':[],'TR boş metin':0,'yer tutucu farklı':0,'metin aynı kalmış':0},missing=[],holes=[];
for(const [name,{tr,en}] of [...pairs].sort()){if(!tr){total['yalnız EN'].push(name);continue}if(!en){total['yalnız TR'].push(name);continue}total.ortak++;const T=json(tr.path),E=json(en.path);
 if(JSON.stringify(T.keyMap)!==JSON.stringify(E.keyMap)){total['alan düzeni farklı'].push(name);continue}let lack=0;
 for(const id in E.rows){if(!(id in T.rows)){lack++;continue}total.kimlik++;E.rows[id].forEach((e,i)=>{const t=T.rows[id][i];if(typeof e!=='string'||!e||e[0]==='@')return;if(!t)return void total['TR boş metin']++;if(marks(e)!==marks(t)){total['yer tutucu farklı']++;if(holes.length<12)holes.push(name+' '+id+': '+marks(e)+' → '+marks(t))}if(e===t&&/[a-z]{4,} [a-z]{3,}/i.test(e))total['metin aynı kalmış']++})}
 for(const id in T.rows)if(!(id in E.rows))total['EN eksik kimlik']++;total['TR eksik kimlik']+=lack;if(lack)missing.push(name+' '+lack+'/'+Object.keys(E.rows).length);
}
console.log(JSON.stringify(total,null,1));console.log('TR eksik kimlikler:',missing.join('; ')||'yok');console.log('yer tutucu örnekleri:\n'+holes.join('\n'));
