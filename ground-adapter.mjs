// Arazi önizlemesi için örnek bağlantı (GP-013). terrain-preview.mjs değiştirilmez; onun planTerrainPreview çıktısı girdidir.
// request(yol): uygulamanın jobRequest'i. Paketler '?ref=PACK_REF' ile, öteki dosyalar ana daldan okunur.
// decode(ArrayBuffer) → {width,height,data: RGBA}; tarayıcıda browserDecode, testte sahte ya da Node çözücüsü verilir.
import {composeGround,loadGround,biomeOf} from './ground-tiles.mjs';
import {loadResland,reslandHeights,TILE} from './resland-blend.mjs';
export const LAND=Object.freeze({path:'catalog/landscape-low-first.bin.zlib',size:2143,sha256:'d95092f5b820b90ef1ee38428c940169ddc3871917ec37910bb3402d35e96b86'}),NO_BLEND='geçiş yok';
const HEX=/^[a-f0-9]{64}$/,sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
async function bytes(request,path,limit){
 const json=async p=>{const r=await request(p);if(r.ok===false)throw Error('Arazi HTTP '+r.status);return r.json()};
 let d=await json('/contents/'+path);if(!d.content){if(!/^[a-f0-9]{40}$/.test(d.sha||''))throw Error('Blob');d=await json('/git/blobs/'+d.sha)}
 if(d.encoding!=='base64'||typeof d.content!=='string'||d.content.length>limit)throw Error('Dosya boyutu');return Uint8Array.from(atob(d.content.replace(/\s/g,'')),c=>c.charCodeAt(0));
}
// Bütün dünyanın biyomu: indeks (x−1)·2143 + (y−1), terrain-region.mjs ile aynı. Harita dışı null, 0 → 1.
export function typeAtOf(land,size=LAND.size){if(!(land instanceof Uint8Array)||land.length!==size*size)throw Error('Biyom rasteri');return (x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=1&&y>=1&&x<=size&&y<=size?biomeOf(land[(x-1)*size+y-1]):null}
export async function loadTypeAt(request,land=LAND){const packed=await bytes(request,land.path,8*1024*1024),raw=new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());if(raw.length!==land.size**2||await sha(raw)!==land.sha256)throw Error('Biyom SHA');return typeAtOf(raw,land.size)}
// 512×256 parça: sol yarı renk, sağ yarı normal. 4×4 ortalama ile 64×64 RGBA.
export function splitPiece({width,height,data}){
 if(width!==512||height!==256||data?.length!==width*height*4)throw Error('Parça boyutu');const half=ox=>{const o=new Uint8Array(TILE*TILE*4);for(let y=0;y<TILE;y++)for(let x=0;x<TILE;x++){const d=(y*TILE+x)*4;for(let k=0;k<3;k++){let s=0;for(let j=0;j<4;j++)for(let i=0;i<4;i++)s+=data[((y*4+j)*512+ox+x*4+i)*4+k];o[d+k]=Math.round(s/16)}o[d+3]=255}return o};return {color:half(0),normal:half(256)};
}
export async function browserDecode(buffer){const im=await createImageBitmap(new Blob([buffer],{type:'image/png'}),{premultiplyAlpha:'none',colorSpaceConversion:'none'}),c=new OffscreenCanvas(im.width,im.height),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);const d=x.getImageData(0,0,im.width,im.height);im.close();return {width:d.width,height:d.height,data:d.data}}
const shared=new WeakMap();
// Üç kaynak da oturumda bir kez okunur; hata olursa sonraki deneme yeniden okur.
function sources(request,land){let s=shared.get(request);if(!s){s=Promise.all([loadTypeAt(request,land),loadGround(request),loadResland(request)]);shared.set(request,s);s.catch(()=>shared.delete(request));s.then(v=>{if(!v[1]||!v[2])shared.delete(request)},()=>{})}return s}
// Sonuç: {status:'özgün', width, height, color, normal, heights, failed, unknown} ya da {status:'geçiş yok', reason}. Bozuk SHA hata verir; eksik veri uydurulmaz.
export async function buildGroundPicture(plan,request,{decode=browserDecode,concurrency=4,cache=null,land=LAND}={}){
 if(!plan||!Number.isInteger(plan.minX)||!Number.isInteger(plan.minY)||!Array.isArray(plan.pieces)||!Array.isArray(plan.chosen))return {status:NO_BLEND,reason:'arazi planı yok'};
 const [typeAt,ground,blend]=await sources(request,land);if(!ground||!blend)return {status:NO_BLEND,reason:(ground?'kaynak geçişi':'zemin')+' paketi yok'};
 const pictures=new Map(),failed=[];let next=0;
 const work=async()=>{while(next<plan.chosen.length){const r=plan.chosen[next++];try{if(!HEX.test(r.sha256)||!/^catalog\/resland-rgba\/[\w-]+\.png$/.test(r.path))throw Error('Parça kimliği');
  const load=async()=>{const b=await bytes(request,r.path,4*1024*1024);if(await sha(b)!==r.sha256)throw Error('Parça SHA');return b.buffer};pictures.set(r.id,splitPiece(await decode(await(cache?cache.get(r.path+':'+r.sha256,load):load()))))}catch(e){failed.push({id:r.id,reason:e.message})}}};
 await Promise.all(Array.from({length:Math.max(1,Math.min(8,concurrency))},work));
 // Okunamayan parça çizilmez, zemin görünür; failed içinde bildirilir.
 const window={minX:plan.minX,minY:plan.minY,width:23,height:23},pieces=plan.pieces.filter(p=>pictures.has(p.id)),draw=channel=>composeGround(window,typeAt,ground,channel,{pieces,tile:id=>pictures.get(id)?.[channel],blend}),color=draw('color'),normal=draw('normal');
 return {status:'özgün',width:23*TILE,height:23*TILE,color:color.data,normal:normal.data,heights:reslandHeights(window,pieces,blend),failed:failed.sort((a,b)=>a.id-b.id),unknown:color.unknown,overlays:color.overlays};
}
// Uygulamadaki terrain nesnesinin biçimi: world-3d.js canvas'ı renk haritası yapar, yön dönüşümünü kendisi uygular.
export function toTerrainCanvas(picture){if(picture.status!=='özgün')return null;const canvas=document.createElement('canvas');canvas.width=picture.width;canvas.height=picture.height;canvas.getContext('2d').putImageData(new ImageData(picture.color,picture.width,picture.height),0,0);return {canvas,name:'Özgün zemin ve geçişler'+(picture.failed.length?'; '+picture.failed.length+' parça okunamadı':'')}}
