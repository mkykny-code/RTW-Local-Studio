// Measured on road raster 96d4fb99…98ef. Every one of 25,378 non-255 cells agreed
// with its four neighbours. This describes connectivity, not travel direction.
const masks=new Map([
 [100,2],[101,10],[102,10],[103,10],[104,10],[105,8],
 [110,1],[111,5],[112,5],[113,5],[114,5],[115,4],
 [120,14],[121,13],[122,11],[123,7],[130,6],[131,12],[132,3],[133,9],
 [140,3],[141,5],[142,10],[160,5],[161,6],[163,10],[171,10],[172,5],[173,12]
]);
export const roadMask=code=>masks.get(code)??0;
const steps=[[1,0],[0,1],[-1,0],[0,-1]];
// Subdivide only covered faces. North is negative local Z.
// Width is an experimental 1/4 tile. The 1/8 pitch matches the relief triangulation.
export function roadMesh(codes){
 if(codes.length!==529)throw Error('Yol penceresi');
 const verts=[],indices=[],ids=new Map();
 const vertex=(i,j)=>{
  const key=j*185+i;
  if(!ids.has(key)){ids.set(key,verts.length/3);verts.push(i/8-11.5,0,j/8-11.5)}
  return ids.get(key);
 };
 for(let k=0;k<529;k++){
  const x=k%23,y=Math.floor(k/23);
  let bits=roadMask(codes[k]);if(!bits)continue;
  for(let d=0;d<4;d++){
   const u=x+steps[d][0],v=y+steps[d][1];
   if(u>=0&&u<23&&v>=0&&v<23&&!(roadMask(codes[v*23+u])&(1<<((d+2)%4))))bits&=~(1<<d);
  }
  if(!bits)continue;
  // Quarter-circle bend. The edge cross-sections share the same grid vertices
  // as a straight strip. No tangent is inferred from an unconnected cell.
  if([3,6,9,12].includes(bits)){
   const dx=bits&1?1:-1,dz=bits&2?-1:1;
   const cx=x*8+4+4*dx,cz=(22-y)*8+4+4*dz;
   let prev;
   for(let j=0;j<=8;j++){
    const a=j*Math.PI/16;
    const section=[3,4,5].map(radius=>{
     if(!j)return vertex(cx-dx*radius,cz);
     if(j===8)return vertex(cx,cz-dz*radius);
     const i=verts.length/3;
     verts.push((cx-dx*radius*Math.cos(a))/8-11.5,0,(cz-dz*radius*Math.sin(a))/8-11.5);
     return i;
    });
    if(prev)for(let b=0;b<2;b++){
     const p=prev[b],q=prev[b+1],r=section[b],s=section[b+1];
     if(dx*dz>0)indices.push(p,r,q,r,s,q);
     else indices.push(p,q,r,r,q,s);
    }
    prev=section;
   }
   continue;
  }
  for(let z=0;z<8;z++)for(let u=0;u<8;u++){
   const a=u===3||u===4,b=z===3||z===4;
   if(!(a&&b||a&&(bits&(z<3?2:8))||b&&(bits&(u<3?4:1))))continue;
   const i=x*8+u,j=(22-y)*8+z;
   const nw=vertex(i,j),sw=vertex(i,j+1),ne=vertex(i+1,j),se=vertex(i+1,j+1);
   indices.push(nw,sw,ne,sw,se,ne);
  }
 }
 return {verts,indices};
}
// Clip four triangles per raster quad to the interpolated 0.5 contour. A one-cell
// halo keeps the shoreline continuous. Diagonal-only contact remains disconnected.
export function shoreMesh(halo){
 if(halo.length!==625)throw Error('Su dış halkası');
 const verts=[],indices=[];
 const val=(x,y)=>[1,11].includes(halo[y*25+x])?1:0;
 const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
 for(let y=0;y<24;y++)for(let x=0;x<24;x++){
  const corners=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(([u,v])=>[u-12,v-12,val(u,v)]);
  const count=corners.reduce((n,p)=>n+p[2],0);if(!count)continue;
  const centre=[x-11.5,y-11.5,Number(count>=3||count===2&&corners[0][2]!==corners[2][2])];
  for(let i=0;i<4;i++){
   const tri=[corners[i],corners[(i+1)%4],centre],poly=[];
   for(let j=0;j<3;j++){
    const p=tri[j],q=tri[(j+1)%3];
    if(p[2])poly.push(p);
    if(p[2]!==q[2])poly.push(mid(p,q));
   }
   for(const [axis,side] of [[0,-1],[0,1],[1,-1],[1,1]]){
    if(!poly.some(p=>p[axis]*side>11.5))continue;
    const clipped=[];
    for(let j=0;j<poly.length;j++){
     const p=poly[j],q=poly[(j+1)%poly.length],a=p[axis]*side-11.5,b=q[axis]*side-11.5;
     if(a<=0)clipped.push(p);
     if(a*b<0)clipped.push([0,1].map(k=>p[k]+(q[k]-p[k])*a/(a-b)));
    }
    poly.splice(0,poly.length,...clipped);
   }
   if(poly.length<3)continue;
   const start=verts.length/3;
   for(const [u,v] of poly)verts.push(u,0,-v);
   for(let k=2;k<poly.length;k++)indices.push(start,start+k-1,start+k);
  }
 }
 return {verts,indices};
}
