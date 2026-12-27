import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const doc=readFileSync(new URL('./docs/entegrasyon.md',import.meta.url),'utf8');
for(const file of ['game-rules','economy-rules','combat-bonuses','battle-report','battle-flow','commander-desk','config-variants','realm','resland-blend','ground-tiles','ground-adapter'])test('integration guide names every export of '+file,async()=>{const missing=Object.keys(await import('./'+file+'.mjs')).filter(n=>!new RegExp('\\b'+n+'\\b').test(doc));assert.deepEqual(missing,[])});
