import * as T from '../game/vendor/three.js';
import {drivers} from '../game/race.js';
import assert from 'node:assert/strict';
// Headless geometry audit. Canvas painting is exercised separately in Chrome.
const ctx=new Proxy({}, {get:()=>()=>ctx});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const {makeKart}=await import('../game/vehicles.js');
const {buildCanyon}=await import('../game/canyon.js');
function count(group){
  let faces=0;
  group.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry;
    for(const a of [g.attributes.position,g.attributes.normal])if(a)assert.ok(a.array.every(Number.isFinite));
    faces+=(g.index||g.attributes.position).count/3;
  });
  return faces;
}
for(const [i,d] of drivers.entries()){
  const k=makeKart(new T.Scene(),{i,...d});
  console.log(d.name, count(k.root), 'head',count(k.head),'body',count(k.body),'wheel', count(k.wheels[0]));
}
const scene=new T.Scene();
buildCanyon(scene,{afterglow:new T.Texture(),rock:new T.Texture(),asphalt:new T.Texture({})});
console.log('Canyon', count(scene),'sandstone',count(scene.getObjectByName('Sandstone')),'furnishings',count(scene.getObjectByName('Furnishings')));

