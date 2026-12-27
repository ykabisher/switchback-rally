import {wrap,tunnel,gorge,clamp} from './race.js';

// All loops and one-shots run on one audio clock. Each voice has its own
// envelope so rate changes, surface transitions and pause don't click.
const files={engine:'engine.wav',tires:'tires.wav',boost:'boost.wav',music:'switchback.mp3'};
export const sound={
  muted:localStorage.rallyMute==='1',
  music:localStorage.rallyMusic!=='0',
  init(){
    if(this.ctx){this.ctx.resume();return this.loading}
    if(!window.AudioContext)return;
    const ctx=this.ctx=new AudioContext();
    const master=this.volume=ctx.createGain();
    master.gain.value=this.muted?0:.82;
    const limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-10;limiter.ratio.value=5;limiter.attack.value=.004;
    master.connect(limiter).connect(ctx.destination);
    // Staggered wall reflections follow the car. Keep music and UI dry.
    const send=this.reflections=ctx.createGain();send.gain.value=0;
    for(const [delay,side,hz,amount] of [[.046,-.76,3900,.39],[.079,.83,2700,.37],[.137,-.21,1800,.26]]){
      const echo=ctx.createDelay(),filter=ctx.createBiquadFilter(),pan=ctx.createStereoPanner();
      const decay=ctx.createGain(),level=ctx.createGain();
      echo.delayTime.value=delay;pan.pan.value=side;
      filter.frequency.value=hz;filter.Q.value=.33;
      decay.gain.value=.34;level.gain.value=amount;
      send.connect(echo).connect(filter).connect(pan).connect(level).connect(master);
      filter.connect(decay).connect(echo);
    }
    this.samples={};
    const noise=ctx.createBuffer(2,ctx.sampleRate*2,ctx.sampleRate);
    for(let i=0;i<2;i++){
      const data=noise.getChannelData(i);
      for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1;
    }
    this.samples.noise=noise;
    this.loading=Promise.all(Object.entries(files).map(async ([id,file])=>{
      const res=await fetch('audio/'+file);
      this.samples[id]=await ctx.decodeAudioData(await res.arrayBuffer());
    })).then(()=>{
      this.engine=this.voice('engine',true,0,830);
      this.exhaust=this.voice('engine',true,0,460);
      this.tires=this.voice('tires',true);
      this.wind=this.voice('noise',true,0,540);
      this.gravel=this.voice('noise',true,0,1200);
      this.rivals=[1,2,3].map(()=>this.voice('engine',true,0,1300));
      this.ready=true;
    }).catch(error=>console.warn('Audio unavailable',error));
    return this.loading;
  },
  voice(name,loop=false,level=1,freq=16000){
    const c=this.ctx,src=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain(),pan=c.createStereoPanner();
    src.buffer=this.samples[name];src.loop=loop;
    filter.frequency.value=freq;filter.Q.value=.38;
    gain.gain.value=level;
    src.connect(filter).connect(pan).connect(gain).connect(this.volume);
    if(name!=='music')gain.connect(this.reflections);
    src.start(0,loop&&name!=='music'?Math.random()*src.buffer.duration:0);
    return {src,filter,pan,gain};
  },
  mix(v,vol,rate=1,pan=0,hz=15000,smooth=.065){
    const t=this.ctx.currentTime;
    v.gain.gain.setTargetAtTime(vol,t,smooth);
    v.src.playbackRate.setTargetAtTime(rate,t,smooth);
    v.pan.pan.setTargetAtTime(pan,t,.06);
    v.filter.frequency.setTargetAtTime(hz,t,.09);
  },
  tone(hz,end,duration,level=.24,delay=0,type='sine'){
    if(!this.ctx)return;
    const ctx=this.ctx,t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();
    o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.006);
    g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(g).connect(this.volume);o.start(t);o.stop(t+duration+.02);
  },
  cue(event){
    if(!this.ctx)return;
    if(event==='sand'||event==='oil'||event==='rock'){
      this.duck=this.ctx.currentTime+.47;
      if(event==='rock')this.cue('contact');
      if(event==='oil')this.tone(650,190,.36,.14,.01,'triangle');
      return;
    }
    if(event==='jump'||event==='trick'){
      const v=this.voice('noise',false,.18,2700),now=this.ctx.currentTime;
      v.filter.frequency.exponentialRampToValueAtTime(350,now+.38);
      v.gain.gain.exponentialRampToValueAtTime(.001,now+.45);v.src.stop(now+.46);
      this.tone(event==='jump'?115:450,event==='jump'?325:1270,.36,.155);return;
    }
    if(event==='shield'||event==='block'||event==='pulse'){
      const sonic=event==='pulse';
      this.tone(sonic?243:342,sonic?39:1461,.48,.36,0,'triangle');
      this.tone(sonic?91:189,sonic?24:942,.57,.28,.05);
      if(sonic)this.tone(790,85,.54,.114,0,'sawtooth');
      return;
    }
    if(['land','stunt','contact'].includes(event)){
      const now=this.ctx.currentTime,metal=event==='contact';
      const v=this.voice('noise',false,metal?.52:.65,metal?4600:650);
      this.tone(metal?286:118,36,.217,.426,0,'triangle');
      if(metal)this.tone(1640,480,.12,.092);
      v.gain.gain.exponentialRampToValueAtTime(.0001,now+.189);
      v.src.stop(now+.192);
      if(event!=='stunt')return;
    }
    if(['boost','nitro','stunt'].includes(event)&&this.ready){
      const v=this.voice('boost',false,.89);
      v.pan.pan.setValueAtTime(-.38,this.ctx.currentTime);
      v.pan.pan.linearRampToValueAtTime(.4,this.ctx.currentTime+.5);
      this.duck=this.ctx.currentTime+.67;return;
    }
    if(event==='hit'||event==='shift'){
      this.tone(event==='hit'?155:105,34,.24,.51,0,'triangle');
      const v=this.voice('noise',false,event==='hit'?.75:.23,1500);
      v.gain.gain.exponentialRampToValueAtTime(.0001,this.ctx.currentTime+.23);
      v.src.stop(this.ctx.currentTime+.26);return;
    }
    const notes={tick:[560],go:[1090],pickup:[750,1120,1500],lap:[700,940,1180],finish:[490,620,740,980,1240],shield:[365,730],ready:[880,1320],ui:[840,1160]};
    const seq=notes[event]||[];
    seq.forEach((f,i)=>{
      const delay=i*(event==='finish'?.096:.048),dur=event==='tick'?.21:event==='go'?.68:.33;
      this.tone(f,f,dur,event==='ui'?.1:.27,delay,'triangle');
      this.tone(f*2,f*2,dur*.65,.082,delay);
    });
    if(event==='go'&&this.ready){
      this.song?.src.stop();this.song=this.voice('music',true,0);this.gear=0;
    }
  },
  update(p,input={},race=null,screen=''){
    if(!this.ready)return;
    const t=this.ctx.currentTime;
    if(this.song){
      const level=!this.music?0:screen==='results'||screen==='garage'?.48:!p?0:t<this.duck?.24:.42;
      this.mix(this.song,level,1,0,p?17000:12000,.13);
    }
    const d=p?wrap(p.d):0;
    const enclosed=([start,end])=>clamp(Math.min(d-start,end-d)/12+.35,0,1);
    const wet=enclosed(tunnel)+.39*enclosed(gorge);
    this.reflections.gain.setTargetAtTime(wet,t,.087);
    if(!p){
      for(const v of [this.engine,this.exhaust,this.tires,this.wind,this.gravel,...this.rivals])this.mix(v,0);
      return;
    }
    const speed=p.v,load=input.throttle||0;
    const gear=speed<13?0:speed<24?1:speed<34?2:3;
    if(gear>this.gear && !p.boost && load>.4)this.cue('shift');
    this.gear=gear;
    const pitch=.63+(p.air?.179:0)+speed*.065-[0,.39,.79,1.19][gear]+(race.countdown?load*(.42+.25*Math.sin(t*8)):load*.11)+.022*Math.sin(t*24);
    this.mix(this.engine,.134+load*.20,pitch,.05,760+load*2900);
    this.mix(this.exhaust,.14+.144*load+.05*wet,pitch*(.501+.005*Math.sin(t*11)),-.14,410+load*610);
    // Throttle lifts let the exhaust decay more slowly than the transmission.
    this.exhaust.src.playbackRate.setTargetAtTime(pitch*.501,t,.158);
    this.mix(this.wind,(p.air?.147:p.boost?.084:.049)*speed/37,1,.19*Math.sin(t*2),380+speed*31-330*wet);
    this.mix(this.gravel,p.sand?.24:p.dirt?speed*.0036:0,.73+speed*.012,0,850+540*Math.sin(t*67));
    this.mix(this.tires,p.dirt||p.air||p.sand?0:Math.min(.61,Math.abs(p.slide)*.39+input.brake*.18*Math.min(1,speed*.06)+p.slip*.44+p.land*.26),.76+speed*.009+Math.sin(t*10)*(.03+p.slip*.15),-p.slide*.4,5400);
    this.rivals.forEach((v,i)=>{
      const a=race.cars[i+1],delta=a.d-p.d,dx=a.x-p.x;
      const distance=Math.hypot(delta,dx);
      this.mix(v,a.finish?0:.245/(1+distance*.17),.64+a.v*.033+Math.tanh(delta*.43)*(speed-a.v)*.012,Math.tanh(dx*.48),850+2600/(1+distance*.17));
    });
  }
};

