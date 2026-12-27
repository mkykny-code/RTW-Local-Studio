// Keep the far corners inside the 23-square footprint on initial load.
// Vertical field of view is 45 degrees. Pitch is fixed in map mode.
export function initialRegionPose(aspect){
 if(!Number.isFinite(aspect)||aspect<=0)throw Error('Camera aspect');
 const pitch=Math.PI/3,sin=Math.sin(pitch),cos=Math.cos(pitch),t=Math.tan(Math.PI/8);
 const distance=Math.max(7,Math.min(12,11.25*(sin-cos*t)/(aspect*t*sin)));
 return [0,distance*sin,distance*cos];
}
