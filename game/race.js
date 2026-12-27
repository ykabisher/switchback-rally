import {makeSuspension,bump,updateSuspension} from './suspension.js';
import * as T from './vendor/three.js';

export const clamp = (v,lo,hi) => Math.min(hi, Math.max(lo,v));
export const lapCount = 3;
export const drivers = [
  {name:'Bolt', color:0xffbf08, trim:0xcbfd00},
  {name:'Patch', color:0xff253e, trim:0xff3038},
  {name:'Echo', color:0x167aff, trim:0x2384ff},
  {name:'Vela', color:0xfff8ef, trim:0xdd41ef}
];
export const items=['shield','nitro','pulse'];
export const pickups=[330,474,730,890,1132,1307,1481,1666,1870,2080,2283].flatMap((d,j)=>
  [-1,0,1].map(lane=>({d,x:lane*5.55,type:items[(j+lane+3)%3]})));
export const jumps=[270,620,929,1424,1740,2184,2338];
export const rampRun=16, lip=1.86;
export const rampHeight=u=>lip*u*u;
export const kartScale=.8;
const breadth=3.16*kartScale, wheelbase=3.81*kartScale;
export const tunnel=[1900,2056], gorge=[1510,1690];
export const width = 10.35;
export const laneLimit=dirt=>(dirt?4.8:width)-breadth/2-.28;
export const fork = [65,255];
const spline = new T.CatmullRomCurve3([
 [0,0,0],[70,0,0],[130,0,0],[171,0,15],[193,0,53],[194,0,119],
 [184,3,169],[145,7,196],[106,11,216.90],[106,17,250.13],[150,25,293.26],[136,29,325.91],
 [72,30,343.97],[-44,18,346.30],[-112,10,318.33],[-102,7,282.19],[-39,10,260.04],[26,19,243.14],
 [38,18,213.99],[18,15,189],[-19,15,156],[-11,14,103],[-38,12,84],[-103,10,121],[-162,7,118],
 [-198,4,80],[-232.791,1,49],[-283.953,3,64],[-375.886,15,146],[-465.421,26,123],
 [-507.790,23,39],[-467.019,9,-84],[-367.892,0,-126],[-297.543,0,-73],[-246.381,0,-5],[-163,0,3],[-80,0,0]
].map(p=>new T.Vector3(...p)),true);
spline.arcLengthDivisions=3000;
export const length=spline.getLength();
const samples=8192;
const path=Array.from({length:samples},(_,i)=>spline.getPointAt(i/samples));
export const wrap=d=>((d%length)+length)%length;
function point(d) {
  let f=wrap(d)/length*samples, i=Math.floor(f);
  return path[i%samples].clone().lerp(path[(i+1)%samples],f-i);
}
function direction(d) {return point(d+2).sub(point(d-2)).normalize()}
export function curve(d) {
  let a=direction(d-8), b=direction(d+8);
  return (a.x*b.z-a.z*b.x)/16;
}
export function cut(d) {
  const t=clamp((wrap(d)-fork[0])/(fork[1]-fork[0]),0,1);
  return 22*Math.sin(t*Math.PI)**2;
}
export function frame(d,dirt=false) {
  const t=direction(d), r=new T.Vector3(-t.z,0,t.x).normalize();
  const p=point(d);
  const bank=clamp((curve(d-6)+curve(d)*2+curve(d+6))*1.46,-.14,.14);
  if(dirt){
    p.addScaledVector(r,cut(d));
    p.y-=bank*cut(d)*Math.max(0,1-cut(d)/16);
    t.addScaledVector(r,(cut(d+1)-cut(d-1))*.65).normalize();
    r.set(-t.z,0,t.x).normalize();
  }
  return {p,t,r,bank:dirt?0:bank};
}
export function at(d,x=0,h=0,dirt=false) {
  let {p,r,bank}=frame(d,dirt);
  p.addScaledVector(r,x); p.y+=h-bank*x;
  return p;
}

