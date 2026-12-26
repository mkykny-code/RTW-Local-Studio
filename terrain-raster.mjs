// Static raster interpretation validated against 75,528 redirect records; not native runtime parity.
export function readTerrainResource(raw,x,y,size=2143){
 if(!Number.isSafeInteger(size)||size<1||!(raw instanceof Uint8Array)||raw.length!==size*size*2)return null;
 const inside=(a,b)=>Number.isInteger(a)&&Number.isInteger(b)&&a>=1&&b>=1&&a<=size&&b<=size;
 if(!inside(x,y))return null;
 const index=(a,b)=>2*((a-1)*size+b-1);
 let i=index(x,y),rid=raw[i];
 if(rid===127){
  const offset=raw[i+1];x-=offset>>4;y-=offset&15;
  if(!inside(x,y))return null;
  i=index(x,y);rid=raw[i];
  if(rid===127)return null;
 }
 return {x,y,rid,special:rid===11||rid===12};
}
