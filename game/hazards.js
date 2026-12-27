import * as T from './vendor/three.js';
import {mesh,texture,group,box,glow,PI} from './model.js';
import {at,hazardX,wrap,length} from './race.js';

// Painted deposits use the same elliptical footprint as the traction test.
function deposit(sand){
  return new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,map:texture(512,768,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h);
    const palette=sand?['#bd6432','#e39343','#eeb762','#d99048','#b7582d']:['#6747ad','#231637','#121127','#382960','#9e44ba'];
    palette.forEach((col,i)=>grad.addColorStop(i/4,col));
    c.fillStyle=grad;c.beginPath();
    for(let i=0;i<=128;i++){
      const a=i*PI/64,r=.87+.046*Math.sin(7*a)+.028*Math.cos(19*a)+.045*Math.cos(3*a);
      c.lineTo(256+256*r*Math.cos(a),384+384*r*Math.sin(a));
    }
    c.closePath();c.fill();c.save();c.clip();
    for(let j=0;j<27;j++){
      const y=j*31;
      c.strokeStyle=sand?(j%3?'#ffefa253':'#9d452461'):['#ffa9fd75','#543cd866','#1be9ff69','#150f3766'][j%4];
      c.lineWidth=sand?2+j%6:3+j%4;c.beginPath();
      for(let x=0;x<=512;x+=4)c.lineTo(x,y+(sand?20:37)*Math.sin(x*.012+j*.49)+Math.cos(x*.031-j*.21)*7);
      c.stroke();
    }
    if(sand){
      for(let i=0;i<12500;i++){
        const x=Math.random()*512,y=Math.random()*768;
        c.fillStyle=i%2?'#ffe6ab49':'#762b1b26';
        c.fillRect(x,y,1+Math.random()*2.5,1+Math.random()*1.3);
      }
    }
    c.restore();
    if(sand)for(let i=0;i<3100;i++){
      const a=i*2.4,r=.69+Math.random()*.33;
      c.fillStyle=i%2?'#ffdd87a6':'#ba582890';
      c.fillRect(256+245*r*Math.sin(a),384+373*r*Math.cos(a),1+Math.random()*3,1+Math.random()*5);
    }
  })});
}
export function hazards(scene,align){
  const sand=deposit(true),oil=deposit(false);
  const shadow=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,12,64,64,64);
    g.addColorStop(0,'#1d0926d9');g.addColorStop(1,'#17062600');c.fillStyle=g;c.fillRect(0,0,128,128);
  })});
  const warning=new T.MeshBasicMaterial({transparent:true,map:texture(128,128,c=>{
    c.fillStyle='#331831';c.strokeStyle='#ffcc36';c.lineWidth=9;c.lineJoin='round';
    c.beginPath();c.moveTo(64,9);c.lineTo(120,112);c.lineTo(8,112);c.closePath();c.fill();c.stroke();
    c.fillStyle='#fff4bb';c.fillRect(59,42,10,37);c.fillRect(59,85,10,11);
  })});
  const gem=new T.DodecahedronGeometry(1,1),pos=gem.attributes.position;
  const cols=[];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const k=.96+.127*Math.sin(5*x+8*y)*Math.sin(4*z-6*x);
    pos.setXYZ(i,x*k,y*k,z*k);
    cols.push(...new T.Color([0xb14c2e,0x9a493a,0xcc6c3c,0xed9153,0x864440][Math.floor(i/3)%5]).toArray());
  }
  gem.computeVertexNormals();gem.setAttribute('color',new T.Float32BufferAttribute(cols,3));
  const stone=new T.MeshLambertMaterial({vertexColors:true});
  const slots=[];
  function create(){
    const groupRoot=group(scene),base=group(groupRoot),rock=mesh(base,gem,stone);
    rock.castShadow=true;
    const contact=mesh(base,new T.PlaneGeometry(3.9,3.9),shadow,0,.052,0);contact.rotation.x=-PI/2;
    const geo=new T.PlaneGeometry(1,1,6,26),patch=mesh(groupRoot,geo,sand);
    const signs=[-1,1].map(side=>{
      const sign=group(groupRoot);
      box(sign,glow(0x302039),0,-.8,0,.11,1.7,.1);
      mesh(sign,new T.PlaneGeometry(1.65,1.65),warning);
      return sign;
    });
    const stones=Array.from({length:13},()=>mesh(groupRoot,gem,stone));
    return {groupRoot,base,rock,patch,signs,stones};
  }
  return race=>{
    if(!race)return;
    race.hazards.forEach((h,i)=>{
      const slot=slots[i]??(slots[i]=create());
      const {groupRoot,base,rock,patch,signs,stones}=slot;
      const delta=wrap(h.d-race.me.d);
      groupRoot.visible=(delta<180||delta>length-25)&&!(h.brokenUntil>race.time);
      if(!groupRoot.visible)return;
      if(slot.h!==h){
        slot.h=h;base.visible=h.kind==='rock';patch.visible=!base.visible;
        signs.forEach((sign,j)=>align(sign,h.d-14,(j?1:-1)*9.95,2.11));
        stones.forEach((o,j)=>{
          o.visible=h.kind==='sand';
          align(o,h.d+Math.cos(j*2.4)*6.65,h.x+Math.sin(j*2.4)*3.32,.07);
          o.scale.setScalar(.054+.074*Math.sin(j*3.2)**2);
        });
        patch.material=h.kind==='sand'?sand:oil;
        const {uv,position}=patch.geometry.attributes;
        for(let k=0;k<uv.count;k++){
          const u=(uv.getX(k)-.5)*2.28,v=(uv.getY(k)-.5)*2.28;
          const lift=h.kind==='sand'?.074*Math.max(0,1-u*u-v*v)*(.65+.35*Math.sin(v*9+u*3)):0;
          const p=at(h.d+v*h.depth,h.x+u*h.w,.046+lift);
          position.setXYZ(k,p.x,p.y,p.z);
        }
        position.needsUpdate=true;patch.geometry.computeBoundingSphere();
      }
      if(base.visible){
        align(base,h.d,hazardX(h,race.time));
        rock.position.y=1.03+.114*Math.abs(Math.sin(race.time*7+h.phase));
        rock.rotation.set(.23,.12,-hazardX(h,race.time));
      }
    });
  };
}
