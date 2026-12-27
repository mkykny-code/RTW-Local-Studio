import {buildTerrainRegion} from './terrain-region.mjs?v=3';
import {planMountains} from './mountain-terrain.mjs?v=2';
// Ham dünya rasterleri x-major'dır: 86 şehrin hiçbiri dağ/nehir/yol karesine düşmez (tools/audit-terrain.mjs).
export function cropWindow(raw,w,h,channels,x,y,radius=11){
 if(!Number.isInteger(w)||!Number.isInteger(h)||![1,2].includes(channels)||!(raw instanceof Uint8Array)||raw.length!==w*h*channels||!Number.isInteger(radius)||radius<0||radius>11||!Number.isInteger(x)||!Number.isInteger(y)||x-radius<0||y-radius<0||x+radius>=w||y+radius>=h)throw Error('Harita pencere sınırı');
 const side=radius*2+1,codes=[];
 for(let j=y-radius;j<=y+radius;j++)for(let i=x-radius;i<=x+radius;i++){const k=(i*h+j)*channels;codes.push(channels===2?raw[k]*256+raw[k+1]:raw[k])}
 return {origin:[x,y],x0:x-radius,y0:y-radius,width:side,height:side,codes};
}
export function chooseCandidates(ground,bindings,maxPoints=49,maxTypes=7){
 if(!Number.isInteger(maxPoints)||maxPoints<1||maxPoints>49||!Number.isInteger(maxTypes)||maxTypes<1||maxTypes>7||!Array.isArray(bindings)||!Array.isArray(ground.codes))throw Error('Model aday sınırı');
 const [ox,oy]=ground.origin,rows=ground.codes.flatMap((code,i)=>code>=769&&code<=784?[{code,x:ground.x0+i%ground.width,y:ground.y0+Math.floor(i/ground.width)}]:[]);
 rows.sort((a,b)=>(a.x-ox)**2+(a.y-oy)**2-(b.x-ox)**2-(b.y-oy)**2||a.y-b.y||a.x-b.x);
 const byCode=new Map(bindings.map(r=>[r.code,r])),records=[],models=new Map();
 for(const p of rows){if(records.length>=maxPoints)break;const m=byCode.get(p.code);if(!m||(!models.has(p.code)&&models.size>=maxTypes))continue;models.set(p.code,{code:p.code,candidates:m.candidates});records.push(p)}
 return {origin:ground.origin,records,models:[...models.values()],totalCandidates:rows.length,status:'experimental raster candidates, nearest-first bounded preview'};
}
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
// Cache only the four verified source rasters, scoped to the request/session function.
const sessionCache=new WeakMap();
export function clearRegionCache(request){sessionCache.delete(request)}
export async function loadRegionWindow(request,x,y){
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<12||x>2132||y<12||y>2132)throw Error('1 tabanlı koordinat 12–2132 aralığında olmalı');
 const json=async path=>{const r=await request('/contents/'+path,{headers:{Accept:'application/vnd.github.raw+json'}});if(!r.ok)throw Error('Katalog HTTP '+r.status);return r.json()};
 let state=sessionCache.get(request);if(!state){state={catalogs:Promise.all([json('catalog/natural-world-grid.json'),json('catalog/mountain-placement-hypotheses.json')]),rasters:new Map()};sessionCache.set(request,state)}let catalog,bindings;try{[catalog,bindings]=await state.catalogs}catch(e){if(sessionCache.get(request)===state)sessionCache.delete(request);throw e}
 let mountainRaster=null,mountains=null;
 const load=async(name,channels)=>{
  const r=catalog.records.find(r=>r.name===name),path='catalog/natural-world-grid/'+name+'.bin.zlib';
  if(!r||r.path!==path||r.width!==2143||r.height!==2143||r.channels!==channels||r.bytes!==2143**2*channels||!/^[a-f0-9]{64}$/.test(r.sha256)||!/^[a-f0-9]{64}$/.test(r.packedSha256))throw Error('Ham katman kimliği');
  const key=name+':'+r.sha256;let task=state.rasters.get(key);if(!task){task=(async()=>{let d=await(await request('/contents/'+path)).json();if(!d.content){if(!/^[a-f0-9]{40}$/.test(d.sha||''))throw Error('Blob kimliği');d=await(await request('/git/blobs/'+d.sha)).json()}
  if(d.encoding!=='base64'||typeof d.content!=='string'||d.content.length>8*1024*1024)throw Error('Ham katman boyutu');
  const packed=Uint8Array.from(atob(d.content.replace(/\s/g,'')),c=>c.charCodeAt(0));if(await sha(packed)!==r.packedSha256)throw Error('Paket SHA');
  const raw=new Uint8Array(r.bytes);let offset=0;const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  try{for(;;){const {value,done}=await reader.read();if(done)break;if(offset+value.length>raw.length)throw Error('Açılmış boyut sınırı');raw.set(value,offset);offset+=value.length}}finally{await reader.cancel().catch(()=>{})}
  if(offset!==raw.length||await sha(raw)!==r.sha256)throw Error('Ham SHA');
  return raw})();state.rasters.set(key,task)}let raw;try{raw=await task}catch(e){if(state.rasters.get(key)===task)state.rasters.delete(key);throw e}const row={...cropWindow(raw,2143,2143,channels,x-1,y-1),sourceSha256:r.sha256};
  if(name==='map_mountain_data')mountainRaster=raw;
  if(name==='map_river_data_0'){
   row.halo=[];
   for(let j=y-13;j<=y+11;j++)for(let i=x-13;i<=x+11;i++){
    row.halo.push(i>=0&&j>=0&&i<2143&&j<2143?raw[i*2143+j]:255);
   }
  }
  return row;
 };
 const ground=await load('map_mountain_data',2),sample=chooseCandidates(ground,bindings.records),records=[];
 for(const name of ['map_river_data_0','map_road_data','map_region_data']){const r=await load(name,1);records.push({name,sourceSha256:r.sourceSha256,codes:r.codes,halo:r.halo})}
 const hydro={origin:ground.origin,x0:ground.x0,y0:ground.y0,width:ground.width,height:ground.height,records};
 let materials=null;
 try{
 const read=async(path,length,hash)=>{
 let task=state.rasters.get(path);
 if(!task){task=(async()=>{let d=await(await request('/contents/'+path)).json();if(!d.content){if(!/^[a-f0-9]{40}$/.test(d.sha||''))throw Error('Blob');d=await(await request('/git/blobs/'+d.sha)).json()}if(d.encoding!=='base64'||typeof d.content!=='string'||d.content.length>16*1024*1024)throw Error('Raster size');const packed=Uint8Array.from(atob(d.content.replace(/\s/g,'')),c=>c.charCodeAt(0));const raw=new Uint8Array(length);let n=0;const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();try{for(;;){const {value,done}=await reader.read();if(done)break;if(n+value.length>length)throw Error('Raster overflow');raw.set(value,n);n+=value.length}}finally{await reader.cancel().catch(()=>{})}if(n!==length||await sha(raw)!==hash)throw Error('Raster SHA');return raw})();state.rasters.set(path,task)}
 try{return await task}catch(e){state.rasters.delete(path);throw e}
 };
 const [resources,landscape]=await Promise.all([read('catalog/scripts/map-3f178e9b-0.bin.zlib',9184898,'732783c37ee1d73b639af67ccc235319181aa25bef365e59b140f0f93d523bcb'),read('catalog/landscape-low-first.bin.zlib',4592449,'d95092f5b820b90ef1ee38428c940169ddc3871917ec37910bb3402d35e96b86')]);
 materials=buildTerrainRegion(resources,landscape,x,y);
 try{mountains=planMountains(mountainRaster,landscape,x,y)}catch(e){console.warn('Dağ planı kurulamadı',e.message)}
 if(materials){const width=25,minX=x-12,minY=y-12,types=[];for(let wy=minY;wy<minY+width;wy++)for(let wx=minX;wx<minX+width;wx++){types.push(wx<1||wy<1||wx>2143||wy>2143?null:landscape[(wx-1)*2143+wy-1])}materials.biomeHalo={minX,minY,width,types};}
 }catch(e){console.warn('Terrain candidates unavailable',e.message)}
 return {ground:{...ground,materials,mountains},sample,hydro};
}

