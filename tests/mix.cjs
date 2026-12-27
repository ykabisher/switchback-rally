const {chromium}=require('playwright');
const {writeFileSync}=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
   const page=await browser.newPage({viewport:{width:1120,height:630}});
   page.on('pageerror',err=>console.error(err));
   await page.goto('http://127.0.0.1:8175/');
   await page.click('#start');await page.waitForSelector('#hud');
   console.log(await page.evaluate(async()=>{
     const {sound}=await import('./sound.js');
     if(!sound.ready)throw Error('Could not decode the race sounds');
     const c=sound.ctx;
     const meter=c.createScriptProcessor(2048,1,1);window.samples=[];
     meter.onaudioprocess=e=>{
       const a=e.inputBuffer.getChannelData(0);
       for(let i=0;i<a.length;i+=2)window.samples.push((a[i]+a[i+1])/2);
     };
     sound.volume.connect(meter);meter.connect(c.destination);
     return [c.state,c.sampleRate,...Object.values(sound.samples).map(b=>b.duration)];
   }));
   await page.keyboard.down('w');await page.waitForFunction(()=>Number(document.getElementById('speed').textContent)>80);
   await page.keyboard.down('Space');await page.keyboard.down('d');await page.waitForTimeout(830);
   await page.keyboard.up('d');await page.keyboard.up('Space');
   await page.waitForTimeout(1500);
   await page.keyboard.up('w');
   await page.keyboard.press('Escape');
   const wet=await page.evaluate(async()=>{
     const {sound}=await import('./sound.js');
     const {Race,tunnel}=await import('./race.js');
     const r=new Race(1,()=>{},84);r.countdown=0;
     Object.assign(r.me,{d:tunnel[0]+50,v:41,slide:.72,slip:.56});
     sound.update(r.me,{throttle:1,brake:0},r);
     await new Promise(resolve=>setTimeout(resolve,550));
     const level=sound.reflections.gain.value;
     sound.update(null);return level;
   });
   console.log('Tunnel send',wet);assert.ok(wet>.96);
   const {s,hz}=await page.evaluate(async()=>({s:window.samples,hz:(await import('./sound.js')).sound.ctx.sampleRate/2}));
   const buf=Buffer.alloc(44+s.length*2);buf.write('RIFF');buf.writeUInt32LE(buf.length-8,4);buf.write('WAVEfmt ',8);buf.writeUInt32LE(16,16);
   buf.writeUInt16LE(1,20);buf.writeUInt16LE(1,22);buf.writeUInt32LE(hz,24);buf.writeUInt32LE(2*hz,28);buf.writeUInt16LE(2,32);
   buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(s.length*2,40);
   let peak=0;
   s.forEach((v,i)=>{peak=Math.max(Math.abs(v),peak);buf.writeInt16LE(Math.min(32767,Math.max(-32768,Math.round(v*32767))),44+i*2)});
   writeFileSync('tests/mix.wav',buf);console.log('Pre-compression peak',peak);assert.ok(peak>.1&&peak<1);
 }finally{await browser.close()}
})()
