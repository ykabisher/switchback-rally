import * as T from './vendor/three.js';
import {group,box,ball,beam,tube,glow,texture,mesh,loft,bake,PI} from './model.js';

const shadow=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(128,128,c=>{
  const g=c.createRadialGradient(64,64,10,64,64,64);
  g.addColorStop(0,'#0e0821ff');g.addColorStop(.54,'#140923f1');g.addColorStop(.78,'#25102976');g.addColorStop(1,'#23123000');
  c.fillStyle=g;c.fillRect(0,0,128,128);
})});
// Soft quantization keeps hand-painted light and shadow families readable
// as the sun moves from behind the driver to the front of the chassis.
function bodyFinish(){
  const paint=new T.MeshPhongMaterial({vertexColors:true,shininess:1,specular:0});
  paint.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 surfacePos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsurfacePos=position;');
    s.fragmentShader='varying vec3 surfacePos;\n'+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 worldN=inverseTransformDirection(normal,viewMatrix);
      vec3 toward=normalize(vViewPosition);
      float key=dot(worldN,normalize(vec3(.8,.68,-.52)));
      float expo=dot(worldN,normalize(vec3(-.25,1.,.44)));
      float day=smoothstep(-.09,.045,key);
      float plane=smoothstep(.24,.34,expo);
      float high=smoothstep(.75,.87,key);
      vec3 shade=vec3(.49,.43,.57)+vec3(.25,.225,.195)*plane;
      shade+=vec3(.34,.25,.145)*day+vec3(.18,.12,.056)*high;
      float edge=1.-clamp(dot(normal,toward),0.,1.);
      float warm=smoothstep(.51,.89,edge)*smoothstep(-.32,.51,key);
      vec3 base=diffuseColor.rgb;
      vec2 weave=vec2(surfacePos.x+surfacePos.z,surfacePos.y+.27*surfacePos.z)*212.;
      float mask=(1.-smoothstep(.043,.115,max(max(base.r,base.g),base.b)))*(1.-smoothstep(.65,3.6,length(fwidth(weave))));
      base*=1.+.145*mask*sin(weave.x+weave.y)*sin(weave.y-weave.x);
      float coat=smoothstep(.18,.66,max(max(base.r,base.g),base.b));
      vec3 falloff=mix(vec3(.82,.72,.91),vec3(1.),smoothstep(-.45,.22,worldN.y));
      outgoingLight=mix(base*shade*falloff,outgoingLight,.24);
      outgoingLight+=vec3(.49,.22,.065)*warm+vec3(.032,.018,.04)*smoothstep(.49,.8,edge);
      vec3 refl=inverseTransformDirection(reflect(-toward,normal),viewMatrix);
      float glint=smoothstep(.962,.995,dot(refl,normalize(vec3(.66,.55,-.49))));
      float sky=smoothstep(.21,.29,refl.y)*(1.-smoothstep(.34,.76,refl.y));
      outgoingLight+=vec3(.071,.044,.023)*smoothstep(.94,.99,worldN.y);
      outgoingLight+=(vec3(.43,.335,.194)*glint+vec3(.11,.091,.125)*sky)*(.09+coat*.91);
      outgoingLight+=vec3(.113,.061,.026)*coat*smoothstep(.83,.99,edge);
      #include <opaque_fragment>
    `);
  };
  return paint;
}

const ink=0x100e1e,carbon=0x262337,steel=0x554f69,silver=0xab9db0,ivory=0xfff8dd;
const aqua=()=>glow(0x12faff);

// Each station describes z, centre height, half width, half height,
// corner radius and (optionally) a lateral offset.
function shell(parent,col,stations,steps=4){
  const rings=stations.map(([z,y,w,h,r,x=0])=>{
    const points=[];
    for(let j=0;j<4;j++)for(let k=0;k<=steps;k++){
      const a=PI/2*(j+k/steps);
      points.push([x+(j===0||j===3?1:-1)*(w-r)+r*Math.cos(a),
        y+(j<2?1:-1)*(h-r)+r*Math.sin(a),z]);
    }
    return points;
  });
  return loft(parent,col,rings);
}
function ring(o,col,x,y,z,r,section,n=36){
  return mesh(o,new T.TorusGeometry(r,section,8,n),col,x,y,z);
}
function lens(o,col,x,y,z,r,h){
  const b=tube(o,col,x,y,z,r,r,h,36);b.rotation.x=PI/2;return b;
}
function axle(o,col,x,y,z,r,h,n=36){
  const b=tube(o,col,x,y,z,r,r,h,n);b.rotation.z=PI/2;return b;
}
function spring(o,s,z,trim){
  const mount=group(o,.867*s,.73,z);
  mount.rotation.z=s*.62;
  tube(mount,steel,0,0,0,.073,.073,.62);
  tube(mount,silver,0,-.18,0,.045,.045,.28);
  const path=[];
  for(let k=0;k<=80;k++){
    const a=k*PI/8;path.push(new T.Vector3(.087*Math.cos(a),.45*(k/80-.5),.087*Math.sin(a)));
  }
  mesh(mount,new T.TubeGeometry(new T.CatmullRomCurve3(path),80,.023,6,false),trim);
  for(const j of [-1,1])tube(mount,ink,0,.255*j,0,.123,.123,.06,16);
  return mount;
}

function tireFinish(){
  const mat=new T.MeshLambertMaterial({vertexColors:true});
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 surfacePos;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nsurfacePos=position;');
    s.fragmentShader='varying vec3 surfacePos;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 base=diffuseColor.rgb;
      vec3 worldN=inverseTransformDirection(normal,viewMatrix);
      outgoingLight=base*(.53+.58*max(0.,worldN.y)+.16*max(0.,worldN.x));
      #include <opaque_fragment>
    `);
    s.uniforms.spinSpeed=mat.userData.speed;
    s.fragmentShader='uniform float spinSpeed;\n'+s.fragmentShader.replace('vec3 base=diffuseColor.rgb;',`
      vec3 base=diffuseColor.rgb;
      float x=abs(surfacePos.x),r=length(surfacePos.yz);
      if(r>.45 && x<.323){
        float phase=atan(surfacePos.y,surfacePos.z);
        float tread=fract((phase+.52*x)*2.86479);
        float groove=smoothstep(.08,.16,tread)*(1.-smoothstep(.8,.94,tread));
        float wear=.5+.5*sin(phase*4.+x*9.);
        float line=1.-smoothstep(.008,.019,abs(x-.236));
        float moving=clamp(spinSpeed/39.,0.,1.);
        base*=mix(.46+groove*.86,.971,moving)*(.84+.34*wear);
        base+=vec3(.066,.054,.065)*line*(.46+wear);
        // Single asymmetric shoulder mark stays readable at speed.
        float arc=smoothstep(.928-.39*moving,.997,cos(phase-1.3*x));
        base+=vec3(.076,.052,.029)*arc*smoothstep(.17,.207,x)*(1.-moving*.59);
      }
    `);
  };
  mat.userData.speed={value:0};
  return mat;
}

