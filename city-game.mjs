// Independent, local-only prototype. Values are not original RTW rules.
export function createCityGame(cities){
 const valid=new Set(cities.map(c=>String(c.wid)));
 let turn=0,owned=new Map();
 const get=id=>owned.get(String(id));
 function claim(id){id=String(id);if(!valid.has(id)||owned.has(id))return false;owned.set(id,{level:1,wood:120,stone:120,food:120,troops:0});return true}
 function upgrade(id){const c=get(id);if(!c||c.level>=10)return false;const cost=40*c.level;if(c.wood<cost||c.stone<cost)return false;c.wood-=cost;c.stone-=cost;c.level++;return true}
 function recruit(id){const c=get(id);if(!c||c.food<30||c.troops>=10000)return false;c.food-=30;c.troops+=10;return true}
 function advance(){turn++;for(const c of owned.values()){c.wood+=20*c.level;c.stone+=15*c.level;c.food+=25*c.level}return turn}
 function state(id){const c=get(id);return {turn,city:c?{...c}:null,owned:owned.size}}
 return {claim,upgrade,recruit,advance,state};
}
