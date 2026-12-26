// NeoX ikili XML (imza c1 59 41 0d): .mtg malzeme ve .gim model tanımları. Yalnız çözümler; oyun verisi içermez.
const text=new TextDecoder('gb18030');
export function parseNeoxXml(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=bytes.length;
 if(n<14||v.getUint32(0)!==0xc159410d||v.getUint32(4,true)!==n)throw Error('NeoX XML başlığı');
 let p=12;const need=k=>{if(p+k>n)throw Error('NeoX XML sınırı')};
 const byte=()=>{need(1);return bytes[p++]};
 const str=()=>{const e=bytes.indexOf(0,p);if(e<0)throw Error('NeoX XML metni');const s=text.decode(bytes.subarray(p,e));p=e+1;return s};
 // Sayaçlar 7 bitlik değişken uzunluktadır; 127'den çok düğümü olan efekt dosyaları iki bayt kullanır.
 const count=()=>{let v=0,s=0,b;do{b=byte();v|=(b&127)<<s;s+=7}while(b>127&&s<28);return v};
 const names=()=>Array.from({length:count()},str);
 const value=()=>{const t=byte();if(t===1)return str();if(t===2){need(4);p+=4;return v.getInt32(p-4,true)}if(t===3)return byte()!==0;if(t===4)return byte();
  if(t===5){need(4);p+=4;return v.getFloat32(p-4,true)}
  if(t===6){need(4);const k=v.getUint32(p,true);p+=4;need(k*4);const a=Array.from({length:k},(_,i)=>v.getFloat32(p+i*4,true));p+=k*4;return a}
  throw Error('NeoX XML değer türü '+t)};
 const tags=names(),attrs=names();need(8);p+=8;
 const shape=Array.from({length:count()},()=>[count(),count()]);
 const nodes=shape.map(([t,children])=>{if(t>=tags.length)throw Error('NeoX XML etiketi');const a={};for(let k=count();k--;){const i=count();if(i>=attrs.length)throw Error('NeoX XML niteliği');a[attrs[i]]=value()}value();return {tag:tags[t],attrs:a,count:children,children:[]}});
 if(p!==n||!nodes.length)throw Error('NeoX XML artığı');
 let q=1;for(const x of nodes){x.children=nodes.slice(q,q+x.count);q+=x.count}if(q!==nodes.length)throw Error('NeoX XML ağacı');
 return nodes[0];
}
export function findAll(node,tag){return [...(node.tag===tag?[node]:[]),...node.children.flatMap(c=>findAll(c,tag))]}
export const materials=root=>findAll(root,'MaterialGroup').flatMap(g=>g.children.filter(c=>/^Material_\d+$/.test(c.tag))).map(m=>{
 const state=Object.assign({},...findAll(m,'RenderStates').flatMap(r=>[r.attrs,...r.children.map(c=>c.attrs)]));
 return {shader:findAll(m,'Technique')[0]?.attrs.TechName||'',textures:Object.fromEntries(findAll(m,'ParamTable').flatMap(t=>t.children).map(c=>[c.tag,c.attrs.Value??''])),mode:state.TransparentMode??0,alphaRef:state.AlphaRef??0}});
export const submeshes=root=>findAll(root,'SubMesh').flatMap(s=>s.children).map(c=>({name:c.attrs.Name,material:c.attrs.MtlIdx,center:c.attrs.BoundingCenter,half:c.attrs.BoundingHalf}));
