import test from 'node:test';
import assert from 'node:assert/strict';
import {initialRegionPose} from './terrain-camera.mjs';
test('first view keeps the projected screen on the rotated terrain for phone and Studio widths',()=>{
 for(const w of [320,390,768,944,960]){
  const [x,y,z]=initialRegionPose(w/420),back=Math.hypot(x,z),d=Math.hypot(back,y),a=Math.tan(Math.PI/8);
  assert(Math.abs(x-z)<1e-9&&x>0,'original client yaw is 45 degrees');assert(d>=6.999&&d<=12.001);
  for(const k of [-1,1]){
   const t=y*d/(y-k*a*back),east=t*a*w/420,north=Math.abs(back-t*(back+k*a*y)/d);
   assert(east+north<11.5*Math.SQRT2);
  }
 }
 assert.throws(()=>initialRegionPose(NaN));
});
