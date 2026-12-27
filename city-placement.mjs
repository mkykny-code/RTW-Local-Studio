// Şehrin haritadaki yeri ve boyutu. Kaynak: istemcinin kendi kuralları, ölçek denemesi değildir.
//  boyut      facade/10000 × (facade%10000)/1000        base_map_cfg_data.getCitySizeByWorldCityInfo
//  sol alt    merkez + floor(-boyut/2) + 1               base_map_cfg_data.getWorldCityArea / getWorldCityLeftBottomWid
//  konum      ((sütun + genişlik·0,5) − 0,5)·320         map3d_controller.createModelIfNeed, sütun = x − 1 (wid_to_terrain)
//  kare       grid_unit 20 × grid_dim 16 = 320 birim      map3d_setting; model ölçeği 1,0 (map3d_model_auto_config)
export const CELL_UNITS=320;
// Kendi arazisi olan kaleler: [genişlik, yükseklik, x kayması, y kayması] (map3d_landscape_auto_config.landscape_size_map).
const LANDSCAPE=new Map([[11025,[1,1,0,0]],[11047,[1,1,0,0]],[11050,[1,1,0,0]],[23023,[2,3,0,0]],[33053,[3,3,0,0]],[34011,[3,4,0,0]],[34054,[5,6,-1,-1]],[35008,[5,5,-1,0]],[43019,[6,5,-1,-1]],[43024,[5,5,0,-1]],[44018,[4,4,0,0]],[44052,[6,6,-1,-1]],[53020,[7,3,-1,0]],[54012,[5,4,0,0]],[55001,[5,5,0,0]],[55002,[5,5,0,0]],[55003,[5,5,0,0]],[55004,[5,5,0,0]],[55005,[5,5,0,0]],[55006,[5,5,0,0]],[55007,[5,5,0,0]],[55009,[5,5,0,0]],[55010,[5,5,0,0]],[55013,[5,5,0,0]],[55015,[7,7,-1,-1]],[55016,[5,5,0,0]],[55017,[7,7,-1,-1]],[55022,[5,5,0,0]],[55048,[5,5,0,0]],[55049,[7,7,-1,-1]],[55051,[7,7,-1,-1]],[99021,[9,9,0,0]]]);
export function citySize(facade){const width=Math.floor(facade/10000),height=Math.floor(facade%10000/1000);if(!Number.isInteger(facade)||width<1||width>9||height<1||height>9)throw Error('Kale boyutu');return {width,height}}
export function cityPlacement(x,y,facade){
 if(!Number.isInteger(x)||!Number.isInteger(y))throw Error('Kale konumu');
 const {width,height}=citySize(facade),left=x+Math.floor(-width/2)+1,bottom=y+Math.floor(-height/2)+1,[w,h,dx,dy]=LANDSCAPE.get(facade)||[width,height,0,0];
 // Dönen konum kare birimindedir ve model (0,0,0) noktasının yeridir; model ayrıca ortalanmaz.
 return {width,height,left,bottom,landscape:LANDSCAPE.has(facade)?{left:left+dx,bottom:bottom+dy,width:w,height:h}:null,col:left+dx-1+w*.5-.5,row:bottom+dy-1+h*.5-.5,scale:1/CELL_UNITS};
}
