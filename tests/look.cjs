const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 const page=await browser.newPage({viewport:{width:1152,height:648}});
 const errors=[];
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,580));if(errors.length<2)console.log(msg.text().slice(0,850))});
 page.on('pageerror',err=>{errors.push(err.message);console.error(err)});
 await page.goto('http://127.0.0.1:8175/');
 await page.evaluate(async ()=>{
   const mod=await import('./race.js');
   const orig=mod.Race.prototype.advance;
   mod.Race.prototype.advance=function(dt,input){
     window.race=this;
     orig.call(this,dt,input);
   };
 });
 await page.click('#start');
 await page.waitForSelector('#hud');
 await page.keyboard.down('w');
 const shots=['grid','bend','slide','jet','cut','high','switch','return'];
 for(const label of shots){
   await page.evaluate(label=>{
     const r=window.race,p=r.me;
     const d={grid:-16,bend:148,slide:174,jet:193,cut:153,high:470,switch:620,return:900}[label];
     Object.assign(p,{d,x:0,v:35,charge:0,steer:0,slide:0,boost:0,dirt:label==='cut'});
     r.countdown=label==='grid'?1:0;
     r.time=12;
     if(label==='slide') Object.assign(p,{slide:.81,steer:.85,charge:.93});
     if(label==='jet') p.boost=1.56;
     for(const a of r.cars.slice(1))Object.assign(a,{d:d+6+a.i*5,x:a.i*3.7-7,dirt:false,v:35});
   },label);
   if(label==='slide'){await page.keyboard.down('d');await page.keyboard.down('Space')}
   await page.waitForTimeout(185);
   await page.screenshot({path:'tests/'+label+'.jpg',quality:92});
   if(label==='slide'){await page.keyboard.up('Space');await page.keyboard.up('d')}
 }
 assert.deepEqual(errors.slice(0,1),[]);
 }finally{await browser.close()}
})()
