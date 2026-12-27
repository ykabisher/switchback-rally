import * as T from './vendor/three.js';

import {sunset,atmosphere} from './horizon.js';
export async function loadArt(){
  const loader=new T.TextureLoader();
  return Object.fromEntries(await Promise.all(['afterglow','rock','asphalt'].map(async id=>{
    const tex=await loader.loadAsync('art/'+id+'.png');
    tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;
    tex.anisotropy=id==='asphalt'?8:2;
    return [id,tex];
  })));
}

export function daylight(scene,art){
  const sky=sunset(scene,art.afterglow);
  const sun=new T.DirectionalLight(0xffd28c,2.85);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-44,right:44,bottom:-44,top:44,near:2,far:220});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.bias=-.00017;sun.shadow.normalBias=.038;sun.shadow.radius=2;
  const kicker=new T.DirectionalLight(0xffbdd1,.85);kicker.position.set(-18,36,22);
  const fill=new T.HemisphereLight(0xd1ceff,0xa67294,1.22);
  scene.add(sun,sun.target,kicker,fill);
  scene.fog=new T.FogExp2(0xd38188,.0049);
  return (camera,time)=>{
    sky(camera,time);
    const center=camera.getWorldDirection(new T.Vector3()).multiplyScalar(22).add(camera.position);
    sun.target.position.copy(center);
    sun.position.copy(center).add(new T.Vector3(77,48,-43));
  };
}

// Store the glow selection in the offscreen target's spare alpha channel.
// This preserves depth occlusion and avoids a second scene render.
function markLights(scene){
  const seen=new Set();
  scene.traverse(o=>{
    const m=o.material;
    if(!m||seen.has(m)||m.isShaderMaterial||m.transparent)return;
    seen.add(m);
    const before=m.onBeforeCompile;
    const key=m.customProgramCacheKey();
    const mask=m.userData.neon?'1.':m.vertexColors&&m.isMeshBasicMaterial?
      'float((vColor.b>.73 && vColor.r<.16 && vColor.g>.46) || (vColor.r>.91 && vColor.g<.09 && vColor.b<.16))':'0.';
    m.customProgramCacheKey=()=>key+' mask '+mask;
    m.onBeforeCompile=function(shader,renderer){
      before.call(this,shader,renderer);
      if(m.fog&&!o.isInstancedMesh)atmosphere(shader);
      shader.fragmentShader=shader.fragmentShader.replace('#include <dithering_fragment>',
        '#include <dithering_fragment>\ngl_FragColor.a='+mask+';');
    };
  });
}
export function finishPass(renderer){
  let tagged=false;
  const quad=new T.PlaneGeometry(2,2), lens=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const target=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const main=new T.WebGLRenderTarget(1,1,{samples:2});
  main.texture.colorSpace=T.SRGBColorSpace;
  const first=target(),second=target();
  function shader(uniforms,frag){
    return new T.Mesh(quad,new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
      vertexShader:'varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'varying vec2 coord;'+frag}));
  }
  const blur=shader({src:{value:null},stepSize:{value:new T.Vector2()},threshold:{value:0}},`
    uniform vec2 stepSize;
    uniform sampler2D src;
    uniform float threshold;
    vec3 tap(float d){
      vec4 s=texture2D(src,coord+stepSize*d);
      return s.rgb*mix(1.,s.a,threshold);
    }
    void main(){gl_FragColor=vec4(tap(0.)*.24+(tap(-1.4)+tap(1.4))*.246+
      (tap(-3.3)+tap(3.3))*.106+(tap(-5.2)+tap(5.2))*.028,1.);}
  `);
  const fx=shader({src:{value:main.texture},light:{value:second.texture},rush:{value:0},hit:{value:0},speed:{value:0},clock:{value:0}},`
    uniform sampler2D src,light;
    uniform float rush,speed,hit,clock;
    void main(){
      vec2 uv=coord,ray=coord-vec2(.5,.55);
      float d=length(ray);
      float edge=smoothstep(.23,.66,d);
      float peripheral=edge*(1.-.83*smoothstep(-.13,.19,ray.y));
      vec3 col=texture2D(src,uv).rgb;
      if(speed>.04 && edge>.01){
        vec2 delta=ray*peripheral*(.0025*speed+.012*rush);
        for(int i=1;i<=5;i++) col+=texture2D(src,uv-delta*float(i)).rgb;
        col/=6.;
      }
      vec3 bloom=texture2D(light,uv).rgb;
      col+=bloom*vec3(.54,.51,.57);
      col=col*vec3(1.038,1.01,.984)*(1.-.225*edge);
      // Peripheral glints taper toward the apex. Keep the center clear.
      float flank=smoothstep(.26,.48,abs(ray.x))*smoothstep(.03,.27,-ray.y);
      float lane=sin(ray.y/(abs(ray.x)+.09)*117.);
      col+=vec3(.18,.09,.054)*flank*speed*smoothstep(.92,1.,lane)*smoothstep(.0,1.,sin(d*42.-clock*29.));
      col+=vec3(.003,.001,.009)*(1.-min(1.,col.g*3.));
      if(rush>.01){
        float theta=atan(ray.y,ray.x);
        float band=sin(theta*152.+1.4*sin(theta*71.));
        float pulse=sin(80.*d-clock*37.+theta*51.);
        col+=rush*edge*(vec3(.0,.17,.27)+vec3(.44,.96,1.)*smoothstep(.955,1.,band)*smoothstep(-.6,.65,pulse));
      }
      col+=hit*edge*vec3(.68,.073,.013);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }
  `);
  return (scene,camera,rush,hit,speed,clock)=>{
    if(!tagged){markLights(scene);tagged=true}
    const w=renderer.domElement.width,h=renderer.domElement.height;
    if(w!==main.width||h!==main.height){
      main.setSize(w,h);first.setSize(Math.ceil(w/4),Math.ceil(h/4));second.setSize(first.width,first.height);
    }
    renderer.setRenderTarget(main);renderer.render(scene,camera);
    const b=blur.material.uniforms;
    b.src.value=main.texture;b.stepSize.value.set(1/first.width,0);b.threshold.value=1;
    renderer.setRenderTarget(first);renderer.render(blur,lens);
    b.src.value=first.texture;b.stepSize.value.set(0,1/first.height);b.threshold.value=0;
    renderer.setRenderTarget(second);renderer.render(blur,lens);
    const f=fx.material.uniforms;
    f.rush.value=rush;f.hit.value=hit;f.speed.value=speed;f.clock.value=clock;
    renderer.setRenderTarget(null);renderer.render(fx,lens);
  };
}
