// Run against python serve.py with Playwright and Chrome.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 const page=await browser.newPage({viewport:{width:1024,height:576}});
 const errors=[];
 page.on('pageerror',err=>{console.error(err);errors.push(err.message)});
 page.on('requestfailed',req=>{console.log(req.url(),req.failure());errors.push(req.url())});
 page.on('console',msg=>console.log(msg.text().slice(0,220)));
 await page.addInitScript(()=>{
   const pad={buttons:Array.from({length:16},()=>({value:0})),axes:[0,0]};
   window.pad=pad;navigator.getGamepads=()=>window.padActive?[pad]:[];
   const frame=requestAnimationFrame.bind(window);
   let t=0;
   window.requestAnimationFrame=cb=>frame(now=>cb(t=Math.max(now,t+145)));
 });
 const shot=async name=>page.screenshot({path:'tests/'+name+'.jpg',quality:92});
 const screen=async name=>page.waitForSelector('body[data-screen="'+name+'"]',{state:'attached',timeout:150000});
 const pad=async (i,value)=>page.evaluate(([i,v])=>{window.padActive=true;window.pad.buttons[i].value=v},[i,value]);
 await page.goto('http://127.0.0.1:8175/');
 await page.evaluate(()=>document.fonts.ready);
 await shot('menu');
 await page.keyboard.press('Enter');
 await screen('race');
 await shot('start');await page.keyboard.down('w');
 await page.waitForFunction(()=>Number(document.getElementById('speed').textContent)>75);
 await page.keyboard.down('d');await page.keyboard.down('Space');
 await page.waitForSelector('#cells.ready',{timeout:6000});
 await page.keyboard.up('Space');await page.keyboard.up('d');
 await page.waitForFunction(()=>Number(document.getElementById('speed').textContent)>145);
 console.log('Drift release boosted');
 await shot('boost');
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await screen('paused');
 const speed=await page.innerText('#speed');await page.waitForTimeout(400);
 assert.equal(await page.innerText('#speed'),speed);
 await page.keyboard.up('w');await pad(9,1);await screen('race');await pad(9,0);await pad(7,1);
 await page.waitForFunction(()=>document.getElementById('lap').innerText==='02',null,{timeout:150000});
 console.log('Lap 2');await shot('lap2');
 await page.waitForFunction(()=>document.getElementById('lap').innerText==='03',null,{timeout:150000});
 console.log('Lap 3');
 await screen('results');await page.waitForTimeout(600);await shot('results');console.log(await page.innerText('#results'));
 assert.match(await page.innerText('#best'),/\d\d:\d\d\.\d\d/);
 await page.click('#car');await screen('garage');await page.click('#aqua');
 await page.waitForTimeout(300);await shot('garage');await page.click('#back');await screen('results');
 await pad(7,0);await pad(0,1);await screen('race');await pad(0,0);
 assert.equal(await page.innerText('#lap'),'01');assert.equal(await page.innerText('#speed'),'0');
 await page.keyboard.down('ArrowUp');await page.waitForFunction(()=>Number(document.getElementById('speed').textContent)>40);
 await page.keyboard.press('Escape');await screen('paused');
 await page.click('#exit');await screen('menu');
 assert.deepEqual(errors,[]);console.log('PASS race, drift, pause, controller, finish, retry, return to menu');
 }finally{await browser.close()}
})()
