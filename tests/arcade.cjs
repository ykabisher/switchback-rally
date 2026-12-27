const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 const errors=[];
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,800))});
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8175/');
 await page.evaluate(async()=>{
   const {Race}=await import('./race.js');
   const step=Race.prototype.advance;
   Race.prototype.advance=function(dt,input){
     window.r=this;
     while(window.steps>0){step.call(this,1/120,input);window.steps--}
   };
   window.setPosition=(d,x=0)=>{
     Object.assign(r,new Race(1,r.signal,123));
     r.countdown=0;r.time=9;
     Object.assign(r.me,{x,d,v:41});
     r.cars.slice(1).forEach((a,j)=>Object.assign(a,{d:d+9+j*6,x:[3.7,-4,1][j],v:40}));
   };
 });
 await page.click('#start');await page.waitForSelector('#hud');
 await page.waitForFunction(()=>window.r!==undefined);
 const shot=async name=>{
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   await page.screenshot({path:'tests/'+name+'.jpg',quality:92});
 };
 const run=async n=>{
   await page.evaluate(n=>window.steps=n,n);await page.waitForFunction(()=>window.steps===0);
 };
 await page.keyboard.down('w');
 await page.evaluate(()=>setPosition(224));await run(16);await shot('ramp');
 await run(129);assert.ok(await page.evaluate(()=>r.me.air));
 await page.keyboard.down('Space');await run(40);await page.keyboard.up('Space');
 assert.ok(await page.evaluate(()=>r.me.trick));await shot('spin');
 await run(83);assert.ok(await page.evaluate(()=>!r.me.air&&r.me.boost>0));await shot('land');
 await page.evaluate(()=>setPosition(291));await run(4);await shot('items');
 for(const [item,x] of [['shield',0],['pulse',-5.55],['nitro',5.55]]){
   await page.evaluate(x=>setPosition(329,x),x);await run(5);
   assert.equal(await page.evaluate(()=>r.me.item),item);
   await page.keyboard.press('x');await run(item==='shield'?52:12);
   assert.equal(await page.evaluate(()=>r.me.item),null);
   await shot(item);
 }
 await page.evaluate(()=>{setPosition(700); Object.assign(r.cars[1],{d:702.52,x:.48,v:30})});
 await run(2);assert.ok(await page.evaluate(()=>r.me.hit));await shot('contact');
 await page.evaluate(()=>setPosition(578));await run(7);await shot('summit');
 for(const [index,event] of [[0,'sand'],[6,'hit'],[8,'slip']]){
   await page.evaluate(async i=>{
     const {hazardX}=await import('./race.js');
     setPosition(0);
     const h=r.hazards[i];r.me.d=h.d-.32;r.me.x=hazardX(h,r.time);
   },index);
   await run(3);assert.ok(await page.evaluate(event=>r.me[event]>0,event));await shot(event);
 }
 await page.evaluate(()=>setPosition(269.9));
 await run(42);
 assert.ok(await page.evaluate(()=>r.me.air&&r.me.suspension.every(w=>w.droop>.16)));
 await shot('extension');
 await run(await page.evaluate(()=>Math.ceil((r.me.flight-r.me.airTime)*120)+6));
 assert.ok(await page.evaluate(()=>!r.me.air&&r.me.heave<-.09));
 await shot('compression');
 await run(20);assert.ok(await page.evaluate(()=>r.me.heave>0));await shot('rebound');
 assert.deepEqual(errors,[]);
 console.log('PASS jump, Space trick, landing boost, collection, X, shield, pulse, nitro, impact, sand, boulder, oil, suspension, shaders');
 }finally{await browser.close()}
})()
