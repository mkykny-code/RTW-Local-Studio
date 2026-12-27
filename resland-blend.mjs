// Kaynak arazisinin (resland) kenar geçişi, normal haritası ve yüksekliği. DOM yoktur; piksel dizileriyle çalışır.
// Kanıt: MapController.create_resland_task → LANDSCAPE_PHASE_ADDITION, HEIGHT_OPERATOR_BIAS, ALPHA_OPERATOR_BLEND; map3d_landscape_resland_config (496 parça);
// native 0xea98a0 (BIAS = h + n) ve 0xeaa3f8 (iki parça üst üste gelince renk alfa ağırlıklı ortalanır, alfa büyük olandır); ikisi de makine kodu yorumlanarak karşılaştırıldı.
// Çıkarımlar: toplanan renk zemine olağan alfa ile bindirilir; yüksekliği karışık kenarlı dörtgenlerin yolu (0xeaa6fc) çözülmediği için onlarda da aynı kural kullanılır.
import {blendHeight,pixelHeight} from './landscape-blend.mjs';
export const TILE=64,PATCH=17,CELL_UNITS=320,RESLAND_CATALOG='catalog/resland-blend.json';
const HEX=/^[a-f0-9]{64}$/,int=v=>Number.isSafeInteger(v)&&v>=0;
// catalog: Vault'taki JSON; raw: açılmış ikili. SHA'yı çağıran doğrular (sha256, packedSha256).
export function openResland(catalog,raw){
 if(catalog?.version!==1||catalog.path!=='catalog/resland-blend.bin.zlib'||!HEX.test(catalog.sha256)||!HEX.test(catalog.packedSha256)||!Array.isArray(catalog.records)||!(raw instanceof Uint8Array)||raw.length!==catalog.bytes)throw Error('Kaynak arazisi kataloğu');
 const out=new Map(),cut=(at,n)=>{if(!int(at)||at+n>raw.length)throw Error('Kaynak arazisi konumu');return raw.subarray(at,at+n)};
 for(const r of catalog.records){if(!int(r.id)||out.has(r.id)||!Number.isFinite(r.lowest)||!Number.isFinite(r.highest)||r.highest<r.lowest)throw Error('Kaynak arazisi kaydı '+r.id);out.set(r.id,{lowest:r.lowest,highest:r.highest,alpha:cut(r.alpha,TILE*TILE),mini:cut(r.mini,PATCH*PATCH),height:cut(r.height,PATCH*PATCH)})}
 return out;
}
const f=Math.fround,area=(p,plan)=>{const x=p.x-plan.minX,y=p.y-plan.minY;return x>=0&&y>=0&&x<plan.width&&y<plan.height?[x,y]:null};
// plan: {minX,minY,width,height} kare; pieces: [{x,y,id}] çizim sırasıyla. tile(id) → 64×64 RGBA renk ya da normal. Satır arttıkça harita y'si artar.
// Sonuç {data,missing}: data RGBA; alfa, parçaların en büyük alfasıdır. Bulunamayan parça atlanır ve missing içinde bildirilir.
export function composeTiles(plan,pieces,tile,blend){
 const w=plan.width*TILE,data=new Uint8ClampedArray(w*plan.height*TILE*4),missing=new Set();
 for(const p of pieces){
  const at=area(p,plan);if(!at)continue;const b=blend.get(p.id),src=b&&tile(p.id);if(!src){missing.add(p.id);continue}if(src.length!==TILE*TILE*4)throw Error('Doku boyutu '+p.id);
  for(let j=0;j<TILE;j++)for(let i=0,s=j*TILE,d=((at[1]*TILE+j)*w+at[0]*TILE)*4;i<TILE;i++,s++,d+=4){
   const a=b.alpha[s];if(!a)continue;const old=data[d+3],sum=f(a+old),x=f(old/sum),y=f(a/sum);
   for(let k=0;k<3;k++)data[d+k]=Math.trunc(f(f(x*data[d+k])+f(y*src[s*4+k])));data[d+3]=Math.max(old,a);
  }
 }
 return {data,missing:[...missing]};
}
// Toplanan katmanı opak zemine bindirir; zemini yerinde değiştirir.
export function overGround(ground,layer){if(ground.length!==layer.length)throw Error('Zemin boyutu');for(let i=0;i<ground.length;i+=4){const a=layer[i+3]/255;for(let k=0;k<3;k++)ground[i+k]=Math.round(layer[i+k]*a+ground[i+k]*(1-a));ground[i+3]=255}return ground}
// Yükseklik ızgarası: kare başına 16 aralık. BIAS toplar; ortak kenar noktası, parça başına değil kare başına toplanır, yoksa dikişler iki katına çıkardı.
export function reslandHeights(plan,pieces,blend,base=null){
 const w=plan.width*16+1,h=plan.height*16+1,out=base?Float32Array.from(base):new Float32Array(w*h),cells=new Map(),done=new Uint8Array(w*h);if(out.length!==w*h)throw Error('Yükseklik ızgarası');
 for(const p of pieces){const at=area(p,plan),b=blend.get(p.id);if(!at||!b||b.highest===b.lowest&&!b.lowest)continue;const key=at[1]*plan.width+at[0];let c=cells.get(key);if(!c)cells.set(key,c={at,v:new Float32Array(PATCH*PATCH)});for(let i=0;i<c.v.length;i++)c.v[i]=blendHeight(2,c.v[i],pixelHeight(b.height[i],b.lowest,b.highest))}
 let split=0;for(const {at,v} of cells.values())for(let y=0;y<PATCH;y++)for(let x=0;x<PATCH;x++){const k=(at[1]*16+y)*w+at[0]*16+x,n=v[y*PATCH+x],before=base?f(base[k]):0;if(done[k]){if(Math.abs(out[k]-f(before+n))>1e-3){split++;out[k]=Math.max(out[k],f(before+n))}}else{out[k]=blendHeight(2,before,n);done[k]=1}}
 return {width:w,height:h,data:out,raised:cells.size,split};
}
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
// Vault'tan bir katalog ve sıkıştırılmış ikilisini okur, iki SHA'yı da doğrular. Paket yoksa null döner: çağıran eski görünümü etiketleyerek sürdürür, veri uydurmaz. Bozuk paket hata verir.
// Paketler Vault'un integration/terrain-packs dalındadır, ana dalda değildir. Değişmeyen commit'e bağlanır.
export const PACK_REF='4c9e4b572d6f4703aa38f969098971596d944264';
export async function loadPack(request,catalogPath,binaryPath,open){
 const json=async p=>{let r;try{r=await request(p)}catch(e){if(/\bHTTP 404\b/.test(e?.message||''))return null;throw e}if(r.status===404)return null; // uygulamanın jobRequest'i 404'te hata fırlatır
  if(!r.ok)throw Error('Arazi paketi HTTP '+r.status);return r.json()};
 const bytes=async path=>{let d=await json('/contents/'+path+'?ref='+PACK_REF);if(!d)return null;if(!d.content){if(!/^[a-f0-9]{40}$/.test(d.sha||''))throw Error('Blob');d=await json('/git/blobs/'+d.sha)}if(d?.encoding!=='base64'||typeof d.content!=='string'||d.content.length>4*1024*1024)throw Error('Arazi paketi boyutu');return Uint8Array.from(atob(d.content.replace(/\s/g,'')),c=>c.charCodeAt(0))};
 const head=await bytes(catalogPath);if(!head)return null;const catalog=JSON.parse(new TextDecoder().decode(head));if(!int(catalog.bytes)||catalog.bytes>8*1024*1024||catalog.path!==binaryPath)throw Error('Arazi kataloğu');
 const packed=await bytes(binaryPath);if(!packed)return null;if(await sha(packed)!==catalog.packedSha256)throw Error('Paket SHA');
 const raw=new Uint8Array(catalog.bytes);let offset=0;const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();try{for(;;){const {value,done}=await reader.read();if(done)break;if(offset+value.length>raw.length)throw Error('Arazi paketi açılmış boyut sınırı');raw.set(value,offset);offset+=value.length}}finally{await reader.cancel().catch(()=>{})}if(offset!==raw.length||await sha(raw)!==catalog.sha256)throw Error('Ham SHA');return open(catalog,raw);
}
export const loadResland=request=>loadPack(request,RESLAND_CATALOG,'catalog/resland-blend.bin.zlib',openResland);
