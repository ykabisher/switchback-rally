// Build the cyclic cloud data atlas used by horizon.js. Run from the
// project root with Node and pngjs. No source artwork or network required.
const {PNG}=require('pngjs');
const fs=require('node:fs');
const W=8192,H=1024,TAU=2*Math.PI;
let seed=1793;
const random=()=>(seed=seed*16807%2147483647)/2147483647;
const noise=Float32Array.from({length:512*512},()=>random()*2-1);
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>x*x*(3-2*x);
const clamp=x=>Math.min(1,Math.max(0,x));
function value(x,y,period){
  let i=Math.floor(x),j=Math.floor(y);
  const u=smooth(x-i),v=smooth(y-j);
  const a=i&(period-1)&511,b=(i+1)&(period-1)&511,c=(j&511)*512,d=((j+1)&511)*512;
  return mix(mix(noise[c+a],noise[c+b],u),mix(noise[d+a],noise[d+b],u),v);
}
function fbm(x,y,size,levels){
  let h=0;
  for(let i=0;i<levels;i++,size*=.5){
    h+=size*value(x/size+37*i,y/size+53*i,W/size);
  }
  return h;
}
const relief=new Float32Array(W*H).fill(-130);
function lobe(x,y,rx,ry,depth,z){
  const y0=Math.max(0,Math.floor(y-ry)),y1=Math.min(H,Math.ceil(y+ry));
  for(let j=y0;j<y1;j++){
    const q=1-((j-y)/ry)**2;
    for(let i=Math.floor(x-rx);i<x+rx;i++){
      const p=q-((i-x)/rx)**2;
      if(p<=0)continue;
      const k=j*W+(i&(W-1));
      relief[k]=Math.max(relief[k],z+depth*Math.sqrt(p));
    }
  }
}
// Positions wrap at the antisolar meridian. The gap at the centre is
// reserved for the sun. Lower banks are foreshortened towards the horizon.
for(const [x,y,w,h] of [
  [180,233,455,226],[1080,96,526,102],[1490,273,582,282],[2280,146,524,139],
  [2915,239,577,263],[3510,127,346,82],[4700,158,586,268],[5370,96,431,82],
  [5920,214,569,235],[6610,114,265,96],[7210,261,603,309],[7830,122,319,119],
  [555,586,788,248],[3820,677,653,221],[5240,498,440,210],[6650,619,713,211]
]){
  const tilt=(random()-.5)*.14;
  lobe(x,y+h*.18,w*.76,h*.19,66,-33);
  for(let j=0;j<31;j++){
    const side=random()*1.94-.97;
    const scale=Math.sqrt(1-Math.abs(side));
    const r=h*(.17+.27*random())*scale;
    const cx=x+w*side,cy=y+tilt*w*side;
    const up=cy+r*(.43+random()*.88);
    const z=random()*53-43;
    lobe(cx,up,r*(1.14+random()),r,r*.91,z);
    for(let k=0;k<6;k++){
      const a=random()*TAU,rr=r*(.17+random()*.33);
      lobe(cx+Math.cos(a)*r,up+Math.sin(a)*r*.68,rr*1.31,rr,r*.43,z+r*.22);
    }
    lobe(cx,cy+h*.092,w*.18,h*.081,h*.125,z*.4);
  }
}
const height=new Float32Array(W*H);
const atlas=new PNG({width:W,height:H});
for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const offset=y*W+x,i=((H-y-1)*W+x)*4;
  const wx=x+.105*fbm(x+110,y,128,7),wy=y+.088*fbm(x,y+57,128,7);
  const ix=Math.round(wx)&(W-1),iy=Math.round(wy);
  const h=iy<0||iy>=H?-130:relief[ix+iy*W];
  const f=fbm(x,y,32,4);
  height[offset]=h+f*.15;
  const scale=1+y/320;
  const wind=y+.018*fbm(x,240,512,4)+.046*fbm(x,y,64,6);
  const lanes=fbm(x,wind*10/scale,256,7)/256;
  const strand=fbm(x+243,wind*10/scale,128,5)/128;
  atlas.data[i]=Math.round(255*smooth(clamp((height[offset]+6)*.091))*smooth(clamp(y/105)));
  atlas.data[i+2]=Math.round(255*clamp((lanes+.31*strand-.231)*1.66)*smooth(clamp(y/47)));
  atlas.data[i+3]=255;
}
for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const offset=y*W+x,i=((H-y-1)*W+x)*4;
  if(height[offset]<-12)continue;
  const a=(x/W-.5)*TAU;
  const lx=-Math.sin(a)*.92,ly=.71,lz=-.21-.26*Math.cos(a);
  const diff=(dx,dy)=>height[Math.min(H-1,Math.max(0,y+dy))*W+((x+dx)&(W-1))]-height[offset];
  const nx=(diff(-5,0)-diff(5,0))*.1,ny=(diff(0,-5)-diff(0,5))*.1;
  const n=(nx*lx+ny*ly+lz)/Math.hypot(nx,ny,1);
  let block=0,ao=0;
  for(let d=4;d<235;d*=1.67){
    const z=diff(Math.round(lx*d),Math.round(ly*d));
    block+=clamp((z-d*lz)/d);
    ao+=clamp(diff(0,Math.round(d))*.018);
  }
  const sun=Math.exp(-block*.33);
  let rim=0;
  for(let d=4;d<60;d+=4)if(diff(0,d)<-69)rim+=(1-rim)*.073;
  const light=clamp(.15+.24*n+sun*.52-ao*.026+.47*rim+.14*Math.min(1,y/400));
  atlas.data[i+1]=Math.round(light*255);
}
fs.writeFileSync('game/art/clouds.png',PNG.sync.write(atlas,{colorType:2}));

