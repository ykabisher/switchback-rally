import * as T from './vendor/three.js';
import {group,loft,mesh,tube,beam,glow,ball,box,bake,PI} from './model.js';

// Independent seeds prevent a new crack or petal from moving course landmarks.
function random(seed){
  let v=Math.abs(Math.floor(seed*12589))%2147483646+1;
  return ()=> (v=v*16807%2147483647)/2147483647;
}
const stone=[0xe26235,0xff9247,0xc94a3b,0xef713e];
export function bluff(parent,x,y,z,r,h,seed,small=false){
  const rand=random(seed),n=small?13:19,phase=rand()*PI;
  const ribs=Array.from({length:n},(_,j)=>{
    const a=(j+rand()*.32)*2*PI/n+phase,k=.81+rand()*.19;
    return [k*Math.sin(a),k*Math.cos(a),rand()-.5];
  });
  const shape=small?[[0,1.27],[.46,1.1],[.68,1.02],[.83,.948],[.945,.869],[1,.732]]:
    [[0,1.21],[.38,1.15],[.55,.963],[.588,1.015],[.62,.989],[.63,.915],
    [.795,.888],[.83,.797],[.843,.84],[.917,.832],[.943,.767],[.95,.838],[.99,.831],[1,.752]];
  const lean=(rand()-.5)*r*.24;
  const rings=shape.map(([u,w])=>ribs.map(([a,b,k])=>{
    const size=(w+.027*rand())*r;
    return [a*size+lean*u,h*u+k*Math.min(.84,h*.044)+a*.027*r,b*size];
  }));
  const o=loft(parent,stone[Math.floor(rand()*4)],rings,true);o.position.set(x,y,z);
  return o;
}

export function stoneBridge(base,seed){
  const rand=random(seed),high=13.6+rand()*4.8,span=19.2+rand()*2,phase=rand()*6;
  const sections=38,n=17;
  // Cross sections follow the vault. The outward vector crossed with
  // the depth axis points from the left abutment to the right.
  const rings=Array.from({length:sections+1},(_,j)=>{
    const a=PI*(1-j/sections),x=Math.cos(a),y=Math.sin(a);
    const radius=3.05+1.45*x*x+.43*Math.sin(5*a+phase)+rand()*.42;
    const drift=Math.sin(3*a+phase);
    return Array.from({length:n},(_,k)=>{
      const b=2*PI*k/n;
      const radial=radius*Math.cos(b)*(.93+.21*rand());
      return [x*(span+radial),y*(high+radial)+drift*.71-.53,
        1.3*drift+.35*rand()+Math.sin(b)*(4.1+x*x+rand()*.75)];
    });
  });
  loft(base,0xe8733e,rings,true);
  for(const s of [-1,1]){
    bluff(base,s*22.8,-34,0,9.4,43,seed+s);
    for(let j=0;j<6;j++){
      const x=17.7+rand()*7;
      bluff(base,s*x,-7,(rand()-.5)*10,2.3+rand()*3.15,12+rand()*7,seed+j*53+s);
    }
  }
  for(let j=0;j<9;j++){
    const a=(j+1)*PI/10,x=Math.cos(a),y=Math.sin(a);
    const o=bluff(base,(span+2)*x,(high+1)*y-2,Math.sin(a*3+phase),2.8+rand(),2.9+rand()*3.05,seed+j,true);
    o.rotation.z=-x*.64;
  }
}

function flower(parent,x,y,scale){
  const bud=group(parent,x,y,0);bud.scale.setScalar(scale);
  tube(bud,0xda315e,0,.034,0,.22,.11,.204,10);
  for(let j=0;j<10;j++){
    const row=group(bud);row.rotation.y=PI*j/5;
    const petal=loft(row,j%2?0xff3971:0xff7286,
      [[0,.019,.096],[.161,.158,.125],[.299,.26,.092],[.373,.331,.008]].map(([z,h,w])=>
        [[w,h,z],[0,h+.044,z],[-w,h,z],[0,h-.046,z]]));
    if(j%2)petal.rotation.x=-.42;
  }
  tube(bud,glow(0xffcf43),0,.25,0,.113,.088,.295,9);
}

