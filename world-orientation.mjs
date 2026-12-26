// World y increases north; scene z increases south. Origins use the same units as inputs.
export function worldToScene(x,y,ox=0,oy=0){return {x:x-ox,z:oy-y};}
export function sceneToWorld(x,z,ox=0,oy=0){return {x:x+ox,y:oy-z};}
export function overviewToScene(x,y){return worldToScene((x-.5)*100/2143,(y-.5)*100/2143,50,50);}
