import test from 'node:test';
import assert from 'node:assert/strict';
import {parseNeoxXml,materials,submeshes} from './neox-xml.mjs';
// Yapay örnek: oyun dosyası değildir. Biçim aynı: etiketler, nitelikler, ağaç, derinliksiz düğüm sırası.
const z=s=>[...Buffer.from(s),0],i32=n=>{const b=Buffer.alloc(4);b.writeInt32LE(n);return [...b]};
export function encode(tags,attrs,nodes){const body=[tags.length,...tags.flatMap(z),attrs.length,...attrs.flatMap(z),...i32(0),...i32(0),nodes.length,...nodes.flatMap(n=>[n.t,n.c]),...nodes.flatMap(n=>[n.a.length,...n.a.flatMap(([k,type,...v])=>[k,type,...v]),1,0])];return Uint8Array.from([0xc1,0x59,0x41,0x0d,...i32(body.length+12),...i32(0),...body])}
const T=['MaterialGroup','Material_0','ParamTable','Tex0','RenderStates','TransparentMode','Technique','SubMesh','Sub0'],A=['Value','TransparentMode','AlphaRef','TechName','MtlIdx','Name'];
const mtg=()=>encode(T,A,[{t:0,c:1,a:[]},{t:1,c:3,a:[]},{t:6,c:0,a:[[3,1,...z('x.fx')]]},{t:2,c:1,a:[]},{t:4,c:1,a:[[2,2,...i32(123)]]},{t:3,c:0,a:[[0,1,...z('a\\b.png')]]},{t:5,c:0,a:[[1,2,...i32(3)]]}]);
test('material and submesh are read from the binary tree',()=>{assert.deepEqual(materials(parseNeoxXml(mtg())),[{shader:'x.fx',textures:{Tex0:'a\\b.png'},mode:3,alphaRef:123}]);const gim=encode(T,A,[{t:7,c:1,a:[]},{t:8,c:0,a:[[4,2,...i32(0)],[5,1,...z('ev')]]}]);assert.deepEqual(submeshes(parseNeoxXml(gim)),[{name:'ev',material:0,center:undefined,half:undefined}])});
test('truncated, padded or foreign data is rejected',()=>{const b=mtg();assert.throws(()=>parseNeoxXml(b.subarray(0,b.length-1)));assert.throws(()=>parseNeoxXml(Uint8Array.from([...b,0])));assert.throws(()=>parseNeoxXml(new Uint8Array(40)));for(let i=12;i<b.length;i++){const c=b.slice();c[i]=255;try{parseNeoxXml(c)}catch(e){assert.ok(e instanceof Error)}}});
