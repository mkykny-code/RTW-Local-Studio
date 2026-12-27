// Kullanım: node tools/check-ground-adapter.mjs <vault> <playwright yolu> [görüntü klasörü] [chrome yolu]
// Bağlayıcıyı gerçek Chrome'da çalıştırır. İstekler gh ile özel Vault'tan canlı okunur; istek işlevi uygulamadaki gibi 404'te hata fırlatır. Görüntü açık depoya yazılmaz.
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {decodePng} from './png.mjs';
import {buildGroundPicture} from '../ground-adapter.mjs';
import {planTerrainPreview} from '../terrain-preview.mjs';
import {buildTerrainRegion} from '../terrain-region.mjs';
const [root,pw,shots,chrome='/usr/bin/google-chrome']=process.argv.slice(2),here=fileURLToPath(new URL('..',import.meta.url));if(!root||!pw)throw Error('Vault ve playwright yolu gerekli');if(shots&&resolve(shots).startsWith(here))throw Error('Görüntü açık depoya yazılamaz');
const memo=new Map();let live=0,fail=false;const github=p=>{if(!memo.has(p)){live++;try{memo.set(p,{body:execFileSync('gh',['api','repos/mkykny-code/rtw-asset-vault'+p],{maxBuffer:1<<27,stdio:['ignore','pipe','pipe']}).toString()})}catch(e){memo.set(p,{status:Number(/HTTP (\d+)/.exec(String(e.stderr))?.[1]||0)})}}return memo.get(p)};
const request=async p=>{const r=github(p);if(!r.body)throw Error('GitHub HTTP '+r.status+'; anahtar yetkilerini kontrol et');return {ok:true,status:200,json:async()=>JSON.parse(r.body)}};
const un=p=>new Uint8Array(inflateSync(readFileSync(join(root,p)))),world=un('catalog/scripts/map-3f178e9b-0.bin.zlib'),land=un('catalog/landscape-low-first.bin.zlib'),sha=b=>createHash('sha256').update(b).digest('hex');
const {chromium}=createRequire(import.meta.url)(pw),browser=await chromium.launch({executablePath:chrome,args:['--no-sandbox']}),page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('https://studio.test/**',r=>{const p=new URL(r.request().url()).pathname;if(p==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html>'});return r.fulfill({contentType:extname(p)==='.mjs'?'text/javascript':'application/octet-stream',body:readFileSync(join(here,p.slice(1)))})});
await page.exposeFunction('github',p=>github(p));await page.goto('https://studio.test/');
for(const [x,y,name] of [[1100,1800,'kar sınırı'],[1500,1500,'çorak'],[700,900,'çayır'],[1395,1088,'bozkır']]){
 const plan=planTerrainPreview(buildTerrainRegion(world,land,x,y)),node=await buildGroundPicture(plan,request,{decode:async b=>decodePng(Buffer.from(b))});
 const r=await page.evaluate(async({plan})=>{const {buildGroundPicture,toTerrainCanvas}=await import('/ground-adapter.mjs');window.jobRequest??=async p=>{const r=await window.github(p);if(!r.body)throw Error('GitHub HTTP '+r.status+'; anahtar yetkilerini kontrol et');return {ok:true,status:200,json:async()=>JSON.parse(r.body)}};const t=performance.now(),p=await buildGroundPicture(plan,window.jobRequest),ms=performance.now()-t,hex=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');const {canvas}=toTerrainCanvas(p),back=canvas.getContext('2d').getImageData(0,0,p.width,p.height).data;return {status:p.status,failed:p.failed,unknown:p.unknown.length,ms,color:await hex(p.color),normal:await hex(p.normal),same:back.every((v,i)=>v===p.color[i]),png:canvas.toDataURL('image/png').split(',')[1]}},{plan});
 const ok=r.status==='özgün'&&!r.failed.length&&!r.unknown&&r.same&&r.color===sha(node.color)&&r.normal===sha(node.normal);fail||=!ok;console.log(ok?'GEÇTİ':'KALDI',name,x+','+y,'| parça',plan.chosen.length,'| renk ve normal Node ile aynı:',r.color===sha(node.color)&&r.normal===sha(node.normal),'|',r.ms.toFixed(0)+' ms',r.failed.slice(0,2).map(f=>f.reason).join());if(shots)writeFileSync(join(shots,'chrome-'+x+'-'+y+'.png'),Buffer.from(r.png,'base64'));
}
const none=await page.evaluate(async({plan})=>{const {buildGroundPicture}=await import('/ground-adapter.mjs');return (await buildGroundPicture(plan,async p=>{if(p.includes('ground-tiles'))throw Error('GitHub HTTP 404; anahtar yetkilerini kontrol et');return window.jobRequest(p)})).status},{plan:planTerrainPreview(buildTerrainRegion(world,land,700,900))});fail||=none!=='geçiş yok'||errors.length>0;
console.log(none==='geçiş yok'?'GEÇTİ':'KALDI','paket yokken:',none,'| sayfa hatası',errors.length,'| canlı GitHub isteği',live);await browser.close();console.log(fail?'KALDI':'GEÇTİ');process.exit(fail?1:0);
