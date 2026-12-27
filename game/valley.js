import * as T from './vendor/three.js';
import {group,mesh,loft,PI} from './model.js';

const TAU=PI*2;
function stream(seed){
  let n=1+Math.abs(Math.trunc(seed*10321))%2147483646;
  return ()=> (n=n*16807%2147483647)/2147483647;
}
const palette=[0xd05c43,0xb94947,0xe06a47,0xea774e,0xde5341];

// Each line is a bedding plane. A wide talus fan gives way to an
// interrupted cliff face and a pair of thin overhanging cap-rock shelves.
const broad=[[0,1.44,.59],[.32,1.15,.68],[.43,.968,.89],[.475,.883,.72],
  [.553,.827,.86],[.576,.774,1],[.579,.704,.64],[.72,.638,.74],
  [.74,.655,1.01],[.755,.588,.76],[.914,.562,.98],[.92,.537,.58],
  [.946,.535,.76],[.95,.577,1.07],[.989,.567,1.15],[1,.529,1.24]];
const needle=[[0,1.53,.63],[.45,1.31,.7],[.57,.959,.87],[.60,.88,.64],
  [.72,.663,.89],[.802,.641,.75],[.814,.54,.92],[.922,.48,.63],
  [.942,.565,1.03],[.986,.554,1.14],[1,.47,1.22]];
const fan=[[0,1.52,.54],[.42,1.21,.7],[.73,.895,.86],[.81,.76,.86],
  [.85,.64,.57],[.986,.593,1.04],[1,.489,1.22]];
function pillar(parent,rand,x,z,high,radius,profile,aspect,segments,angle){
  const exponent=.43+rand()*.37,superellipse=v=>Math.sign(v)*Math.abs(v)**exponent;
  const tilt=(rand()-.5)*radius*.147,skew=(rand()-.5)*radius*.21;
  const outline=Array.from({length:segments},(_,j)=>{
    const a=(j+rand()*.37)*TAU/segments;
    const groove=rand()**3;
    const r=1-groove*.145;
    return [r*superellipse(Math.sin(a)),r*superellipse(Math.cos(a))*aspect,groove,rand()-.5];
  });
  const rings=profile.map(([u,r])=>outline.map(([a,b,g,t])=>{
    const w=radius*(r+.024*rand()+.07*t*(1-u));
    return [w*a+skew*u,high*u+a*tilt+Math.min(high*.027,1.6)*t,w*b];
  }));
  const o=loft(parent,palette[Math.floor(rand()*palette.length)],rings);
  o.position.set(x,0,z);o.rotation.y=angle;
  const colors=[];
  for(let j=0;j<profile.length+2;j++){
    const k=j===profile.length?0:Math.min(j,profile.length-1);
    for(const [,,g] of outline){
      const shade=profile[k][2]*(1-.31*g);
      colors.push(shade,shade*(.8+.21*profile[k][0]),.8*shade+.17);
    }
  }
  o.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
}

// Asymmetric, clustered formations with common strata and eroded spurs.
// Base level extends below the lowest point of the river bed.
export function mesa(parent,x,z,y,r,h,kind='massif'){
  const rand=stream(x+z*13.48),base=group(parent,x,-57,z);
  const crown=y+h+57,angle=rand()*TAU;
  const thin=kind==='spire',low=kind==='shelf';
  const spread=thin?.707:low?1.14:.825;
  base.rotation.y=angle;
  pillar(base,rand,0,0,crown,r*spread,thin?needle:low?fan:broad,.64+.26*rand(),thin?14:28,.06);
  const count=thin?4:low?5:10;
  for(let j=0;j<count;j++){
    const a=TAU*(j+rand()*.69)/count;
    const prominence=rand(),f=(.48+.4*rand())*spread;
    const height=crown*(.516+.44*prominence);
    const w=spread*r*(.246+.204*rand());
    pillar(base,rand,Math.sin(a)*f*r,Math.cos(a)*f*r*.79,height,w,
      prominence>.65?needle:fan,.58+.61*rand(),10,rand()*.68-.34);
  }
}

