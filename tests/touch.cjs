// Run against python serve.py with Playwright and Chrome.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:8175/');
    await page.evaluate(()=>document.fonts.ready);
    assert.ok(await page.isVisible('#touchHints'));
    assert.ok(!await page.isVisible('#layout'));
    await page.tap('#prev');
    assert.equal(await page.innerText('#level'),'EASY');
    // Let the real input loop run while advancing physics deterministically.
    await page.evaluate(async()=>{
      const {Race}=await import('./race.js');
      const advance=Race.prototype.advance;
      Race.prototype.advance=function(dt,input){
        if(!input)return advance.call(this,dt,input);
        window.race=this;window.input=input;
        while(window.steps>0){advance.call(this,dt,input);window.steps--}
      };
    });
    await page.tap('#start');
    await page.waitForFunction(()=>window.race!==undefined,null,{timeout:120000});
    const sizes=[[320,568],[390,844],[768,1024],[1024,768],[480,400],[568,320],[667,270],[844,390]];
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      const clear=await page.evaluate(()=>{
        const rects=['#left','#right','#brake','#drift','#useItem','#pauseRace','.stats','.map'].map(
          s=>document.querySelector(s).getBoundingClientRect());
        return rects.every((a,i)=>a.left>=0&&a.top>=0&&a.right<=innerWidth&&a.bottom<=innerHeight&&
          rects.slice(i+1).every(b=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top));
      });
      assert.ok(clear,'touch controls are in bounds and separate at '+width+'x'+height);
    }
    const run=async steps=>{
      await page.evaluate(n=>window.steps=n,steps);
      await page.waitForFunction(()=>window.steps===0);
    };
    const client=await page.context().newCDPSession(page);
    const point=async(selector,id)=>{
      const {x,y,width,height}=await page.locator(selector).boundingBox();
      return {x:x+width/2,y:y+height/2,id};
    };
    const send=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
    const left=await point('#left',1),right=await point('#right',1),drift=await point('#drift',2);
    await run(525);
    assert.ok(await page.evaluate(()=>race.me.v>20));
    await send('touchStart',left);
    await run(4);
    assert.equal(await page.evaluate(()=>input.steer),-1);
    await send('touchMove',right);
    await send('touchStart',right,drift);
    await run(105);
    assert.ok(await page.evaluate(()=>input.steer===1&&input.drift&&race.me.charge>=.48));
    await send('touchEnd');
    await run(2);
    assert.ok(await page.evaluate(()=>!input.drift&&!input.steer&&race.me.boost>0));
    await send('touchStart',await point('#brake',1));
    await run(50);
    assert.ok(await page.evaluate(()=>input.brake===1&&!input.throttle&&race.me.v<35));
    await send('touchCancel');
    await run(1);
    assert.ok(await page.evaluate(()=>!input.brake&&input.throttle===1));

    await page.evaluate(()=>{race.me.item='shield'});
    await run(1);
    await send('touchStart',left);
    await send('touchStart',left,await point('#useItem',2));
    await run(2);
    assert.ok(await page.evaluate(()=>race.me.shield>0&&input.steer===-1));
    await send('touchEnd');
    await send('touchStart',right,drift);
    await send('touchStart',right,drift,await point('#pauseRace',3));
    await send('touchEnd');
    await page.waitForSelector('#resume');
    await page.tap('#resume');
    await run(1);
    assert.ok(await page.evaluate(()=>!input.steer&&!input.drift));
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>{
      Object.assign(race.me,{d:269.9,x:0,v:41,boost:0,side:0});
    });
    await run(35);
    assert.equal(await page.innerText('#drift'),'SPIN');
    await page.tap('#drift');
    await run(3);
    assert.ok(await page.evaluate(()=>race.me.trick));
    await page.keyboard.down('w');
    await run(2);
    assert.ok(!await page.isVisible('#left'));
    await page.keyboard.up('w');
    await page.touchscreen.tap(190,300);
    await page.waitForSelector('#left');
    await page.evaluate(()=>{
      const pad={buttons:Array.from({length:16},()=>({value:0})),axes:[0,0]};
      navigator.getGamepads=()=>[pad];
      pad.buttons[0].value=1;
      window.pad=pad;
    });
    await run(2);
    assert.ok(await page.evaluate(()=>input.drift&&!input.throttle));
    await page.evaluate(()=>window.pad.buttons[0].value=0);
    await page.touchscreen.tap(190,300);
    await page.waitForSelector('#left');
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    await page.tap('#restart');
    await run(1);
    assert.ok(await page.evaluate(()=>race.countdown>0&&!input.drift&&!input.steer));
    console.log('PASS touch detection, auto gas, steering, drift boost, brake, cancel, item, pause, spin, keyboard and gamepad handoff, restart');

    await run(26000);
    await page.waitForSelector('#results');
    await page.waitForTimeout(500);
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      const board=await page.locator('.board').boundingBox();
      const actions=await page.locator('.actions').boundingBox();
      assert.ok(board.y+board.height<actions.y,'results overlap at '+width+'x'+height);
      assert.ok(actions.y+actions.height<=height);
    }
    await page.tap('#car');await page.tap('#aqua');await page.tap('#back');
    await page.tap('#track');await page.waitForSelector('#start');
    assert.deepEqual(errors,[]);
    console.log('PASS touch race finish, phone and tablet results, garage, return to menu');
  }finally{await browser.close()}
})();
