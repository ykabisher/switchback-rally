import * as T from './vendor/three.js';
import {at,frame,drivers,clamp,kartScale} from './race.js';
import {makeKart} from './vehicles.js';
import {group,mesh,box,texture,PI,glow,bake} from './model.js';
import {align,buildCanyon} from './canyon.js';

import {effects} from './effects.js';
import {loadArt,finishPass} from './light.js';
export async function createView(canvas){
  const art=await loadArt();
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  const camera=new T.PerspectiveCamera(58,1,.12,1420), scene=new T.Scene();
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const update=buildCanyon(scene,art);
  const render=finishPass(renderer);
  const karts=drivers.map((d,i)=>makeKart(scene,{...d,i}));
  const fx=effects(scene,karts);
  const podium=align(group(scene),-10);
  const heights=[2.04,1.44,1.08,.79];
  const slots=[-1.82,-5.46,1.82,5.46];
  for(let i=0;i<4;i++){
    const h=heights[i],x=slots[i],clr=[0xffb600,0x98eaff,0xff874d,0xde88e8][i];
    box(podium,0x33243b,x,h/2,0,3.62,h,4.1,.123);
    box(podium,glow(clr),x,h-.089,0,3.608,.136,4.105,.058);
    box(podium,0x443449,x,h+.013,0,3.586,.101,4.051,.043);
    box(podium,0x221a33,x,.083,0,3.614,.212,4.173,.07);
    box(podium,glow(clr),x,.135,2.096,3.43,.038,.039);
    const map=texture(1024,512,(c,w,h)=>{
      c.fillStyle='#1a1129';c.beginPath();c.roundRect(0,0,w,h,42);c.fill();
      c.strokeStyle='#'+clr.toString(16);c.lineWidth=18;c.stroke();
      c.fillStyle='#fff6cb';c.textAlign='center';c.font='413px Racing';c.fillText(i+1,w/2,402);
      c.fillStyle=c.strokeStyle;
      for(const sign of [-1,1])for(let k=0;k<2;k++){
        c.save();c.translate(512+sign*(266+116*k),256);c.scale(sign,1);
        c.beginPath();c.moveTo(-34,-109);c.lineTo(39,-109);c.lineTo(-11,0);
        c.lineTo(39,109);c.lineTo(-34,109);c.lineTo(-93,0);c.fill();c.restore();
      }
    });
    for(const side of [-1,1]){
      box(podium,0x62435b,x+side*1.564,h*.5,2.046,.241,h-.23,.143,.053);
      box(podium,glow(clr),x+side*1.564,h*.5,2.117,.055,h-.334,.028);
    }
    const size=Math.min(1.34,h-.283);
    mesh(podium,new T.PlaneGeometry(size*2,size),new T.MeshBasicMaterial({map,transparent:true}),x,h*.5,2.067);
  }
  bake(podium);
  podium.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.castShadow=true});
  const panels=[];
  const base=new T.Color(drivers[0].trim);
  karts[0].root.traverse(obj=>{
    if(!obj.isMesh||!obj.geometry.attributes.color)return;
    const rgb=obj.geometry.attributes.color;
    const indices=[];
    for(let j=0;j<rgb.count;j++){
      if(Math.abs(rgb.getX(j)-base.r)+Math.abs(rgb.getY(j)-base.g)+Math.abs(rgb.getZ(j)-base.b)<.0001)indices.push(j);
    }
    if(indices.length)panels.push({rgb,indices});
  });
  let w=0,h=0,finish=false,zoom=0,sway=0,prev,paint,touch,showGarage;
  let lift=0,weight=0,followSpeed=0;
  const shake=matchMedia('(prefers-reduced-motion: reduce)').matches?0:1;
  return function draw(race,results,dt,garage=false){
    if(paint!==localStorage.rallyPaint){
      paint=localStorage.rallyPaint;
      const color=new T.Color({lime:0xcbfd00,aqua:0x00eaff,cherry:0xff214f}[paint]);
      for(const {rgb,indices} of panels){
        for(const j of indices)rgb.setXYZ(j,color.r,color.g,color.b);
        rgb.needsUpdate=true;
      }
    }
    const mobile=document.body.classList.contains('touch');
    if(innerWidth!==w||innerHeight!==h||finish!==results||touch!==mobile||garage!==showGarage){
      w=innerWidth;h=innerHeight;finish=results;
      touch=mobile;showGarage=garage;
      // Bound the offscreen framebuffers on high-density phones and tablets.
      const limit=touch?Math.sqrt(1280*960/(w*h)):2304/w;
      renderer.setPixelRatio(Math.min(2,devicePixelRatio,limit));
      renderer.setSize(w,h,false);
      camera.clearViewOffset();camera.aspect=w/h;camera.zoom=1;
      if(touch&&h>=w){
        // Leave the bottom of the portrait view for the controls.
        if(garage)camera.zoom=Math.min(.44,.89*w/h);
        else if(!finish)camera.zoom=clamp(w/h+.18,.62,.88);
        const shift=garage ? .29 : finish ? .35 : clamp(w/h*.18-.065,.02,.09);
        camera.setViewOffset(w,h,0,h*shift,w,h);
      }else if(finish){
        if(touch&&garage)camera.zoom=Math.min(1,.56*w/h);
        camera.setViewOffset(w,h,w*.166,0,w,h);
      }
    }
    if(prev!==race){lift=weight=followSpeed=zoom=sway=0;prev=race}
    podium.visible=finish&&!garage;
    if(finish)for(const kart of karts){
      kart.rig.scale.setScalar(1);kart.rig.rotation.set(0,0,0);kart.rig.position.y=0;
      kart.ground.position.y=kart.ground.rotation.x=0;kart.ground.scale.setScalar(1);
      kart.rubber.userData.speed.value=0;
      kart.column.position.y=1.421;kart.column.rotation.z=0;kart.body.position.y=0;kart.body.rotation.set(0,0,0);
      for(const shock of kart.shocks){shock.position.y=.73;shock.scale.y=1}
      for(const wheel of kart.wheels){wheel.rotation.set(0,0,0);wheel.position.set(Math.sign(wheel.position.x)*1.245,.534,wheel.position.z);wheel.scale.setScalar(1)}
    }
    const p=race.me,time=finish?performance.now()*.001:race.time;
    if(garage){
      karts.forEach((kart,i)=>kart.root.visible=!i);
      const {root,driver,head,arms}=karts[0];
      align(root,-10,0,.03);root.rotateY(PI+.42+1.14*Math.sin(time*.67));
      head.rotation.set(0,-Math.sin(time*.67)*.12,0);driver.rotation.set(0,0,0);driver.position.set(0,1.03,-.1);
      arms[0].rotation.set(0,0,0);arms[1].rotation.set(0,0,0);
      camera.position.copy(at(-15.7,0,2.63));
      camera.lookAt(at(-10,0,1.27));camera.fov=42;
    }else if(finish){
      const ranking=race.ranking;
      const distance=16.45*Math.max(1,1.78/camera.aspect);
      camera.position.copy(at(-10-distance,0,4.36));
      camera.lookAt(at(-10,0,2.96));
      camera.fov=47;
      for(const [i,c] of ranking.entries()){
        const {root,driver,head,bubble,arms}=karts[c.i];
        root.visible=true;
        align(root,-10,slots[i],heights[i]+.07);root.rotateY(PI-.21);
        driver.position.x=0;driver.rotation.x=0;
        driver.rotation.z=Math.sin(time*4+c.i)*.05;driver.position.y=1.03+(i===0?.08:0);
        bubble.visible=false;
        head.rotation.set(i>1?-.14:0,.13+Math.sin(time*2)*.16,0);
        for(let j=0;j<2;j++){
          const sign=j?1:-1,celebrate=i===0||i===1&&j;
          if(celebrate)arms[j].rotation.set(1.38,-sign*(.756+.23*Math.sin(5*time+j)),0,'YXZ');
          else arms[j].rotation.set(0,0,0);
        }
      }
    }else{
      for(const c of race.cars){
        const {root,driver,head,bubble,arms,body,rig,ground,rubber,column}=karts[c.i];
        root.visible=!c.finish;
        rubber.userData.speed.value=c.v;
        rig.position.y=c.height;rig.scale.setScalar(kartScale);
        const pitch=c.air?clamp(c.vy*.019,-.174,.228)*clamp(c.height/.64,0,1):Math.atan(c.ramp);
        rig.rotation.set(pitch,c.spin,c.air?Math.sin(c.spin*.5)*.225:0,'XYZ');
        ground.position.y=c.air?0:c.height;
        ground.rotation.x=c.air?0:pitch;
        ground.scale.setScalar(kartScale/(1+.067*c.height));
        const steering=-c.steer*.32+c.slide*.55;
        for(const [j,wheel] of karts[c.i].wheels.entries()){
          const {side,axle,travel,droop}=c.suspension[j];
          const shock=karts[c.i].shocks[j];
          const front=axle>0;
          // The contact patch stays planted. The body rides down over the
          // wheel and the rubber flattens only under positive spring load.
          const compression=c.air?0:Math.max(0,travel);
          const squash=compression*.43;
          const camber=side*(.015+.54*travel-.39*droop);
          const inside=side*steering<0;
          const toe=front?steering*(inside?1.06:.94):0;
          wheel.position.x=side*(1.245+.23*travel-.18*droop);
          wheel.position.y=.534*(1-squash)-droop+.035*Math.abs(camber);
          wheel.scale.set(1+squash*.72,1-squash,1-squash);
          wheel.rotation.set(-c.wheel+(front?.79:0),toe,camber,'YZX');
          shock.position.y=.73-.5*(travel+droop);
          shock.scale.y=1+(droop-travel)*1.23;
        }
        align(root,c.d,c.x,.03,c.dirt);
        root.rotateY(-c.steer*.105-c.slide*.43-c.side*.009+c.bump+c.slip*.43*Math.sin(time*12));
        const speed=Math.min(1,c.v/26);
        const turn=(c.steer-.46*c.slide)*speed;
        column.rotation.z=-turn*.38;
        column.position.y=1.421+c.heave;
        driver.rotation.z=(c.steer*(.084+c.i*.007)+c.slide*.067)*speed;
        body.rotation.set(c.pitch,0,c.roll+c.bump*.17);
        body.position.y=c.heave;
        driver.rotation.x=(c.boost?.095:0)-.12*c.hit-.059*c.load;
        driver.position.x=-.034*c.steer;
        driver.position.y=1.03+1.05*c.heave+.009*c.spring;
        head.rotation.set(c.pitch*.46+.013*c.spring,c.look-c.steer*.31+c.slide*.21,c.slide*.046);
        for(const [j,arm] of arms.entries()){
          const s=j?1:-1;
          arm.rotation.set(-s*(turn*.245+driver.rotation.z*.75)-driver.rotation.x,
            driver.position.x*1.51-driver.rotation.z*.63+s*turn*turn*.05,0,'YXZ');
        }
        bubble.visible=c.shield>0;
        if(c.shield){
          const u=bubble.material.uniforms;
          u.time.value=time;u.impact.value=c.flash*1.8;
          u.fade.value=Math.min(1,c.shield*3)*(c.shield<1?.74+.25*Math.sin(time*27):1);
          const pulse=1+.035*c.flash+.014*Math.sin(time*7);
          bubble.scale.set(2.38*pulse,2.21*pulse,2.71*pulse);
        }
      }
      const {p:center,r,t}=frame(p.d,p.dirt);
      sway+=((p.steer*.18+p.slide*.71)*Math.min(1,p.v/20)-sway)*(1-Math.exp(-5*dt));
      center.addScaledVector(r,p.x*.84-sway*.57);
      zoom+=((p.boost?1:0)-zoom)*(1-Math.exp(-6*dt));
      const damp=rate=>1-Math.exp(-rate*dt);
      lift+=(p.height-lift)*damp(10);
      weight+=(p.load-weight)*damp(6);
      followSpeed+=(p.v-followSpeed)*damp(5);
      const travel=shake*(weight*.39+followSpeed*.009+zoom*.32);
      camera.position.copy(center).addScaledVector(t,-8.37-travel-.12*lift);
      const impact=shake*Math.max(0,p.hit-.29);
      const grit=shake*(p.dirt?.048:zoom*.013);
      camera.position.y+=4.89+lift*.69+shake*(.12*zoom-.134*weight+p.heave*.61+
        Math.sin(time*54)*(grit+impact*.58));
      camera.position.addScaledVector(r,Math.sin(time*37)*impact);
      const look=at(p.d+10,p.x*.62,0,p.dirt);
      look.y=center.y+t.y*10+.66+lift*.22+shake*(.167*weight+.27*p.heave);
      camera.lookAt(look);camera.rotateZ(shake*(.054*sway+.094*p.bump));
      camera.fov=59+followSpeed*.086+shake*(weight*1.31+zoom*4.4+p.draft*1.26);
      // Sweep from a low starting-grid view to chase height by the green light.
      if(race.countdown>0){
        const u=(race.countdown/3)**2;
        camera.position.y-=u*.65;
        camera.position.addScaledVector(r,u*2.2).addScaledVector(t,u*.45);
        camera.lookAt(look.clone().lerp(center.clone().add(new T.Vector3(0,1.52,0)),u*.4));
      }
    }
    fx(race,finish,dt,zoom);
    camera.updateProjectionMatrix();
    update(camera,time,race.countdown,race);
    render(scene,camera,finish?0:zoom,finish?0:Math.max(0,(p.hit-.25)*3),finish?0:p.v/48,time);
  };
}
