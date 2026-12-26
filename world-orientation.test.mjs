import test from 'node:test';
import assert from 'node:assert/strict';
import {worldToScene,sceneToWorld,overviewToScene} from './world-orientation.mjs';
test('north is negative z; east is positive x',()=>{assert.ok(overviewToScene(1000,1689).z<overviewToScene(1000,1088).z);assert.ok(overviewToScene(1001,1088).x>overviewToScene(1000,1088).x);});
test('round trip across four directions and fractional army positions',()=>{for(const [x,y] of [[12,13],[12,11],[11,12],[13,12],[12.5,11.25]]){const p=worldToScene(x,y,12,12);assert.deepEqual(sceneToWorld(p.x,p.z,12,12),{x,y});}});
