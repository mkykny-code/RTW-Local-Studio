// Kullanım: node tools/list-unresolved-cities.mjs /yol/RTW-Asset-Vault   (yalnız okur)
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const root=process.argv[2];if(!root)throw Error('RTW-Asset-Vault yolu gerekli');
const json=p=>JSON.parse(readFileSync(join(root,p),'utf8')),index=json('catalog/regional-facade-index.json'),review=json('catalog/facade-unresolved-review.json');
const missing=index.models.filter(m=>!m.slots.length);let failed=0;
for(const m of missing){
 const r=review.models.find(r=>r.facade===m.facade&&r.meshHash===m.meshHash);if(!r){failed++;console.log(m.facade,'inceleme kaydı yok');continue}
 console.log(r.name+' | FacadeID '+r.facade+' | model '+r.meshHash+' | yüzey '+r.primitives.length);
 for(const t of r.textures){const p=join(root,t.path),ok=existsSync(p)&&createHash('sha256').update(readFileSync(p)).digest('hex')===t.sha256;if(!ok)failed++;console.log('   '+t.hash+' '+t.width+'×'+t.height+' '+t.name+' '+(ok?'SHA doğru':'EKSİK/HATALI'))}
 if(!r.textures.length)console.log('   aday doku yok');
}
console.log(missing.length+' model, '+failed+' hata');if(failed)process.exitCode=1;
