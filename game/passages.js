import * as T from './vendor/three.js';
import {at,gorge,tunnel} from './race.js';
import {bluff} from './scenery.js';
import {mesh,beam,glow,box,group,PI} from './model.js';

// Cross sections are in the local banked frame. Adjacent strips share
// section samples so caps, shadows, lights and rock lips track the bends.
function strip(parent,material,a,b,step,profile){
  const positions=[],colors=[],idx=[],n=Math.ceil((b-a)/step);
  for(let j=0;j<=n;j++){
    const d=a+(b-a)*j/n,row=profile(d,j/n);
    row.forEach(([x,h,col=0xffffff,opacity=1],i)=>{
      const k=positions.length/3,m=k-row.length;
      positions.push(...at(d,x,h).toArray());
      colors.push(...new T.Color(col).toArray());
      if(material.transparent)colors.push(opacity);
      if(i&&j)idx.push(m-1,k-1,k,m-1,k,m);
    });
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,material.transparent?4:3));
  geometry.setIndex(idx);
  const geo=geometry.toNonIndexed();geo.computeVertexNormals();
  return mesh(parent,geo,material);
}

export function passages(scene,rocks,world,align){
  const [lo,hi]=gorge,[a,b]=tunnel;
  // Eroded, splayed buttresses flank the climb. The sandstone shader
  // supplies fine bedding across the bigger fractured layers.
  for(const side of [-1,1]){
    for(let i=0;i<16;i++){
      const start=lo+i*11.9+side*3;
      const seed=i*46.82+side;
      const tall=(29+10*Math.sin(seed)+6*Math.cos(i*1.87))*(i===0||i===15?.62:1);
      const wall=strip(rocks,0xffffff,start-2,start+14,2.54,(d,t)=>{
        const f=Math.sin(t*PI),jag=Math.sin(4*d)*.53;
        const foot=16.4-3.3*f+1.04*Math.sin(seed)+jag;
        const top=tall*(.83+.16*f)+jag;
        const lip=6+3.14*Math.sin(seed*.84);
        const ring=[[foot+9,-39,0x56273d],[foot,-20,0x712742],[foot-.58,1,0x9f3f3f],
          [foot+.6,4.4,0xc95838],[foot+.76,5.1,0x8a343d],[foot-.26,5.47,0xf3934c],
          [foot-.87,7.6,0xe57938],[foot-1.51,top*.46,0xb24b3f],
          [foot-1.31,top*.51,0x913346],[foot-lip*.55,top*.57,0x773048],
          [foot-lip*.6,top*.66,0xdc6231],[foot-lip,top*.84,0xef7641],
          [foot-lip+.57,top*.9,0x9b3940],[foot-lip+.29,top*.93,0xed713d],
          [foot-lip+1.4,top,0xffbb63],[foot+6,top+.5,0xffc775],[foot+11,-26,0x87354a]];
        const row=ring.map(([x,y,c],k)=>[side*(x+(k>6?3*(1-f):0)),y,c]);
        return side===1?row.reverse():row;
      });
      wall.name='Red Narrows';
    }
  }

  // The roof is continuous rock outside and segmented steel inside.
  for(const d of [a,b]){
    const gate=align(group(rocks),d);
    const dir=d===a?1:-1;
    for(const s of [-1,1]){
      for(const [x,z,r,h] of [[23,1,8.2,26],[17,4,3.84,19],[25,9,7.3,18],[15.3,7,2.3,12]]){
        bluff(gate,x*s,-17,z*dir,r,h+17,d+x*s);
      }
      bluff(gate,8*s,12.6,0,7.1,8.5,d+s);
      bluff(gate,s*3,13.8,0,4.6,9.4,d-2*s);
    }
  }
  const arch=(r=11.65,h=7.65)=>Array.from({length:25},(_,i)=>{
    const t=PI*i/24;return [-r*Math.cos(t),3.65+h*Math.sin(t)];
  });
  const lining=[[-11.65,-1],...arch(),[11.65,-1]];
  for(const side of [-1,1]){
    strip(rocks,0xbe563f,a,b,3.25,(d,t)=>{
      const h=17+14*Math.sin(t*PI)+Math.sin(d*.55)*1.3+Math.cos(d*.19)*2.17;
      const row=[[21,-43],[25,4],[23,h*.48],[21,h*.49],[20,h*.8],[16,h*.97],[9,h+.53],[-.3,h]];
      return (side===1?row:row.reverse()).map(([x,y])=>[x*side,y]);
    });
  }
  const ink=glow(0x1a1938),steel=glow(0x42415e),aqua=glow(0x73faff),gold=glow(0xffb347);
  for(let i=1;i<lining.length;i++){
    const [x,y]=lining[i-1],[u,v]=lining[i];
    const tone=[0x292543,0x24213f,0x302b4e,0x352f52][i%4];
    strip(world,glow(tone),a,b,2,()=>[[x,y],[u,v]]);
    if([5,10,15,20].includes(i)){
      strip(world,ink,a,b,2,()=>[[x*.98,y-.15],[x*.94,y-.21]]);
    }
  }
  // Faceted portals and luminous rib sections, with pairs of recessed lamps.
  for(let d=a;d<=b;d+=12){
    const end=d===a||d===b;
    const mount=align(group(world),d);
    for(let i=1;i<lining.length;i++){
      const [x,y]=lining[i-1],[u,v]=lining[i];
      const z=end?.84:.36;
      if(end){
        const mult=1.72,outer=[[x,y],[u,v],[u*mult,v*1.58],[x*mult,y*1.58]];
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(outer.flatMap(([x,y])=>[x,y,0]),3));
        geo.setIndex(d===a?[0,1,2,0,2,3]:[2,1,0,3,2,0]);geo.computeVertexNormals();
        mesh(mount,geo,i%2?0x965350:0xae5c4d);
        beam(mount,0x422136,[x*1.24,y*1.21,.23],[u*1.24,v*1.21,.23],.42,8);
        beam(mount,i%3?gold:ink,[x*1.24,y*1.21,.64],[u*1.24,v*1.21,.64],.12,6);
      }
      beam(mount,end?0xb7654d:steel,[x,y,0],[u,v,0],z,8);
      beam(mount,ink,[x*.974,y-.12,z*.48],[u*.974,v-.12,z*.48],z*.55,8);
      const lamp=end?gold:(i>=4&&i<=6||i>=21&&i<=23?aqua:null);
      if(lamp)beam(mount,lamp,[x*.963,y-.18,z],[u*.963,v-.18,z],end?.14:.075,6);
    }
    for(const s of [-1,1]){
      box(mount,ink,10.99*s,2,0,.62,4.3,1.36);
      box(mount,gold,10.62*s,2.28,.21,.13,2.34,.24);
      if(d===b)continue;
      for(let i=0;i<2;i++){
        const fixture=align(group(world),d+2.86+6*i);
        box(fixture,ink,s*4,10.32,0,1.35,.38,4.97);
        box(fixture,glow(0xffecba),s*4,10.08,0,.69,.15,4.43);
        box(fixture,aqua,s*11.04,3.75,0,.13,.2,4.9);
      }
    }
  }
  // Soft pools on the asphalt, with a short adaptation zone at each portal.
  const shade=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.57,depthWrite:false,side:T.DoubleSide});
  const mat=strip(scene,shade,a-6,b+6,.66,d=>{
    const light=Math.pow(.5+.5*Math.cos((d-a-3)*PI/3),2);
    const lamp=new T.Color(0x191534).lerp(new T.Color(0x744b69),light);
    const fade=Math.min(1,(d-a+6)/11,(b+6-d)/11);
    return [-10.27,-8,-4,0,4,8,10.27].map(x=>[x,.026,Math.abs(x)>7?0x186081:Math.abs(x)===4?lamp:0x0d1036,fade]);
  });
  mat.renderOrder=-1;
}
