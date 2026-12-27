// GLB konum/UV/indeks okuyucu. Yalnız denetim araçları içindir.
export function primitives(b){
 const n=b.readUInt32LE(12),j=JSON.parse(b.toString('utf8',20,20+n)),bin=b.subarray(28+n);
 const get=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],c={SCALAR:1,VEC2:2,VEC3:3}[a.type],[s,f]={5126:[4,'readFloatLE'],5125:[4,'readUInt32LE'],5123:[2,'readUInt16LE']}[a.componentType],o=(v.byteOffset||0)+(a.byteOffset||0),stride=v.byteStride||c*s;return Array.from({length:a.count*c},(_,k)=>bin[f](o+Math.floor(k/c)*stride+k%c*s))};
 return j.meshes.flatMap(m=>m.primitives).map(p=>({pos:get(p.attributes.POSITION),uv:get(p.attributes.TEXCOORD_0),index:get(p.indices)}));
}
