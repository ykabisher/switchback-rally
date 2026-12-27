import * as T from './vendor/three.js';
export const PI=Math.PI;
export function group(parent,x=0,y=0,z=0){
  const o=new T.Group();o.position.set(x,y,z); parent.add(o);return o;
}
const mats=new Map(), shapes=new Map();
export function material(color,lit=true) {
  if(color.isMaterial)return color;
  const id=color+'-'+lit;
  if(!mats.has(id))mats.set(id,lit?new T.MeshPhongMaterial({color,shininess:24,specular:0x25202a}):new T.MeshBasicMaterial({color}));
  return mats.get(id);
}
export function mesh(parent,geo,col,x=0,y=0,z=0){
  const o=new T.Mesh(geo,material(col));o.position.set(x,y,z);parent.add(o);return o;
}
export const glow=c=>material(c,false);
export function box(parent,col,x,y,z,w,h,d,r=0){
  const id=[w,h,d,r].join();
  if(!shapes.has(id)){
    r=Math.min(r,w*.499,h*.499,d*.499);
    const cuts=!r?1:r>.095&&Math.max(w,h,d)<2?7:3;
    const g=new T.BoxGeometry(w,h,d,cuts,cuts,cuts);
    if(r){
      const a=g.attributes.position,b=g.attributes.normal;
      const p=new T.Vector3(),q=p.clone(),m=new T.Vector3(w/2,h/2,d/2).addScalar(-r),l=m.clone().negate();
      for(let i=0;i<a.count;i++){
        p.fromBufferAttribute(a,i);
        // Distribute the cuts across the radius even on long, thin trim.
        for(const axis of ['x','y','z']){
          const u=p[axis]/(m[axis]+r);
          p[axis]=Math.sign(u)*(m[axis]+r*Math.max(0,(Math.abs(u)*cuts-1)/(cuts-1)));
        }
        q.copy(p).clamp(l,m);p.sub(q).normalize();
        b.setXYZ(i,p.x,p.y,p.z);q.addScaledVector(p,r);a.setXYZ(i,q.x,q.y,q.z);
      }
    }
    shapes.set(id,g);
  }
  return mesh(parent,shapes.get(id),col,x,y,z);
}
export function tube(parent,col,x,y,z,rt,rb,h,n=12){
  return mesh(parent,new T.CylinderGeometry(rt,rb,h,n),col,x,y,z);
}
const sphere=new T.SphereGeometry(1,16,10);
export function ball(parent,col,x,y,z,r){
  let o=mesh(parent,sphere,col,x,y,z);o.scale.setScalar(r);return o;
}
export function beam(parent,col,start,end,r,n=10){
  const a=new T.Vector3(...start),b=new T.Vector3(...end),dir=b.clone().sub(a);
  const o=tube(parent,col,0,0,0,r,r,dir.length(),n);
  o.position.copy(a.lerp(b,.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());
  return o;
}
export function texture(w,h,paint){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  paint(canvas.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(canvas);tex.anisotropy=8;tex.colorSpace=T.SRGBColorSpace;
  return tex;
}
// Bake a rigid assembly into one draw call per lighting model.
export function bake(parent,surface=null,tile=0) {
  parent.updateWorldMatrix(true,true);
  const inv=parent.matrixWorld.clone().invert(), batches=new Map();
  parent.traverse(o=>{
    if(!o.isMesh||o.material.map||o.material.transparent||o.userData.dynamic)return;
    const lit=!o.material.isMeshBasicMaterial;
    const m=inv.clone().multiply(o.matrixWorld);
    const cell=tile?Math.floor(m.elements[12]/tile)+','+Math.floor(m.elements[14]/tile):'';
    const key=cell+lit;
    if(!batches.has(key))batches.set(key,{lit,nv:0,ni:0,parts:[]});
    const b=batches.get(key),g=o.geometry;
    b.nv+=g.attributes.position.count;b.ni+=(g.index||g.attributes.position).count;
    b.parts.push({o,m});
  });
  const paint=surface||new T.MeshPhongMaterial({vertexColors:true,shininess:13,specular:0x291a28});
  const unlit=new T.MeshBasicMaterial({vertexColors:true});
  const v=new T.Vector3(),n=new T.Matrix3();
  for(const {lit,nv,ni,parts} of batches.values()){
    const pos=new Float32Array(nv*3),norm=new Float32Array(nv*3),rgb=new Float32Array(nv*3);
    const idx=nv>65535?new Uint32Array(ni):new Uint16Array(ni);
    let off=0,k=0;
    for(const {o,m} of parts){
      const g=o.geometry,{position:a,normal:b,color:tint}=g.attributes,col=o.material.color;
      n.getNormalMatrix(m);
      for(let i=0;i<a.count;i++){
        const j=(i+off)*3;
        v.fromBufferAttribute(a,i).applyMatrix4(m).toArray(pos,j);
        v.fromBufferAttribute(b,i).applyNormalMatrix(n).toArray(norm,j);
        rgb[j]=col.r*(tint?tint.getX(i):1);
        rgb[j+1]=col.g*(tint?tint.getY(i):1);
        rgb[j+2]=col.b*(tint?tint.getZ(i):1);
      }
      if(g.index)for(const index of g.index.array)idx[k++]=off+index;
      else for(let i=0;i<a.count;i++)idx[k++]=off+i;
      off+=a.count;o.removeFromParent();
    }
    const g=new T.BufferGeometry();
    for(const [key,arr] of [['position',pos],['normal',norm],['color',rgb]])g.setAttribute(key,new T.BufferAttribute(arr,3));
    g.setIndex(new T.BufferAttribute(idx,1));
    mesh(parent,g,lit?paint:unlit).receiveShadow=lit;
  }
  function prune(node){
    for(const child of [...node.children]){
      if(!child.isGroup)continue;
      prune(child);
      if(!child.children.length)child.removeFromParent();
    }
  }
  prune(parent);
}

// Solid loft through equal-length CCW contours ordered along the extrusion axis.
export function loft(parent,col,rings,faceted=false){
  const g=new T.BufferGeometry(),n=rings[0].length,idx=[],p=rings.flat(2);
  for(let j=0;j<rings.length-1;j++)for(let k=0;k<n;k++){
    const a=j*n+k,b=j*n+(k+1)%n;
    idx.push(a,b,a+n,b,b+n,a+n);
  }
  for(const end of [0,rings.length-1]){
    const off=p.length/3;
    p.push(...rings[end].flat());
    for(let i=1;i<n-1;i++)end?idx.push(off,off+i,off+i+1):idx.push(off,off+i+1,off+i);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);
  const geo=faceted?g.toNonIndexed():g;geo.computeVertexNormals();
  return mesh(parent,geo,col);
}

