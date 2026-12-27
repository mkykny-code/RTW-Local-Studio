import test from 'node:test';
import assert from 'node:assert/strict';
import {commanderReport} from './commander-panel.mjs';
const hero={require_influence_level:1,respect:800,command_base:100,command_grow:100},points=Object.fromEntries(Array.from({length:25},(_,i)=>[101+i,{respect_add_count:(i+1)*200,action:i===0?'3':''}])),troop={hp:5,damage_base:1000,damage_range:300,defense_base:100,resistance_base:0,speed_base:900,siege_base:100,command_cost:5000};
test('report shows respect gap, unlocks and capacity',()=>{const r=commanderReport(hero,points,troop,1000,10);assert.match(r[0],/Katıldı • Saygı R1/);assert.match(r[1],/R2 için 200/);assert.match(r[2],/aksesuar/);assert.match(r[3],/komuta 10 → en fazla 500/);assert.match(commanderReport(hero,points,troop,0,1)[0],/800 saygı gerekli • Saygı R0/)});
test('unreleased commander has no respect ladder',()=>assert.equal(commanderReport({...hero,require_influence_level:0},points,troop,1,1).length,1));
