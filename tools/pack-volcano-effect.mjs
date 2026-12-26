// Kullanım: node tools/pack-volcano-effect.mjs <vault> <scenes3d.npk.part01.zip> <çıktı.json>   (unzip gerekir)
// Duman için gereken özgün parçaları tek dosyada toplar. ÇIKTI OYUN VARLIĞIDIR: yalnız özel Vault'a konur, açık depoya eklenmez.
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {inflateSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {hashPath} from '../npk-resources.js';
import {parseNeoxXml} from '../neox-xml.mjs';
import {readAstcKtx,decodeAstc} from '../astc-decode.mjs';
import {SMOKE,effectPlan,smokeMaterial,parseSmokeMesh,PORTED,TRANSPARENT,textureKeys} from '../volcano-effect.mjs';
const [root,zip,out]=process.argv.slice(2);if(!root||!zip||!out)throw Error('Vault, zip ve çıktı yolu gerekli');
if(resolve(out).startsWith(fileURLToPath(new URL('..',import.meta.url))))throw Error('Oyun varlığı açık deponun içine yazılamaz');
const records=new Map(JSON.parse(readFileSync(join(root,'catalog/extracted/scenes3d.npk.json'),'utf8')).records.map(r=>[r.hash,r]));
const raw=path=>{const r=records.get(hashPath(path.replace(/\.tga$/i,'.astc')).toString(16).padStart(8,'0'));if(!r)throw Error('Arşivde yok: '+path);const b=execFileSync('unzip',['-p',zip,r.rawPath],{maxBuffer:1<<26});if(createHash('sha256').update(b).digest('hex')!==r.sha256)throw Error('SHA '+path);return b[0]===0x78?inflateSync(b):b};
const effect=parseNeoxXml(raw(SMOKE)),plan=effectPlan(effect,4),pack={version:1,effect,models:{},textures:{}};
const addTexture=p=>{if(pack.textures[p])return;const b=raw(p),x=readAstcKtx(b);if(decodeAstc(x.data,x.width,x.height,...x.block).errors)throw Error('Bozuk doku '+p);pack.textures[p]=b.toString('base64')};
for(const d of plan.draws){if(d.type==='Sprite')addTexture(d.texture);if(d.type!=='Model'||pack.models[d.model])continue;const base=d.model.replace(/\.gim$/,''),material=smokeMaterial(parseNeoxXml(raw(base+'.mtg'))),mesh=parseSmokeMesh(raw(base+'.mesh'));
 pack.models[d.model]={material,mesh:Object.fromEntries(Object.entries(mesh).map(([k,v])=>[k,Array.from(v,x=>Number(x.toPrecision(7)))]))};
 for(const k of textureKeys(material.shader))addTexture(material.param[k])}
writeFileSync(out,JSON.stringify(pack));
for(const l of [0,2,4]){const p=effectPlan(effect,l);console.log('kalite',l,'| çizim',p.draws.length,'| birebir gölgelendiricili',p.draws.filter(d=>d.type==='Sprite'||PORTED.has(pack.models[d.model].material.shader)).length)}
for(const d of plan.draws)console.log(d.type,d.name.replace(/[^\x20-\x7e]+/g,'·'),d.type==='Model'?d.model.split('/').pop()+' '+pack.models[d.model].material.shader+' | '+TRANSPARENT[d.mode||pack.models[d.model].material.mode]:'karışım kipi '+d.blend);
for(const s of plan.skipped)console.log('çizilmez:',s.type,s.reason);
console.log('paket',(JSON.stringify(pack).length/1024).toFixed(0)+' KB, doku',Object.keys(pack.textures).length);
