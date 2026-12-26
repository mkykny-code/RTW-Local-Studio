// Arazi karışımı: istemcinin native kodundaki (libclient.so) beş yükseklik işleminin birebir karşılığı. Tek duyarlıklı aritmetik korunur.
// Adresler arm64 sürümündendir; tools/audit-landscape-blend.mjs özgün makine kodunu yorumlayıp bu işlevlerle karşılaştırır.
const f=Math.fround;
export const HEIGHT_OP=Object.freeze({NONE:0,FUSE:1,BIAS:2,ASSIGN:3,FILTER:4,MODIFY:5});
// Motorun kendi belgesindeki sıra. Şehir arazisi MODIFY aşamasında çizilir, yani zemin gürültüsünden (TILE_HEIGHT) sonra.
export const PHASES=Object.freeze(['ANALYZE','TILE_TEXTURE','BASE','BIAS_HEIGHT','TILE_HEIGHT','MODIFY','ADDITION','ECOTOPE']);
// 0xea3c60: görüntünün ilk kanalı. weight_mini aynı yolla, en düşük 0 ve en yüksek 1 ile okunur (map3d_landscape_resource_manager).
export const pixelHeight=(pixel,lowest,highest)=>f(f(f(f(highest)-f(lowest))/255)*pixel)+f(lowest);
const larger=(h,n)=>Math.abs(h)>=Math.abs(n)?h:n;
const OPS={
 1:(h,n)=>f(h*n)<0?f(h+n):larger(h,n),                    // 0xea96e0: ters işaretliyse topla, değilse mutlak değeri büyük olan
 2:(h,n)=>f(h+n),                                         // 0xea98a0
 3:(h,n)=>n,                                              // 0xea99f8
 4:(h,n)=>{if(!(f(h*n)<0))return larger(h,n);const r=f(Math.min(f(Math.abs(h)/Math.abs(n)),1)-1),k=f(r*r);return f(f(n*k)+f(h*f(1-k)))}, // 0xea9b44
 5:(h,n,w)=>f(f(n*w)+f(h*f(1-w)))                         // 0xea9d4c: weight_mini yalnız burada kullanılır
};
// Ağırlık haritası olmayan MODIFY hiçbir şey yapmaz (native işlev boş ağırlıkta geri döner).
export function blendHeight(op,existing,next,weight=null){
 if(op===0||(op===5&&weight===null))return f(existing);const run=OPS[op];if(!run)throw Error('Yükseklik işlemi '+op);
 return run(f(existing),f(next),f(weight??0));
}
// base: Float32Array veya null (düz zemin). Parçanın yüksekliği ve ağırlığı 0-255 baytlardır.
export function modifyTerrain(base,pixels,weights,lowest,highest){
 if(pixels.length!==weights.length||(base&&base.length!==pixels.length))throw Error('Arazi boyutu');
 return Float32Array.from(pixels,(p,i)=>blendHeight(5,base?base[i]:0,pixelHeight(p,lowest,highest),pixelHeight(weights[i],0,1)));
}
// 0xeaa3f8: iki arazinin dokusu eşit yükseklikte çakışırsa renk ve normal alfa ağırlıklı ortalanır, alfa büyük olandır.
export function blendTexel(a,alphaA,b,alphaB){const alpha=Math.max(alphaA,alphaB);if(!alphaB||!alpha)return {texel:[...a],alpha};const s=alphaA+alphaB,x=f(alphaA/s),y=f(alphaB/s);return {texel:a.map((v,i)=>Math.trunc(f(f(x*v)+f(y*b[i])))),alpha}}
