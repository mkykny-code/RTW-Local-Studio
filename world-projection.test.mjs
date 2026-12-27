import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as P from './world-projection.mjs';
import {overviewToScene,worldToScene} from './world-orientation.mjs';
import {overviewPose,initialRegionPose} from './terrain-camera.mjs';
import {nextRegion,overviewTargetToRegion} from './world-window.mjs';
const cities=JSON.parse(readFileSync(new URL('./fixtures/v71-regional-catalog.json',import.meta.url))).placements;
const REF={hobbiton:[563,943],havens:[409,837],edoras:[1136,963],erebor:[1091,1689],minas:[1463,1088],andrast:[1063,350],doom:[1535,1224],baradDur:[1548,1251]};
const view=(o={})=>({x:P.WORLD_SIZE/2,y:P.WORLD_SIZE/2,span:P.VIEW_SPAN,size:960,...o});
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' ≠ '+b);
const at=k=>P.mapToScreen(REF[k][0]-.5,REF[k][1]-.5,view());
// Kamera tabanıyla bağımsız izdüşüm: konum ve hedef (0,0,0), dikey açı 45°.
function project(p,c,aspect){
 const len=Math.hypot(...c),b=c.map(v=>v/len),r=[b[2],0,-b[0]],rl=Math.hypot(...r).valueOf(),R=r.map(v=>v/rl),U=[b[1]*R[2]-b[2]*R[1],b[2]*R[0]-b[0]*R[2],b[0]*R[1]-b[1]*R[0]];
 const d=p.map((v,i)=>v-c[i]),dot=v=>d.reduce((s,x,i)=>s+x*v[i],0),depth=-dot(b),t=Math.tan(Math.PI/8);return {x:dot(R)/(depth*t*aspect),y:dot(U)/(depth*t),depth};
}
test('86 kale kaydı benzersizdir, wid ile uyuşur ve özgün harita penceresine düşer',()=>{
 assert.equal(cities.length,86);assert.equal(new Set(cities.map(c=>c.wid)).size,86);
 for(const c of cities){assert.equal(c.wid,c.x*10000+c.y);const p=P.worldToPercent(c.x,c.y);assert.ok(p.x>0&&p.x<1&&p.y>0&&p.y<1,c.name)}
});
test('özgün istemcinin ileri ve geri formülleri 86 kalede birbirinin tersidir',()=>{for(const c of cities){const p=P.worldToPercent(c.x,c.y),q=P.percentToWorld(p.x,p.y);near(q.X,c.x);near(q.Y,c.y)}});
test('2B görünüm özgün izdüşümün benzer dönüşümüdür: tek ölçek, kayma, dönme farkı yok',()=>{
 for(const a of cities)for(const b of [cities[0],cities[40]]){const s=P.mapToScreen(a.x,a.y,view()),t=P.mapToScreen(b.x,b.y,view()),p=P.worldToPercent(a.x,a.y),q=P.worldToPercent(b.x,b.y),k=960/P.VIEW_SPAN*Math.SQRT1_2;
  near(s.x-t.x,(p.x-q.x)*2572*k,1e-6);near(t.y-s.y,(p.y-q.y)*1712*k,1e-6)}
});
test('referans yerler coğrafi yönündedir',()=>{
 const a=at('andrast'),mid=480;assert.ok(a.x<mid&&a.y>mid,'Andrast güneybatı');
 for(const c of cities)if(c.name!=='Andrast Keep')assert.ok(!(P.mapToScreen(c.x-.5,c.y-.5,view()).y>a.y&&P.mapToScreen(c.x-.5,c.y-.5,view()).x<a.x),c.name+' Andrast’ın güneybatısında olamaz');
 assert.ok(at('erebor').x>mid&&at('erebor').y<mid,'Erebor kuzeydoğu');assert.ok(at('havens').x<at('hobbiton').x&&at('havens').y<mid,'Lindon kuzeybatı');
 assert.ok(at('minas').x<at('doom').x&&at('doom').x<at('baradDur').x,'Minas Tirith Mordor’un batısında');assert.ok(at('doom').x>mid&&at('doom').y>mid,'Mordor güneydoğu');
 assert.ok(at('edoras').x>at('hobbiton').x&&at('edoras').x<at('minas').x,'Rohan ortada');
});
test('dünya → ekran → dünya, 86 kale, dört yakınlık',()=>{for(const c of cities)for(const z of [0,1,2.7,5]){const span=P.VIEW_SPAN/2**z,v=view({span,...P.clampCenter(c.x-.5,c.y-.5,span)}),s=P.mapToScreen(c.x-.5,c.y-.5,v),m=P.screenToMap(s.x,s.y,v);near(m.x,c.x-.5);near(m.y,c.y-.5);assert.equal(Math.floor(m.x)+1,c.x);assert.ok(s.x>=0&&s.x<=960&&s.y>=0&&s.y<=960)}});
test('raster matrisi işaretlerle aynı noktayı verir',()=>{const v=view({x:900,y:1300,span:317}),[a,b,c,d,e,f]=P.canvasMatrix(v);for(const [x,y] of Object.values(REF)){const s=P.mapToScreen(x,y,v);near(a*x+c*y+e,s.x,1e-6);near(b*x+d*y+f,s.y,1e-6)}});
test('sürükleme parmağı izler, yakınlaştırma imleci yerinde tutar',()=>{
 const v=view({x:1000,y:1000,span:300}),{dx,dy}=P.mapDelta(60*300/960,-25*300/960),m=P.mapToScreen(1010,990,v),n=P.mapToScreen(1010,990,{...v,x:v.x-dx,y:v.y-dy});near(n.x-m.x,60);near(n.y-m.y,25);
 const q=P.screenToMap(700,200,v),z=P.zoomAround(700,200,v,120),w=P.screenToMap(700,200,{...v,...z,span:120});near(q.x,w.x);near(q.y,w.y);
});
test('2B ve 3B aynı noktayı gösterir: ekran yönleri 86 kalede eşleşir',()=>{
 for(const aspect of [.67,.82,1.8]){const cam=overviewPose(aspect),o=project([0,0,0],cam,aspect);near(o.x,0);near(o.y,0);
  for(const c of cities){const s=P.mapToScreen(c.x-.5,c.y-.5,view()),p=overviewToScene(c.x,c.y),q=project([p.x,0,p.z],cam,aspect);
   assert.ok(Math.abs(q.x)<1&&Math.abs(q.y)<1,c.name+' kadraj dışında');if(Math.abs(s.x-480)>1)assert.equal(Math.sign(q.x),Math.sign(s.x-480),c.name);if(Math.abs(s.y-480)>1)assert.equal(Math.sign(q.y),Math.sign(480-s.y),c.name);
   assert.deepEqual(overviewTargetToRegion(p.x,p.z),{x:c.x,y:c.y});}}
});
test('dört yön düğmesi ekranda aynı yöne gider',()=>{
 const cam=initialRegionPose(.82),want={north:[0,1],south:[0,-1],east:[1,0],west:[-1,0]};
 for(const [k,[sx,sy]] of Object.entries(want)){const p=nextRegion([999,999],...P.COMPASS[k]),s=worldToScene(p.x-1,p.y-1,999,999),q=project([s.x/4,0,s.z/4],cam,.82),t=P.mapToScreen(p.x,p.y,view({x:1000,y:1000,span:100}));
  assert.equal(Math.round(Math.sign(q.x)*(Math.abs(q.x)>1e-9)),sx,k);assert.equal(Math.sign(q.y)*(Math.abs(q.y)>1e-9),sy,k);near(Math.sign(Math.round(t.x-480)),sx);near(Math.sign(Math.round(480-t.y)),sy)}
});
test('hatalı girdiler reddedilir',()=>{assert.throws(()=>P.clampCenter(NaN,1,1));assert.throws(()=>P.viewToScene([1,NaN,0]));assert.throws(()=>overviewPose(0))});
