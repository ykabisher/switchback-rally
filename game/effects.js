import * as T from './vendor/three.js';
import {texture,mesh,PI,glow} from './model.js';
import {at,clamp,kartScale} from './race.js';

function gradient(stops){
  return texture(96,96,c=>{
    const g=c.createRadialGradient(48,48,0,48,48,48);
    stops.forEach(([t,color])=>g.addColorStop(t,color));
    c.fillStyle=g;c.fillRect(0,0,96,96);
  });
}
const flare=gradient([[0,'#ffffffff'],[.13,'#ffffffc7'],[.4,'#ffffff43'],[1,'#ffffff00']]);
const smoke=texture(256,256,c=>{
  for(let j=0;j<32;j++){
    const a=j*2.4,r=45*Math.sqrt(j/32);
    const x=128+Math.cos(a)*r,y=128+Math.sin(a)*r;
    const g=c.createRadialGradient(x,y,0,x,y,39+22*Math.sin(j*1.84));
    g.addColorStop(0,'#fffaff64');g.addColorStop(.55,'#eff5ff31');g.addColorStop(1,'#c5c1ff00');
    c.fillStyle=g;c.fillRect(0,0,256,256);
  }
  // Keep the sunlit lip visible above the cooler, shaded contact patch.
  c.globalCompositeOperation='source-atop';
  const shade=c.createLinearGradient(0,20,0,228);
  shade.addColorStop(0,'#fff3d9');shade.addColorStop(.53,'#eff4ff');shade.addColorStop(1,'#8d81b6');
  c.fillStyle=shade;c.fillRect(0,0,256,256);
});
function sprite(parent,map,color,x,y,z,size,add=true){
  const o=new T.Sprite(new T.SpriteMaterial({map,color,transparent:true,depthWrite:false,
    blending:add?T.AdditiveBlending:T.NormalBlending}));
  if(!add){
    // Dust covers emissive layers without generating bloom itself.
    const m=o.material;
    m.blending=T.CustomBlending;m.blendSrc=T.SrcAlphaFactor;m.blendDst=T.OneMinusSrcAlphaFactor;
    m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneMinusSrcAlphaFactor;
  }
  o.position.set(x,y,z);o.scale.setScalar(size);parent.add(o);return o;
}
function jet(root,s){
  const nozzle=new T.Group();root.add(nozzle);nozzle.position.set(s*.49,.43,1.93);
  const corona=sprite(nozzle,flare,0x00eaff,0,0,.2,1.21);
  const flame=mesh(nozzle,new T.ConeGeometry(.165,1,12,1,true),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:`varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;void main(){
      float t=coord.y;
      vec3 c=mix(vec3(.72,1.,1.),vec3(.0,.52,1.),smoothstep(0.,.74,t));
      gl_FragColor=vec4(c,1.-smoothstep(.29,1.,t));
    }`
  }));
  flame.rotation.x=PI/2;
  const glowMat=new T.MeshBasicMaterial({map:flare,color:0x00bbff,blending:T.AdditiveBlending,transparent:true,depthWrite:false});
  const reflection=mesh(nozzle,new T.PlaneGeometry(1.88,4),glowMat,0,-.34,.94);
  reflection.rotation.x=-PI/2;
  return (power,t,air)=>{
    reflection.visible=!air;
    const len=power*(2.35+Math.sin(t*44+s)*.38+Math.cos(t*93)*.14);
    flame.visible=power>.02;
    flame.scale.set(.6+power*.6,len,.6+power*.6);flame.position.z=len/2;
    corona.material.opacity=.26+power*.72;reflection.material.opacity=power*.86;
  };
}

