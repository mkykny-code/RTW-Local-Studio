// Düz zemin ve biyom geçişleri: her biyomun 4×4 özgün dokusu ve 3×3 geçiş maskesi. DOM yoktur.
// Kanıt: LandTilePackBuilder (10001–10005 = landscape_type 1–5, 4×4 paket, dosya sırası satır·4 + sütun; seçim x mod 4, y mod 4),
// MapController.create_tile_task ve create_overlay_task: numarası daha BÜYÜK komşu biyom, 6002001 maskesiyle bu kareye taşar (yükseklik NONE, alfa BLEND, BASE aşaması).
// Komşular özgün kodda bir set'ten gelir, sıraları belirsizdir; burada küçük türden büyüğe sıralanır (varsayım).
import {composeTiles,overGround,loadPack,TILE} from './resland-blend.mjs';
export const GROUND_CATALOG='catalog/ground-tiles.json',SIDE=4,BIOMES=Object.freeze({1:'land_state_dark',2:'land_state_tint',3:'land_state_ice',4:'land_state_burning',5:'land_state_desert'});
const HEX=/^[a-f0-9]{64}$/,int=v=>Number.isSafeInteger(v)&&v>=0,N=TILE*TILE;
export const tileIndex=(x,y)=>((y-1)%SIDE+SIDE)%SIDE*SIDE+((x-1)%SIDE+SIDE)%SIDE; // harita 1'den, dilim 0'dan başlar
// LandscapeParser.read_landscape_type: harita dışı → yok, değer 0 → 1. Haritada 0 olan bütün kareler geçilmez (kaynak kimliği 12) karelerdir.
export const biomeOf=v=>v===undefined||v===null?null:v||1;
export const overlayPiece=(dx,dy)=>(dy+1)*3+dx+1;
// İkili düzen: tiles[].color ve normal 64×64 RGB, masks[] 64×64 tek kanal.
export function openGround(catalog,raw){
 if(catalog?.version!==1||catalog.path!=='catalog/ground-tiles.bin.zlib'||!HEX.test(catalog.sha256)||!HEX.test(catalog.packedSha256)||!Array.isArray(catalog.tiles)||catalog.masks?.length!==9||!(raw instanceof Uint8Array)||raw.length!==catalog.bytes)throw Error('Zemin kataloğu');
 const cut=(at,n)=>{if(!int(at)||at+n>raw.length)throw Error('Zemin konumu');return raw.subarray(at,at+n)},rgba=at=>{const s=cut(at,N*3),o=new Uint8Array(N*4);for(let i=0;i<N;i++){o[i*4]=s[i*3];o[i*4+1]=s[i*3+1];o[i*4+2]=s[i*3+2];o[i*4+3]=255}return o},tiles=new Map();
 for(const t of catalog.tiles){const k=t.type+':'+t.index;if(!BIOMES[t.type]||!int(t.index)||t.index>=SIDE*SIDE||tiles.has(k))throw Error('Zemin karesi '+k);tiles.set(k,{color:rgba(t.color),normal:rgba(t.normal)})}
 if(tiles.size!==5*SIDE*SIDE)throw Error('Zemin paketi eksik');return {tiles,masks:catalog.masks.map(at=>({alpha:cut(at,N)}))};
}
// typeAt(x,y) → 1–5; pencere dışındaki komşular da sorulur, yoksa pencere kenarında geçiş kaybolur. Bilinmeyen tür null dönmelidir.
export function planGround(plan,typeAt){
 const cells=[],overlays=[];for(let y=plan.minY;y<plan.minY+plan.height;y++)for(let x=plan.minX;x<plan.minX+plan.width;x++){
  const type=typeAt(x,y);if(!BIOMES[type]){cells.push({x,y,type:null});continue}cells.push({x,y,type});const near=[];
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const t=dx||dy?typeAt(x+dx,y+dy):null;if(BIOMES[t]&&t>type)near.push({x,y,type:t,piece:overlayPiece(-dx,-dy)})}
  overlays.push(...near.sort((a,b)=>a.type-b.type||a.piece-b.piece));
 }
 return {cells,overlays};
}
// Bütün zemini çizer: taban dokusu + (biyom geçişleri, sonra kaynak arazisi parçaları). channel: 'color' ya da 'normal'.
// resland verilirse {pieces, tile, blend}; blend resland-blend.mjs → openResland/loadResland çıktısıdır.
export function composeGround(plan,typeAt,ground,channel='color',resland=null){
 if(channel!=='color'&&channel!=='normal')throw Error('Kanal');const {cells,overlays}=planGround(plan,typeAt),side=plan.width*TILE,data=new Uint8ClampedArray(side*plan.height*TILE*4),unknown=[];
 for(const c of cells){const X=(c.x-plan.minX)*TILE,Y=(c.y-plan.minY)*TILE;if(!c.type){unknown.push(c.x+','+c.y);continue}const s=ground.tiles.get(c.type+':'+tileIndex(c.x,c.y))[channel];for(let j=0;j<TILE;j++)data.set(s.subarray(j*TILE*4,(j+1)*TILE*4),((Y+j)*side+X)*4)}
 // Özgün motorda geçiş ve kaynak parçaları aynı arazi katmanında birikir (BASE, sonra ADDITION); katman en son zemine biner.
 const blend=new Map(resland?.blend||[]),pictures=new Map(),pieces=overlays.map(o=>{const id='g'+o.piece+':'+o.type+':'+tileIndex(o.x,o.y);if(!blend.has(id)){blend.set(id,ground.masks[o.piece]);pictures.set(id,ground.tiles.get(o.type+':'+tileIndex(o.x,o.y))[channel])}return {x:o.x,y:o.y,id}});
 const layer=composeTiles(plan,[...pieces,...(resland?.pieces||[])],id=>pictures.get(id)??resland?.tile(id),blend);
 for(let i=3;i<data.length;i+=4)if(!data[i])layer.data[i]=0; // türü bilinmeyen kare boş (saydam) kalır
 const known=data.slice();overGround(data,layer.data);for(let i=3;i<data.length;i+=4)data[i]=known[i];
 return {data,overlays:overlays.length,unknown,missing:layer.missing};
}
export const loadGround=request=>loadPack(request,GROUND_CATALOG,'catalog/ground-tiles.bin.zlib',openGround);