export function cactus(parent,seed){
  const rand=random(seed);
  // Fluted stems curve through the elbow and close around the bud.
  function shoot(points){
    const ribs=12;
    const rings=points.map(([x,y,r],j)=>{
      const before=points[Math.max(0,j-1)],after=points[Math.min(j+1,points.length-1)];
      const a=Math.atan2(after[0]-before[0],after[1]-before[1]);
      return Array.from({length:ribs*2},(_,k)=>{
        const b=k*PI/ribs,rad=r*(k%2?.84:1);
        return [x+Math.sin(b)*rad*Math.cos(a),y-Math.sin(b)*rad*Math.sin(a),Math.cos(b)*rad];
      });
    });
    const stem=loft(parent,0xffffff,rings);
    const colors=[];
    for(let j=0;j<=points.length+1;j++)for(let k=0;k<ribs*2;k++){
      const c=new T.Color(k%2?0x417237:0xb4d641);
      c.multiplyScalar(.53+.62*Math.min(j/points.length,1));colors.push(c.r,c.g,c.b);
    }
    stem.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  }
  shoot([[0,-.65,.481],[0,.14,.565],[0,1.9,.56],[0,3,.519],[0,4.63,.457],
    [0,4.88,.422],[0,5.031,.347],[0,5.16,.207],[0,5.199,.071]]);
  flower(parent,0,5.12,1.34);
  for(const s of [-1,1]){
    const x=s*(1.06+rand()*.36),base=1.22+rand()*.94,tip=base+1.18+rand()*1.09;
    shoot([[0,base,.33],[x*.49,base,.36],[x*.748,base+.076,.35],[x*.901,base+.21,.35],
      [x*.983,base+.478,.328],[x,base+.633,.321],[x,tip-.21,.308],
      [x,tip-.112,.291],[x,tip,.23],[x,tip+.097,.131],[x,tip+.129,.04]]);
    if(rand()>.22)flower(parent,x,tip+.106,.93);
  }
  for(let k=0;k<12;k++){
    const a=k*PI/6;
    for(let j=0;j<6;j++){
      const y=.81+j*.681+(k%2)*.25,r=.569-.025*Math.max(0,y-1.6);
      const spike=tube(parent,0xe1db83,r*Math.sin(a),y,r*Math.cos(a),.006,.039,.135,4);
      spike.rotation.set(.79,a,0,'YXZ');
    }
  }
}

export function windmill(tower,h){
  const metal=0x3c324d,cream=0xffdbac,red=0xeb3f42;
  const fixed=group(tower);
  tube(fixed,metal,0,h*.5,0,1.07,3.09,h,18);
  for(let n=0;n<8;n++){
    const leg=group(fixed);leg.rotation.y=n*PI/4;
    beam(leg,0xae7372,[0,0,3.84],[0,h,1.09],.22,8);
    for(let i=0;i<4;i++){
      const y=i*h/4,r=3.84-2.75*i/4,R=r-2.75/4;
      beam(leg,0x84536a,[0,y,r],[R*.707,y+h/4,R*.707],.11,6);
    }
    box(leg,glow(0xffb430),0,3,3.65,.38,3,.35).rotation.x=-.1;
  }
  for(let y of [3,h*.525,h-2.51]){
    const radius=4.1-2.58*y/h;
    tube(fixed,metal,0,y,0,radius,radius+.12,1.01,16);
    tube(fixed,glow(0xff5cdd),0,y+.16,0,radius+.14,radius+.19,.239,16);
    tube(fixed,cream,0,y+.56,0,radius+.136,radius+.139,.171,16);
  }
  box(fixed,cream,0,h,-.217,3.5,3.21,5.43,.774);
  box(fixed,red,0,h,-1.61,3.54,3.25,.601,.287);
  for(let n=-2;n<=2;n++)box(fixed,metal,n*.47,h,-2.941,.22,1.63,.157);
  tube(fixed,metal,0,h+1.871,-1.95,.107,.234,1.18,12);
  ball(fixed,glow(0xff1d44),0,h+2.488,-1.95,.247);
  bake(fixed);
  const rotor=group(tower,0,h,3.164);
  for(let i=0;i<3;i++){
    const arm=group(rotor);arm.rotation.z=i*PI*2/3;
    tube(arm,metal,0,2,0,.455,.655,2.75,16);
    tube(arm,red,0,2.13,0,.59,.611,.372,16);
    const stations=[[2.55,0,.437],[3.16,-.119,.747],[4.351,-.39,1.23],[7.2,-.219,1.09],
      [10.8,.338,.758],[11.5,.489,.706],[12.2,.66,.62],[13.8,1.13,.32],[14.03,1.144,.164]];
    const profiles=stations.map(([y,x,w])=>Array.from({length:12},(_,k)=>{
      const a=k*PI/6,t=Math.sin(a)*w;
      return [x+t,y,Math.cos(a)*(.104+.116*w)+t*(.51-y*.027)];
    }));
    for(const [a,b,c] of [[0,4,cream],[4,5,red],[5,6,cream],[6,8,red]])loft(arm,c,profiles.slice(a,b+1));
  }
  for(const [z,r,d,c] of [[0,1.86,1.9,metal],[.92,1.64,.42,red],[1.14,1.39,.25,cream],
    [1.36,1.1,.271,metal],[1.55,.633,.21,glow(0xff65dd)]]){
    tube(rotor,c,0,0,z,r,r,d,28).rotation.x=PI/2;
  }
  bake(rotor);return rotor;
}