export function nextRegion(origin,dx,dy){
 if(!Array.isArray(origin)||origin.length!==2||!origin.every(Number.isInteger)||![dx,dy].every(v=>Number.isInteger(v)&&Math.abs(v)<=1)||(!dx&&!dy))throw Error('Bölge hareketi');
 const clamp=v=>Math.max(12,Math.min(2132,v));
 const x=clamp(origin[0]+1+dx*11),y=clamp(origin[1]+1+dy*11);
 return x===origin[0]+1&&y===origin[1]+1?null:{x,y};
}

export function overviewTargetToRegion(x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z))throw Error('Dünya kamera hedefi');
 const coord=v=>Math.max(12,Math.min(2132,Math.round((v+50)*2143/100+.5)));
 return {x:coord(x),y:coord(-z)};
}

export function panRegion(origin,targetX,targetZ){
 if(!Array.isArray(origin)||origin.length!==2||!origin.every(Number.isInteger)||![targetX,targetZ].every(Number.isFinite))throw Error('Bölge kamera hedefi');
 const clamp=v=>Math.max(12,Math.min(2132,v));
 const x=clamp(origin[0]+1+Math.round(targetX)),y=clamp(origin[1]+1+Math.round(-targetZ));
 const dx=x-origin[0]-1,dy=y-origin[1]-1;
 return dx||dy?{x,y,dx,dy}:null;
}
export function shiftCameraPose(pose,dx,dy){
 if(!pose||![pose.position,pose.target].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))||![dx,dy].every(Number.isFinite))throw Error('Kamera konumu');
 const shift=v=>[v[0]-dx,v[1],v[2]+dy];
 return {position:shift(pose.position),target:shift(pose.target)};
}

export function groundTextureTransform(x0,y0,size=23,rate=8/23){
 if(![x0,y0,size,rate].every(Number.isFinite)||size<=0||rate<=0)throw Error('Arazi UV dönüşümü');
 const fract=v=>v-Math.floor(v);
 return {repeat:[size*rate,-size*rate],offset:[fract((x0-.5)*rate),fract(-(y0-.5)*rate)]};
}

// Button navigation preserves the camera pose relative to the new region.
export function buttonCameraPose(pose,dx,dy){const move=v=>[v[0]+dx,v[1],v[2]-dy];return shiftCameraPose({position:move(pose.position),target:move(pose.target)},dx,dy);}
