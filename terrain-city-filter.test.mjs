import test from 'node:test';
import assert from 'node:assert/strict';
import {cityMatcher} from './terrain-city-filter.mjs';
const match=cityMatcher({nameTR:'Işık Kalesi',nameEN:'Moon Keep',wid:123456,facade:55001,x:293,y:988});
test('searches both labels and folds Turkish letters',()=>{
 for(const query of ['isik','IŞIK','İşık','  moon  KEEP ',''])assert.ok(match(query));
 assert.equal(match('moon 44052'),false);
});
test('filters by facade, city id and coordinate pair',()=>{
 for(const q of ['55001','123456','293,988','55001 293'])assert.ok(match(q));
 assert.equal(match('293,987'),false);
 assert.equal(match('93,98'),false);
});
