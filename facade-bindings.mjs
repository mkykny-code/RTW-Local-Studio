// 33 kalenin doku → yüzey bağı. Kaynak: oyunun kendi malzeme dosyaları (<model>.mtg + <model>.gim, world3d_1.npk).
// Yüzey i → gim SubMesh/Sub_i.MtlIdx → mtg Material_n.ParamTable.Tex0. Tahmin yoktur; tools/audit-facade-materials.mjs yeniden üretir.
// [doku, TransparentMode, AlphaRef, gölge düzlemi]. Yalnız kimlik içerir; dosyalar özel Vault'tan SHA-256 ile okunur.
// Mount Doom (99021): özgün malzemesinde Tex0 boş dizedir; dokusu yoktur. Dağ mount-doom.mjs ile arazi olarak kurulur.
const b=(facade,meshHash,...slots)=>[facade+':'+meshHash,slots.map(([textureHash,mode,alphaRef,shadow=false],primitive)=>({primitive,textureHash,evidence:'material',shadow,mode,alphaTest:mode===1?0:alphaRef/255}))];
export const FACADE_BINDINGS=new Map([
 b(55001,'13bea585',['052b2fc7',3,123]),
 b(44052,'56595280',['a96014be',3,123],['dd1d4ad6',3,123,true],['42656351',3,123]),
 b(55051,'6eed73fc',['d2f1560d',3,123],['ddb65672',3,123,true]),
 b(55048,'62c785a6',['5e72e7c7',3,123]),
 b(34054,'5f039478',['808fd24b',3,123],['2b4ddf5c',3,123,true]),
 b(33053,'c7ba8878',['eeb15fe7',1,0],['a1bc28c2',3,123],['a0cc88f9',3,123]),
 b(11047,'a0353c2a',['49686e2a',1,0],['8df7e5c9',3,123]),
 b(55002,'16d9a320',['cfccb7a9',3,123]),
 b(11050,'79faf45d',['71fdb16a',3,123],['1b8692d7',3,123]),
 b(35008,'0d4a502e',['147688e2',3,125],['31114c93',1,0],['afc69fc5',3,125]),
 b(55009,'8b56d3f6',['bfc0c25c',3,246]),
 b(22034,'a8f71157',['690a647a',1,0]),
 b(55010,'2b1e3333',['95261e63',3,99],['33be5b25',3,123]),
 b(55006,'f4a9891f',['3eadf1bc',3,123],['60e5aa78',3,123]),
 b(34011,'66211d0c',['4dcf0ff2',1,0],['d46a0dd0',1,0]),
 b(55007,'27eae6d9',['4367f589',3,123],['4f0871fa',3,123],['e80cdea9',3,123]),
 b(55005,'9bf15270',['268c8fca',1,0],['cd3caf10',1,0]),
 b(44018,'8bf57d2b',['c23461e3',3,123],['a9db6437',3,60]),
 b(54012,'5e4442ea',['c494f358',1,0],['56ec7bf2',3,123]),
 b(43019,'7b2594d9',['8281ea39',3,123,true],['5dd8a551',3,123]),
 b(55004,'35156c01',['8280e550',3,123],['a9f14367',3,99]),
 b(43024,'01f82b47',['65463532',3,123],['19354159',1,0]),
 b(11025,'339c3dd7',['7f243736',3,123]),
 b(55049,'7121b87b',['8c623dd9',3,123],['55908f9c',3,123],['70de8ff2',3,123,true]),
 b(53020,'cf7ed856',['1bf7a67f',3,123]),
 b(23023,'42e02ba4',['08f84f59',3,123],['48a135b1',1,0]),
 b(55003,'0f917e8f',['24e4088a',1,0],['d5663313',3,123],['586b5830',3,123]),
 b(55015,'cf547e24',['2eb842ee',3,123],['ae970991',3,123,true]),
 b(55022,'8738630a',['138e6973',1,0],['6e23834b',1,0]),
 b(22033,'a715704d',['39c71e94',1,0],['cc844bee',1,0]),
 b(55017,'693643a9',['ce010fbd',3,123],['952e14b5',3,123,true]),
 b(55016,'d6a85333',['015ab744',3,123]),
 b(55013,'4f0bac79',['284531c3',1,0],['feda3ae4',1,0])
]);
// Tex1 normal haritası: yalnız building_fancy_extend_v8 kullanan 55005/0 (f05c68a1) ve 35008/1 (8cda4510). Teğet tabanıyla birlikte city-ground.mjs okur.
// Eksik yüzeyleri inceleme kataloğundan tamamlar; katalogda hazır yüzeylere özgün alfa kuralını ekler. Çelişki varsa katalog kullanılmaz.
export function bindFacade(model,review){
 const slots=FACADE_BINDINGS.get(model.facade+':'+model.meshHash);if(!slots)return model;
 if(model.slots.length){
  if(model.slots.length!==slots.length)return model;
  const merged=model.slots.map(s=>{const m=slots.find(x=>x.primitive===s.primitive);return m&&m.textureHash===s.textureHash?{...s,...m}:null});
  return merged.every(Boolean)?{...model,slots:merged,binding:'material'}:{...model,binding:'conflict'};
 }
 const entry=review?.models?.find(r=>r.facade===model.facade&&r.meshHash===model.meshHash);
 if(!entry||entry.uv?.sha256!==model.uv?.sha256||entry.primitives?.length!==slots.length)return model;
 const bound=slots.map(s=>({...s,texture:entry.textures.find(t=>t.hash===s.textureHash)}));
 return bound.every(s=>s.texture)?{...model,slots:bound,binding:'material'}:model;
}
