const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:810}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,950))});
    await page.goto('http://127.0.0.1:8175/');
    await page.evaluate(async()=>{
      await document.fonts.ready;
      const {createView}=await import('./view.js');
      const {Race}=await import('./race.js');
      document.body.innerHTML='<canvas style="position:fixed;inset:0;width:100%;height:100%;z-index:99999"></canvas>';
      const draw=await createView(document.querySelector('canvas'));
      const r=new Race(1,()=>{});
      const now=performance.now.bind(performance);
      window.display=(t,mode)=>{
        performance.now=()=>t*1000;
        r.countdown=mode==='grid'?2:0;
        r.me.look=mode==='look'?2.6:0;
        r.time=t;
        draw(r,mode==='podium'||mode==='garage',.016,mode==='garage');
        performance.now=now;
      };
    });
    for(const [label,t,mode] of [['nose',-.18,'garage'],['flank',2,'garage'],['podium',3,'podium'],['pack',5,'grid'],['glance',4,'look']]){
      await page.evaluate(([t,mode])=>window.display(t,mode),[t,mode]);
      await page.screenshot({path:'tests/'+label+'.jpg',quality:95});
    }
    assert.deepEqual(errors,[]);console.log('PASS studio');
  }finally{await browser.close()}
})()