// Two continuous serrated skylines beyond the modeled rock formations.
// Shared edges prevent gaps against the sky even from the top of a jump.
function skyline(parent,distance,rise,seed){
  const rand=stream(seed),N=720,pos=[],rgb=[],idx=[];
  const phase=rand()*TAU;
  let rough=0;
  const shelf=new Float32Array(N);
  for(let i=0;i<N;){
    const n=6+Math.floor(rand()*28),h=rand()**2;
    for(let j=0;j<n&&i<N;j++,i++)shelf[i]=h*(.45+.55*Math.min(j,n-j,3)/3);
  }
  for(let i=0;i<N;i++){
    const a=i*TAU/N;
    rough=.79*rough+.21*(rand()-.5);
    const d=distance+44*Math.sin(11*a+phase)+17*Math.sin(28*a)+7*rand();
    const h=rise*(.43+.14*Math.sin(7*a+phase)+.16*Math.sin(13*a)+
      .087*Math.cos(31*a)+.41*shelf[i]+.47*rough);
    for(const [setback,y,c] of [[-124,-69,0x7d3659],[-56,h*.58,0x873f63],
        [-31,h*.72,0x833952],[-12,h*.964,0xa5555b],[0,h,0xff9866]]){
      pos.push(-146+(d+setback)*Math.sin(a),y,112+(d+setback)*Math.cos(a));
      const color=new T.Color(c).multiplyScalar(.89+.08*Math.sin(a*46)+rand()*.065);
      rgb.push(color.r,color.g,color.b);
    }
    for(let j=0;j<4;j++){
      const k=i*5+j,b=((i+1)%N)*5+j;
      idx.push(k,k+1,b,b,k+1,b+1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(idx);g.computeVertexNormals();
  mesh(parent,g,new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide}));
}

function riverBed(parent){
  // Broad rolling steps drop into a serpentine river in the deepest gorge.
  const positions=[],idx=[],colors=[],num=235;
  const shore=(z)=>-238+Math.sin(z*.017)*42+Math.sin(z*.04)*13;
  const section=[[-850,26],[-123,24],[-83,19],[-81,14],[-52,13],[-35,8],[-33,4],
    [-16,2],[-13,0],[13,0],[16,2],[33,4],[35,8],[52,13],[81,14],[83,19],[125,24],[940,26]];
  for(let n=0;n<=num;n++){
    const z=n*5-426;
    for(let i=0;i<section.length;i++){
      const [w,y]=section[i],x=shore(z)+w*(1+.113*Math.sin(z*.071)+.035*Math.sin(z*.17));
      const h=y*(1+.048*Math.sin(z*.063+w*.53)+.084*Math.cos(z*.022+w*.18));
      positions.push(x,h-49,z);
      const col=new T.Color(i===8||i===9?0xffac66:i%2?0xbf5c51:0x8a374c);
      colors.push(col.r,col.g,col.b);
      if(i&&n){
        const b=positions.length/3-1,a=b-section.length;
        idx.push(a-1,b-1,a,a,b-1,b);
      }
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();
  const bed=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  bed.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 bed;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbed=position;');
    s.fragmentShader='varying vec3 bed;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float strata=sin(bed.x*.11+bed.z*.02+sin(bed.z*.077)*2.);
      outgoingLight*=.71+.095*strata;
      if(bed.y<-48.96){
        float sparkle=sin(bed.z*1.21+sin(bed.x*.52)*1.33);
        outgoingLight=mix(vec3(.49,.206,.32),vec3(1.,.618,.29),.46+.31*sparkle);
      }
      #include <opaque_fragment>
    `);
  };
  mesh(parent,g,bed);
}

export function terrain(scene,rocks){
  const outer=group(scene);outer.name='Outer ranges';
  skyline(outer,1000,110,41);skyline(outer,787,79,218);
  riverBed(outer);
  // Siting leaves a lower notch underneath the disc on the first straight.
  for(const [x,z,r,h,type] of [
    [-379,-25,39,101],[-264,-163,35,118,'spire'],[-198,-164,76,81,'shelf'],
    [-130,-237,51,108],[-18,-217,106,75,'shelf'],[114,-164,52,108],
    [162,-146,24,86,'spire'],[190,-138,16,63,'spire'],[264,-171,67,52,'shelf'],
    [310,-29,44,88],[361,67,35,113,'spire'],[407,128,96,101],
    [361,254,57,107],[337,330,76,79,'shelf'],[273,424,37,97,'spire'],
    [202,488,94,132],[86,501,81,84,'shelf'],[-26,515,50,102],
    [-125,537,39,142,'spire'],[-211,453,54,85],[-259,437,32,89,'spire'],
    [-347,340,74,76,'shelf'],[-361,213,52,103],[-444,247,67,114],
    [-413,62,35,79,'spire'],[-359,51,19,72,'spire'],[-313,25,19,61,'spire'],
    [-590,189,69,118],[-568,69,31,99,'spire'],[-642,-28,75,127],
    [-548,-186,61,108],[-396,-215,37,118,'spire'],[-338,-253,78,82]
  ])mesa(rocks,x,z,-44,r,h,type);
  // Low shelves under the viaducts close the gaps between bridge feet.
  const rand=stream(110);
  for(let k=0;k<37;k++){
    const a=k*TAU/37,d=283+rand()*48;
    const x=Math.cos(a)*d,z=165+Math.sin(a)*d;
    if(x<-167)continue;
    mesa(rocks,x,z,-44,27+rand()*32,27+rand()*15,'shelf');
  }
}
