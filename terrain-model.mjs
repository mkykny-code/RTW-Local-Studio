// A missing UV may still be shown as neutral geometry. Invalid positions never reach the GPU.
export function hasPositions(geometry){
 const a=geometry?.attributes?.position;
 if(!a||a.itemSize!==3||!Number.isSafeInteger(a.count)||a.count<1)return false;
 for(let i=0;i<a.count;i++){
  if(!Number.isFinite(a.getX(i))||!Number.isFinite(a.getY(i))||!Number.isFinite(a.getZ(i)))return false;
 }
 if(geometry.index){
  const index=geometry.index;
  for(let i=0;i<index.count;i++){
   const v=index.getX(i);if(!Number.isInteger(v)||v<0||v>=a.count)return false;
  }
 }
 return true;
}
export function hasUV(geometry){
 const uv=geometry?.attributes?.uv;
 if(!uv||uv.itemSize!==2||uv.count!==geometry.attributes.position?.count)return false;
 for(let i=0;i<uv.count;i++)if(!Number.isFinite(uv.getX(i))||!Number.isFinite(uv.getY(i)))return false;
 return true;
}

// Instance bounds belong to the original (uncompacted) matrix list.
// Compact only when the visible set changes. A single draw call is retained per primitive.
export function visibilityBatch(THREE,mesh){
 const attr=mesh.instanceMatrix,source=attr.array.slice(),m=new THREE.Matrix4();
 if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
 const spheres=Array.from({length:attr.count},(_,i)=>{
  m.fromArray(source,i*16);
  return mesh.geometry.boundingSphere.clone().applyMatrix4(m);
 });
 const prior=Int32Array.from(spheres,(_,i)=>i);
 return frustum=>{
  let n=0,changed=false;
  for(let i=0;i<spheres.length;i++){
   if(!frustum.intersectsSphere(spheres[i]))continue;
   if(prior[n]!==i){
    prior[n]=i;changed=true;
    attr.array.set(source.subarray(i*16,i*16+16),n*16);
   }
   n++;
  }
  if(changed)attr.needsUpdate=true;
  mesh.count=n;mesh.visible=n>0;
  return n;
 };
}

// Blend only the skirt of an instanced model against the current regional atlas.
// The original texture, alpha, UVs, silhouette and transform remain available.
export function mountainSkirt(THREE,batch,texture,enabled){
 const {mesh,local,center,bottom,scale}=batch;
 const basis=new THREE.Matrix4().makeTranslation(-center.x,-bottom,-center.z).multiply(local);
 const toTile=new THREE.Matrix4().makeScale(scale,scale,scale).multiply(basis);
 const material=mesh.material.clone();
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{hillToTile:{value:toTile},hillGround:{value:texture},hillBlend:enabled});
  shader.vertexShader='uniform mat4 hillToTile; varying vec3 vHill; varying vec2 vGround;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   vHill=(hillToTile * vec4(transformed,1.0)).xyz;
   vec3 hillWorld=(modelMatrix * instanceMatrix * vec4(transformed,1.0)).xyz;
   vGround=vec2(.5)+hillWorld.xz/23.0;
   #include <project_vertex>`);
  shader.fragmentShader='uniform sampler2D hillGround; uniform float hillBlend; varying vec3 vHill; varying vec2 vGround;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   float footprint=.8-max(abs(vHill.x),abs(vHill.z));
   float fade=hillBlend*(1.-smoothstep(.005,.17,vHill.y)*smoothstep(.0,.16,footprint));
   if(fade>0.)diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(hillGround,clamp(vGround,0.,1.)).rgb,fade);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   if(fade>0.)normal=normalize(mix(normal,mat3(viewMatrix)*vec3(0.,1.,0.),fade));
  `);
 };
 material.customProgramCacheKey=()=> 'rtw-hill-skirt-v1';
 mesh.material=material;
}