// One hazard per zone. Keep the same line for all three laps.
export function rollHazards(seed){
  let state=seed>>>0;
  const random=()=> (state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296;
  return [395,548,811,1045,1200,1360,1579,1831,1984,2135,2263].map((d,i)=>{
    const kind=i===0?'sand':i===8?'oil':i===6?'rock':['sand','oil','rock'][Math.floor(random()*3)];
    return {kind,d:d+random()*14-7,x:(random()-.5)*(i===0?2:9),
      phase:random()*6.28,w:kind==='sand'?3.64:kind==='oil'?2.85:1.1,depth:kind==='sand'?8:kind==='oil'?5:1.25};
  });
}
export const hazardX=(h,t)=>h.x+(h.kind==='rock'?Math.sin(h.phase+t*1.68)*3.7:0);

export class Race {
  constructor(difficulty,signal,seed=Math.random()*4294967296) {
    this.hazards=rollHazards(seed);
    this.signal=signal;
    this.level=difficulty;
    this.time=0; this.laps=[]; this.countdown=3;
    this.cars=drivers.map((driver,i)=>({
      ...driver, i, d: -16+i*4.6, x:[-1.2,4,-4.2,.3][i],
      v:0, side:0, steer:0, charge:0, boost:0, slide:0, dirt:false,
      hit:0, shield:0, item:null, finish:0, pulse:0, stagger:0, flash:0, bump:0,
      air:false,height:0,vy:0,airTime:0,spin:0,trick:false,land:0,ramp:0,
      heave:0,spring:0,load:0,wheel:0,braking:0,draft:0,sand:0,slip:0,pitch:0,roll:0,
      suspension:makeSuspension()
    }));
    this.me=this.cars[0];
    this.nextLook=3;
    this.effects=[];this.contacts=new Set();this.usedGates=new Set();
    this.driftDown=false;this.spinQueued=false;
    for(const c of this.cars){
      c.look=0; c.checkAfter=3+[2,0,4,6][c.i];
    }
  }
  get ranking() {
    return [...this.cars].sort((a,b)=>a.finish||b.finish?
      (a.finish||Infinity)-(b.finish||Infinity):b.d-a.d);
  }
  burst(c,type,side=0,strength=1,front=0){
    if(this.me.finish)return;
    const event={c,type,side,strength,front};
    this.effects.push(event);
    if(this.effects.length>48)this.effects.shift();
  }
  use(){
    const p=this.me;
    if(!p.item||p.finish||this.countdown||p.shield||p.pulse)return;
    const item=p.item;p.item=null;
    if(item==='shield'){p.shield=5;p.flash=.45}
    if(item==='nitro'){p.boost=2.2;p.v=Math.max(52,p.v);bump(p,.71,0,-1)}
    if(item==='pulse'){
      p.pulse=.75;p.boost=Math.max(.56,p.boost);
      for(const c of this.cars.slice(1)){
        const delta=c.d-p.d;
        if(c.finish||p.dirt!==c.dirt||Math.hypot(delta,c.x-p.x)>31)continue;
        const side=Math.sign(c.x-p.x)||1;
        c.v*=.58;c.stagger=.75;c.side=side*12;bump(c,1.96,-side);
        c.hit=.53;c.bump=side*.26;
        this.burst(c,'pulseHit',-side,1.38);
      }
    }
    this.burst(p,item);this.signal(item);
  }
  motion(c,dt,s,distance,pressed){
    const delta=distance/dt;
    // Compress the visual spin at high RPM to avoid stationary spokes
    // from temporal aliasing when small tires turn once per video frame.
    const spin=(c.v*(1+.21*Math.abs(c.slide))*(1-.49*c.braking)+(c.boost?4:0))/(.54*kartScale);
    c.wheel=(c.wheel+dt*39*Math.tanh(spin/39))%(2*Math.PI);
    c.land=Math.max(0,c.land-dt);
    c.ramp=0;
    if(!c.air){
      for(const gate of jumps){
        if(s+distance<=gate-rampRun||s>=gate)continue;
        const u=clamp(1+(s+distance-gate)/rampRun,0,1);
        c.height=rampHeight(u);c.ramp=2*lip*u/rampRun;
        if(s+distance>=gate){
          c.air=true;c.airTime=0; c.vy=clamp(delta*c.ramp,1,12.2);
          c.spin=0;c.trick=false;
          c.flight=(c.vy+Math.sqrt(c.vy*c.vy+44*lip))/22;
          bump(c,-.55);
          if(!c.i)this.signal('jump');
        }
      }
    }else{
      c.airTime+=dt;
      c.vy-=22*dt;c.height+=c.vy*dt;
      if(!c.trick&&pressed&&c.flight-c.airTime>.22&&c.flight>.57){
        c.trick=true;c.spinStart=c.airTime;
        c.spinDir=(c.steer||c.side||1)<0?-1:1;
        if(!c.i)this.signal('trick');
      }
      if(c.trick){
        const u=clamp((c.airTime-c.spinStart)/(c.flight-c.spinStart-.046),0,1);
        c.spin=c.spinDir*2*Math.PI*u*u*(3-2*u);
      }
      if(c.height<=0){
        const impact=clamp(-c.vy/14,.38,1.15);
        c.height=c.spin=c.vy=0;c.air=false;c.land=.48*impact;
        bump(c,4.85*impact,clamp(-c.side/17,-.6,.6),.55);
        if(c.trick){
          c.boost=Math.max(c.boost,c.i?.54:.94);
          c.v=Math.max(c.v,c.i?43:48);
        }
        this.burst(c,c.trick?'stunt':'land',0,impact);
        if(!c.i)this.signal(c.trick?'stunt':'land');
        c.trick=false;
      }
    }
  }
  collide(a,b){
    const dz=b.d-a.d,dx=b.x-a.x,key=a.i*4+b.i;
    if(a.finish||b.finish||a.dirt!==b.dirt||Math.abs(a.height-b.height)>1.54*kartScale){
      this.contacts.delete(key);return;
    }
    if(Math.hypot(dx/breadth,dz/wheelbase)>1.17)this.contacts.delete(key);
    if(Math.abs(dz)>=wheelbase||Math.abs(dx)>=breadth)return;
    const dist=Math.hypot(dx/breadth,dz/wheelbase);
    if(dist>=1)return;
    const shielded=a.shield>0;
    let side=Math.sign(dx)||((a.i+b.i)%2?1:-1);
    if(shielded&&Math.abs(a.x)>width-breadth-.72&&Math.sign(a.x)===side&&Math.abs(dx)<.85*kartScale)
      side=-side;
    // Resolve overlap laterally, keeping lap and jump gates monotonic.
    const space=breadth*Math.sqrt(1-(dz/wheelbase)**2)-side*dx;
    const limit=laneLimit(a.dirt);
    const move=Math.min(.195,space*.68);
    const share=shielded?0:.5;
    const ax=a.x;
    a.x=clamp(a.x-side*move*share,-limit,limit);
    const bx=b.x;
    b.x=clamp(b.x+side*(move-Math.abs(a.x-ax)),-limit,limit);
    if(!shielded&&Math.abs(ax-a.x)+Math.abs(bx-b.x)<move)
      a.x=clamp(ax-side*(move-Math.abs(bx-b.x)),-limit,limit);
    // Sustained rubbing is one collision until the bumpers separate.
    if(this.contacts.has(key))return;
    const ahead=Math.sign(dz)||1,behind=ahead===1?a:b,lead=behind===a?b:a;
    const closing=Math.max(0,behind.v-lead.v),inward=Math.max(0,(a.side-b.side)*side);
    const force=clamp(.34+.052*closing+.043*inward,.35,1.4);
    const push=shielded?13:3.7+force*4;
    if(!shielded){
      a.side-=side*push;bump(a,force*1.62,side,Math.sign(dz));a.bump=-side*force*.171;
      a.hit=.32+force*.08;
      behind.v=Math.max(0,behind.v-Math.min(closing*.57+force*1.35,11));
      lead.v=Math.min(55,lead.v+Math.min(8,closing*.39+force));
    }else{
      a.flash=.45;b.v*=.81;
    }
    b.side+=side*push;bump(b,force*1.62,-side,-Math.sign(dz));b.bump=side*force*.18;b.hit=.38;
    this.contacts.add(key);
    b.avoidSide=side;b.avoidUntil=this.time+.87;
    if(a.i){a.avoidSide=-side;a.avoidUntil=this.time+.87}
    this.burst(a,shielded?'block':'contact',dx*.5,force,dz*.5);
    if(!a.i)this.signal(shielded?'block':'contact');
  }
  surface(c,dt){
    if(c.dirt||c.air||c.ramp)return;
    const d=wrap(c.d);
    for(const h of this.hazards){
      if(Math.abs(d-h.d)>h.depth||h.brokenUntil>this.time)continue;
      const offset=c.x-hazardX(h,this.time);
      if((offset/(h.w+1.2*kartScale))**2+((d-h.d)/h.depth)**2>1)continue;
      const first=c.lastHazard!==h||this.time-c.touchTime>.35;
      c.lastHazard=h;c.touchTime=this.time;
      if(h.kind==='rock')h.brokenUntil=this.time+2;
      if(c.shield){
        if(first){c.flash=.43;this.burst(c,'block');if(h.kind==='rock')this.burst(c,'debris');this.signal('block')}
        return;
      }
      if(h.kind==='sand'){
        c.sand=.19;
        c.v=Math.max(Math.min(c.v,13),c.v-32*dt);
      }
      if(!first)return;
      const sign=Math.sign(offset)||1;
      if(h.kind==='rock'){
        c.v*=.65;c.hit=.51;bump(c,2.55,-sign,1);c.bump=.28*sign;c.side=sign*8;
      }else if(h.kind==='oil'){
        c.slip=1.04;c.side+=sign*6;c.bump=sign*.24;
      }else bump(c,1.37,-sign,1);
      this.burst(c,h.kind,sign);
      if(!c.i)this.signal(h.kind);
      break;
    }
  }
  advance(dt,input) {
    if(this.countdown>0){
      const n=Math.ceil(this.countdown);
      this.countdown=Math.max(0,this.countdown-dt);
      if(Math.ceil(this.countdown)<n) this.signal(this.countdown?'tick':'go');
      return;
    }
    this.time+=dt;
    for(const c of this.cars){
      if(c.finish)continue;
      const prev=c.d, k=curve(c.d), s=wrap(c.d);
      this.checkBehind(c,k);
      const speed=c.v,previousSide=c.side;
      for(const timer of ['hit','shield','pulse','boost','stagger','flash','sand','slip'])c[timer]=Math.max(0,c[timer]-dt);
      c.bump*=Math.exp(-7.3*dt);
      if(!c.i) this.drive(c,dt,input,k);
      else this.ai(c,dt,k);
      // Keep the two routes comparable in lap coordinates at the merge.
      const factor=c.dirt?1.26:1+clamp(k*c.x,-.1,.1);
      c.load+=(clamp((c.v-speed)/dt/18,-1,1)-c.load)*(1-Math.exp(-7*dt));
      c.d+=dt*c.v*factor;
      this.motion(c,dt,s,c.d-prev,c.i?c.airTime>.12&&(c.i===3||this.me.d>c.d+13):this.spinQueued||input.drift&&!this.driftDown);
      this.surface(c,dt);
      updateSuspension(c,dt,k*c.v*c.v+(c.side-previousSide)/dt,kartScale);
      if(s<103 && wrap(c.d)>=103 && wrap(c.d)<120 && (c.i?c.i===2:c.x>4.4)){
        c.dirt=true;
        c.x-=cut(c.d);
      }
      if(c.dirt && wrap(c.d)>217){
        c.dirt=false; c.x+=cut(c.d);
      }
      if(!c.i){
        if(!c.item&&!c.shield&&!c.pulse)for(const gate of pickups){
          if(s<gate.d&&s+c.d-prev>=gate.d&&Math.abs(c.x-gate.x)<1.48+1.25*kartScale&&c.height<2.65){
            c.item=gate.type;this.usedGates.add(gate.d);
            this.burst(c,'pickup');this.signal('pickup');break;
          }
        }
        const line=length*(this.laps.length+1);
        if(c.d>=line){
          const split=this.time-dt*(c.d-line)/(c.d-prev);
          this.usedGates.clear();
          this.laps.push(split-(this.split||0)); this.split=split;
          this.signal(this.laps.length===lapCount?'finish':'lap');
        }
      }
      if(!c.finish && c.d>=length*lapCount)
        c.finish=this.time-dt*(c.d-length*lapCount)/(c.d-prev);
    }
    this.driftDown=!!input?.drift;this.spinQueued=false;
    for(let i=0;i<this.cars.length;i++)for(let j=i+1;j<this.cars.length;j++)
      this.collide(this.cars[i],this.cars[j]);
  }
  // Keep the gaze tied to the simulation so it freezes on pause and
  // remains independent of the render frame rate.
  checkBehind(c,k){
    const t=this.time;
    if(c.lookingAt){
      const elapsed=t-c.lookStart;
      const ease=x=>x*x*(3-2*x);
      c.look=c.lookingAt*ease(clamp(Math.min(elapsed,.84-elapsed)/.31,0,1));
      if(elapsed>=.84)c.lookingAt=0;
      return;
    }
    if(c.air||c.ramp||t<this.nextLook||t<c.checkAfter||c.v<18||c.boost||c.hit||c.dirt||
       Math.abs(k)>.004||Math.abs(c.steer)>.19||Math.abs(c.slide)>.15)return;
    c.checkAfter=t+.22;
    if([.32,.62,.94].some(u=>Math.abs(curve(c.d+u*c.v))>.005))return;
    let target, gap=17;
    for(const other of this.cars){
      const behind=c.d-other.d;
      if(other.finish||other.dirt||behind<2||behind>gap||other.v<c.v-3)continue;
      gap=behind;target=other;
    }
    if(!target)return;
    c.lookingAt=(target.x<c.x?1:-1)*clamp(Math.PI-Math.atan2(Math.abs(target.x-c.x),gap),2.05,2.65);
    c.lookStart=t;
    c.checkAfter=t+16+c.i;
    this.nextLook=t+3.6;
  }
  settle(){
    // Simulate trailing rivals to the line so every time on the podium is final.
    while(this.me.finish && this.cars.some(c=>!c.finish))this.advance(1/120);
  }
  ai(c,dt,k){
    // Rivals chase a breakaway with short visible boosts. The extra pace
    // tapers to zero near the player, leaving passing speed to the drivers.
    const gap=this.me.d-c.d;
    const pace=[-4,.44,3.75][this.level]+clamp((gap-8)*.125,0,[3,6.6,7][this.level]);
    if(!c.boost&&!c.air&&!c.dirt&&!c.stagger&&gap>25&&this.time>(c.dashAfter||0)&&Math.abs(k)<.014){
      c.boost=1.42;c.dashAfter=this.time+4.7+c.i*.38;
    }
    const target=([0,41.25,41.05,40.17][c.i]+pace+(c.boost?9:0)
      -Math.min(6,Math.abs(curve(c.d+10))*163))*(c.dirt?.82:1);
    c.v+=clamp(target-c.v,-16*dt,(c.stagger?4:14+c.i)*dt);
    const lane=[0,3.8,-3.9,.1][c.i];
    let x=lane+Math.sin(this.time*1.6+c.i)*1.25+clamp(k*60,-1.6,1.6);
    if(c.i===2 && wrap(c.d)>65 && wrap(c.d)<110)x=7;
    if(c.dirt)x=0;
    else if(this.time<c.avoidUntil)x=clamp(c.x+c.avoidSide*1.65,-7.36,7.36);
    const risk=this.hazards.find(h=>h.d>wrap(c.d)&&h.d-wrap(c.d)<28);
    if(risk){
      const offset=hazardX(risk,this.time+(risk.d-wrap(c.d))/Math.max(1,c.v));
      if(Math.abs(x-offset)<risk.w+.65)x=clamp(offset+(x<offset?-1:1)*(risk.w+1.1),-8,8);
    }
    const avoid=this.cars.find(o=>o!==c&&!o.finish&&o.dirt===c.dirt&&o.d-c.d>2&&o.d-c.d<8&&Math.abs(c.x-o.x)<2.8);
    if(avoid&&!c.dirt)x=clamp(avoid.x+(c.x>avoid.x?3.65:-3.65),-7,7);
    c.side+=(clamp((x-c.x)*(c.slip?.73:2.5),-9,9)-c.side)*(1-Math.exp(-(c.hit?3:9)*dt));
    const edge=laneLimit(c.dirt);
    c.x=clamp(c.x+dt*c.side,-edge,edge);
    c.steer=clamp(k*24,-1,1);
    c.slide=c.steer*.63;
  }
  drive(c,dt,{steer,throttle,brake,drift},k){
    // Preserve full lock while making small stick corrections less abrupt.
    const fast=clamp((c.v-18)/36,0,1);
    const request=steer*(.77+.23*steer*steer);
    const reversing=request*c.steer<0;
    const release=Math.abs(request)<Math.abs(c.steer);
    const response=reversing?21:release?17:14-3.5*fast;
    c.steer+=(request-c.steer)*(1-Math.exp(-response*dt));
    c.braking=brake;
    const drafting=c.v>17&&!c.air&&this.cars.some(a=>!a.finish&&a.dirt===c.dirt&&a.d-c.d>3.6&&a.d-c.d<17&&Math.abs(c.x-a.x)<2.07);
    c.draft=clamp(c.draft+dt*(drafting?1.25:-1.55),0,1);
    const sliding=drift&&c.v>12&&!c.dirt&&!c.air;
    if(sliding && Math.abs(c.steer)>.22 && (Math.abs(k)>.004 || Math.abs(c.side)>3)){
      const last=c.charge;
      c.charge=Math.min(1,last+dt*.81);
      if(last<.48 && c.charge>=.48)this.signal('ready');
    }
    if(!sliding&&!c.air){
      if(!drift && c.charge>=.48){
        c.boost=Math.max(c.boost,.55+c.charge*1.12);bump(c,.81,0,-1);
        c.v=Math.max(c.v,43); this.signal('boost');
      }
      c.charge=0;
    }
    const countersteer=c.slide*request<-.05;
    const slideRate=countersteer?10:sliding?7:9;
    c.slide+=((sliding?c.steer:0)-c.slide)*(1-Math.exp(-slideRate*dt));
    const max=c.boost?56:c.dirt&&!c.shield?31:41+c.draft*5.3;
    const accel=brake?-(c.air?9:34)*brake:c.boost?31:throttle?throttle*(16+4*Math.max(0,1-c.v/25)):-7;
    c.v=Math.max(0,c.v+dt*(accel-(sliding?2:0)-Math.abs(c.steer)*1.4));
    if(c.v>max)c.v=c.boost?max:Math.max(max,c.v-dt*(c.dirt?36:24));
    // Ease the rear grip back in as the drift ends. Keep enough steering
    // authority to hold a tight bend even under nitro.
    const slip=sliding?1:Math.abs(c.slide);
    const pull=clamp(k*c.v*c.v*(.34-.1*slip),-12,12);
    const steering=16.4-2.6*fast-1.65*slip;
    const target=clamp(c.v/12,0,1)*c.steer*steering-pull;
    const grip=countersteer?12.8:sliding?6.2:release?14:11.8;
    const rate=c.slip?1.23:c.hit?4:c.air?3.2:grip;
    c.side+=(target-c.side)*(1-Math.exp(-rate*dt));
    c.x+=c.side*dt;
    const limit=laneLimit(c.dirt);
    if(Math.abs(c.x)>limit){
      const sign=Math.sign(c.x);
      c.x=sign*limit;
      if(!c.shield && !c.hit && Math.abs(c.side)>3){
        c.v*=.81;c.hit=.55;c.bump=-sign*.18;bump(c,1.69,sign);
        this.burst(c,'wall',sign*1.49);this.signal('hit');
      }
      if(c.shield&&c.flash===0){c.flash=.35;this.burst(c,'block',sign*1.52);this.signal('block')}
      c.side=-sign*(c.hit?4.4:2);
      if(!c.shield)c.v=Math.max(0,c.v-37*dt);
    }
  }
}
