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
