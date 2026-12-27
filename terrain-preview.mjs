import {candidates} from './terrain-candidate-index.mjs';
import {buildVariantIndex,placeStructure} from './terrain-structure.mjs';
import {loadGround,composeGround,biomeOf} from './ground-tiles.mjs';
import {loadResland,reslandHeights,CELL_UNITS} from './resland-blend.mjs';
export const {index:variantIndex,rejected}=buildVariantIndex(candidates);
const packageCache=new WeakMap();
async function terrainPackages(request){
 let task=packageCache.get(request);
 if(!task){task=Promise.all([loadGround(request),loadResland(request)]);packageCache.set(request,task)}
 try{const pair=await task;if(pair.some(v=>!v)&&packageCache.get(request)===task)packageCache.delete(request);return pair}catch(e){if(packageCache.get(request)===task)packageCache.delete(request);throw e}
}
// Kaynak arazi katkısı, tam dünya yüksekliği değildir. 16 yerine 8 aralık/kare: mobil karşılaştırma.
export function heightPreviewGrid(source){
 const n=369,step=2,side=185;
 if(source?.width!==n||source.height!==n||!(source.data instanceof Float32Array)||source.data.length!==n*n||!source.raised||!source.data.every(Number.isFinite))return null;
 const data=new Float32Array(side*side);
 // PlaneGeometry'nin ilk satırı kuzeydedir; kaynak rasterde y arttıkça kuzeye gidilir.
 for(let row=0;row<side;row++)for(let col=0;col<side;col++)data[row*side+col]=source.data[(n-1-row*step)*n+col*step]/CELL_UNITS;
 return {side,data,raised:source.raised,split:source.split};
}
// Compute the shared rim from both sides, independently of the PNG selection budget.
export function regionalRelief(region,plan,blend){
 const bounds={minX:plan.minX-1,minY:plan.minY-1,width:25,height:25},pieces=[];
 for(const s of region.heightStructures??region.structures){
  for(const p of placeStructure(s,variantIndex)??[]){
   if(blend.has(p.record.id))pieces.push({x:p.x,y:p.y,id:p.record.id,core:p.core});
  }
 }
 if(!pieces.length)return null;
 const source=reslandHeights(bounds,pieces.sort((a,b)=>a.core-b.core),blend);
 if(!source.raised)return null;
 const data=new Float32Array(369*369);
 for(let row=0;row<369;row++){
  const start=(16+row)*source.width+16;
  data.set(source.data.subarray(start,start+369),row*369);
 }
 if(!data.some(v=>v!==0))return null;
 return heightPreviewGrid({...source,width:369,height:369,data});
}
export function haloTypeAt(region,plan){
 const h=region?.biomeHalo;
 if(h?.width!==25||h.minX!==plan.minX-1||h.minY!==plan.minY-1||!Array.isArray(h.types)||h.types.length!==625)return null;
 return (x,y)=>{if(!Number.isInteger(x)||!Number.isInteger(y)||x<h.minX||y<h.minY||x>=h.minX+25||y>=h.minY+25)return null;const v=h.types[(y-h.minY)*25+x-h.minX];return v===null||!Number.isInteger(v)||v<0||v>5?null:biomeOf(v)};
}
// Seçim yalnız çapaya bağlıdır; bu yüzden komşu pencereler ortak karelerde aynı sonucu verir.
export function planTerrainPreview(region,maxTextures=128){
 if(region?.status!=='static-candidate'||!Array.isArray(region.cells)||region.cells.length!==529||!Array.isArray(region.structures)||!Number.isInteger(maxTextures)||maxTextures<1||maxTextures>128)return null;
 if(region.cells.some(c=>!c||!Number.isInteger(c.x)||!Number.isInteger(c.y)||c.x<1||c.y<1||c.x>2143||c.y>2143))return null;
 const coords=new Set(),minX=Math.min(...region.cells.map(c=>c.x)),minY=Math.min(...region.cells.map(c=>c.y));
 for(const c of region.cells){const k=c.x+','+c.y;if(!Number.isInteger(c.x)||!Number.isInteger(c.y)||c.x>minX+22||c.y>minY+22||coords.has(k))return null;coords.add(k)}
 const bases=new Map(),all=[];let unresolved=0;
 for(const s of region.structures){
  const placed=placeStructure(s,variantIndex);if(!placed){unresolved++;continue}
  const inside=placed.filter(p=>coords.has(p.x+','+p.y));if(!inside.length)continue;
  const g=bases.get(s.base)||{base:s.base,near:Infinity,records:new Map()};
  g.near=Math.min(g.near,Math.hypot(s.x-minX-11,s.y-minY-11));for(const p of inside){g.records.set(p.record.id,p.record);all.push({x:p.x,y:p.y,id:p.record.id,base:s.base,core:p.core})}
  bases.set(s.base,g);
 }
 // Bütçe yapı türü bazındadır: bir tür ya bütün parçalarıyla çizilir ya da hiç çizilmez.
 const chosen=[],kept=new Set();
 for(const g of [...bases.values()].sort((a,b)=>a.near-b.near||a.base-b.base))if(chosen.length+g.records.size<=maxTextures){kept.add(g.base);chosen.push(...[...g.records.values()].sort((a,b)=>a.id-b.id))}
 // Önce halkalar, sonra gövdeler; sıra çapa koordinatından geldiği için belirlenimlidir.
 const pieces=all.filter(p=>kept.has(p.base)).sort((a,b)=>a.core-b.core);
 return {minX,minY,cells:region.cells,chosen,pieces,unresolved,uniqueTextures:[...bases.values()].reduce((n,g)=>n+g.records.size,0)};
}
// -PI/2 döndürülmüş düzlemde tuvalin üstü negatif dünya Z'sidir (kuzey).
export function terrainCanvasPosition(cell,plan){return [(cell.x-plan.minX)*64,(cell.y-plan.minY)*64]}
async function loadPng(r,request,cache){
 if(!['resland','resland_xuedi','resland_huoshan'].includes(r.category)||!/^[a-f0-9]{8}$/.test(r.hash)||r.path!=='catalog/resland-rgba/'+r.category+'-'+r.hash+'.png'||!/^[a-f0-9]{64}$/.test(r.sha256)||r.width!==512||r.height!==256)throw Error('Arazi kimliği');
 const load=async()=>{
  let d=await(await request('/contents/'+r.path)).json();
  if(!d.content){if(!/^[a-f0-9]{40}$/.test(d.sha||''))throw Error('Blob');d=await(await request('/git/blobs/'+d.sha)).json()}
  if(d.encoding!=='base64'||typeof d.content!=='string'||d.content.length>4*1024*1024)throw Error('PNG size');
  const b=Uint8Array.from(atob(d.content.replace(/\s/g,'')),c=>c.charCodeAt(0));
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==r.sha256)throw Error('PNG SHA');return b.buffer;
 };
 return cache?cache.get(r.path+':'+r.sha256,load):load();
}
export async function loadTerrainPreview(region,request,cache,{maxTextures=128,concurrency=4}={}){
 const plan=planTerrainPreview(region,maxTextures);if(!plan)return null;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=23*64;const ctx=canvas.getContext('2d');if(!ctx)return null;
 // Çözülen PNG tek bir atlasa 64 px olarak kopyalanıp bırakılır; bellekte en çok `concurrency` açık görüntü kalır.
 const atlas=document.createElement('canvas');atlas.width=16*64;atlas.height=Math.max(1,Math.ceil(plan.chosen.length/16))*64;const ax=atlas.getContext('2d',{willReadFrequently:true});if(!ax)return null;
 const normalAtlas=document.createElement('canvas');normalAtlas.width=atlas.width;normalAtlas.height=atlas.height;const nx=normalAtlas.getContext('2d',{willReadFrequently:true});
 const normalSlots=new Set(),slots=new Map();let next=0;
 const worker=async()=>{while(next<plan.chosen.length){const slot=next++,r=plan.chosen[slot];let url='';
  try{
   const bytes=await loadPng(r,request,cache);url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));
   const img=new Image();img.src=url;await img.decode();if(img.naturalWidth!==512||img.naturalHeight!==256)throw Error('PNG dimensions');
   const p=[slot%16*64,Math.floor(slot/16)*64];ax.drawImage(img,0,0,256,256,...p,64,64);slots.set(r.id,p); // sol yarı renk, sağ yarı normal haritası
   if(nx){nx.drawImage(img,256,0,256,256,...p,64,64);normalSlots.add(r.id)}
  }catch(e){console.warn('Terrain preview texture skipped',r.id,e.message)}finally{if(url)URL.revokeObjectURL(url)}
 }};
 const workerCount=Number.isFinite(concurrency)?Math.max(1,Math.min(8,Math.floor(concurrency))):4;
 await Promise.all(Array.from({length:Math.min(workerCount,plan.chosen.length)},worker));
 const colors={1:'#4c7341',2:'#7e894d',3:'#d8e5eb',4:'#745b4a',5:'#c09f62'};
 for(const c of plan.cells){const [x,y]=terrainCanvasPosition(c,plan);ctx.fillStyle=colors[c.type]||'#414141';ctx.fillRect(x,y,64,64)}
 const covered=new Set();
 // Özgün paketler ve doğrulanmış dış halka varsa renk katmanını gerçek biyom ve alfa maskeleriyle oluştur.
 const typeAt=haloTypeAt(region,plan);
 if(typeAt)try{
  const [ground,blend]=await terrainPackages(request);
  if(ground&&blend){
   const incomplete=new Set(plan.pieces.filter(p=>!slots.has(p.id)||!blend.has(p.id)).map(p=>p.base));
   const pieces=plan.pieces.filter(p=>!incomplete.has(p.base)),pixels=new Map();
   for(const p of pieces){if(!pixels.has(p.id)){const s=slots.get(p.id);pixels.set(p.id,ax.getImageData(...s,64,64).data)}covered.add(p.x+','+p.y)}
   const picture=composeGround({minX:plan.minX,minY:plan.minY,width:23,height:23},typeAt,ground,'color',{pieces,tile:id=>pixels.get(id),blend});
   if(picture.unknown.length||picture.missing.length)throw Error('Özgün arazi verisi eksik: '+picture.unknown.length+'/'+picture.missing.length);
   ctx.putImageData(new ImageData(picture.data,canvas.width,canvas.height),0,0);
   let normalData=null;
   if(nx&&pieces.every(p=>normalSlots.has(p.id)))try{
    const normals=new Map();for(const p of pieces)if(!normals.has(p.id))normals.set(p.id,nx.getImageData(...slots.get(p.id),64,64).data);
    const normal=composeGround({minX:plan.minX,minY:plan.minY,width:23,height:23},typeAt,ground,'normal',{pieces,tile:id=>normals.get(id),blend});
    if(!normal.unknown.length&&!normal.missing.length)normalData=new Uint8Array(normal.data.buffer,normal.data.byteOffset,normal.data.byteLength);
   }catch(e){console.warn('Normal haritası adayı kullanılamadı',e.message)}
   let heightGrid=null;try{heightGrid=regionalRelief(region,plan,blend)}catch(e){console.warn('Kaynak arazi yüksekliği kullanılamadı',e.message)}
   atlas.width=atlas.height=normalAtlas.width=normalAtlas.height=0;
   return {canvas,normalData,heightGrid,covered:covered.size,textureCount:slots.size,incompleteBases:incomplete.size,biomeOverlays:picture.overlays,name:'Özgün zemin + biyom alfa geçişleri '+picture.overlays+'; kaynak arazisi '+covered.size+'/529 kare; eksik yapı türü '+incomplete.size};
  }
 }catch(e){console.warn('Özgün biyom paketi kullanılamadı; aday görünüm korunuyor',e.message)}
 covered.clear();
 // Bir yapının tek dokusu bile eksikse yarım yapı çizme.
 const incompleteBases=new Set(plan.pieces.filter(p=>!slots.has(p.id)).map(p=>p.base));
 for(const p of plan.pieces){const s=slots.get(p.id);if(!s||incompleteBases.has(p.base))continue;const [x,y]=terrainCanvasPosition(p,plan);ctx.drawImage(atlas,...s,64,64,x,y,64,64);covered.add(p.x+','+p.y)}
 atlas.width=atlas.height=normalAtlas.width=normalAtlas.height=0;
 return {canvas,covered:covered.size,textureCount:slots.size,incompleteBases:incompleteBases.size,name:'Orijinal arazi parçaları '+covered.size+'/529 kare, '+slots.size+'/'+plan.uniqueTextures+' doku; eksik yapı türü '+incompleteBases.size+'; kenar geçişi (alfa) henüz uygulanmadı'};
}