export function viaduct(bridge,count){
  const width=24;
  box(bridge,0x754458,width*count/2,-.97,0,width*count,1.94,6.21);
  box(bridge,0xf1a570,width*count/2,.16,0,width*count,.43,6.48);
  for(let i=0;i<=count;i++){
    const pier=group(bridge,i*width,0,0);
    tube(pier,0x6c3e50,0,-33,0,2.7,5.47,64,10);
    for(const [y,w,h,c] of [[-3,6.2,2,0x975258],[-5,5.6,1.2,0x693c53],[-13,5.65,.89,0xaa6260],[-14,5.97,.72,0x603652]]){
      box(pier,c,0,y,0,w,h,w,.105);
    }
    if(i===count)continue;
    // A single masonry soffit, plus a stone moulding along each face.
    const shape=new T.Shape();shape.moveTo(0,-1);shape.lineTo(24,-1);shape.lineTo(24,-15);
    shape.lineTo(22,-15);shape.bezierCurveTo(22,.93,2,.93,2,-15);
    shape.lineTo(0,-15);shape.closePath();
    mesh(pier,new T.ExtrudeGeometry(shape,{depth:5.45,curveSegments:24,bevelSegments:2,bevelSize:.14,bevelThickness:.125}),0x965560,0,0,-2.725);
    for(let s of [-1,1]){
      const path=new T.CubicBezierCurve3(...[[2,-15],[2,.93],[22,.93],[22,-15]].map(([x,y])=>new T.Vector3(x,y,s*2.83)));
      mesh(pier,new T.TubeGeometry(path,28,.269,7,false),0xdc845d);
      for(let n=0;n<6;n++)box(pier,0x35263d,n*4,1.1,s*2.81,.218,1.92,.27);
      for(const y of [.78,1.73])box(pier,0x47324b,12,y,s*2.81,24,.211,.281);
      box(pier,0xd78365,12,-1.56,s*3.062,24,.315,.327);
    }
  }
}

export function startBridge(gantry,width){
  const main=0x33263e,steel=0x785468,white=0xffd293,gold=0xff9a30;
  const lamps=[];
  for(const s of [-1,1]){
    const pillar=group(gantry,s*(width+.42),0,0);
    box(pillar,main,0,1.01,0,1.63,2.21,1.938,.19);
    for(let k of [-1,1]){
      beam(pillar,steel,[.49*k,.81,0],[.388*k,7.872,0],.24,12);
      beam(pillar,white,[.49*k,.81,.11],[.388*k,7.872,.11],.146,12);
      box(pillar,gold,0,1.702*k+2.013,0,1.665,.269,1.952,.086);
    }
    box(pillar,main,0,4.27,0,1,5.817,.813,.096);
    for(let j=0;j<6;j++){
      const y=2.278+j*.621;
      box(pillar,steel,0,y,.455,1.012,.423,.26,.073).rotation.z=-s*.29;
      box(pillar,glow(j%2?0xffb448:0xffdd82),0,y,.599,.834,.25,.069,.027).rotation.z=-s*.29;
    }
    for(let y of [6.23,7.631]){
      beam(gantry,steel,[0,y,0],[s*11.521,y,0],.242,12);
      beam(gantry,white,[0,y,.152],[s*11.52,y,.152],.129,12);
    }
    for(let j=0;j<5;j++){
      const x=5.258+j*1.054;
      beam(gantry,main,[x*s,j%2?7.633:6.23,0],[(x+1.054)*s,j%2?6.23:7.633,0],.141);
    }
    box(pillar,main,0,6.952,0,1.482,2.142,1.492,.193);
    tube(pillar,steel,0,8.167,0,.441,.451,.354);
    ball(pillar,glow(0xff2540),0,8.432,0,.292);
    const bank=group(gantry,s*8.23,6.891,.42);
    box(bank,main,0,0,0,3.933,1.099,.721,.129);
    for(let j=-1;j<=1;j++){
      const x=1.246*j*s;
      tube(bank,steel,x,0,.4,.454,.47,.226,24).rotation.x=PI/2;
      tube(bank,0x1c1127,x,0,.531,.381,.391,.193,24).rotation.x=PI/2;
      const lens=tube(bank,new T.MeshBasicMaterial({color:0xff1c37}),x,0,.638,.314,.331,.142,32);
      lens.rotation.x=PI/2;lens.material.userData.neon=true;
      lens.userData.dynamic=true;
      lamps.push({lens,step:j+1});
    }
  }
  box(gantry,main,0,6.913,0,11.52,3.143,.921,.167);
  for(let y of [5.484,8.343])box(gantry,gold,0,y,.412,11.21,.114,.193,.045);
  return countdown=>{
    for(const {lens,step} of lamps){
      lens.material.color.set(!countdown?0x16ffcb:3-Math.ceil(countdown)>=step?0xff253c:0x531722);
    }
  };
}