function wheel(root,s,z,trim,paint,ground){
  const tire=group(root,1.245*s,.534,z);
  mesh(ground,new T.PlaneGeometry(1.87,2.48),shadow,1.245*s,.07,z).rotation.x=-PI/2;
  const disc=(c,x,r,w,n)=>axle(tire,c,x*s,0,0,r,w,n);
  // Swept shoulder, recessed bead, water channels and crown, all one casing.
  const half=[[.31,.283],[.343,.314],[.355,.365],[.353,.411],[.346,.452],
    [.332,.487],[.316,.509],[.29,.526],[.258,.536],[.214,.539],[.173,.54],
    [.168,.537],[.165,.524],[.155,.524],[.152,.537],[.146,.54],[.011,.541],
    [.007,.538],[.005,.523]];
  const profile=[...half,...half.slice().reverse().map(([x,r])=>[-x,r])].map(([x,r])=>new T.Vector2(r,-x));
  const casing=new T.LatheGeometry(profile,112);
  // Darken the recesses and carry the tread normal over the thin channel
  // walls. This also keeps tiny glints from aliasing during wheel spin.
  const {position,normal}=casing.attributes,tones=[];
  for(let j=0;j<position.count;j++){
    const x=Math.abs(position.getY(j)),r=Math.hypot(position.getX(j),position.getZ(j));
    const ao=x<.2&&r<.539?.24:1;
    tones.push(ao,ao,ao);
    if(x<.2)normal.setXYZ(j,position.getX(j)/r,0,position.getZ(j)/r);
  }
  casing.setAttribute('color',new T.Float32BufferAttribute(tones,3));
  mesh(tire,casing,0x332e40).rotation.z=-PI/2;
  for(const j of [-1,1]){
    ring(tire,0x1e182b,.354*j,0,0,.407,.006,48).rotation.y=PI/2;
    ring(tire,0x51475d,.35*j,0,0,.432,.005,48).rotation.y=PI/2;
    for(const [angle,arc,col] of [[0,1.37,trim],[1.46,.22,ivory],[3.35,.68,ivory]]){
      const marker=mesh(tire,new T.TorusGeometry(.429,.018,6,24,arc),col,s*.35*j,0,0);
      marker.rotation.set(angle,PI/2,0);
    }
  }
  disc(ink,0,.307,.64,48);
  disc(steel,.319,.319,.037,48);
  disc(ink,.338,.277,.033,48);
  ring(tire,trim,s*.349,0,0,.31,.031,48).rotation.y=PI/2;
  ring(tire,silver,s*.345,0,0,.265,.007).rotation.y=PI/2;
  disc(carbon,.362,.115,.061);disc(silver,.397,.074,.026,6);disc(ink,.412,.048,.012,6);
  for(let i=0;i<6;i++){
    const spoke=group(tire);spoke.rotation.x=i*PI/3;
    box(spoke,steel,s*.362,.183,.019,.053,.191,.066,.018).rotation.x=.28;
    box(spoke,trim,s*.394,.188,.019,.011,.123,.019).rotation.x=.28;
    axle(spoke,silver,s*.398,.094,0,.014,.014,6);
    box(spoke,0x8f8494,s*.355,.382,.015,.008,.019,.078).rotation.x=.27;
  }
  bake(tire,paint);
  return tire;
}

