import test from 'node:test';
import assert from 'node:assert/strict';
import {initialRegionPose} from './terrain-camera.mjs';
test('first view keeps the projected screen on terrain for phone and Studio widths',()=>{
 for(const w of [320,390,768,944,960]){
  const [x,y,z]=initialRegionPose(w/420),d=Math.hypot(y,z),a=Math.tan(Math.PI/8);
  assert.equal(x,0);assert(d>=7&&d<=12.001);
  for(const k of [-1,1]){
   const t=y*d/(y-k*a*z);
   assert(t*a*w/420<11.5);
   assert(Math.abs(z-t*(z+k*a*y)/d)<11.5);
  }
 }
 assert.throws(()=>initialRegionPose(NaN));
});
