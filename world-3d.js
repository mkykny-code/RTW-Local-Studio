import * as THREE from 'https://esm.sh/three@0.170.0';
import {OrbitControls} from 'https://esm.sh/three@0.170.0/examples/jsm/controls/OrbitControls.js';
export function openWorld3D(host,bitmap,cities){
 host.replaceChildren();const title=document.createElement('h3');title.textContent='RTW 3D Görüntüleme';const note=document.createElement('p');note.textContent='Orijinal ham harita kodları düz yüzeyde. Yükseklik ve kaplamalar henüz çözülmedi. Altın noktalar doğrulanmış şehir konumlarıdır.';host.append(title,note);
 const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(Math.max(280,host.clientWidth),420);renderer.domElement.style.cssText='width:100%;touch-action:none;display:block';host.append(renderer.domElement);
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x101c1b);const camera=new THREE.PerspectiveCamera(45,renderer.domElement.width/renderer.domElement.height,.1,500);camera.position.set(0,75,85);
 const controls=new OrbitControls(camera,renderer.domElement);controls.minDistance=2;controls.maxDistance=200;controls.maxPolarAngle=Math.PI/2-.03;
 const texture=new THREE.CanvasTexture(bitmap);texture.colorSpace=THREE.SRGBColorSpace;texture.magFilter=THREE.NearestFilter;const ground=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));ground.rotation.x=-Math.PI/2;scene.add(ground);
 const dots=new THREE.BufferGeometry();dots.setAttribute('position',new THREE.Float32BufferAttribute(cities.flatMap(m=>[(m.x-.5)/2143*100-50,.15,(m.y-.5)/2143*100-50]),3));const points=new THREE.Points(dots,new THREE.PointsMaterial({color:0xffcf70,size:5,sizeAttenuation:false}));scene.add(points);
 const draw=()=>renderer.render(scene,camera);controls.addEventListener('change',draw);const resize=new ResizeObserver(()=>{const w=Math.max(280,host.clientWidth);renderer.setSize(w,420);camera.aspect=w/420;camera.updateProjectionMatrix();draw()});resize.observe(host);draw();
 return {dispose(){resize.disconnect();controls.dispose();ground.geometry.dispose();ground.material.dispose();texture.dispose();dots.dispose();points.material.dispose();renderer.dispose();host.replaceChildren()}};
}

export function openHeightHypothesis(host,data){
 if(data.sourceHash!=='c904996b'||data.semanticVerified!==false||data.width!==257||data.height!==257||!Array.isArray(data.values)||data.values.length!==66049||data.values.some(v=>!Number.isInteger(v)||v<0||v>255))throw Error('Deneysel veri doğrulanamadı');
 host.replaceChildren();const note=document.createElement('p');note.textContent='DENEYSEL ARAZİ: c904996b gri tonları. Orijinal yükseklik veya dünya koordinatı doğrulanmadı.';host.append(note);
 const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));host.append(renderer.domElement);renderer.domElement.style.cssText='width:100%;touch-action:none;display:block';
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x101c1b);const camera=new THREE.PerspectiveCamera(45,1,.1,500);camera.position.set(0,80,100);
 const controls=new OrbitControls(camera,renderer.domElement);controls.maxPolarAngle=Math.PI/2-.02;
 const geometry=new THREE.PlaneGeometry(100,100,256,256);geometry.rotateX(-Math.PI/2);const pos=geometry.attributes.position;for(let i=0;i<pos.count;i++)pos.setY(i,data.values[i]/255*18);geometry.computeVertexNormals();
 const material=new THREE.MeshStandardMaterial({color:0x8caa76,roughness:1});scene.add(new THREE.Mesh(geometry,material));scene.add(new THREE.HemisphereLight(0xffffff,0x38422d,2));const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(-30,60,20);scene.add(sun);
 const draw=()=>renderer.render(scene,camera);controls.addEventListener('change',draw);const resize=new ResizeObserver(()=>{const w=Math.max(280,host.clientWidth);renderer.setSize(w,420);camera.aspect=w/420;camera.updateProjectionMatrix();draw()});resize.observe(host);draw();
 return {dispose(){resize.disconnect();controls.dispose();geometry.dispose();material.dispose();renderer.dispose();host.replaceChildren()}};
}

export function openTerrainTexture(host,bytes){
 const b=new Uint8Array(bytes),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 const magic=[171,75,84,88,32,49,49,187,13,10,26,10];
 if(b.length<68||magic.some((x,i)=>b[i]!==x)||v.getUint32(12,true)!==0x04030201||v.getUint32(28,true)!==0x93b7||v.getUint32(36,true)!==512||v.getUint32(40,true)!==256)throw Error('KTX biçimi eşleşmedi');
 const off=64+v.getUint32(60,true);if(off+4>b.length)throw Error('KTX sınırı');const len=v.getUint32(off,true);if(len!==32768||off+4+len>b.length)throw Error('ASTC blok boyutu');
 host.replaceChildren();const note=document.createElement('p');note.textContent='Orijinal surface_default kaplaması: 512 × 256 ASTC 8×8. Tekrarlı düz yüzey testi; dünya UV eşlemesi doğrulanmadı.';host.append(note);
 const renderer=new THREE.WebGLRenderer({antialias:true});if(!renderer.extensions.has('WEBGL_compressed_texture_astc')){renderer.dispose();throw Error('Bu cihaz ASTC WebGL kaplamasını desteklemiyor')};host.append(renderer.domElement);renderer.domElement.style.cssText='width:100%;touch-action:none;display:block';
 const tex=new THREE.CompressedTexture([{data:b.slice(off+4,off+4+len),width:512,height:256}],512,256,THREE.RGBA_ASTC_8x8_Format);tex.colorSpace=THREE.SRGBColorSpace;tex.minFilter=THREE.LinearFilter;tex.magFilter=THREE.LinearFilter;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(4,4);tex.needsUpdate=true;
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x101c1b);const camera=new THREE.PerspectiveCamera(45,1,.1,500);camera.position.set(0,65,80);camera.lookAt(0,0,0);const controls=new OrbitControls(camera,renderer.domElement);controls.maxPolarAngle=Math.PI/2-.02;controls.update();
 const geometry=new THREE.PlaneGeometry(100,100);geometry.rotateX(-Math.PI/2);const material=new THREE.MeshBasicMaterial({map:tex});scene.add(new THREE.Mesh(geometry,material));
 const draw=()=>renderer.render(scene,camera);controls.addEventListener('change',draw);const resize=new ResizeObserver(()=>{const w=Math.max(280,host.clientWidth);renderer.setSize(w,420);camera.aspect=w/420;camera.updateProjectionMatrix();draw()});resize.observe(host);draw();const gl=renderer.getContext();const error=gl.getError();note.textContent+=' | WebGL '+(renderer.capabilities.isWebGL2?'2':'1')+' | ASTC destekli | İlk çizim GL hata kodu: '+error;return {dispose(){resize.disconnect();controls.dispose();geometry.dispose();material.dispose();tex.dispose();renderer.dispose();host.replaceChildren()}};
}
