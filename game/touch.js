// Use the primary pointer at startup. A real touch also enables the controls
// on hybrid devices that report a mouse or trackpad as their primary input.
export function touchControls({pause,use,spin}){
  const panel=document.getElementById('touchControls');
  const left=document.getElementById('left'),right=document.getElementById('right');
  const brake=document.getElementById('brake'),drift=document.getElementById('drift');
  const held=new Map();
  const touch={
    enabled:false,steer:0,brake:0,drift:false,
    clear(){
      held.clear();
      update();
    },
    enable(enabled){
      if(enabled===touch.enabled)return;
      touch.clear();
      touch.enabled=enabled;
      document.body.classList.toggle('touch',enabled);
    }
  };
  touch.enable(matchMedia('(pointer: coarse)').matches ||
    (navigator.maxTouchPoints>0 && matchMedia('(hover: none)').matches));
  window.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch')touch.enable(true);
  },true);

  function update(){
    const buttons=new Set(held.values());
    for(const button of [left,right,brake,drift])button.classList.toggle('held',buttons.has(button));
    touch.steer=Number(buttons.has(right))-Number(buttons.has(left));
    touch.brake=Number(buttons.has(brake));
    touch.drift=buttons.has(drift);
  }
  panel.addEventListener('pointerdown',e=>{
    const button=e.target.closest('button');
    if(!button||button.id==='pauseRace'||e.button!==0)return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    held.set(e.pointerId,button);
    if(button===drift)spin();
    update();
  });
  // Slide between directions without lifting the steering thumb. Keep the
  // other thumb captured even if it wanders off the drift or brake button.
  panel.addEventListener('pointermove',e=>{
    const button=held.get(e.pointerId);
    if(button!==left&&button!==right)return;
    const bounds=left.parentElement.getBoundingClientRect();
    const next=e.clientX<bounds.left+bounds.width/2?left:right;
    if(button!==next){held.set(e.pointerId,next);update()}
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    panel.addEventListener(type,e=>{if(held.delete(e.pointerId))update()});
  }
  // Secondary fingers may never dispatch a click. Act on contact and
  // still allow keyboard and assistive-technology activation.
  for(const [id,action] of [['pauseRace',pause],['useItem',use]]){
    const button=document.getElementById(id);
    button.onpointerdown=e=>{if(e.button===0){e.preventDefault();action()}};
    button.onclick=e=>{if(e.detail===0)action()};
  }
  return touch;
}
