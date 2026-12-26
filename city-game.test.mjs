import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCityGame} from './city-game.mjs';
test('claim, upgrade, recruit and production on real city identifiers',()=>{
 const g=createCityGame([{wid:14631088},{wid:123}]);
 assert.equal(g.claim(999),false);assert.equal(g.claim(14631088),true);assert.equal(g.claim(14631088),false);
 assert.equal(g.upgrade(14631088),true);assert.equal(g.upgrade(14631088),true);assert.equal(g.upgrade(14631088),false);
 assert.equal(g.recruit(14631088),true);assert.equal(g.advance(),1);
 assert.deepEqual(g.state(14631088),{turn:1,city:{level:3,wood:60,stone:45,food:165,troops:10},owned:1});
 assert.equal(g.state(123).city,null);const copy=g.state(14631088);copy.city.wood=999;assert.equal(g.state(14631088).city.wood,60);
});

test('marches conserve troops and arrive after coordinate-based travel',()=>{
 const g=createCityGame([{wid:1,x:1,y:1},{wid:2,x:61,y:1}]);g.claim(1);g.recruit(1);
 assert.equal(g.march(1,2,11),false);assert.equal(g.march(1,1,10),false);assert.equal(g.march(1,2,10),true);
 assert.equal(g.state(1).city.troops,0);assert.equal(g.movements()[0].remaining,2);g.advance();assert.equal(g.movements()[0].x,31);assert.equal(g.state(2).city,null);
 g.advance();assert.equal(g.movements().length,0);assert.equal(g.state(2).city.troops,10);assert.equal(g.state(2).owned,2);
});
