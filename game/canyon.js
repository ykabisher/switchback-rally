import * as T from './vendor/three.js';
import {at,frame,length,width,curve,pickups,jumps,rampHeight,rampRun} from './race.js';
import {group,mesh,box,ball,beam,tube,glow,texture,bake,PI} from './model.js';

import {bluff,stoneBridge,cactus,windmill,viaduct,startBridge,railPost,powerToken,yucca} from './scenery.js';
let seed=413;
const rand=()=> (seed=seed*16807%2147483647)/2147483647;
const choose=arr=>arr[Math.floor(rand()*arr.length)];
export function align(o,d,x=0,y=0,dirt=false){
  const f=frame(d,dirt);
  o.position.copy(at(d,x,y,dirt));
  o.rotation.set(Math.asin(f.t.y),Math.atan2(-f.t.x,-f.t.z),-f.bank,'YXZ');
  return o;
}
import {railway} from './railway.js';
import {balloons} from './balloons.js';
import {mesa,terrain} from './valley.js';
import {hazards} from './hazards.js';
import {passages} from './passages.js';
import {daylight} from './light.js';

function rockFinish(map){
  const material=new T.MeshLambertMaterial({vertexColors:true});
  material.onBeforeCompile=shader=>{
    shader.uniforms.stone={value:map};
    shader.vertexShader='varying vec3 pos; varying vec3 side;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\npos=position;side=abs(normal);');
    shader.fragmentShader='uniform sampler2D stone;varying vec3 pos;varying vec3 side;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 weights=pow(side,vec3(5.));
      weights/=max(.001,weights.x+weights.y+weights.z);
      vec3 p=pos/vec3(29.,22.,29.);
      float seam=pos.y+.37*sin(pos.z*.17)+.54*sin(pos.x*.193)+.21*sin(pos.x*.61-pos.z*.21);
      p.y+=.059*(seam-pos.y);
      vec3 grain=texture2D(stone,p.zy).rgb*weights.x+texture2D(stone,p.xz).rgb*weights.y+texture2D(stone,p.xy).rgb*weights.z;
      vec3 detail=texture2D(stone,vec2(p.x*1.73+p.z*2.56,p.y*2.98)).rgb;
      vec3 pigment=diffuseColor.rgb;
      float erosion=texture2D(stone,vec2((pos.x*.71+pos.z*.58)/12.,pos.y*.021)).g;
      pigment*=.783+.904*erosion;
      diffuseColor.rgb=mix(pigment,grain,.42)*(.831+.429*detail.rrg);
      float tone=dot(diffuseColor.rgb,vec3(.3,.6,.1));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(tone*.78,tone*.72,tone),.16);
      float salt=fract(seam*.345);
      float bedding=smoothstep(.027,.071,salt)*(1.-smoothstep(.942,.995,salt));
      diffuseColor.rgb*=.81+.155*bedding+.068*cos(seam*1.287);
      diffuseColor.rgb+=vec3(.092,.042,.017)*(1.-smoothstep(.0,.096,abs(salt-.127)));
    `).replace('#include <opaque_fragment>',`
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      vec3 facet=inverseTransformDirection(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),viewMatrix);
      n=normalize(mix(n,facet,.64));
      float ndl=dot(n,normalize(vec3(.78,.64,-.41)));
      float key=smoothstep(-.09,.12,ndl);
      vec3 paint=mix(vec3(.302,.277,.556),vec3(1.29,.92,.73),key);
      paint+=smoothstep(.56,.65,ndl)*vec3(.29,.17,.08);
      float rockHeight=smoothstep(-29.,21.,pos.y);
      float ledge=smoothstep(.34,.87,n.y);
      vec3 cliff=diffuseColor.rgb*paint*mix(.54,1.,rockHeight);
      cliff+=vec3(.21,.088,.042)*ledge*key;
      cliff+=vec3(.061,.016,.037)*(1.-rockHeight);
      // Cool recesses and warm lateral light separate sunlit ribs.
      cliff+=vec3(.017,.009,.046)*(1.-key);
      float fluting=smoothstep(.215,.386,erosion);
      cliff*=mix(.88,1.13,fluting);
      outgoingLight=mix(outgoingLight,cliff,.753);
      outgoingLight+=vec3(.018,.006,.032)*(1.-key);
      #include <opaque_fragment>
    `);
  };
  return material;
}

function roadTexture(dirt,art){
  const tex=texture(3072,3072,(c,w,h)=>{
    c.scale(6,6);w=h=512;
    c.fillStyle=dirt?'#ce7949':'#685369'; c.fillRect(0,0,w,h);
    if(!dirt){
      c.fillStyle='#62556b';c.fillRect(0,0,512,512);
      c.globalAlpha=.37;c.drawImage(art.asphalt.image,0,0,w,h);c.globalAlpha=1;
    }
    for(let i=0;i<(dirt?47000:8500);i++){
      c.fillStyle=choose(['#ffceac18','#2c154418','#ffbd930d','#35204316']);
      c.fillRect(rand()*w,rand()*h,rand()*2.5+.5,rand()*4+1);
    }
    if(dirt){
      for(const x of [34,134,178,325,369,478]){
        for(let j=0;j<58;j++){
          c.strokeStyle=choose(['#50223c1a','#49192310','#7d322d15','#ffdc9e1a']);
          c.lineWidth=.8+rand()*4;const offset=(rand()-.5)*24;
          c.beginPath();c.moveTo(x+offset,0);c.bezierCurveTo(x+offset-20,256,x+offset+20,375,x+offset,512);c.stroke();
        }
      }
      for(let j=0;j<1950;j++){
        const x=rand()*512,y=rand()*512,r=rand()*(Math.abs(x-256)>180?4:1.4);
        c.fillStyle='#57203075';c.fillRect(x,y,r,r*.64);
        c.fillStyle='#fddd9c99';c.fillRect(x-.27,y-.3,r,.34);
      }
    }
    if(!dirt){
      for(let i=0;i<350;i++){
        c.fillStyle=choose(['#ffdec409','#2b163909']);
        c.fillRect(rand()*512,0,rand()*4+.5,512);
      }
      for(let x of [92,145,360,411]){
        const g=c.createLinearGradient(x-25,0,x+25,0);g.addColorStop(0, '#23092900');g.addColorStop(.5,'#260d2d40');g.addColorStop(1,'#23092900');
        c.fillStyle=g;c.fillRect(x-25,0,50,512);
      }
      // Longitudinal rubber streaks along the racing lines.
      for(let j=0;j<95;j++){
        const x=choose([89,148,362,417])+(rand()-.5)*33;
        c.strokeStyle=choose(['#27102b11','#ffefd30a','#0e0a1714']);
        c.lineWidth=rand()*1.56+.32;
        c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x+1,173,x-9,306,x-9,512);c.stroke();
      }
      c.fillStyle='#f8e3dc9e';c.fillRect(254,143,4.4,94);
      const g=c.createLinearGradient(0,0,w,0);
      for(const stop of [0,1])g.addColorStop(stop,'#1a1026ba');
      for(const stop of [.15,.85])g.addColorStop(stop,'#a82f6100');
      c.fillStyle=g;c.fillRect(0,0,w,h);
      for(let x of [0,497]){
        for(let i=0;i<8;i++){
          c.fillStyle=i%2?'#a24a55':'#edb793'; c.fillRect(x,i*64,15,64);
        }
      }
      c.fillStyle='#ffb83c';c.fillRect(18,0,5,512);c.fillRect(489,0,5,512);
    }
    for(let j=0;j<68000;j++){
      const x=rand()*512,y=rand()*512;
      c.fillStyle=choose(['#ffd3a623','#ffc39512','#28123422','#0d061e28']);
      const r=(.18+.52*rand())*(dirt?1.53:1);
      c.fillRect(x,y,r,r*.739);
    }
  });
  tex.wrapT=T.MirroredRepeatWrapping;tex.anisotropy=8;return tex;
}
function ribbon(parent,start,end,x1,x2,y1,y2,mat,dirt=false){
  const p=[],uv=[],idx=[];
  const n=Math.ceil((end-start)/.795);
  for(let i=0;i<=n;i++){
    const d=start+(end-start)*i/n;
    for(let j=0;j<2;j++){
      const v=at(d,j?x2:x1,j?y2:y1,dirt);
      p.push(v.x,v.y,v.z);uv.push(j,i/n*Math.ceil((end-start)/14));
    }
    const k=i*2;
    if(i)idx.push(k-2,k-1,k,k-1,k+1,k);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const obj=mesh(parent,g,mat);
  obj.receiveShadow=true;return obj;
}
function signMap(label,fg='#fff1d1',bg='#38163a'){
  return new T.MeshBasicMaterial({map:texture(512,128,(c,w,h)=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h);c.strokeStyle='#ffb429';c.lineWidth=10;c.strokeRect(0,0,w,h);
    c.fillStyle=fg;c.textAlign='center';c.font='102px Condensed';c.fillText(label,w/2,99);
    if(label==='FINISH')for(const x of [10,412])for(let i=0;i<4;i++)for(let j=0;j<5;j++)if((i+j)%2)c.fillRect(x+i*22,9+j*22,22,22);
  })});
}
function arch(parent,d){
  const base=align(group(parent),d);
  base.rotation.z+=rand()*.16-.07;
  base.rotateY((rand()-.5)*.34);
  base.scale.set(1.04+rand()*.15,.97+rand()*.3,1+rand()*.35);
  stoneBridge(base,d);
}
function jumpDeck(scene){
  const map=texture(1536,1024,(c,w,h)=>{
    c.fillStyle='#241b3c';c.fillRect(0,0,w,h);
    for(let j=0;j<16;j++){
      c.fillStyle=j%2?'#372949':'#453151';c.fillRect(0,j*64,w,60);
      c.fillStyle='#6e5267';c.fillRect(0,j*64,w,3);
    }
    for(const x of [0,488,1000,1512]){
      c.fillStyle='#151426';c.fillRect(x,0,24,h);
      c.fillStyle='#ffe5a1';c.fillRect(x+9,0,6,h);
    }
    for(const x of [256,768,1280])for(let j=0;j<4;j++){
      const y=18+j*256;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+197,y+113);c.lineTo(x+197,y+203);
      c.lineTo(x,y+91);c.lineTo(x-197,y+203);c.lineTo(x-197,y+113);c.closePath();
      c.fillStyle=['#ffee88','#ffb12c','#ff8433','#fa5264'][j];c.fill();
      c.strokeStyle='#fff2bd';c.lineWidth=6;c.stroke();
    }
  });
  const deck=new T.MeshBasicMaterial({map,side:T.DoubleSide});
  for(const gate of jumps){
    const p=[],uv=[],idx=[],N=32;
    for(let j=0;j<=N;j++){
      const u=j/N,d=gate+(u-1)*rampRun,h=rampHeight(u)+.037;
      for(const x of [-width,width]){
        p.push(...at(d,x,h).toArray());uv.push(x>0?1:0,u);
      }
      if(j){const k=2*j;idx.push(k-2,k-1,k,k-1,k+1,k)}
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
    mesh(scene,g,deck);
    const sides=group(scene);
    for(const s of [-1,1]){
      const x=s*(width-.168);
      for(let j=0;j<=8;j++){
        const u=j/8,d=gate+(u-1)*rampRun,h=rampHeight(u);
        const post=align(group(sides),d,x,h);
        box(post,0x3d304c,0,.194-h/2,0,.344,.45+h,.431,.067);
        box(post,glow(0xffdd44),0,.461,0,.338,.145,.393,.039);
        if(!j)continue;
        for(const [y,r,c] of [[.122,.135,0x5e4153],[.346,.062,glow(0xff8731)]]){
          beam(sides,c,at(d-2,x,rampHeight(u-1/8)+y).toArray(),at(d,x,h+y).toArray(),r);
        }
      }
    }
    const lip=align(group(sides),gate);
    box(lip,0x2f2038,0,.92,0,width*2,1.88,.154);
    box(lip,glow(0xffdb53),0,1.913,0,width*2,.098,.226);
    bake(sides);
  }
}

export function buildCanyon(scene,art){
  seed=413;
  const light=daylight(scene,art),staticWorld=group(scene),rocks=group(scene);
  const flat=c=>new T.MeshBasicMaterial({color:c,side:T.DoubleSide});
  art.asphalt.repeat.y=Math.ceil(length/14);
  ribbon(scene,0,length,-width,width,0,0,new T.MeshPhongMaterial({map:roadTexture(false,art),bumpMap:art.asphalt,bumpScale:.014,side:T.DoubleSide,shininess:9,specular:0x513f50}));
  ribbon(scene,0,length,-width,width,-.16,-.16,flat(0x652e41));
  ribbon(scene,88,232,-4.8,4.8,.02,.02,new T.MeshLambertMaterial({map:roadTexture(true),side:T.DoubleSide}),true);
  for(let s of [-1,1]){
    ribbon(scene,96,224,4.81*s,5.9*s,.01,-2.41,new T.MeshLambertMaterial({color:0x9c4641,side:T.DoubleSide}),true);
    for(let d=100;d<224;d+=5){
      const p=at(d,s*2,-5.05,true);
      const b=box(rocks,0xca5443,p.x,p.y,p.z,7.6,8.84,8.5,1.4);
      b.rotation.y=rand()*1.2;
      if(d%10===0){
        const post=align(group(staticWorld),d,s*4.77,.3,true);
        tube(post,0x382336,0,.12,0,.178,.235,1.57,10);
        tube(post,0x874354,0,.49,0,.244,.228,.157,12);
        tube(post,glow(0xffbc42),0,.73,0,.194,.217,.33,12);
        tube(post,0x412b44,0,.93,0,.123,.232,.086,12);
        for(let k=0;k<4;k++){
          const a=k*PI/2;
          beam(post,0x56364a,[.21*Math.cos(a),.49,.21*Math.sin(a)],[.21*Math.cos(a),.91,.21*Math.sin(a)],.027,6);
        }
      }
    }
    for(let d=104;d<215;d+=2){
      const p=at(d,s*(4.651+rand()*.06),.012,true);
      const size=.048+rand()*.093;
      if(d<130||d>191)continue;
      const pebble=mesh(rocks,new T.DodecahedronGeometry(size),0xda7341,p.x,p.y,p.z);
      pebble.scale.y=.62;
    }
  }
  const stripe=flat(0xff30f5),core=flat(0xffc5ff),rail=new T.MeshLambertMaterial({color:0x51415f,side:T.DoubleSide}),top=flat(0xffc9ab);
  stripe.userData.neon=core.userData.neon=true;
  for(const s of [-1,1]){
    const x=s*width;
    ribbon(scene,0,length,x,x,0,-1.3,rail);
    for(const [start,end] of s<0?[[0,length]]:[[0,92],[121,199],[228,length]]){
      ribbon(scene,start,end,x,x,0,.54,rail);
      const edge=flat(0x36263e);
      ribbon(scene,start,end,x,x+s*.34,.542,.541,rail);
      ribbon(scene,start,end,x-s*.01,x-s*.103,.431,.51,edge);
      ribbon(scene,start,end,x-s*.103,x-s*.013,.51,.555,top);
      ribbon(scene,start,end,x-s*.189,x,.981,.865,rail);
      ribbon(scene,start,end,x-s*.189,x-s*.189,.98,1.142,edge);
      ribbon(scene,start,end,x-s*.189,x-s*.25,1.142,1.193,top);
      // Inset drainage channel along the shoulder.
      ribbon(scene,start,end,x-s*.163,x-s*.044,.018,.083,rail);
      ribbon(scene,start,end,x-s*.392,x-s*.163,.018,.018,edge);
      ribbon(scene,start,end,x-s*.02,x-s*.02,.11,.365,stripe);
      ribbon(scene,start,end,x-s*.035,x-s*.035,.216,.293,core);
      ribbon(scene,start,end,x-s*.25,x+s*.26,1.19,1.19,top);
      ribbon(scene,start,end,x,x,.89,1.15,rail);
      ribbon(scene,start,end,x,x,1.11,1.2,top);
      for(let d=start;d<end;d+=7.5){
        const post=align(group(staticWorld),d,x);
        railPost(post,s);
      }
    }
  }
  for(const s of [-1,1]){
    const start=s===1?92:126, end=320-start;
    ribbon(scene,start,end,4.8*s,4.8*s,-.18,.62,rail,true);
    ribbon(scene,start,end,4.8*s,4.8*s,.61,.71,top,true);
  }
  // Direction panels are set into the outside of each turn.
  for(let d=30;d<length;d+=14){
    if(d>1894&&d<2060||d>1500&&d<1708)continue;
    const k=curve(d+4); if(Math.abs(k)<.008)continue;
    const s=Math.sign(k); if(s===-1 && d<250)continue;
    const panel=align(group(staticWorld),d,-s*(width+1.06),2.42);
    box(panel,0x2a1f3e,0,-1.673,0,.37,2.015,.35,.045);
    panel.rotateY(s*.95);panel.rotateZ(-s*.067);
    box(panel,0x422a4b,0,0,-.18,4.804,2.417,.459,.185);
    for(const y of [-.77,.77]){
      box(panel,0x603e53,0,y,-.392,4.71,.172,.253,.079);
      beam(panel,0x281a30,[0,-1.24,-.08],[1.26*Math.sign(y),-.34,-.48],.112);
    }
    box(panel,glow(0xffb541),0,0,0,4.71,2.32,.2,.094);
    for(const x of [-2.13,2.13])for(const y of [-.931,.931])
      tube(panel,0xc67680,x,y,.209,.053,.053,.062,8).rotation.x=PI/2;
    box(panel,glow(0x451447),0,0,.125,4.53,2.15,.14,.061);
    const arrow=new T.Shape();
    for(const [x,y] of [[-.57,-.83],[.038,-.83],[.712,0],[.038,.83],[-.57,.83],[.092,0]]){
      if(y===-.83&&x<0)arrow.moveTo(x*s,y);else arrow.lineTo(x*s,y);
    }
    arrow.closePath();
    const geo=new T.ExtrudeGeometry(arrow,{depth:.048,bevelThickness:.035,bevelSize:.027,bevelSegments:3});
    for(let m of [-1,0,1]){
      mesh(panel,geo,glow(0xffa1ef),m*1.326,0,.26);
      mesh(panel,geo,0xbe4273,m*1.326,-.061,.217);
    }
  }
  const gantry=align(group(scene),0);
  const lights=startBridge(gantry,width);
  for(const [n,x] of [-1.2,4,-4.2,.3].entries()){
    const pos=align(group(staticWorld),-16+n*4.6,x,.034);
    for(let j of [-1,1])box(pos,glow(0xffdfb1),j*1.933,0,-1.501,.13,.016,1.304);
    box(pos,glow(0xffdfb1),0,0,-2.107,3.873,.016,.144);
  }
  mesh(gantry,new T.PlaneGeometry(11,2.7),signMap('FINISH'),0,6.91,.53);
  for(let i=0;i<24;i++)for(let j=0;j<3;j++)box(gantry,glow((i+j)%2?0xffecd7:0x261b34),-width+(i+.5)*width/12,.022,j*.75-.75,width/12,.03,.75);
  bake(gantry);
  gantry.traverse(o=>{if(o.isMesh&&!o.material.map)o.castShadow=true});
  jumpDeck(scene);
  for(let d of [76,244,349,394,494,774,877,1083,1257,1296,1836,2113,2312,2421])arch(rocks,d);
  // Irregular layers of sandstone in the near cliffs and distant mesas.
  terrain(scene,rocks);
  const flight=balloons(scene);
  for(let [x,z,y,r,h] of [[40,68,-25,32,63],[65,64,-16,24,45],[115,99,-26,39,77],[144,130,-16,25,47],[-104,47,-25,25,56],[-247,126,-20,35,66],[-183,185,-35,49,68],[36,298,-20,25,45],[204,339,-29,33,91],[166,391,-25,30,94],[-203,366,-18,42,54],[244,157,-20,31,63],[259,126,-34,28,46],[277,165,-40,43,101],[-112,208,-25,35,77],[-36,211,-25,18,56],[-52,-118,-34,36,104],[-85,-65,-38,54,68]])mesa(rocks,x,z,y,r,h);
  const mills=[];
  for(const [d,s,offset,h] of [[93,-1,38,24],[153,-1,49,31],[209,-1,47,21],
      [457,1,42,26],[568,-1,42,33],[647,-1,47,30],[719,-1,42,34],
      [835,-1,47,31],[1018,1,34,21],[1737,-1,39,28],[1842,1,43,26],[2291,-1,42,23],[2443,1,35,22]]){
    const tower=align(group(scene),d,offset*s);tower.rotation.z=tower.rotation.x=0;
    tower.rotateY(s<0?.48:-.48);
    mesa(rocks,tower.position.x,tower.position.z,tower.position.y-39,12,39);
    mills.push(windmill(tower,h));
  }
  // Arch viaducts run across the ravines on the open side of the road.
  const trains=[];
  for(const [x,z,angle,y,count] of [[-61,-81,-.19,-3,12],[-168,419,.13,12,15],[259,28,-1.36,-3,8],[-624,176,1.52,-7,12]]){
    const bridge=group(staticWorld,x,y,z);bridge.rotation.y=angle;
    viaduct(bridge,count);
    trains.push(railway(scene,bridge,rocks,count,trains.length));
  }
  for(let d=0;d<length;d+=8){
    for(let s of [-1,1]){
      if(d>1495&&d<1713||d>1893&&d<2063)continue;
      if(s===1 && d>63 && d<265)continue;
      if(s===-1 && (d<110 || d>2336 || d>552 && d<814 || d>936 && d<1029 || d>1316 && d<1435))continue;
      if(s===1 && (d>395&&d<498||d>624&&d<715))continue;
      const p=at(d,s*(17.63+rand()*4)); 
      bluff(rocks,p.x,-49,p.z,6.32,p.y+49.05+rand()*.23,d+s*21);
      for(let j=0;j<3;j++)bluff(rocks,p.x+rand()*6-3,p.y-1,p.z+rand()*6-3,1+rand(),1+rand()*1.37,d*j+s,true);
      for(let j=0;j<4;j++){
        const b=bluff(rocks,p.x+rand()*6-3,p.y-.71,p.z+rand()*6-3,.64+rand()*1.28,1.14+rand()*1.51,d+j+31*s,true);
        b.rotation.z=(rand()-.5)*.46;
      }
      for(let k=0;k<3;k++){
        const tuft=group(staticWorld,p.x+rand()*4-2,p.y-.23,p.z+rand()*4-2);
        yucca(tuft,d*7+k+31*s);
      }
      if(rand()<.36 || d===24 || d===56){
        const plant=align(group(staticWorld),d);
        plant.position.copy(p);plant.rotation.y+=rand()*.74;
        plant.scale.setScalar(.64+rand()*.77);
        cactus(plant,d+s);
      }
    }
  }
  // Braced deck beams sit below the banked slab. Each support uses the
  // local road frame at its own end, including on the dirt bypass.
  for(const dirt of [false,true]){
    const start=dirt?105:0,end=dirt?216:length,half=dirt?4.73:width-.03;
    const local=(d,x,y)=>at(d,x,y,dirt).toArray();
    const n=Math.ceil((end-start)/5.91);
    for(let j=0;j<n;j++){
      const d=start+j*(end-start)/n,next=start+(j+1)*(end-start)/n;
      const deck=align(group(staticWorld),d,0,0,dirt);
      box(deck,0x633449,0,-1.008,0,2*half,.72,.58,.081);
      for(const s of [-1,1]){
        const edge=(half-.19)*s;
        beam(staticWorld,0xb86855,local(d,edge,-1.97),local(next,edge,-1.97),.158,8);
        beam(staticWorld,0x92465a,local(d,edge,-1.94),local((d+next)/2,edge,-.64),.117,6);
        beam(staticWorld,0x92465a,local((d+next)/2,edge,-.64),local(next,edge,-1.94),.117,6);
        box(deck,0x85465a,edge,-1.311,0,.373,1.544,.43,.072);
      }
      if(j%(dirt?3:5))continue;
      const base=align(group(staticWorld),d,0,0,dirt);
      const bank=base.rotation.z;
      base.rotation.z=base.rotation.x=0;
      const radius=dirt?1.36:2.37;
      tube(base,0x864658,0,-41,0,radius,radius*1.516,79.363,14);
      for(const s of [-1,1]){
        beam(base,0xa0514e,[0,-7,0],[s*(half-1.81),-1.72+bank*s*(half-1.81),0],.691,8);
        beam(base,0x64354a,[0,-9.6,0],[s*(half-1.81),-1.72+bank*s*(half-1.81),0],.422,8);
      }
      for(const y of [-2.12,-6.35,-14.81]){
        tube(base,0x58334b,0,y,0,radius*1.23,radius*1.28,.91,16);
        tube(base,0xd07b59,0,y+.47,0,radius*1.25,radius*1.262,.187,16);
      }
    }
  }
  passages(scene,rocks,staticWorld,align);
  rocks.name='Sandstone';staticWorld.name='Furnishings';
  bake(rocks,rockFinish(art.rock),62);
  rocks.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  bake(staticWorld,null,56);
  staticWorld.traverse(o=>{if(o.isMesh&&!o.material.map)o.castShadow=true});
  const animateHazards=hazards(scene,align);
  const items=pickups.map(({d,x,type})=>{
    const o=align(group(scene),d,x,1.03);o.scale.setScalar(.45);
    const move=powerToken(o,type);
    return (t,race)=>{
      o.visible=!race?.usedGates.has(d);
      move(t+x*.18);
    };
  });
  return (camera,time,countdown,race)=>{
    animateHazards(race);
    lights(countdown);
    flight(time);
    for(const train of trains)train?.(time);
    light(camera,time);
    mills.forEach((o,i)=>o.rotation.z=time*.46+i+.44);
    items.forEach(animate=>animate(time,race));
  };
}
