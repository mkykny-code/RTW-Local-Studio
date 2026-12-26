import test from 'node:test';
import assert from 'node:assert/strict';
import {createMapLoading} from './map-loading.mjs';

const fixture=()=>{
 const section={hidden:true},label={textContent:''},attrs=new Map();
 const bar={hidden:false,value:0,setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k)};
 return {section,label,bar,attrs,loading:createMapLoading(section,label,bar)};
};
test('all six stages advance from zero to one hundred percent',()=>{
 const f=fixture();
 for(let i=0;i<=5;i++){
  f.loading.update(i,'test');
  assert.equal(f.section.hidden,false);
  assert.equal(f.bar.hidden,false);
  assert.equal(f.bar.value,i*20);
  assert.equal(f.attrs.get('aria-valuetext'),i*20+'% test');
 }
 assert.match(f.label.textContent,/hazır/);
});
test('failure clears stale value and retry restores determinate progress',()=>{
 const f=fixture();f.loading.update(3,'Şehirler');
 f.loading.fail(new Error('HTTP 503'));
 assert.equal(f.bar.hidden,true);
 assert.equal(f.attrs.has('aria-valuetext'),false);
 assert.match(f.label.textContent,/HTTP 503/);
 f.loading.update(0,'Bölge');
 assert.equal(f.bar.hidden,false);
 assert.equal(f.bar.value,0);
 assert.doesNotMatch(f.label.textContent,/HTTP 503/);
});
test('closing map resets visible and accessible status',()=>{
 const f=fixture();f.loading.update(5,'Hazır');f.loading.reset();
 assert.equal(f.section.hidden,true);assert.equal(f.bar.value,0);
 assert.equal(f.label.textContent,'');assert.equal(f.attrs.has('aria-valuetext'),false);
});
test('invalid stages fail without showing fake percentages',()=>{
 const f=fixture();for(const n of [-1,6,1.5,NaN])assert.throws(()=>f.loading.update(n,'test'),/aşaması/);
 assert.equal(f.section.hidden,true);
});
