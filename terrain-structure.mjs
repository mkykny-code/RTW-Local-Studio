// Orijinal arazi yapısı yerleşimi. Kanıt: 496/496 yapılandırma kaydı ve 811.832/811.832 çapa (tools/audit-terrain.mjs).
// Bu statik APK kanıtıdır; çalışan istemciden alınmış iz değildir.
//   s  = yapının haritada kapladığı kenar (1 veya 2), n = katalogdaki doku ızgarasının kenarı (1..4)
//   h  = (n-s)/2 : yapıyı çevreleyen halka (0 veya 1 kare)
//   parça(satır,sütun) = n===1 ? 0 : 1 + sütun + n*satır
//   kare = çapa + (sütun-h, satır-h)
export function pieceNumber(col,row,n){
 return [col,row,n].every(Number.isInteger)&&n>=1&&n<=4&&col>=0&&row>=0&&col<n&&row<n?(n===1?0:1+col+n*row):null;
}
// base → {n, pieces}; eksik, fazla veya kare olmayan gruplar reddedilir.
export function buildVariantIndex(records){
 const groups=new Map();
 for(const r of records){const base=Math.floor(r.id/100)*100,g=groups.get(base)||new Map();if(g.has(r.id-base))throw Error('Tekrarlanan arazi kimliği '+r.id);g.set(r.id-base,r);groups.set(base,g)}
 const index=new Map(),rejected=[];
 for(const [base,pieces] of groups){
  const n=Math.sqrt(pieces.size),ok=pieces.size===1?pieces.has(0):Number.isInteger(n)&&n<=4&&Array.from({length:n*n},(_,i)=>i+1).every(v=>pieces.has(v));
  if(ok)index.set(base,{n,pieces});else rejected.push(base);
 }
 return {index,rejected};
}
// {x,y,base,size} → parçalar. Halka kareleri core:false taşır ve komşu yapıların altına çizilir.
export function placeStructure(s,index){
 const g=index.get(s?.base);if(!g||![1,2].includes(s.size)||!Number.isSafeInteger(s.x)||!Number.isSafeInteger(s.y)||s.x<1||s.y<1)return null;
 const h=(g.n-s.size)/2;if(h!==0&&h!==1)return null;
 const out=[];
 for(let row=0;row<g.n;row++)for(let col=0;col<g.n;col++){
  const dx=col-h,dy=row-h;
  out.push({x:s.x+dx,y:s.y+dy,record:g.pieces.get(pieceNumber(col,row,g.n)),core:dx>=0&&dy>=0&&dx<s.size&&dy<s.size});
 }
 return out;
}
