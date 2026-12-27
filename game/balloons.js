import * as T from './vendor/three.js';
import {group,box,tube,beam,mesh,bake,PI} from './model.js';

// Individual gores meet along slightly recessed seams. Each strip has a
// curved cross section and a different accent through the equatorial band.
function aerostat(parent,scheme){
  const shape=group(parent),N=16;
  const profile=[[-9.6,1.44],[-9.18,1.63],[-7.86,2.33],[-5.21,4.59],
    [-3.13,6.06],[-1.58,6.714],[.27,7.118],[2.25,7.14],[3.72,6.749],
    [5.35,5.881],[6.74,4.39],[7.61,2.41],[7.81,.89],[7.82,.01]];
  const pos=[],rgb=[],idx=[];
  for(let n=0;n<N;n++){
    for(let i=0;i<profile.length-1;i++){
      const start=pos.length/3;
      const col=new T.Color(i<2?0x531c3c:i===7||i===4?scheme[2]:i===5||i===6?scheme[(n+1)%2]:scheme[n%2]);
      for(const row of [i,i+1]){
        const [y,r]=profile[row];
        for(let j=0;j<=6;j++){
          const theta=(n+j/6)*2*PI/N;
          const curve=Math.sin(j*PI/6),radius=r*(.968+.046*curve);
          pos.push(radius*Math.sin(theta),y,radius*Math.cos(theta));
          const k=(.72+.28*curve)*(.78+.22*row/13);
          rgb.push(col.r*k,col.g*k,col.b*k);
          if(row===i&&j<6){
            const a=start+j;
            idx.push(a,a+1,a+7,a+1,a+8,a+7);
          }
        }
      }
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);g.computeVertexNormals();
  mesh(shape,g,0xffffff);
  tube(shape,0x422037,0,-9.61,0,1.57,1.444,.264,24);
  tube(shape,0xb55528,0,-12.982,0,1.091,.831,1.46,8);
  for(const y of [-12.24,-13.66])tube(shape,0x522440,0,y,0,1.096,1.068,.222,8);
  for(let n=0;n<8;n++){
    const x=Math.cos(n*PI/4),z=Math.sin(n*PI/4);
    beam(shape,0x381f3b,[x,-12.245,z],[x*1.454,-9.581,z*1.454],.049,5);
  }
  const cloth=new T.MeshPhongMaterial({vertexColors:true,shininess:6,specular:0x282032});
  cloth.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      float light=smoothstep(-.26,.72,dot(n,vec3(.74,.54,-.42)));
      outgoingLight+=diffuseColor.rgb*vec3(.34,.25,.19);
      outgoingLight+=vec3(.73,.26,.054)*rim*(.09+.91*light);
      #include <opaque_fragment>
    `);
  };
  bake(shape,cloth);
  const burner=mesh(shape,new T.ConeGeometry(.36,1.62,10),new T.MeshBasicMaterial({color:0xffc75b}),0,-10.786,0);
  burner.material.userData.neon=true;
  return {shape,burner};
}

export function balloons(scene){
  const fleet=group(scene);fleet.name='Balloon flight';
  const schemes=[[0xfe314b,0xffe481,0xff9936],[0x174fa9,0x22ebff,0xfff3b6],
    [0xab2d76,0xff7039,0xffecac],[0x412465,0xf75195,0xffc621]];
  const formations=[
    [108,20,-91,.797,0],[159,32,-111,.726,1],[167,22,-92,.434,2],
    [312,35,203,1,2],[283,44,235,.659,1],
    [25,52,423,1.038,0],[-13,56,455,.81,3],[-41,47,426,.65,1],
    [-246,36,257,.91,1],[-225,28,218,.73,0],
    [-115,23,-91,.837,2],[-144,31,-119,.68,0]
  ].map(([x,y,z,size,i],n)=>{
    const {shape,burner}=aerostat(fleet,schemes[i]);
    shape.scale.setScalar(size);
    return t=>{
      const phase=t*.21+n*2.4;
      shape.position.set(x+Math.sin(.045*t+n)*6,y+Math.sin(phase)*1.79,z+Math.cos(t*.053+n)*4);
      shape.rotation.set(.029*Math.cos(phase),t*.039+n,.041*Math.sin(phase));
      burner.scale.y=.49+.39*Math.sin(phase*2.3)+.061*Math.sin(t*23);
    };
  });
  return t=>formations.forEach(advance=>advance(t));
}
