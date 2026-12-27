import {bindFacade,FACADE_BINDINGS} from './facade-bindings.mjs?v=3';
import {loadCityGround,clearCityGround} from './city-ground.mjs?v=3';
import {MOUNT_DOOM,loadMountDoom} from './mount-doom.mjs?v=1';
async function decodeImage(bytes){const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}),{premultiplyAlpha:'none',colorSpaceConversion:'none'});try{const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const x=c.getContext('2d');x.drawImage(image,0,0);return x.getImageData(0,0,c.width,c.height)}finally{image.close()}}
export function selectRegionalFacade(index,origin){
 if(!Array.isArray(index.placements)||!Array.isArray(index.models)||!Array.isArray(origin)||origin.length!==2||!origin.every(Number.isInteger))throw Error('Bölgesel kale kataloğu');
 const [ox,oy]=origin;
 const candidates=index.placements.filter(p=>Number.isInteger(p.x)&&Number.isInteger(p.y)&&Math.abs(p.x-1-ox)<=11&&Math.abs(p.y-1-oy)<=11).sort((a,b)=>(a.x-1-ox)**2+(a.y-1-oy)**2-(b.x-1-ox)**2-(b.y-1-oy)**2||a.wid-b.wid);
 const placement=candidates[0];if(!placement)return null;
 const matches=index.models.filter(m=>m.facade===placement.facade&&m.meshHash===placement.meshHash);
 if(matches.length!==1)throw Error('Kale model kaydı belirsiz veya eksik');
 const model=matches[0];
 return {placement,model,count:candidates.length};
}
const catalogs=new WeakMap();
const mounts=new WeakMap();
export function clearFacadeCatalog(request){catalogs.delete(request);mounts.delete(request);clearCityGround(request)}
export async function loadRegionalFacade(request,origin,cache=null,decode=decodeImage){
 let task=catalogs.get(request);if(!task){task=(async()=>{const response=await request('/contents/catalog/regional-facade-index.json',{headers:{Accept:'application/vnd.github.raw+json'}});if(!response.ok)throw Error('Kale kataloğu HTTP '+response.status);return response.json()})();catalogs.set(request,task)}let index;try{index=await task}catch(e){if(catalogs.get(request)===task)catalogs.delete(request);throw e}
 const selected=selectRegionalFacade(index,origin);if(!selected)return null;
 const {placement,count}=selected;let model=selected.model;
 if(model.slots?.length)model=bindFacade(model,null);else if(FACADE_BINDINGS.has(model.facade+':'+model.meshHash))try{const r=await request('/contents/catalog/facade-unresolved-review.json',{headers:{Accept:'application/vnd.github.raw+json'}});if(!r.ok)throw Error('HTTP '+r.status);model=bindFacade(model,await r.json())}catch(e){console.warn('Kale kaplama eşleşmesi okunamadı',e.message)}
 const hash=model.meshHash;
 if(!/^[a-f0-9]{8}$/.test(hash)||!['catalog/uv-preview/'+hash+'.glb','catalog/uv-extra-preview/'+hash+'.glb'].includes(model.uv?.path))throw Error('Kale UV yolu');
 const verified=async(r,path,limit,store=cache)=>{if(r.path!==path||!/^[a-f0-9]{64}$/.test(r.sha256))throw Error('Kale dosya kimliği');const load=async()=>{const response=await request('/contents/'+path);if(!response.ok)throw Error('Kale dosyası HTTP '+response.status);let d=await response.json();if(!d.content){if(!/^[a-f0-9]{40}$/.test(d.sha||''))throw Error('Blob kimliği');const blob=await request('/git/blobs/'+d.sha);if(!blob.ok)throw Error('Kale blob HTTP '+blob.status);d=await blob.json()}if(d.encoding!=='base64'||typeof d.content!=='string'||d.content.length>limit)throw Error('Kale dosya boyutu');const b=Uint8Array.from(atob(d.content.replace(/\s/g,'')),c=>c.charCodeAt(0));const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');if(sha!==r.sha256)throw Error('Kale SHA');return b.buffer};return new Uint8Array(store?await store.get(path+':'+r.sha256,load):await load())};
 if(placement.facade===MOUNT_DOOM){
  // 243 küçük dosya bölge önbelleğini boşaltmasın diye tek sonuç olarak saklanır.
  let task=mounts.get(request);if(!task){task=(async()=>{const get=async p=>{const x=await request('/contents/'+p,{headers:{Accept:'application/vnd.github.raw+json'}});if(!x.ok)throw Error('Hüküm Dağı kataloğu HTTP '+x.status);return x.json()};const [catalog,mosaic]=await Promise.all([get('catalog/terrain-morihuoshan.json'),get('catalog/terrain-morihuoshan-mosaic.json')]);return loadMountDoom(catalog,mosaic,(t,limit)=>verified(t,t.path,limit,null),decode)})();mounts.set(request,task)}
  try{return {placement,count,slots:[],failedSlots:[],mountDoom:await task}}catch(e){if(mounts.get(request)===task)mounts.delete(request);throw e}
 }
 if(!Array.isArray(model.slots)||model.slots.length>8)throw Error('Kale yüzey sınırı');
 const primitives=new Set();
 for(const s of model.slots){
  if(!s||!Number.isInteger(s.primitive)||s.primitive<0||s.primitive>7)throw Error('Kale yüzey kimliği');
  if(primitives.has(s.primitive))throw Error('Tekrarlanan kale yüzeyi');
  primitives.add(s.primitive);
  const t=s.texture;
  if((!s.singleTextureCandidate&&s.evidence!=='material'&&(!Number.isFinite(s.boundsError)||s.boundsError<0||s.boundsError>0.0001))||!t||t.facade!==placement.facade||t.hash!==s.textureHash||!/^[a-f0-9]{8}$/.test(t.hash)||!/^([a-f0-9]{64})$/.test(t.sha256||'')||t.path!=='catalog/rgba-preview/'+t.hash+'.png'||![t.width,t.height].every(v=>Number.isInteger(v)&&v>0&&v<=2048))throw Error('Kale yüzey kimliği');
 }
 const glb=(await verified(model.uv,model.uv.path,16*1024*1024)).buffer,slots=[],failedSlots=[];
 for(const s of model.slots){const t=s.texture;try{slots.push({primitive:s.primitive,width:t.width,height:t.height,shadow:s.shadow===true,alphaTest:s.alphaTest??.5,bytes:await verified(t,'catalog/rgba-preview/'+t.hash+'.png',32*1024*1024)})}catch(e){failedSlots.push(s.primitive);console.warn('Kale dokusu doğrulanamadı',s.primitive,e.message)}}
 let ground=null;try{ground=await loadCityGround(request,placement.facade,hash,cache)}catch(e){console.warn('Şehir arazisi okunamadı',e.message)}
 return {placement,glb,slots,count,failedSlots,ground};
}
