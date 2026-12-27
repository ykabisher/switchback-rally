// One corner per wheel, in the same side / axle order as the kart mesh.
// Travel is measured in unscaled model units. Positive travel compresses
// the spring, while droop is the free extension below the road position.
export function makeSuspension(){
  return [-1,1].flatMap(side=>[1,-1].map(axle=>({
    side,axle,travel:0,velocity:0,droop:0,extensionRate:0
  })));
}
const limit=(x,min,max)=>Math.min(max,Math.max(min,x));

// Side and axle bias the impulse towards the point of contact.
export function bump(car,impulse,side=0,axle=0){
  for(const w of car.suspension){
    w.velocity+=impulse*(1+.55*side*w.side+.3*axle*w.axle);
  }
}

// A strip of irregular gravel sampled in road coordinates. The rear
// tire reaches the same patch a wheelbase after the front tire.
function gravel(d,side){
  const cell=Math.floor(d),t=d-cell;
  const sample=i=>{
    let n=Math.imul(i+side*719,0x45d9f3b);
    n=Math.imul(n^(n>>>16),0x45d9f3b);
    return ((n^(n>>>16))>>>0)/2147483648-1;
  };
  return sample(cell)+(sample(cell+1)-sample(cell))*t*t*(3-2*t);
}

export function updateSuspension(c,dt,lateral,scale){
  const loose=(c.dirt||c.sand>0)&&!c.air;
  const rough=loose?Math.min(1,c.v/18)*.072:0;
  const weight=limit(lateral/48,-1,1);
  let total=0,rate=0,pitch=0,roll=0;
  for(const w of c.suspension){
    const {axle,side}=w;
    const extension=c.air?(axle>0?.195:.232):0;
    w.extensionRate+=((extension-w.droop)*370-w.extensionRate*24)*dt;
    w.droop=limit(w.droop+w.extensionRate*dt,0,Math.min(.255,c.height/scale));
    if(!c.air)w.extensionRate=0;
    const terrain=loose?rough*gravel((c.d+axle*1.05*scale)/1.63,side):0;
    // Rearward load under power, forward under braking. In a right turn
    // the outside (left) springs compress. Unload all corners in flight.
    const target=c.air?0:terrain-.052*axle*c.load-.061*side*weight+.12*c.ramp;
    const stiffness=axle>0?396:352;
    const damping=w.velocity>0?14.2:17.8;
    w.velocity+=((target-w.travel)*stiffness-damping*w.velocity)*dt;
    w.travel+=w.velocity*dt;
    if(w.travel>.204||w.travel<-.125){
      w.travel=limit(w.travel,-.125,.204);
      w.velocity*=.18;
    }
    total+=w.travel;rate+=w.velocity;
    pitch-=axle*w.travel;roll-=side*w.travel;
  }
  c.heave=-total*.25;c.spring=-rate*.25;
  c.pitch=pitch/4.2;c.roll=roll/4.98;
}