// Trail segments store their actual contact points, so the marks stay on
// the pavement when the driver countersteers or the camera banks.
function skidMarks(scene){
  const count=840;
  const pos=new T.BufferAttribute(new Float32Array(count*18),3).setUsage(T.DynamicDrawUsage);
  const geo=new T.BufferGeometry();geo.setAttribute('position',pos);
  const o=mesh(scene,geo,new T.MeshBasicMaterial({color:0x1c1125,transparent:true,opacity:.46,side:T.DoubleSide,depthWrite:false}));
  o.frustumCulled=false;
  let cursor=0;
  const last=[];
  return (c,clear)=>{
    if(clear){last.length=cursor=0;pos.array.fill(0);pos.needsUpdate=true;return}
    for(let j=0;j<2;j++){
      const index=c.i*2+j;
      if(c.sand||c.dirt||c.height>.01||c.v<7||Math.abs(c.slide)<.24&&!c.braking&&!c.hit&&!c.slip){last[index]=null;continue}
      const x=c.x+((j?1.2:-1.2)-c.slide*.5)*kartScale;
      const rear=c.d-1.05*kartScale,half=.255*kartScale;
      const a=at(rear,x-half,.046),b=at(rear,x+half,.046);
      const prev=last[index];
      if(prev){
        if(a.distanceToSquared(prev.a)<.12)continue;
        if(a.distanceToSquared(prev.a)<56){
          let k=cursor++%count*6;
          for(const v of [a,b,prev.a,prev.a,b,prev.b])pos.setXYZ(k++,v.x,v.y,v.z);
          pos.needsUpdate=true;
        }
      }
      last[index]={a,b};
    }
  };
}
export function effects(scene,karts){
  const marks=skidMarks(scene),kart=karts[0];
  const brakes=karts.map(k=>[-1,1].map(s=>sprite(k.rig,flare,0xff1a24,s*.644,.714,1.886,1.39)));
  const orientations=new Map(karts.map(k=>[k.rig,new T.Quaternion()]));
  const jets=karts.map(k=>[-1,1].map(s=>jet(k.rig,s)));
  const hot=[-1,1].map(s=>sprite(kart.rig,flare,0xffae21,s*1.38,.17,1.29,1.54));
  const charge=sprite(kart.rig,flare,0x05eaff,0,.65,1.855,1.35);
  const pool=Array.from({length:184},()=>({o:sprite(scene,smoke,0xffffff,0,0,0,.3,false),life:0,v:new T.Vector3()}));
  const sparks=new T.InstancedMesh(new T.SphereGeometry(1,5,4),new T.MeshBasicMaterial({blending:T.AdditiveBlending,transparent:true,depthWrite:false}),256);
  sparks.frustumCulled=false;sparks.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(sparks);
  const particles=Array.from({length:256},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0,color:new T.Color()}));
  const obj=new T.Object3D(),forward=new T.Vector3(0,0,1),velocity=new T.Vector3(),tint=new T.Color();
  const chips=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshLambertMaterial({flatShading:true}),210);
  chips.frustumCulled=false;chips.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(chips);
  const gravel=Array.from({length:210},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0}));
  let chip=0,head=0,tail=0,previous=null;
  function emit(root,x,y,z,col,force=1){
    const a=particles[head++%particles.length];
    a.p.set(x,y,z).applyMatrix4(root.matrixWorld);
    a.v.set(Math.sign(x)*Math.random()*7,(Math.random()-.14)*5,Math.random()*8+3).multiplyScalar(force).applyQuaternion(orientations.get(root));
    a.life=a.total=.1+Math.random()*.23;
    a.color.set(col);a.flare=1;return a;
  }
  // Pooled shock fronts are left at the contact point in world space.
  const waves=Array.from({length:12},()=>{
    const g=new T.RingGeometry(.935,1,64);
    const m=new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
    const ring=mesh(scene,g,m),flash=sprite(scene,flare,0xffffff,0,0,0,2.8);
    return {ring,flash,life:0};
  });
  let wave=0;
  function ripple(root,x,y,z,color,radius,duration,delay=0){
    const w=waves[wave++%waves.length];
    w.life=duration+delay;w.total=duration;w.radius=radius;
    w.ring.position.set(x,y,z).applyMatrix4(root.matrixWorld);
    w.ring.quaternion.copy(orientations.get(root));w.ring.rotateX(-PI/2);
    w.ring.material.color.set(color);w.flash.material.color.set(color);
    w.flash.position.copy(w.ring.position);w.flash.scale.setScalar(radius>10?7:3.42);
  }
  function puff(root,side,dirt,amount,brake=false){
    const a=pool[tail++%pool.length];
    a.o.position.set(side*(1.245+Math.random()*.18),.149,.99+Math.random()*.6).applyMatrix4(root.matrixWorld);
    a.v.set(side*(.89+Math.random()*2.1),1.28+Math.random()*1.93,2+Math.random()*3).applyQuaternion(orientations.get(root));
    a.v.multiplyScalar(dirt?.96:.64);
    a.v.x+=Math.random()*.65;
    a.life=a.total=(.35+Math.random()*.23)*(dirt?1.32:brake?1.13:1);
    a.o.material.rotation=(Math.random()-.5)*1.8;a.spin=(Math.random()-.5)*2.5;
    a.o.material.color.set(dirt?(Math.random()>.5?0xffc463:0xe59049):brake?0xcce4ff:0xffecd6);
    a.alpha=amount;a.size=(dirt?3.55:brake?2.63:1.68)*(.62+Math.random()*.64);
  }
  function bursts(race){
    for(const {c,type,side,strength,front} of race.effects){
      const root=karts[c.i].rig;
      if(Math.abs(c.d-race.me.d)>120)continue;
      if(type==='rock'||type==='debris'){
        for(let i=0;i<49;i++){
          const a=gravel[chip++%gravel.length],side=i%2?1:-1;
          a.p.set(side*.94,1.5,0).applyMatrix4(root.matrixWorld);
          a.v.set(side*(1.6+Math.random()*7),1.5+Math.random()*6,Math.random()*10-6).applyQuaternion(orientations.get(root));
          a.floor=a.p.y-.2;a.bounced=false;a.life=.49+Math.random()*.27;
          a.radius=.042+Math.random()**2*.197;a.color=[0xab493a,0xba5e27,0xe98b48][i%3];
        }
        if(type==='debris')continue;
      }
      const land=type==='land'||type==='stunt';
      if(type==='sand'||type==='oil'){
        for(let j=0;j<14;j++)puff(root,j%2?1:-1,type==='sand',.72,true);
        continue;
      }
      const electric=type==='block'||type==='shield';
      const purple=type==='pulse'||type==='pulseHit';
      const pickup=type==='pickup';
      const ringColor=electric?0x0dfaff:purple?0xd547ff:pickup?0xffed88:land?0x85e7ff:0xff9836;
      const y=land?.123:pickup?1.66:type==='contact'?.875:.61;
      const spread=land?2.7*strength:purple?2.45:1.4;
      ripple(root,side,y,-front,ringColor,type==='pulse'?31:spread,type==='pulse'?.53:.275);
      if(type==='pulse')ripple(root,0,.97,0,0xffabff,28,.56,.114);
      if(land||type==='rock')for(const dir of [-1,1])for(let i=0;i<7*strength;i++)puff(root,dir,i%2===0,.58,true);
      const n=land?Math.ceil(48*strength):Math.ceil(28+41*strength);
      for(let i=0;i<n;i++){
        const x=land?(i%2?1.26:-1.26):side;

        const spark=emit(root,x,y,-front,i%4?ringColor:0xfffed6,strength);
        const theta=i*2.4,radius=(land?5:4)+Math.random()*11;
        spark.v.set(radius*Math.cos(theta),Math.random()*(land?4:9),radius*Math.sin(theta)+1.2).applyQuaternion(orientations.get(root));
        spark.life=spark.total=.16+Math.random()*.291;
        spark.v.multiplyScalar(.61);
        spark.flare=type==='contact'?1.87:1.43;
      }
    }
    race.effects.length=0;
  }

  return (race,finish,dt,zoom)=>{
    const p=race.me,t=race.time;
    if(previous!==race){
      previous=race;marks(null,true);
      for(const q of [...particles,...pool,...gravel,...waves])q.life=0;
    }
    for(const c of race.cars)for(const fire of jets[c.i])fire(finish?0:c.i?Math.min(1,c.boost*4):zoom,t,c.air);
    const drifting=Math.abs(p.slide)>.21&&p.v>8&&!p.air;
    for(const light of hot){
      light.visible=!finish&&drifting;
      light.material.opacity=(.55+Math.random()*.42);
      light.material.color.set(p.charge>=.48?0xff9c00:0x00dfff);
    }
    charge.material.opacity=.21+(finish?0:p.charge*.51);
    for(const c of race.cars){
      const root=karts[c.i].rig;
      root.getWorldQuaternion(orientations.get(root));
      for(const lamp of brakes[c.i]){
        lamp.visible=!finish&&(c.braking>.01||c.load<-.4);
        lamp.material.opacity=Math.max(c.braking,-c.load*.59);
      }
      if(finish||c.finish)continue;
      marks(c,false);
      if(c.air||c.height>.043||Math.abs(c.d-p.d)>120)continue;
      const sliding=Math.abs(c.slide)>.15||c.slip>.08;
      const loose=c.dirt||c.sand>0||Math.abs(c.x)>9.13;
      if(c.v>6&&(loose||c.land>.21||c.hit>.34||Math.abs(c.x)>8.25||sliding)){
        const count=dt*(loose?220:c.land>.21?145:sliding?48:64);
        for(let k=0;k<Math.floor(count+Math.random());k++){
          const a=gravel[chip++%gravel.length],side=Math.random()>.5?1:-1;
          a.p.set(side*1.29,.18,1.36).applyMatrix4(root.matrixWorld);
          a.v.set(side*(.6+Math.random()*4),1.2+Math.random()*2.66,Math.random()*5).applyQuaternion(orientations.get(root));
          a.life=.36+Math.random()*.24;
          a.floor=a.p.y;a.bounced=false;
          a.color=loose?(k%2?0xffbb5b:0xb4602a):(k%2?0x613534:0xcc895d);
          a.radius=(loose?.016:.009)+.033*Math.random();
          if(k%3===0){a.radius*=.47;a.v.multiplyScalar(1.47)}
        }
      }
      if(c.i&&sliding){
        const side=Math.sign(c.slide);
        for(let k=0;k<dt*112;k++)emit(root,-side*1.3,.14,1.36,k%2?0xff9733:0xffdf9b,.84);
      }
      const lock=c.braking>.31||sliding;
      if(c.boost&&c.boost>1.85&&c.v>18)for(const side of [-1,1])puff(root,side,false,.48,true);
      if(c.v>3&&(lock||loose||c.v<20||Math.abs(c.x)>8.2||c.hit>.27)){
        const amount=loose?.69:lock?(c.i?.35:.55):.23;
        for(let j=0;j<Math.min(6,Math.floor(dt*(loose?85:lock?64:34)+Math.random()));j++){
          for(const sign of [-1,1])puff(root,sign,loose,amount,lock);
        }
      }
    }
    if(!finish){
      if(drifting||p.dirt||p.braking&&p.v>15&&!p.air)for(let n=0;n<Math.min(28,dt*350);n++){
        const side=n%2?1:-1;
        const col=Math.random()<.32?0xfff4c1:p.dirt||p.braking?0xff7a2a:p.charge>=.48?0xff8503:0x08cfff;
        emit(kart.rig,side*1.34,.12,1.3,col);
      }
      if(p.air&&p.trick)for(let n=0;n<dt*105;n++)
        emit(kart.rig,n%2?1.4:-1.4,1.24,1.1,n%2?0x23ffff:0xffce21,.57);
      bursts(race);
    }
    for(const w of waves){
      w.life-=dt;const u=w.life/w.total;
      w.ring.visible=w.flash.visible=!finish&&w.life>0&&u<=1;
      if(!w.ring.visible)continue;
      w.ring.scale.setScalar(Math.max(.01,w.radius*(1-u*u)));
      w.ring.material.opacity=.86*u;w.flash.material.opacity=u*u;
    }
    for(const a of pool){
      a.life-=dt;a.o.visible=!finish&&a.life>0;
      if(!a.o.visible)continue;
      const u=a.life/a.total;
      a.o.position.addScaledVector(a.v,dt);
      a.o.material.rotation+=a.spin*dt;a.o.scale.setScalar(.19+a.size*(1-u**1.7));a.o.material.opacity=a.alpha*u*u;
      a.v.multiplyScalar(Math.exp(-1.23*dt));
    }
    let n=0;
    for(const a of particles){
      a.life-=dt;if(a.life<=0||finish)continue;
      const u=a.life/a.total;
      a.v.y-=dt*14;a.p.addScaledVector(a.v,dt);
      obj.position.copy(a.p);obj.quaternion.setFromUnitVectors(forward,velocity.copy(a.v).normalize());
      obj.scale.set(.023*u+.006,.023*u+.006,(.19+.18*u)*u).multiplyScalar(a.flare*.61);
      obj.updateMatrix();sparks.setMatrixAt(n,obj.matrix);
      sparks.setColorAt(n++,tint.copy(a.color).multiplyScalar(1.6*u));
    }
    let active=0;
    for(const a of gravel){
      a.life-=dt;if(a.life<=0||finish)continue;
      a.v.y-=dt*18;
      a.p.addScaledVector(a.v,dt);
      if(a.p.y<a.floor&&a.v.y<0){
        if(a.bounced){a.life=0;continue}
        a.bounced=true;a.p.y=a.floor;a.v.y*=-.44;
        a.v.x*=.67;a.v.z*=.67;
      }
      chips.setColorAt(active,tint.set(a.color));
      obj.position.copy(a.p);
      obj.scale.set(1,.72,1.6).multiplyScalar(a.radius*clamp(a.life*10,0,1));
      obj.rotation.set(a.life*12,a.life*22,active);
      obj.updateMatrix();chips.setMatrixAt(active++,obj.matrix);
    }
    if(chips.instanceColor)chips.instanceColor.needsUpdate=true;
    chips.count=active;chips.instanceMatrix.needsUpdate=true;
    sparks.count=n;sparks.instanceMatrix.needsUpdate=true;
    if(sparks.instanceColor)sparks.instanceColor.needsUpdate=true;
  };
}