function makeBody(body,trim,i){
  shell(body,ink,[[-1.8,.4,.72,.072,.05],[-1.42,.42,.87,.18,.12],[-.44,.46,1,.237,.12],
    [.39,.46,1,.25,.12],[1.41,.47,.82,.26,.12],[1.75,.41,.74,.13,.07]]);
  shell(body,carbon,[[-1.68,.625,.69,.189,.12],[-1.43,.72,.82,.275,.13],[-.7,.78,.86,.39,.21],
    [-.51,.75,.82,.342,.16],[-.42,.68,.73,.18,.105],[.41,.68,.76,.19,.12],[.71,.74,.84,.328,.17],
    [1.41,.737,.84,.351,.13],[1.69,.68,.852,.221,.11]]);
  // Swept splitter, intake and the central colour panel.
  shell(body,steel,[[-1.951,.37,.89,.052,.032],[-1.84,.39,1.04,.075,.045],[-1.55,.42,.863,.069,.033]]);
  shell(body,trim,[[-1.965,.396,.884,.023,.014],[-1.861,.433,1.01,.031,.021],[-1.78,.47,.803,.028,.015]]);
  box(body,ink,0,.618,-1.686,1.16,.29,.23,.075);
  for(let n=-4;n<=4;n++)box(body,steel,.116*n,.61,-1.806,.021,.158,.017).rotation.z=n*.075;
  for(let n=0;n<2;n++)box(body,0x69637a,0,.563+n*.077,-1.809,1.036,.014,.018);
  shell(body,trim,[[-1.84,.76,.32,.053,.04],[-1.793,.79,.403,.084,.063],[-1.55,.905,.433,.094,.061],
    [-.89,1.093,.389,.101,.063],[-.737,1.123,.34,.098,.056],[-.691,1.12,.296,.065,.048]]);
  for(const x of [-.263,.263]){
    const sash=box(body,ink,x,1.107,-1.177,.057,.013,.708);
    sash.rotation.x=-.287;
  }
  numberPlate(body,i,0,1.135,-1.12,.442,-PI/2-.28,PI);
  for(const s of [-1,1]){
    // Padded cockpit sides, lap harness and articulated knee guards.
    box(body,ink,s*.523,.987,-.014,.162,.326,.913,.079).rotation.x=.121;
    beam(body,carbon,[s*.223,1.086,-.093],[s*.258,1.137,-.495],.134,24);
    ball(body,trim,s*.249,1.117,-.462,.142);
    beam(body,steel,[s*.604,.937,-.52],[s*.644,1.12,.367],.043,16);
    for(const j of [0,1]){
      lens(body,silver,s*(.487+.28*j),.362,-1.962,.036,.028);
      lens(body,ink,s*(.487+.28*j),.362,-1.979,.015,.009);
    }
  }
  // Mid-mounted unit under the split wing.
  shell(body,steel,[[.429,1,.47,.26,.17],[.71,1.04,.593,.35,.2],[1.25,1.047,.593,.35,.19],
    [1.59,1.04,.508,.284,.143],[1.704,.945,.411,.181,.084]]);
  shell(body,carbon,[[.745,1.329,.29,.076,.051],[1.23,1.338,.351,.094,.05],
    [1.341,1.291,.342,.094,.051],[1.641,1.129,.326,.079,.042]]);
  for(let j=0;j<5;j++)box(body,ink,0,1.421, .831+j*.088,.492,.024,.047,.011);
  box(body,ink,0,1.201,1.586,.578,.155,.065,.03).rotation.x=.54;
  for(let n=-2;n<=2;n++)box(body,steel,.092*n,1.207,1.619,.021,.125,.03).rotation.x=.54;
  // Rear valance and recessed running lights.
  shell(body,steel,[[1.44,.657,.814,.237,.12],[1.636,.663,.921,.216,.1],[1.768,.65,.895,.18,.076]]);
  box(body,ink,0,.636,1.774,.793,.341,.139,.087);
  box(body,0x0a576f,0,.653,1.84,.612,.178,.05,.025);
  box(body,aqua(),0,.663,1.87,.533,.128,.021,.01);
  box(body,carbon,0,.373,1.728,.631,.158,.193,.041);
  for(let j=-2;j<=2;j++)box(body,ink,.139*j,.312,1.72,.031,.136,.373,.011).rotation.x=-.19;
  box(body,ink,0,1.104,.446,1.013,.829,.31,.145).rotation.x=.12;
  box(body,steel,0,1.41,.49,.77,.222,.252,.102);
  for(const s of [-1,1]){
    // Angular wheel pods with inset DRLs and shoulder vents.
    const pod=group(body,s*.684,0,0);
    shell(pod,trim,[[-1.793,.733,.211,.129,.075],[-1.719,.755,.259,.19,.087],
      [-1.47,.806,.259,.213,.094],[-.82,.936,.207,.217,.09],[-.601,.943,.161,.124,.081]]);
    box(pod,ink,0,.74,-1.789,.383,.207,.084,.042).rotation.x=-.19;
    for(const j of [-1,1])box(pod,glow(0xfff7c9),j*.078,.75,-1.837,.116,.084,.021,.009);
    box(pod,glow(0xffa023),0,.664,-1.823,.237,.019,.019);
    for(let j=0;j<4;j++)box(pod,carbon,0,1.053+j*.021,-1.29+j*.095,.251,.019,.048).rotation.x=-.217;
    beam(body,steel,[s*.88,.454,-1.864],[s*.769,.604,-1.756],.049);
    const side=group(body,s*.903,0,0);
    shell(side,trim,[[-.68,.706,.112,.183,.082],[-.392,.662,.296,.201,.126],
      [.233,.694,.325,.268,.102],[.492,.787,.184,.212,.079]]);
    box(side,carbon,s*.292,.661,-.005,.082,.256,.673,.041).rotation.z=-s*.096;
    for(let j=0;j<4;j++)box(side,steel,s*.335,.68,j*.096-.123,.027,.176,.032).rotation.x=.36;
    beam(body,steel,[s*.58,.546,-1.01],[s*1.3,.531,-1.01],.099);
    beam(body,steel,[s*.59,.52,1.08],[s*1.3,.53,1.08],.107);
    box(body,ink,s*.64,.693,1.761,.476,.238,.097,.048);
    box(body,0x9c1435,s*.64,.694,1.804,.41,.189,.049,.023);
    for(let j=-1;j<=1;j++){
      box(body,glow(0xff1539),s*.64+j*.117,.689,1.837,.105,.116,.023,.011);
      box(body,glow(0xff9996),s*.64+j*.117,.724,1.85,.103,.025,.012);
    }
    for(const [z,r,h,c] of [[1.68,.177,.29,ink],[1.812,.156,.074,silver],[1.857,.145,.075,carbon],
        [1.895,.119,.029,ink],[1.913,.081,.019,aqua()]]){
      lens(body,c,s*.49,.43,z,r,h);
    }
    ring(body,aqua(),s*.49,.43,1.908,.112,.009);
    // Bent wing pylons, two-element airfoil, contrasting end fences.
    const rise=[.134,.25,.09,.213][i];
    beam(body,ink,[s*.571,.84,1.451],[s*.323,1.232,1.451],.122,8);
    beam(body,trim,[s*.519,.859,1.723],[s*.307,1.116,1.723],.078,12);
    beam(body,trim,[s*.314,1.116,1.723],[0,1.116,1.723],.078,12);
    box(body,ink,s*.185,.956,1.708,.344,.121,.093,.039);
    for(let k=0;k<4;k++)box(body,steel,s*(.045+k*.077),.956,1.761,.031,.092,.027).rotation.z=s*.28;
    lens(body,silver,s*.564,.883,1.733,.036,.048);
    const wing=group(body,s*.408,1.249,1.241);
    wing.rotation.z=s*rise;
    for(const [col,y,z,w,h,d] of [[ink,-.052,.032,1.049,.077,.516],[trim,.021,0,1.078,.124,.517],
        [trim,.089,.202,1.068,.065,.113],[ink,.096,.238,1.049,.021,.052]]){
      const f=box(wing,col,s*.502,y,z,w,h,d,.026);f.rotation.x=-.095;
    }
    for(const x of [.631,.753])box(wing,i?ivory:carbon,s*x,.095,-.068,.065,.015,.364).rotation.set(-.092,s*.29,0);
    box(wing,trim,s*.997,.034,0,.102,.378,.653,.047).rotation.set(-.179,0,-s*.12);
    box(wing,carbon,s*1.048,.037,0,.024,.189,.488,.011).rotation.set(-.179,0,-s*.12);
    for(let j=0;j<2;j++)axle(wing,silver,s*1.072,.04,j*.276-.138,.026,.016,6);
  }
}

