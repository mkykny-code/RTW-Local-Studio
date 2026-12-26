// 9 şehrin doku → yüzey eşleşmesi. Yalnız kimlik içerir; dosyalar özel Vault'tan SHA-256 ile okunur.
// seam: doğru doku dikişlerde sürekli (tools/match-facade-textures.mjs). elimination: diğer yüzey(ler) kesinleşince kalan tek doku.
// visual: dikiş yetersiz, eşleşme render karşılaştırmasıyla seçildi. Hiçbiri orijinal malzeme dosyasından okunmadı.
// Mount Doom (99021) yok: modeli 24 noktalı yer tutucu kutudur; dağ, arazi yapısı olarak çizilir.
const b=(facade,meshHash,...slots)=>[facade+':'+meshHash,slots.map(([textureHash,evidence,shadow=false],primitive)=>({primitive,textureHash,evidence,shadow}))];
export const FACADE_BINDINGS=new Map([
 b(55005,'9bf15270',['268c8fca','seam'],['cd3caf10','seam']),
 b(55022,'8738630a',['138e6973','seam'],['6e23834b','elimination']),
 b(55013,'4f0bac79',['284531c3','seam'],['feda3ae4','elimination']),
 b(55006,'f4a9891f',['3eadf1bc','seam'],['60e5aa78','elimination']),
 b(34011,'66211d0c',['4dcf0ff2','seam'],['d46a0dd0','seam']),
 b(55007,'27eae6d9',['4367f589','seam'],['4f0871fa','seam'],['e80cdea9','seam']),
 b(54012,'5e4442ea',['c494f358','seam'],['56ec7bf2','seam']),
 b(43019,'7b2594d9',['8281ea39','visual',true],['5dd8a551','visual']),
 b(11047,'a0353c2a',['49686e2a','visual'],['8df7e5c9','visual'])
]);
// Katalogda yüzeyi olmayan modele eşleşmeyi uygular; dosya bilgisi inceleme kataloğundan gelir.
export function bindFacade(model,review){
 const slots=FACADE_BINDINGS.get(model.facade+':'+model.meshHash);
 if(!slots||model.slots.length)return model;
 const entry=review?.models?.find(r=>r.facade===model.facade&&r.meshHash===model.meshHash);
 if(!entry||entry.uv?.sha256!==model.uv?.sha256||entry.primitives?.length!==slots.length)return model;
 const bound=slots.map(s=>({...s,texture:entry.textures.find(t=>t.hash===s.textureHash)}));
 return bound.every(s=>s.texture)?{...model,slots:bound,binding:'candidate'}:model;
}
