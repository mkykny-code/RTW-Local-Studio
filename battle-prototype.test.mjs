import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveBattle,CLASSES} from './battle-prototype.mjs';
test('class advantage, losses and conservation',()=>{const a={infantry:100,ranged:0,cavalry:0},d={infantry:0,ranged:0,cavalry:100},r=resolveBattle(a,d);assert.equal(r.winner,'attacker');for(const k of CLASSES){assert.equal(r.attackerRemaining[k]+r.attackerLosses[k],a[k]);assert.equal(r.defenderRemaining[k]+r.defenderLosses[k],d[k]);}assert.equal(resolveBattle(a,d,10).winner,'defender')});
test('empty enemy has zero attacker losses and invalid counts reject',()=>{const a={infantry:10,ranged:0,cavalry:0},z={infantry:0,ranged:0,cavalry:0};assert.deepEqual(resolveBattle(a,z).attackerLosses,z);assert.throws(()=>resolveBattle({...a,infantry:-1},z));assert.throws(()=>resolveBattle(a,z,11));});
