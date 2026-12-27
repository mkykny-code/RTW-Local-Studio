// PlaneGeometry(23,23,184,184) uses the SW–NE diagonal. Z grows south.
export function surfaceSampler(grid){
 const data=grid?.data;
 if(grid?.side!==185||!(data instanceof Float32Array)||data.length!==185**2||!data.every(Number.isFinite))return null;
 return (x,z)=>{
  if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>11.5||Math.abs(z)>11.5)return 0;
  const u=(x+11.5)*8,v=(z+11.5)*8,col=Math.min(183,Math.floor(u)),row=Math.min(183,Math.floor(v));
  const a=u-col,b=v-row,k=row*185+col;
  return a+b<=1 ? (1-a-b)*data[k]+a*data[k+1]+b*data[k+185]
                : (a+b-1)*data[k+186]+(1-a)*data[k+185]+(1-b)*data[k+1];
 };
}

// A coplanar tile and its one-vertex rim have no gradient. Use a triangle fan on
// these tiles only. Keep all 32 perimeter samples shared with neighbouring tiles.
export function reliefIndices(grid){
 const {side:n,data}=grid;
 if(n!==185||data.length!==n*n)throw Error('Relief grid');
 const out=[];
 for(let y=0;y<184;y+=8)for(let x=0;x<184;x+=8){
  const at=y*n+x,h=data[at];
  let flat=true;
  for(let j=Math.max(y-1,0);flat&&j<=Math.min(y+9,184);j++){
   for(let i=Math.max(x-1,0);i<=Math.min(x+9,184);i++){
    if(data[j*n+i]!==h){flat=false;break}
   }
  }
  if(flat){
   const center=at+4*n+4;
   for(let k=0;k<8;k++){
    const left=at+k*n,right=left+8,top=at+k,bottom=top+8*n;
    out.push(center,left,left+n,center,bottom,bottom+1,
     center,right+n,right,center,top+1,top);
   }
  }else{
   for(let j=0;j<8;j++)for(let i=0;i<8;i++){
    const k=at+j*n+i;out.push(k,k+n,k+1,k+n,k+n+1,k+1);
   }
  }
 }
 return out;
}