function numberPlate(parent,i,x,y,z,size,angle=0,spin=0){
  const map=texture(512,512,c=>{
    c.fillStyle='#171524';c.beginPath();c.roundRect(26,74,460,364,72);c.fill();
    c.strokeStyle='#fff6dd';c.lineWidth=12;c.stroke();
    c.font='268px Racing';c.textAlign='center';c.fillStyle='#fff6dd';c.fillText('0'+(i+1),251,350);
  });
  const o=mesh(parent,new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({map,transparent:true,alphaTest:.25}),x,y,z);
  o.rotation.set(angle,0,spin);
}

function helmet(head,i,color,trim,paint){
  // Superellipsoid shell. UVs are projected across the crown so paint
  // stripes follow the curvature without narrowing above the ears.
  const w=[.671,.719,.695,.651][i],h=[.467,.421,.452,.459][i];
  const power=[.68,.49,.63,.62][i],pow=x=>Math.sign(x)*Math.pow(Math.abs(x),power);
  const geo=new T.BufferGeometry(),p=[],uv=[],idx=[];
  const rows=48,cols=80;
  for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
    const a=PI*(j/rows-.5),b=2*PI*(k/cols-.5);
    const x=w*pow(Math.cos(a)*Math.sin(b)),y=h*pow(Math.sin(a)),z=.535*pow(Math.cos(a)*Math.cos(b));
    p.push(x,y,z);uv.push(.5+x/(2*w),.5+Math.atan2(y,Math.abs(z)+.0001)/PI);
    const n=j*(cols+1)+k;
    if(j&&k)idx.push(n-cols-2,n-cols-1,n,n-cols-2,n,n-1);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();
  const map=texture(1536,1024,(c,W,H)=>{
    const base='#'+color.toString(16).padStart(6,'0');
    const g=c.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#fff9df');g.addColorStop(.1,base);g.addColorStop(.7,base);
    g.addColorStop(1,['#db6600','#980b43','#2b2b9e','#e085ba'][i]);
    c.fillStyle=g;c.fillRect(0,0,W,H);
    for(const x of [256,1280]){
      c.fillStyle='#2c153556';c.fillRect(x,0,7,H);
      c.fillStyle='#ffffff77';c.fillRect(x+7,0,5,H);
    }
    const band=(x,w,col)=>{c.fillStyle=col;c.fillRect(x,0,w,H)};
    if(i===0){
      band(957,143,'#fff5cf');band(1128,44,'#fff5cf');band(939,12,'#f27319');
    }else if(i===1){
      band(667,202,'#391934');band(754,28,'#fc3458');
    }else if(i===2){
      band(481,573,'#0845ac');band(566,403,'#fffafa');band(733,69,'#0c5eeb');
    }else{
      for(let x of [293,1060]){band(x,178,'#fc6ab4');band(x+66,47,'#eceaff')}
    }
    c.fillStyle='#2f11374f';c.fillRect(0,686,W,9);c.fillStyle='#ffffff6c';c.fillRect(0,695,W,5);
  });
  const helmetPaint=paint.clone();helmetPaint.vertexColors=false;helmetPaint.map=map;
  helmetPaint.onBeforeCompile=paint.onBeforeCompile;
  mesh(head,geo,helmetPaint);
  // A rear service cover and heat sink, never a second face.
  box(head,carbon,0,-.251,.445,.57,.123,.097,.047).rotation.x=-.35;
  for(let k=-2;k<=2;k++)box(head,steel,k*.086,-.244,.502,.046,.078,.016).rotation.x=-.35;
  numberPlate(head,i,i===0?-.077:0,.04,.542,.351);
  const glass=group(head,0,.009,-.404);
  shell(glass,ink,[[-.217,0,.482,.276,.141],[-.196,0,.535,.318,.164],
    [-.132,0,.564,.334,.174],[-.062,0,.591,.347,.19],[.151,0,.559,.304,.162]],8);
  const film=texture(1024,512,(c,w,h)=>{
    c.beginPath();c.roundRect(0,0,w,h,143);c.clip();
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#47425d');g.addColorStop(.22,'#151732');g.addColorStop(.83,'#080a1c');g.addColorStop(1,'#21253c');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.fillStyle='#d8ffff08';for(let y=0;y<h;y+=8)c.fillRect(0,y,w,2);
    c.fillStyle='#ffedff23';c.beginPath();c.moveTo(0,0);c.lineTo(635,0);c.quadraticCurveTo(118,44,0,213);c.fill();
  });
  mesh(glass,new T.PlaneGeometry(.963,.549),new T.MeshBasicMaterial({map:film,transparent:true,alphaTest:.4}),0,0,-.219).rotation.y=PI;
  for(const s of [-1,1]){
    const eyes=group(glass,s*.203,.012,-.234);
    if(i===3){
      for(const j of [-1,1])box(eyes,aqua(),.056*j,0,0,.048,.179,.036,.018).rotation.z=j*.748;
    }else{
      const lamp=i===1?glow(0xffba20):aqua();
      eyes.rotation.z=i===1?s*.382:0;
      const r=i===1?.046:.061;
      const diode=mesh(eyes,new T.CapsuleGeometry(r,i===1?.224:.163,8,24),lamp);
      diode.scale.z=.43;
      if(i===1)diode.rotation.z=PI/2;
    }
    const ear=group(head,w*s,-.04,0);
    ear.scale.setScalar(i===2?1.32:1);
    for(const [x,r,t,c] of [[-.056,.253,.178,ink],[.032,.222,.075,steel],[.076,.202,.088,i===2?ivory:color],
      [.12,.139,.023,carbon],[.139,.103,.018,ink],[.15,.058,.012,steel]])axle(ear,c,x*s,0,0,r,t,48);
    for(let k=0;k<6;k++)axle(ear,steel,.124*s,.169*Math.cos(k*PI/3),.169*Math.sin(k*PI/3),.011,.012,6);
    if(i===1){
      const horn=group(head,s*.636,.157,.013);horn.rotation.z=-s*.28;
      shell(horn,trim,[[-.145,.198,.074,.227,.061],[-.092,.247,.112,.301,.088],[.089,.254,.115,.318,.092],[.163,.232,.071,.216,.061]]);
      tube(horn,0xff7424,0,.59,0,.014,.11,.34,12);
      tube(horn,carbon,0,.09,0,.143,.152,.105,16);
    }else if(i===3){
      const earTop=group(head,s*.465,.303,0);earTop.rotation.z=-s*.311;
      for(const [z,r,h,c] of [[0,.277,.623,ivory],[-.072,.181,.473,0xf249a8],[.068,.152,.401,trim]]){
        const sections=[[0,1],[.32,.83],[.93,.152],[1,.066]];
        loft(earTop,c,sections.map(([u,k])=>Array.from({length:12},(_,n)=>
          [r*k*Math.sin(n*PI/6),h*u,z*(1-u)+r*k*.63*Math.cos(n*PI/6)])));
      }
    }
  }
  if(!i||i===2){
    const stalk=group(head,i?.464:-.63,.088,.02);stalk.rotation.z=i?-.44:.214;
    tube(stalk,ink,0,.303,0,.031,.057,.612,20);
    for(const y of [.121,.487,.529])tube(stalk,y<.3?steel:color,0,y,0,.056,.056,.026,16);
    tube(stalk,ink,0,.59,0,.091,.073,.092,24);
    ball(stalk,aqua(),0,.679,0,.107);ball(stalk,glow(0xfffeed),-.041,.722,.086,.024);
  }
  bake(head,paint);
}

