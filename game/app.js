import {sound} from './sound.js';
import {touchControls} from './touch.js';
const $=id=>document.getElementById(id);
const on=(id,fn)=>$(id).onclick=()=>{ $(id).blur();fn();if(!['start','retry','restart','soundBtn'].includes(id))sound.cue('ui') };
let state='menu',simulation,draw,race,level=Number(localStorage.rallyDifficulty??1);
let connected=false,layout='keys',buttons=[],selected=-1,clock=performance.now(),accumulator=0;
const keys=new Set(),names=['Easy','Normal','Hard'];
const touch=touchControls({
  pause,
  use:()=>{if(state==='race')race.use()},
  spin:()=>{if(state==='race'&&race.me.air)race.spinQueued=true}
});
const dt=1/120;
const pad=n=>String(n).padStart(2,'0');
const suffix=n=>['','st','nd','rd','th'][n];
const format=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60))+'.'+pad(Math.floor(t*100)%100);

document.querySelector('.embers').innerHTML=Array.from({length:42},(_,i)=>{
  const x=i%2?55:99,y=i%2?70:86;
  return '<b style="left:'+(x+Math.random()*5)+'%;top:'+(y+Math.random()*9)+'%;animation-delay:-'+Math.random()*4+'s;animation-duration:'+(1.4+Math.random()*2.3)+'s"></b>';
}).join('');
function record(){
  const best=Number(localStorage.rallyBest2480);
  $('record').hidden=!best;
  if(best)$('record').textContent=format(best);
}
record();
function soundIcon(){$('soundBtn').firstElementChild.firstElementChild.setAttribute('href',sound.muted?'#mute':'#sound')}
on('soundBtn',()=>{
  sound.init();sound.muted=!sound.muted;localStorage.rallyMute=+sound.muted;
  sound.volume.gain.value=sound.muted?0:.82;soundIcon();
});
soundIcon();
function musicIcon(){
  $('musicBtn').classList.toggle('off',!sound.music);
  $('musicBtn').setAttribute('aria-pressed',sound.music);
}
on('musicBtn',()=>{sound.music=!sound.music;localStorage.rallyMusic=+sound.music;musicIcon()});
musicIcon();
$('full').hidden=!document.fullscreenEnabled;
on('full',()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen());
function hints(mode){
  layout=mode;
  const controller=mode==='pad';
  const labels=controller?['RT','LT','L Stick','A','X','Menu']:['W','S','A D','Space','X','Esc'];
  $('hints').innerHTML=labels.map((k,i)=>'<span>'+k.split(controller?'|':' ').map(v=>'<kbd>'+v+'</kbd>').join(' ')+['Gas','Brake','Steer','Drift','Item','Pause'][i]+'</span>').join('');
  $('layout').innerHTML=controller?'Keyboard controls':'<svg><use href="#pad"/></svg>Controller controls';
  $('layout').title=controller && !connected?'Press a button on a connected controller':'Show alternate controls';
}
on('layout',()=>hints(layout==='pad'?'keys':'pad'));hints('keys');
function difficulty(dir){
  level=(level+dir+3)%3;localStorage.rallyDifficulty=level;$('level').textContent=names[level];
}
on('prev',()=>difficulty(-1));on('next',()=>difficulty(1));difficulty(0);
const menus={menu:['start'],paused:['resume','restart','exit'],results:['retry','car','track'],garage:['lime','aqua','cherry','back']};
const liveries=['lime','aqua','cherry'];
function livery(paint){
  localStorage.rallyPaint=paint;
  liveries.forEach(id=>$(id).setAttribute('aria-pressed',id===paint));
}
liveries.forEach(id=>on(id,()=>livery(id)));
livery(liveries.includes(localStorage.rallyPaint)?localStorage.rallyPaint:'lime');
function screen(next){
  touch.clear();
  state=next;document.body.dataset.screen=next;selected=-1;
  document.querySelector('.chosen')?.classList.remove('chosen');
  if(next==='garage'){
    selected=liveries.indexOf(localStorage.rallyPaint);
    $(liveries[selected]).classList.add('chosen');
  }
  document.activeElement.blur();
  if(next!=='race')sound.update(null,{},null,next);
  if(next==='menu')keys.clear();
}
function change(dir){
  if(state==='menu'){sound.init();sound.cue('ui');difficulty(dir);return}
  const menu=menus[state];if(!menu)return;
  selected=((selected<0?0:selected)+dir+menu.length)%menu.length;
  menu.forEach((id,i)=>$(id).classList.toggle('chosen',selected===i));
}
function confirmChoice(){
  const menu=menus[state];if(menu)$(menu[Math.max(0,selected)]).click();
}
function pause(){
  if(state!=='race')return;
  keys.clear();race.spinQueued=false;screen('paused');
}
function resume(){sound.init();clock=performance.now();screen('race')}
function toggle(){
  if(state==='paused')resume();else if(state==='garage')screen('results');else pause();
}
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.code==='Tab')return;
  if(document.activeElement.tagName==='BUTTON'&&['Enter','Space'].includes(e.code))return;
  if(['KeyW','KeyA','KeyS','KeyD','KeyX','Space','Enter','ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.code))touch.enable(false);
  if(['Space','ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Enter'].includes(e.code))e.preventDefault();
  keys.add(e.code);if(e.repeat)return;
  if(e.code==='Space'&&state==='race'&&race.me.air)race.spinQueued=true;
  if(e.code==='Escape')toggle();
  else if(e.code==='KeyM')$('musicBtn').click();
  else if(e.code==='Enter'||e.code==='Space'&&state!=='race')confirmChoice();
  else if(['ArrowLeft','ArrowUp'].includes(e.code))change(-1);
  else if(['ArrowRight','ArrowDown'].includes(e.code))change(1);
  else if(e.code==='KeyX' && state==='race')race.use();
});
window.addEventListener('keyup',e=>keys.delete(e.code));
let padDevice;
function controls(){
  const gamepad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);
  if(!gamepad && connected){pause();hints('keys')}
  if(gamepad&&!connected)hints('pad');
  padDevice=gamepad;connected=!!gamepad;
  const value=i=>gamepad?.buttons[i]?.value||0;
  const x=gamepad?.axes[0]||0,y=gamepad?.axes[1]||0;
  const down=[value(0)>.5,value(9)>.5,value(2)>.5,value(1)>.5,
    x<-.57||y<-.57||value(14)>.5||value(12)>.5,
    x>.57||y>.57||value(15)>.5||value(13)>.5];
  const pressed=i=>down[i]&&!buttons[i];
  if(touch.enabled&&gamepad&&(down.some(Boolean)||Math.abs(x)>.2||value(7)>.1||value(6)>.1))touch.enable(false);
  if(pressed(1)||pressed(3)&&state!=='race')toggle();
  else if(pressed(0))confirmChoice();
  else if(pressed(2)&&state==='race')race.use();
  else if(pressed(4))change(-1);
  else if(pressed(5))change(1);
  buttons=down;
  const key=(a,b)=>+(keys.has(a)||keys.has(b));
  if(touch.enabled)return {throttle:1-touch.brake,brake:touch.brake,steer:touch.steer,drift:touch.drift};
  return {throttle:key('KeyW','ArrowUp')||value(7),brake:key('KeyS','ArrowDown')||value(6),
    steer:key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')||Math.sign(x)*Math.max(0,(Math.abs(x)-.13)/.87),
    drift:keys.has('Space')||down[0]};
}
let banner='',until=0;
function signal(event){
  sound.cue(event);
  if(['hit','boost','contact','block','pulse','nitro','stunt','land','rock','sand'].includes(event)){
    padDevice?.vibrationActuator?.playEffect?.('dual-rumble',{duration:event==='land'?90:160,strongMagnitude:event==='contact'?.29:.55,weakMagnitude:.35})?.catch(()=>{});
  }
  const msg={lap: race.laps.length===2?'Final lap!':'Lap 2',go:'Go!',shield:'Shield up!',pulse:'Pulse!',nitro:'Nitro!',stunt:'Spin boost!'};
  if(msg[event]){banner=msg[event];until=race.time+(event==='lap'?1.28:.75)}
}
const waitPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
async function launch(){
  const audio=sound.init();screen('loading');
  const progress=document.querySelector('progress');progress.value=12;
  try{
    if(!draw){
      await waitPaint();
      simulation=await import('./race.js');progress.value=38;
      const view=await import('./view.js');progress.value=65;
      await document.fonts.ready;await waitPaint();
      draw=await view.createView($('world'));
      await audio;
      prepareMap();
    }
    reset(false);progress.value=87;
    draw(race,false,0);progress.value=100;
    await waitPaint();
    if(document.hidden)screen('paused');else resume();
  }catch(e){
    console.error(e);$('loadInfo').textContent='Could not load the race. Check WebGL 2 and reload.';
  }
}
function reset(now=true){
  sound.song?.src.stop();sound.song=null;
  race=new simulation.Race(level,signal);accumulator=0;until=0;banner='';
  signal('tick');hud();
  if(now)resume();
}
on('start',launch);on('resume',resume);on('exit',()=>screen('menu'));on('restart',()=>reset());
on('track',()=>screen('menu'));on('retry',()=>reset());on('car',()=>screen('garage'));on('back',()=>screen('results'));
const map=$('map').getContext('2d');
function mapPoint(d,dirt=false){
  const p=simulation.frame(d,dirt).p;
  return [298+p.x*.51,212-p.z*.52];
}
let minimap;
function prepareMap(){
  minimap=document.createElement('canvas');minimap.width=440;minimap.height=310;
  const ctx=minimap.getContext('2d');
  ctx.lineJoin='round';ctx.beginPath();
  for(let i=0;i<simulation.length;i+=4)ctx.lineTo(...mapPoint(i));
  ctx.closePath();
  for(let [w,c] of [[34,'#170e29e6'],[16,'#fffaf5']]){ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()}
  for(const d of simulation.jumps){
    const [x,y]=mapPoint(d);
    ctx.beginPath();ctx.arc(x,y,9,0,2*Math.PI);
    ctx.fillStyle='#ffac26';ctx.fill();ctx.strokeStyle='#58203e';ctx.lineWidth=3;ctx.stroke();
  }
  ctx.beginPath();
  for(let i=80;i<240;i+=2)ctx.lineTo(...mapPoint(i,true));
  ctx.setLineDash([9,5]);ctx.lineWidth=11;ctx.strokeStyle='#ffad29';ctx.stroke();
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    ctx.fillStyle=(i+j)%2?'white':'black';ctx.fillRect(286+8*i,181+8*j,8,8);
  }
}
function drawMap(){
  map.clearRect(0,0,440,310);map.drawImage(minimap,0,0);

  for(const c of [...race.cars].reverse()){
    const point=mapPoint(c.d,c.dirt);
    if(c.i){
      // Fan out markers in close packs. Keep the player's arrow on the line.
      const {t}=simulation.frame(c.d,c.dirt);
      const lateral=[0,1,-1,0][c.i];
      const close=race.cars.some(a=>a!==c&&Math.abs(a.d-c.d)<38);
      if(close){point[0]-=t.z*lateral*24;point[1]-=t.x*lateral*24}
    }
    map.save();map.translate(...point);
    map.fillStyle=c.i?'#'+c.color.toString(16).padStart(6,'0'):'#00f5ff';
    map.beginPath();
    if(c.i)map.arc(0,0,18,0,Math.PI*2);
    else{
      const {t}=simulation.frame(c.d,c.dirt);
      map.rotate(Math.atan2(-t.z,t.x));map.moveTo(26,0);map.lineTo(-18,19);map.lineTo(-9,0);map.lineTo(-18,-19);map.closePath();
    }
    map.lineJoin='round';map.lineWidth=11;map.strokeStyle='#35112c';map.stroke();
    map.lineWidth=5;map.strokeStyle='white';map.stroke();map.fill();map.restore();
  }
}
$('cells').innerHTML='<span></span>'.repeat(6);
function hud(){
  const c=race.me,n=race.ranking.indexOf(c)+1;
  if($('rank').textContent!==pad(n)){
    document.querySelector('.rank').animate([{scale:'1.18'},{scale:'1'}],{duration:240});
    $('rank').textContent=pad(n);
  }
  $('timer').textContent=format(race.time-(race.split||0));
  $('meterTitle').textContent=c.boost?'Boost!':c.charge>=.48?'Release':c.charge>0?'Drift':'Boost';
  $('suffix').textContent=suffix(n);
  $('lap').textContent=pad(Math.min(3,race.laps.length+1));
  $('speed').textContent=Math.round(c.v*3.6);
  $('cells').classList.toggle('ready',!c.boost&&c.charge>=.48);
  const amount=c.boost?Math.min(1,c.boost/1.67):c.charge;
  [...$('cells').children].forEach((el,i)=>el.classList.toggle('lit',i<amount*6));
  const gadget=document.querySelector('.gadget');
  const item=c.shield?'shield':c.pulse?'pulse':c.item||'';
  gadget.classList.toggle('empty',!item);
  gadget.classList.toggle('active',!!(c.shield||c.pulse));
  if(gadget.dataset.item!==item){
    gadget.dataset.item=item;
    gadget.querySelector('use').setAttribute('href',item==='pulse'?'#pulseIcon':item==='nitro'?'#bolt':'#shieldIcon');
    if(item)gadget.animate([{scale:1.24},{scale:1}],{duration:240});
  }
  gadget.querySelector('small').textContent=c.shield?Math.ceil(c.shield)+' sec':item||'Item';
  const tip=$('actionHint'),d=simulation.wrap(c.d);
  const ahead=simulation.jumps.some(x=>x-d>0&&x-d<52);
  const spinKey=touch.enabled?'Spin':connected?'A':'Space';
  if(touch.enabled){
    const label=$('drift').querySelector('span'),text=c.air?'Spin':'Drift';
    if(label.textContent!==text)label.textContent=text;
  }
  const action=c.trick?'360°':c.air?(touch.enabled?'Tap Spin!':'Tap '+spinKey+' to spin'):
    ahead?'Jump • Tap '+spinKey+' in air':c.draft>.48?'Slipstream':'';
  tip.hidden=!action;tip.classList.toggle('air',c.air||c.draft>.48);
  if(tip.textContent!==action)tip.textContent=action;
  const message=$('message');
  message.classList.toggle('big',race.countdown>0||race.time<.75);
  const text=String(Math.ceil(race.countdown)||(race.time<until?banner:''));
  if(message.textContent!==text){
    message.textContent=text;
    if(text)message.animate([{scale:'1.32',opacity:.4},{scale:'.94',opacity:1},{scale:'1'}],{duration:220});
  }
  drawMap();
}
function results(){
  race.settle();
  const order=race.ranking, place=order.indexOf(race.me)+1;
  $('ranking').innerHTML=order.map((c,i)=>'<div class="'+(!c.i?'you':'')+'"><strong>'+(i+1)+suffix(i+1)+'</strong><b style="background:#'+c.color.toString(16)+'"></b>'+c.name+'<time>'+(c.finish?format(c.finish):'Racing')+'</time></div>').join('');
  $('place').textContent=place+suffix(place)+' Place';
  const best=Math.min(...race.laps);
  $('best').textContent=format(best);
  if(best<Number(localStorage.rallyBest2480||Infinity)){
    localStorage.rallyBest2480=best;record();
    document.querySelector('.best small').textContent='New Best Lap';
  }else document.querySelector('.best small').textContent='Best Lap';
  screen('results');
}
$('confetti').innerHTML=Array.from({length:48},(_,i)=>'<span style="left:'+Math.random()*96+'%;background:'+['gold','cyan','#fa525e','#fff'][i%4]+';animation-delay:-'+Math.random()*4+'s"></span>').join('');
function loop(now){
  const input=controls();
  const elapsed=Math.max(0,Math.min((now-clock)*.001,.15));clock=now;
  if(state==='race'){
    accumulator+=elapsed;
    while(accumulator>=dt && !race.me.finish){
      race.advance(dt,input);accumulator-=dt;
    }
    sound.update(race.me,input,race);hud();
    if(race.me.finish)results();
    draw(race,state==='results',elapsed);
  }else if(state==='results'||state==='garage'){
    draw(race,true,elapsed,state==='garage');
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