export function railPost(post,s){
  const graphite=0x352c47,titanium=0x8b7586;
  const leg=group(post);leg.rotation.z=-s*.132;
  box(leg,graphite,0,.644,0,.441,1.302,.491,.083);
  box(leg,titanium,-s*.151,.63,0,.189,1.092,.343,.059);
  box(leg,glow(0xff92e8),-s*.253,.664,0,.031,.424,.165,.015);
  for(const y of [.253,1.025]){
    tube(leg,graphite,-s*.243,y,0,.088,.088,.057,12).rotation.z=PI/2;
    tube(leg,0xc1a3ae,-s*.277,y,0,.058,.058,.043,6).rotation.z=PI/2;
  }
  box(post,graphite,0,.091,0,.721,.198,.683,.065);
  box(post,graphite,.113*s,1.187,0,.641,.183,.622,.054);
  box(post,titanium,.113*s,1.281,0,.531,.037,.473,.018);
}

export const itemColor={shield:0x16efff,nitro:0xffb317,pulse:0xf34bff};
export function powerToken(base,type){
  const color=itemColor[type];
  const badge=group(base);
  mesh(badge,new T.TorusGeometry(1.142,.077,10,56),glow(color));
  for(let j=0;j<3;j++){
    const band=mesh(badge,new T.TorusGeometry(1.281,.041,8,19,1.76),glow(0xfcffce));
    band.rotation.z=j*2*PI/3;
  }
  const shape=new T.Shape();
  if(type==='shield'){
    shape.moveTo(0,.83);shape.lineTo(.717,.587);shape.bezierCurveTo(.725,-.141,.518,-.637,0,-.881);
    shape.bezierCurveTo(-.518,-.637,-.725,-.141,-.717,.587);shape.closePath();
  }else if(type==='nitro'){
    shape.moveTo(-.048,.88);
    for(const p of [[.59,.88],[.139,.209],[.67,.209],[-.427,-.938],[-.181,-.126],[-.591,-.126]])shape.lineTo(...p);
    shape.closePath();
  }else{
    for(let k=0;k<16;k++){
      const a=k*PI/8,r=k%2?.469:.914;
      if(!k)shape.moveTo(r,0);else shape.lineTo(r*Math.cos(a),r*Math.sin(a));
    }
    shape.closePath();
  }
  tube(badge,glow(0x201732),0,0,-.062,1.13,1.11,.126,36).rotation.x=PI/2;
  for(const [k,z,c] of [[1,0,glow(0xfffbea)],[.815,.091,glow(color)]]){
    const part=mesh(badge,new T.ExtrudeGeometry(shape,{depth:.08,bevelThickness:.037,bevelSize:.035,bevelSegments:3}),c,0,0,z);
    part.scale.set(k,k,1);
  }
  bake(badge);
  const aura=mesh(base,new T.SphereGeometry(1.35,36,24),new T.MeshPhongMaterial({color,transparent:true,opacity:.155,depthWrite:false}));
  return t=>{
    badge.rotation.y=Math.sin(2.42*t)*.37;badge.position.y=aura.position.y=.16*Math.sin(t*3.14);
  };
}

// Rosettes with folded leaves and pale, sun-bleached tips.
export function yucca(parent,seed){
  const rand=random(seed);
  const tint=[0x98ad35,0xbd9c27,0xa5bf38,0xf4ac23][Math.floor(rand()*4)];
  for(let i=0;i<9;i++){
    const angle=i*2.4,spread=.35+.76*i/9;
    const y=.79+rand()*.91-i*.036,w=.096+rand()*.113;
    const blade=loft(parent,0xffffff,[[0,0,.34],[.29,.116,1],[.673,.467,.65],[.942,.892,.21],[1,1,.031]]
      .map(([u,t,k])=>[[w*k,u*y,t*spread],[0,u*y,t*spread-.08*k],[-w*k,u*y,t*spread],[0,u*y,t*spread+.031*k]]));
    blade.rotation.y=angle;
    const colors=[];
    for(let j=0;j<7;j++)for(let k=0;k<4;k++){
      const tone=new T.Color(j===4||j===6?0xffce58:tint);
      tone.multiplyScalar((k===1?.61:.91)*(.33+Math.min(4,j)*.218));
      colors.push(tone.r,tone.g,tone.b);
    }
    blade.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  }
}
