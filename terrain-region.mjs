import {readTerrainResource} from './terrain-raster.mjs';
const FAMILY={1:1,2:1,3:3,4:2,5:2};
export function buildTerrainRegion(raw,landscape,cx,cy,size=2143,radius=11){
 if(!Number.isSafeInteger(size)||size<1||!Number.isSafeInteger(size*size*2)||!(raw instanceof Uint8Array)||raw.length!==size*size*2||!(landscape instanceof Uint8Array)||landscape.length!==size*size||!Number.isInteger(radius)||radius<0||radius>11||!Number.isInteger(cx)||!Number.isInteger(cy)||cx-radius<1||cy-radius<1||cx+radius>size||cy+radius>size)return null;
 const cells=[],structures=[],heightStructures=[],at=(x,y)=>(x-1)*size+y-1;
 const baseOf=(x,y,resource)=>{const family=FAMILY[landscape[at(x,y)]];return resource&&!resource.special&&family?2000000+family*10000+resource.rid*100:null};
 for(let x=cx-radius;x<=cx+radius;x++)for(let y=cy-radius;y<=cy+radius;y++){
  const resource=readTerrainResource(raw,x,y,size);
  cells.push({x,y,type:landscape[at(x,y)],rid:resource?.rid??null,base:baseOf(x,y,resource)});
 }
 // Pencere dışındaki çapa, halkasıyla içeri 1, gövde+halkasıyla 2 kare taşabilir.
 for(let x=Math.max(1,cx-radius-3);x<=Math.min(size,cx+radius+2);x++)for(let y=Math.max(1,cy-radius-3);y<=Math.min(size,cy+radius+2);y++){
  if(raw[2*at(x,y)]===127)continue;
  const base=baseOf(x,y,readTerrainResource(raw,x,y,size));if(base===null)continue;
  const part=(dx,dy)=>x+dx<=size&&y+dy<=size&&raw[2*at(x+dx,y+dy)]===127&&raw[2*at(x+dx,y+dy)+1]===dx*16+dy;
  const parts=[part(1,0),part(0,1),part(1,1)];
  if(parts.some(Boolean)&&!parts.every(Boolean))continue; // bozuk taban çizilmez
  const entry={x,y,base,size:parts[0]?2:1};
  heightStructures.push(entry);
  if(x>=cx-radius-2&&x<=cx+radius+1&&y>=cy-radius-2&&y<=cy+radius+1)structures.push(entry);
 }
 return {status:'static-candidate',cells,structures,heightStructures};
}
