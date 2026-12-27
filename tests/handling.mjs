import assert from 'node:assert/strict';
import {Race,jumps,pickups,length,kartScale,laneLimit,hazardX,rollHazards} from '../game/race.js';

assert.equal(kartScale,.8);
const dt=1/120;
const gas={steer:0,throttle:1,brake:0,drift:false};
function fresh(){
  const events=[];
  const r=new Race(1,name=>events.push(name),83);
  r.countdown=0;r.log=events;return r;
}
assert.ok(Math.abs(length/1653.62253-1.5)<.001);
for(const gate of jumps)for(const v of [4,41,56]){
  const r=fresh(),c=r.me;
  c.d=gate-.01;c.v=v;c.boost=v>41?1:0;
  r.advance(dt,gas);
  assert.ok(c.air&&c.height>1.8);
  let peak=c.height;
  for(let n=0;n<220&&c.air;n++){
    r.advance(dt,{...gas,drift:n===8});
    peak=Math.max(peak,c.height);
    assert.ok(c.height>=0&&Number.isFinite(c.heave));
  }
  assert.ok(peak<5.4&&!c.air&&c.spin===0&&c.heave<0);
  if(v>10)assert.ok(r.log.includes('stunt')&&c.boost);
  else assert.ok(r.log.includes('land')&&!c.boost);
}
for(const gate of pickups){
  const r=fresh(),p=r.me;
  p.x=gate.x;p.d=gate.d-.05;p.v=35;
  r.advance(dt,gas);
  assert.equal(p.item,gate.type);
  assert.ok(r.usedGates.has(gate.d));
  const a=r.cars[1];a.d=p.d+8;a.x=p.x+2;a.v=40;
  r.use();
  assert.ok(!p.item);
  if(gate.type==='shield')assert.equal(p.shield,5);
  if(gate.type==='nitro')assert.ok(p.boost&&p.v>50);
  if(gate.type==='pulse')assert.ok(a.stagger&&a.v<25&&p.pulse);
}
{
  const r=fresh(),[a,b]=r.cars;
  a.v=43;b.v=31;a.x=2;b.x=2.2;a.d=48;b.d=48+3.4*kartScale;
  r.collide(a,b);
  assert.ok(a.v<43&&b.v>31&&a.side<0&&b.side>0);
  for(let n=0;n<20;n++)r.collide(a,b);
  assert.equal(r.log.length,1);
  b.d=70;r.collide(a,b);
  a.shield=5;a.v=45;b.d=48;a.x=b.x=laneLimit(false);
  for(let n=0;n<32;n++)r.collide(a,b);
  assert.ok(b.x<a.x-3.1*kartScale&&a.flash>0&&a.v===45);
  assert.deepEqual(r.log,['contact','block']);
}
{
  const r=fresh(),[a,b]=r.cars;
  a.v=b.v=40;a.x=b.x=3.8;a.d=0;b.d=9;
  for(let n=0;n<112;n++)r.advance(dt,gas);
  assert.ok(a.draft>.68&&a.v>41);
  const spin=a.wheel;
  for(let n=0;n<45;n++)r.advance(dt,{...gas,throttle:0,brake:1});
  assert.ok(a.v<35&&a.load<0&&a.wheel!==spin);
}
// On smooth ground there is no free-running wheel oscillation.
{
  const r=fresh(),p=r.me;
  p.d=25;p.x=0;p.v=41;
  for(let n=0;n<100;n++)r.advance(dt,gas);
  assert.ok(p.suspension.every(w=>Math.abs(w.travel)<.0001&&w.droop===0));
}
function landing(speed){
  const r=fresh(),p=r.me;
  p.d=269.99;p.v=speed;p.boost=speed>41?1:0;
  for(let n=0;n<36;n++)r.advance(dt,gas);
  assert.ok(p.air&&p.suspension.every(w=>w.droop>.17));
  for(let n=0;n<180&&p.air;n++)r.advance(dt,gas);
  assert.ok(!p.air&&p.suspension.every(w=>w.droop===0));
  let compression=0,rebound=0;
  for(let n=0;n<60;n++){
    r.advance(dt,gas);
    compression=Math.max(compression,-p.heave);
    rebound=Math.max(rebound,p.heave);
  }
  assert.ok(rebound>0&&rebound<compression*.3&&Math.abs(p.heave)<.01);
  return compression;
}
assert.ok(landing(56)>landing(6)*1.3);
function correction(speed,steer){
  const r=fresh(),p=r.me;
  p.x=0;p.v=speed;
  for(let n=0;n<18;n++)r.drive(p,dt,{...gas,steer},0);
  for(let n=0;n<36;n++)r.drive(p,dt,gas,0);
  assert.ok(p.steer<.01&&p.side<.75);
  return p.x;
}
assert.ok(correction(56,1)<correction(17,1));
assert.ok(correction(41,.25)<correction(41,1)*.22);
assert.notDeepEqual(rollHazards(234),rollHazards(235));
assert.deepEqual(rollHazards(234),rollHazards(234));
for(const k of ['sand','oil','rock']){
  const r=fresh(),p=r.me;
  const hazard=r.hazards.find(h=>h.kind===k);
  p.d=hazard.d;p.x=hazardX(hazard,r.time);p.v=40;
  p.shield=1;r.surface(p,dt);assert.equal(p.v,40);assert.ok(p.flash);
  if(k==='rock')assert.ok(hazard.brokenUntil>r.time);
  p.shield=0;p.air=true;r.time=3;p.x=hazardX(hazard,r.time);r.surface(p,dt);
  assert.deepEqual(r.log,['block']);
  p.air=false;r.surface(p,dt);r.surface(p,dt);
  assert.deepEqual(r.log,['block',k]);
  assert.ok(k==='oil'?p.slip>0:k==='rock'?p.hit>0&&p.v<30:p.sand&&p.v<40);
  p.d+=length;r.time+=60;p.x=hazardX(hazard,r.time);r.surface(p,dt);
  assert.equal(r.log.length,3);
}
console.log('PASS hazards, immunity, lap reset, steering, suspension, 1.5x circuit, all launches, slow landings, tricks, every item lane, contacts, shield at rail, slipstream, braking and wheels');
