import {viewToScene} from './world-projection.mjs';
// Harita 45° döner, bu yüzden 23 karelik zemin ekranda baklava biçimindedir: |doğu|+|kuzey| ≤ 11,25·√2.
// Uzak köşeler ilk açılışta zeminin içinde kalır. Dikey görüş açısı 45°, eğim sabittir.
export function initialRegionPose(aspect){
 if(!Number.isFinite(aspect)||aspect<=0)throw Error('Camera aspect');
 const pitch=Math.PI/3,sin=Math.sin(pitch),cos=Math.cos(pitch),t=Math.tan(Math.PI/8);
 const depth=sin/(sin-cos*t),ahead=depth*(cos+t*sin)-cos;
 const distance=Math.max(7,Math.min(12,11.25*Math.SQRT2/(aspect*t*depth+ahead)));
 return viewToScene([0,distance*sin,distance*cos]);
}
// Dünya görünümü: oynanabilir alan dar ekranda da tam görünür.
export function overviewPose(aspect){
 if(!Number.isFinite(aspect)||aspect<=0)throw Error('Camera aspect');
 const distance=Math.min(195,Math.max(113,21+103/aspect)),length=Math.hypot(75,85);
 return viewToScene([0,distance*75/length,distance*85/length]);
}
