// Dünya koordinatını görüntüye taşıyan tek dönüşüm. Oyun verisi değişmez; yalnızca görünüm döner.
// Kaynak: özgün istemci mini_map\minimap2d.py ve mini_map\minimap_object.py
//   ileri: percentX=((X−857)+(Y−1))/1286/2   percentY=((Y−1)−(X−857))/856/2   (percentY yukarı artar)
//   geri:  X=857+percentX·1286−percentY·856   Y=1+percentX·1286+percentY·856
// Yani ekranda sağ (doğu) = x+y, yukarı (kuzey) = y−x. 3B istemci kamerası da −45° döner (map3d_setting).
export const WORLD_SIZE=2143;
export const VIEW_SPAN=1900; // Özgün oynanabilir alanın genişliği 2572/√2 ≈ 1819 kare; kalanı kenar payı.
const S=Math.SQRT1_2,CENTER=WORLD_SIZE/2,HALF_U=1286*S,HALF_V=856*S;
const finite=(...v)=>{if(!v.every(Number.isFinite))throw Error('Harita dönüşümü')};
export function worldToPercent(X,Y){finite(X,Y);return {x:(X-857+Y-1)/2572,y:(Y-1-X+857)/1712}}
export function percentToWorld(x,y){finite(x,y);return {X:857+x*1286-y*856,Y:1+x*1286+y*856}}
// Ekran yönündeki adım: doğu ve kuzey, kare biriminde.
export function viewDelta(dx,dy){return {east:(dx+dy)*S,north:(dy-dx)*S}}
export function mapDelta(east,north){return {dx:(east-north)*S,dy:(east+north)*S}}
// 2B tuval. Harita konumu kesirli ve 0 tabanlıdır; x numaralı karenin ortası x−0,5'tir.
export function mapToScreen(x,y,view){const {east,north}=viewDelta(x-view.x,y-view.y),k=view.size/view.span;return {x:view.size/2+east*k,y:view.size/2-north*k}}
export function screenToMap(px,py,view){const k=view.span/view.size,{dx,dy}=mapDelta((px-view.size/2)*k,(view.size/2-py)*k);return {x:view.x+dx,y:view.y+dy}}
// ctx.setTransform(...canvasMatrix(view)): kolon=x, satır=y olan ham raster doğru yere çizilir.
export function canvasMatrix(view){const k=S*view.size/view.span,o=mapToScreen(0,0,view);return [k,k,k,-k,o.x,o.y]}
export function clampCenter(x,y,span){
 finite(x,y,span);const {east,north}=viewDelta(x-CENTER,y-CENTER),limit=(v,half)=>{const room=Math.max(0,half-span/2);return Math.max(-room,Math.min(room,v))};
 const {dx,dy}=mapDelta(limit(east,HALF_U+40),limit(north,HALF_V+40));return {x:CENTER+dx,y:CENTER+dy};
}
// Yakınlaştırırken imlecin altındaki kare yerinde kalır.
export function zoomAround(px,py,view,span){const at=screenToMap(px,py,view),next=screenToMap(px,py,{...view,span});return {x:view.x+at.x-next.x,y:view.y+at.y-next.y}}
// 3B sahne: x = harita x'i, z = −harita y'si. Kamera 45° döndürülür, veri yerinde kalır.
// [sağ, yukarı, kameraya doğru] → sahne vektörü.
export function viewToScene([right,up,back]){finite(right,up,back);return [(right+back)*S,up,(back-right)*S]}
// Ekran yönüne göre bölge adımı: kuzey = x−, y+.
export const COMPASS={north:[-1,1],west:[-1,-1],east:[1,1],south:[1,-1]};
// İstemci sol elli eksen kullanır (kuzey +z); sahnede kuzey −z'dir. Köşeler z'de çevrilir, üçgen yönü korunur.
export function northToScene(root){
 root.updateMatrixWorld(true);const meshes=[];root.traverse(o=>{if(o.isMesh)meshes.push(o)});
 for(const o of meshes){
  // glTF yüzeyleri aynı köşe dizisini paylaşabilir; kopya iki kez dönmeyi önler.
  const old=o.geometry,g=old.clone().applyMatrix4(o.matrixWorld);g.scale(1,1,-1);old.dispose();
  if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
  const a=g.index.array;for(let i=0;i+2<a.length;i+=3){const t=a[i];a[i]=a[i+2];a[i+2]=t}
  o.geometry=g;
 }
 root.traverse(o=>{o.position.set(0,0,0);o.quaternion.identity();o.scale.set(1,1,1);o.updateMatrix()});root.updateMatrixWorld(true);return root;
}
