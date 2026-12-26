// Independent, local-only prototype. Values are not original RTW rules.
export function createCityGame(cities){
 const valid=new Map(cities.map(c=>[String(c.wid),{x:c.x,y:c.y}]));
 let turn=0,owned=new Map(),marches=[],nextId=1;
 const get=id=>owned.get(String(id));
 function claim(id){id=String(id);if(!valid.has(id)||owned.has(id))return false;owned.set(id,{level:1,wood:120,stone:120,food:120,troops:0});return true}
 function upgrade(id){const c=get(id);if(!c||c.level>=10)return false;const cost=40*c.level;if(c.wood<cost||c.stone<cost)return false;c.wood-=cost;c.stone-=cost;c.level++;return true}
 function recruit(id){const c=get(id);if(!c||c.food<30||c.troops>=10000)return false;c.food-=30;c.troops+=10;return true}
 function march(from,to,count){
  from=String(from);to=String(to);const c=get(from),a=valid.get(from),b=valid.get(to);
  if(!c||!a||!b||from===to||!Number.isSafeInteger(count)||count<=0||count>c.troops||marches.length>=100||![a.x,a.y,b.x,b.y].every(Number.isFinite))return false;
  const duration=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/30));
  c.troops-=count;marches.push({id:nextId++,from,to,count,start:turn,arrival:turn+duration});return true;
 }
 function advance(){turn++;for(const c of owned.values()){c.wood+=20*c.level;c.stone+=15*c.level;c.food+=25*c.level}
  const arrived=marches.filter(m=>m.arrival<=turn);marches=marches.filter(m=>m.arrival>turn);
  for(const m of arrived){if(!get(m.to))claim(m.to);get(m.to).troops+=m.count}
  return turn;
 }
 function movements(){return marches.map(m=>{const a=valid.get(m.from),b=valid.get(m.to),p=(turn-m.start)/(m.arrival-m.start);return {...m,x:a.x+(b.x-a.x)*p,y:a.y+(b.y-a.y)*p,remaining:m.arrival-turn}})}

 function state(id){const c=get(id);return {turn,city:c?{...c}:null,owned:owned.size}}
 return {claim,upgrade,recruit,advance,state,march,movements};
}
