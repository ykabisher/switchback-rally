const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const page=await browser.newPage();
    await page.goto('http://127.0.0.1:8175/');
    console.log(await page.evaluate(async()=>{
      const T=await import('./vendor/three.js');
      const {buildCanyon}=await import('./canyon.js');
      const {length,frame,width,jumps}=await import('./race.js');
      const {loadArt}=await import('./light.js');
      const scene=new T.Scene();
      buildCanyon(scene,await loadArt());
      const world=scene.getObjectByName('Sandstone');
      scene.updateMatrixWorld(true);
      const list=[],bucket=new Map();
      for(let i=0;i<length;i++){
        const f=frame(i);
        for(let j=0;j<1+(i>103&&i<217);j++){
          const c=j?frame(i,true):f;
          const {p}=c;
          for(let x=Math.floor((p.x-11)/12);x<=Math.floor((p.x+11)/12);x++)
            for(let z=Math.floor((p.z-11)/12);z<=Math.floor((p.z+11)/12);z++){
              const key=x*100+z;
              if(!bucket.has(key))bucket.set(key,[]);
              bucket.get(key).push({c,i,j});
            }
        }
      }
      const q=new T.Vector3(),v=new T.Vector3(),hits={};
      world.traverse(o=>{
        if(!o.isMesh)return;
        const a=o.geometry.attributes.position;
        for(let k=0;k<a.count;k++){
          v.fromBufferAttribute(a,k).applyMatrix4(o.matrixWorld);
          if(v.y<0||v.y>43)continue;
          const key=Math.floor(v.x/12)*100+Math.floor(v.z/12);
          for(const {c,i,j} of bucket.get(key)||[]){
            q.copy(v).sub(c.p);
            if(Math.abs(q.dot(c.t))>.6)continue;
            const side=q.dot(c.r),h=q.y+side*c.bank;
            if(h<.06||h>(jumps.some(d=>i>=d&&i<=d+65)?10.3:4.75)||Math.abs(side)>(j?4.5:width-.18))continue;
            const cell=(j?'d':'s')+Math.round(i/10)*10;
            if(!(cell in hits)||Math.abs(hits[cell][0])>Math.abs(side))hits[cell]=[side,...v.toArray()].map(n=>+n.toFixed(1));
          }
        }
      });
      return hits;
    }));
  }finally{await browser.close()}
})();
