// A missing UV may still be shown as neutral geometry. Invalid positions never reach the GPU.
export function hasPositions(geometry){
 const a=geometry?.attributes?.position;
 if(!a||a.itemSize!==3||!Number.isSafeInteger(a.count)||a.count<1)return false;
 for(let i=0;i<a.count;i++){
  if(!Number.isFinite(a.getX(i))||!Number.isFinite(a.getY(i))||!Number.isFinite(a.getZ(i)))return false;
 }
 if(geometry.index){
  const index=geometry.index;
  for(let i=0;i<index.count;i++){
   const v=index.getX(i);if(!Number.isInteger(v)||v<0||v>=a.count)return false;
  }
 }
 return true;
}
export function hasUV(geometry){
 const uv=geometry?.attributes?.uv;
 if(!uv||uv.itemSize!==2||uv.count!==geometry.attributes.position?.count)return false;
 for(let i=0;i<uv.count;i++)if(!Number.isFinite(uv.getX(i))||!Number.isFinite(uv.getY(i)))return false;
 return true;
}
