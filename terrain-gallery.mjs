// Reuse the active region's scene, meshes and renderer. Layer 1 isolates the selected city.
export function openInspection({THREE,scene,camera,controls,object,focus=object,aspect,host,canvas,draw}){
 const toggle=document.createElement('button'),mode=document.createElement('select');
 toggle.textContent='Şehri 360° incele';mode.setAttribute('aria-label','Şehir görünümü');
 for(const [text,id] of [['Kaplama','map'],['Sade geometri','clay'],['Tel kafes','wire'],['Yüzey normalleri','normal']])mode.add(new Option(text,id));
 mode.hidden=true;host.insertBefore(toggle,canvas);host.insertBefore(mode,canvas);
 const materials={clay:new THREE.MeshStandardMaterial({color:0xdac9a9,roughness:1,side:THREE.DoubleSide}),wire:new THREE.MeshBasicMaterial({wireframe:true,color:0x9edacf}),normal:new THREE.MeshNormalMaterial({side:THREE.DoubleSide})};
 object.traverse(o=>o.layers.enable(1));scene.traverse(o=>{if(o.isLight)o.layers.enable(1)});
 let saved=null;
 function exit(){
  if(!saved)return;
  scene.overrideMaterial=null;mode.hidden=true;toggle.textContent='Şehri 360° incele';
  camera.layers.mask=saved.mask;camera.position.copy(saved.position);controls.target.copy(saved.target);
  Object.assign(controls,saved.settings);controls.mouseButtons.LEFT=saved.left;controls.touches.ONE=saved.one;
  controls.update();saved=null;draw();
 }
 toggle.onclick=()=>{
  if(saved)return exit();
  const sphere=new THREE.Box3().setFromObject(focus).getBoundingSphere(new THREE.Sphere());
  if(!Number.isFinite(sphere.radius)||sphere.radius<=0)return;
  const {enableRotate,enablePan,minDistance,maxDistance}=controls;
  saved={mask:camera.layers.mask,position:camera.position.clone(),target:controls.target.clone(),left:controls.mouseButtons.LEFT,one:controls.touches.ONE,settings:{enableRotate,enablePan,minDistance,maxDistance}};
  const half=camera.fov*Math.PI/360,fit=sphere.radius/Math.sin(Math.min(half,Math.atan(Math.tan(half)*aspect())));
  camera.layers.set(1);controls.target.copy(sphere.center);
  controls.enablePan=false;controls.enableRotate=true;controls.minDistance=Math.max(.2,sphere.radius*.2);
  controls.maxDistance=Math.max(20,fit*2);controls.mouseButtons.LEFT=THREE.MOUSE.ROTATE;controls.touches.ONE=THREE.TOUCH.ROTATE;
  camera.position.set(.65,.55,1).normalize().multiplyScalar(fit*1.08).add(sphere.center);
  toggle.textContent='Bölgeye dön';mode.hidden=false;mode.value='map';controls.update();draw();
 };
 mode.onchange=()=>{if(saved){scene.overrideMaterial=materials[mode.value]??null;draw()}};
 return {active:()=>!!saved,exit,dispose(){scene.overrideMaterial=null;for(const m of Object.values(materials))m.dispose();mode.remove();toggle.remove()}};
}