function shield(root){
  const material=new T.ShaderMaterial({
    uniforms:{time:{value:0},impact:{value:0},fade:{value:0}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec3 p,n,eye;
      void main(){
        p=position;
        vec4 loc=modelViewMatrix*vec4(p,1.);
        n=normalMatrix*normal;eye=-loc.xyz;
        gl_Position=projectionMatrix*loc;
      }`,
    fragmentShader:`uniform float time,impact,fade;
      varying vec3 p,n,eye;
      float hex(vec2 q){
        vec2 cell=vec2(1.,1.73205);
        vec2 a=mod(q,cell)-.5*cell,b=mod(q+.5*cell,cell)-.5*cell;
        vec2 d=abs(dot(a,a)<dot(b,b)?a:b);
        return max(dot(d,vec2(.5,.866)),d.x);
      }
      void main(){
        float edge=pow(1.-clamp(dot(normalize(n),normalize(eye)),0.,1.),2.);
        vec2 arc=vec2(atan(p.x,p.z),asin(clamp(p.y,-1.,1.)));
        float seam=smoothstep(.467,.497,hex(arc*4.45634));
        float wave=pow(.5+.5*cos(11.*p.y-time*6.),8.);
        float a=.028+.89*edge+seam*(.086+.34*edge+.28*wave)+.135*wave;
        vec3 tint=mix(vec3(.015,.57,1.),vec3(.27,1.,1.),edge+wave*.4);
        gl_FragColor=vec4(tint+impact*vec3(.77,.36,.49),fade*(a+impact*(.16+.35*seam)));
      }`
  });
  const o=mesh(root,new T.SphereGeometry(1,64,36),material,0,1.27,0);
  o.visible=false;
  return o;
}

export function makeKart(parent,{i,color,trim}){
  const paint=bodyFinish();
  const base=group(parent),root=group(base),ground=group(base),body=group(root),wheels=[],arms=[];
  const rubber=tireFinish();
  mesh(ground,new T.PlaneGeometry(5.2,5.3),shadow,0,.046,0).rotation.x=-PI/2;
  for(const s of [-1,1])for(const z of [-1.03,1.08])wheels.push(wheel(root,s,z,trim,rubber,ground));
  const shocks=wheels.map(wheel=>{
    const mount=spring(root,Math.sign(wheel.position.x),wheel.position.z<0?-.88:.817,trim);
    bake(mount,paint);
    return mount;
  });
  makeBody(body,trim,i);
  beam(body,steel,[0,.845,-1.04],[0,1.411,-.731],.077);
  const column=group(root,0,1.421,-.735);column.rotation.x=.414;
  const control=ring(column,ink,0,0,0,.508,.052,48);control.scale.y=.665;
  box(column,steel,0,-.03,0,.983,.082,.089,.036);
  box(column,steel,0,-.188,0,.098,.298,.083,.033);
  lens(column,carbon,0,0,0,.129,.15);lens(column,trim,0,0,-.086,.078,.031);
  for(const s of [-1,1])box(column,trim,s*.44,.163,0,.074,.07,.085,.026).rotation.z=-s*.85;
  bake(body,paint);bake(column,paint);
  const driver=group(root,0,1.03,-.1), cab=group(driver),head=group(driver,0,1.17,0);
  shell(cab,color,[[-.326,.363,.236,.221,.122],[-.242,.365,.353,.299,.169],
    [-.065,.354,.408,.351,.205],[.173,.354,.386,.343,.2],[.289,.352,.287,.256,.177]],6);
  box(cab,carbon,0,.341,.283,.516,.472,.146,.071);
  for(let n=0;n<3;n++)box(cab,steel,0,.277+n*.071,.362,.315,.029,.017);
  box(cab,ink,0,.338,-.317,.302,.225,.091,.044);
  box(cab,trim,0,.335,-.365,.194,.073,.021);
  for(const [y,r,c] of [[.64,.28,carbon],[.701,.186,ink],[.768,.236,steel]])tube(cab,c,0,y,0,r,r,.09,28);
  bake(cab,paint);
  for(const s of [-1,1]){
    const arm=group(driver,s*.368,.493,0);
    const joint=[s*.272,-.166,-.159],grip=[s*.134,-.118,-.636];
    ball(arm,carbon,0,0,0,.167);
    beam(arm,color,[s*.066,-.04,-.033],joint,.139,24);
    ball(arm,ink,...joint,.141);
    axle(arm,steel,s*.39,-.166,-.159,.078,.064);
    beam(arm,color,[s*.252,-.155,-.232],grip,.127,24);
    for(const u of [.3,.738]){
      const a=new T.Vector3(...joint),b=new T.Vector3(...grip);
      beam(arm,carbon,a.clone().lerp(b,u).toArray(),a.lerp(b,u+.114).toArray(),.136,20);
    }
    box(arm,carbon,...grip,.237,.263,.217,.105);
    for(let n=-1;n<=1;n++)box(arm,steel,grip[0],grip[1]+n*.064,grip[2]-.099,.17,.057,.076,.026);
    ball(arm,ink,grip[0]-s*.103,grip[1]+.061,grip[2]-.048,.064);
    bake(arm,paint);arms.push(arm);
  }
  helmet(head,i,color,trim,paint);
  root.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.castShadow=true});
  const bubble=shield(root);
  return {root:base,rig:root,ground,body,driver,head,arms,bubble,wheels,shocks,column,rubber};
}

