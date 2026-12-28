import {candidates} from './terrain-candidate-index.mjs';
// Explicit preview policy: lowest numeric variant, not the native game's selection rule.
export function planTerrainPreview(region,maxTextures=8){
 if(region?.status!=='static-candidate'||!Array.isArray(region.cells)||region.cells.length!==529||!Number.isInteger(maxTextures)||maxTextures<1||maxTextures>12)return null;
 const byBase=new Map();
 for(const r of candidates){const base=Math.floor(r.id/100)*100;if(!byBase.has(base)||r.id<byBase.get(base).id)byBase.set(base,r)}
 const counts=new Map(),coords=new Set(),minX=Math.min(...region.cells.map(c=>c.x)),minY=Math.min(...region.cells.map(c=>c.y));
 for(const c of region.cells){const k=c.x+','+c.y;if(!Number.isInteger(c.x)||!Number.isInteger(c.y)||c.x<minX||c.x>minX+22||c.y<minY||c.y>minY+22||coords.has(k))return null;coords.add(k);if(byBase.has(c.base))counts.set(c.base,(counts.get(c.base)||0)+1)}
 const chosen=[...counts].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,maxTextures).map(([base])=>({base,...byBase.get(base)}));
 return {minX,minY,chosen,cells:region.cells};
}
// Plane rotated -PI/2 maps canvas top to negative world Z (north).
export function terrainCanvasPosition(cell,plan){return [(cell.x-plan.minX)*64,(cell.y-plan.minY)*64]}
export async function loadTerrainPreview(region,request,cache){
 const plan=planTerrainPreview(region);if(!plan?.chosen.length)return null;
 const images=new Map();
 for(const r of plan.chosen){
  try{
   if(!['resland','resland_xuedi','resland_huoshan'].includes(r.category)||!/^[a-f0-9]{8}$/.test(r.hash)||r.path!=='catalog/resland-rgba/'+r.category+'-'+r.hash+'.png'||!/^[a-f0-9]{64}$/.test(r.sha256)||r.width!==512||r.height!==256)continue;
   const load=async()=>{let d=await(await request('/contents/'+r.path)).json();if(!d.content){if(!/^[a-f0-9]{40}$/.test(d.sha||''))throw Error('Blob');d=await(await request('/git/blobs/'+d.sha)).json()}if(d.encoding!=='base64'||typeof d.content!=='string'||d.content.length>4*1024*1024)throw Error('PNG size');const b=Uint8Array.from(atob(d.content.replace(/\s/g,'')),c=>c.charCodeAt(0));const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');if(hash!==r.sha256)throw Error('PNG SHA');return b.buffer};
   const bytes=cache?await cache.get(r.path+':'+r.sha256,load):await load();
   const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));try{const img=new Image();img.src=url;await img.decode();if(img.naturalWidth!==512||img.naturalHeight!==256)throw Error('PNG dimensions');images.set(r.base,img)}finally{URL.revokeObjectURL(url)}
  }catch(e){console.warn('Terrain preview texture skipped',r.id,e.message)}
 }
 if(!images.size)return null;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=23*64;const ctx=canvas.getContext('2d');if(!ctx)return null;
 let covered=0;const colors={1:'#4c7341',2:'#7e894d',3:'#d8e5eb',4:'#745b4a',5:'#c09f62'};
 for(const c of plan.cells){const [x,y]=terrainCanvasPosition(c,plan);ctx.fillStyle=colors[c.type]||'#414141';ctx.fillRect(x,y,64,64);const im=images.get(c.base);if(im){ctx.drawImage(im,0,0,256,256,x,y,64,64);covered++}}
 return {canvas,covered,textureCount:images.size,name:'Orijinal PNG adayları '+covered+'/529 kare; varyant ve UV deneysel'};
}
