import assert from 'node:assert/strict';
import {Race,curve,wrap,lapCount,length} from '../game/race.js';

const dt=1/120;
function run(level,assist){
  const events=[];
  const race=new Race(level,e=>events.push(e),123);
  const p=race.me;
  for(let step=0;step<360*120&&!p.finish;step++){
    const k=curve(p.d+4);
    const steer=Math.sign(k*31-p.x*.15)*(Math.abs(k*31-p.x*.15)>.48?1:0);
    race.advance(dt,{throttle:1,brake:0,steer:assist?steer:0,drift:assist&&Math.abs(k)>.007});
    if(race.countdown)assert.equal(p.d,-16);
  }
  assert.equal(race.laps.length,lapCount);
  assert.equal(events.filter(e=>e==='finish').length,1);
  assert.ok(p.finish>0 && p.d>=length*lapCount);
  assert.ok(Math.abs(p.finish-race.laps.reduce((a,b)=>a+b))<dt);
  race.settle();
  assert.ok(race.cars.every(c=>c.finish>0));
  assert.equal(race.ranking[0].finish,Math.min(...race.cars.map(c=>c.finish)));
  if(assist)assert.ok(events.includes('boost'));
  console.log('Level',level,assist?'steer + drift':'gas only','place',race.ranking.indexOf(p)+1,'times',race.ranking.map(c=>c.finish.toFixed(2)));
  return race;
}
const slow=run(1,false),fast=run(1,true);
assert.notEqual(slow.ranking[0],slow.me);
assert.equal(fast.ranking[0],fast.me);
assert.ok(run(0,true).cars[1].finish>run(2,true).cars[1].finish);

const race=new Race(1,()=>{},123);
const p=race.me;
let tookCut=false;
for(let i=0;i<120*25 && p.d<340;i++){
  const steer=wrap(p.d)>70 && p.d<103?1:Math.max(-1,Math.min(1,curve(p.d)*26-p.x*.27));
  race.advance(dt,{throttle:1,brake:0,steer,drift:false});
  if(p.dirt)tookCut=true;
}
assert.ok(tookCut&&!p.dirt);
assert.ok(p.item);
race.use();
assert.ok(!p.item && p.shield>0);
console.log('PASS countdown, lap timing, ranking, difficulty, drift, dirt fork, merge, pickup and shield');

const watch=new Race(1,()=>{},123);
const counts=[0,0,0,0],backwards=[0,0,0,0],previous=[-20,-20,-20,-20];
for(let n=0;n<120*90&&!watch.me.finish;n++){
  const p=watch.me;
  watch.advance(dt,{throttle:1,brake:0,steer:Math.max(-1,Math.min(1,curve(p.d)*28-p.x*.25)),drift:false});
  let checking=0;
  for(const c of watch.cars){
    if(watch.countdown)assert.equal(c.look,0);
    if(c.lookStart===watch.time){
      const target=watch.cars.some(o=>c.d-o.d>1&&c.d-o.d<18&&!o.dirt&&!o.finish);
      assert.ok(target&&!c.dirt&&c.v>=18&&!c.boost&&!c.hit);
      assert.ok(watch.time-previous[c.i]>=16);
      previous[c.i]=watch.time;counts[c.i]++;
    }
    if(Math.abs(c.look)>Math.PI/2){checking++;backwards[c.i]+=dt}
  }
  assert.ok(checking<=1);
}
assert.ok(counts.some(n=>n>0));
assert.ok(backwards.every(seconds=>seconds<.04*watch.time));
console.log('PASS glance triggers',counts,'seconds looking back',backwards.map(n=>+n.toFixed(2)));

