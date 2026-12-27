import * as T from './vendor/three.js';
import {group,mesh,box,beam,tube,glow,bake,PI} from './model.js';
import {mesa} from './valley.js';

const ink=0x281d35, iron=0x533047, brass=0xee9342;
function portal(bridge,rocks,s,end){
  const mouth=group(bridge,end,0,0);
  mouth.rotation.y=s*PI/2;
  bridge.updateWorldMatrix(true,true);
  const p=mouth.localToWorld(new T.Vector3(0,0,-10.5));
  mesa(rocks,p.x,p.z,-51,16,69+p.y);
  // Retaining walls flank the semicircular stone lintel.
  box(mouth,iron,0,-.86,-1.6,14.4,16.82,5.2,.38);
  box(mouth,0x25152d,0,2.97,1.1,6.32,5.67,.24);
  tube(mouth,0x25152d,0,5.46,1.1,3.16,3.16,.24,32).rotation.x=PI/2;
  for(let j=0;j<15;j++){
    const a=(j+.5)*PI/15;
    box(mouth,j%2?0xab5d55:0xbf7260,3.6*Math.cos(a),5.46+3.6*Math.sin(a),.7,1.01,.805,1.31,.055).rotation.z=a;
  }
  for(const dir of [-1,1]){
    box(mouth,0x9c524e,3.6*dir,2.88,.7,1,5.19,1.31,.059);
    box(mouth,0xe89161,3.6*dir,5.372,.848,1.4,.37,1.414,.066);
    box(mouth,glow(0xffcb59),3.6*dir,3.53,1.38,.272,.774,.085);
    box(mouth,0x794356,dir*5.428,2.42,.52,1.293,7.38,1.31,.118);
  }
}
function coach(train,i){
  const car=group(train,-i*14.3,0,0);
  const paint=i?0x184050:0xde3138;
  box(car,ink,0,.86,0,14.4,.58,3.65,.18);
  box(car,paint,0,2.29,0,13.86,2.72,4.143,.33);
  box(car,0xffc16e,0,3.56,0,13.54,.43,4.201,.128);
  box(car,iron,0,3.976,0,13.26,.714,3.88,.322);
  box(car,ink,-2.766,4.39,0,4.5,.271,2.28,.124);
  for(const s of [-1,1]){
    box(car,brass,0,1.46,s*2.065,13.68,.213,.113);
    box(car,ink,-.09,2.607,s*2.04,13.172,1.05,.162,.068);
    for(let j=0;j<8;j++){
      box(car,glow(j%3?0xffda85:0xff9d47),j*1.593-5.589,2.632,s*2.13,1.231,.73,.063,.029);
    }
    for(const x of [-5.37,-3.77,3.77,5.37]){
      tube(car,ink,x,.57,s*1.65,.69,.69,.44,12).rotation.x=PI/2;
      tube(car,iron,x,.57,s*1.899,.347,.347,.108,10).rotation.x=PI/2;
    }
  }
  if(i)return;
  box(car,0xf24030,6.75,1.647,0,3.19,1.86,4.09,.561);
  box(car,ink,6.96,2.971,0,.34,.91,3.25,.16).rotation.z=.115;
  for(const s of [-1,1]){
    tube(car,glow(0xfff6cc),8.29,1.91,1.34*s,.359,.359,.303,16).rotation.z=PI/2;
    box(car,glow(0xffbe43),8.301,1.24,.811*s,.112,.286,1.779).rotation.x=-s*.244;
  }
}
function express(scene,bridge,span,delay){
  const train=group(scene);
  for(let j=0;j<5;j++)coach(train,j);
  bake(train);
  const start=bridge.position.clone(),axis=new T.Vector3(1,0,0).applyQuaternion(bridge.quaternion);
  train.quaternion.copy(bridge.quaternion);
  // Clip the train at each portal so it disappears inside the cliff from
  // every viewing angle, even from the hairpin behind the bridge.
  train.traverse(o=>{
    if(!o.isMesh)return;
    const mat=o.material;
    mat.onBeforeCompile=s=>{
      s.uniforms.start={value:start};s.uniforms.axis={value:axis};s.uniforms.span={value:span};
      s.vertexShader='uniform vec3 start,axis;varying float trackX;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ntrackX=dot((modelMatrix*vec4(transformed,1.)).xyz-start,axis);');
      s.fragmentShader='uniform float span;varying float trackX;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\nif(trackX<1.19||trackX>span-1.19)discard;');
    };
  });
  return time=>{
    const d=(time*14.3+delay)%(span+194)-15;
    train.visible=d>-10&&d<span+67;
    train.position.copy(start).addScaledVector(axis,d);train.position.y+=.54;
  };
}
export function railway(scene,bridge,rocks,count,index){
  const span=count*24;
  portal(bridge,rocks,1,0);portal(bridge,rocks,-1,span);
  for(const s of [-1,1])beam(bridge,ink,[0,.451,1.64*s],[span,.451,1.64*s],.116,6);
  if(index>1)return null;
  return express(scene,bridge,span,index?461:177);
}
