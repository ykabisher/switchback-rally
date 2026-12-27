const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--no-first-run','--disable-background-timer-throttling']});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 page.on('pageerror',err=>console.error(err));
 page.on('console',msg=>console.log(msg.text().slice(0,360)));
 const shot=async name=>page.screenshot({path:'tests/'+name+'.jpg',quality:91});
 await page.goto('http://127.0.0.1:8175/');
 await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(300);
 await shot('menu');
 await page.click('#start');
 await page.waitForSelector('#hud',{timeout:18000});
 await shot('start');
 await page.keyboard.down('w');
 await page.waitForFunction(()=>Number(document.getElementById('speed').textContent)>100,null,{timeout:30000});
 await shot('race');
 await page.keyboard.press('Escape');
 await shot('pause');
 }finally{await browser.close()}
})()
