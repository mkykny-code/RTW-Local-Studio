const fold=value=>String(value??'').replace(/[ıİ]/g,'i').toLowerCase()
 .normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\d]+/gu,' ').trim();

export function cityMatcher(city){
 const text=fold([city.nameTR,city.nameEN,city.wid,city.facade,city.x,city.y].join(' '));
 return query=>{
  const pair=String(query).match(/^ *([0-9]+) *, *([0-9]+) *$/);
  if(pair)return city.x===Number(pair[1])&&city.y===Number(pair[2]);
  return fold(query).split(' ').every(token=>text.includes(token));
 };
}
