const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1024,height:576}});
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1200))});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8175/');
  await page.evaluate(async()=>{
    await document.fonts.ready;
    const {createView}=await import('./view.js');
    const {Race}=await import('./race.js');
    const canvas=document.getElementById('world');
    document.body.dataset.screen='race';
    document.getElementById('hud').remove();
    const draw=await createView(canvas);
    const r=new Race(1,()=>{},123);r.countdown=0;
    window.frameAt=(d,t)=>{
      r.time=t;
      for(const c of r.cars)Object.assign(c,{d:d+c.i*7,x:[-.72,3.9,-3.5,.55][c.i],v:41,wheel:t,air:d===644,height:d===644?3.5:0});
      draw(r,false,.15);draw(r,false,.15);
    };
  });
  for(const d of [22,380,1450,1500,1545,1610,1730,1871,1901,1930,2031,2068,2220]){
    await page.evaluate(d=>window.frameAt(d,d/41),d);
    await page.screenshot({path:'tests/vista'+d+'.jpg',quality:92});
    assert.deepEqual(errors,[]);
  }
  console.log('PASS 13 canyon views');
 }finally{await browser.close()}
})()
