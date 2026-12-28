import {readTerrainResource} from './terrain-raster.mjs';
export function buildTerrainRegion(raw,landscape,cx,cy,size=2143,radius=11){
 if(!Number.isSafeInteger(size)||size<1||!Number.isSafeInteger(size*size*2)||!(raw instanceof Uint8Array)||raw.length!==size*size*2||!(landscape instanceof Uint8Array)||landscape.length!==size*size||!Number.isInteger(radius)||radius<0||radius>11||!Number.isInteger(cx)||!Number.isInteger(cy)||cx-radius<1||cy-radius<1||cx+radius>size||cy+radius>size)return null;
 const cells=[];
 for(let x=cx-radius;x<=cx+radius;x++)for(let y=cy-radius;y<=cy+radius;y++){
  const resource=readTerrainResource(raw,x,y,size);
  const type=landscape[(x-1)*size+y-1];
  const family=({1:1,2:1,3:3,4:2,5:2})[type];
  cells.push({x,y,type,rid:resource?.rid??null,base:resource&&!resource.special&&family?2000000+family*10000+resource.rid*100:null});
 }
 return {status:'static-candidate',cells};
}
