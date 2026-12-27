import * as T from './vendor/three.js';

// Map one full revolution of clouds, with independent scattering, solar
// disc and high wind. The horizon remains fixed during the chase.
export const solar=new T.Vector3(.9,.149,-.445).normalize();
export function sunset(scene,atlas){
  atlas.wrapS=T.RepeatWrapping;atlas.wrapT=T.ClampToEdgeWrapping;
  const uniforms={clouds:{value:atlas},sunAxis:{value:solar},seconds:{value:0}};
  const sky=new T.Mesh(new T.SphereGeometry(600,64,32),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:`uniform sampler2D clouds;
      uniform vec3 sunAxis;
      uniform float seconds;
      varying vec3 direction;
      void main(){
        vec3 ray=normalize(direction);
        float theta=atan(ray.z,ray.x)-atan(sunAxis.z,sunAxis.x);
        float h=asin(clamp(ray.y,-1.,1.));
        float distanceSun=length(ray-sunAxis);
        float scatter=exp(-3.7*distanceSun);
        // Blend across the painting's overlapping edges in angular space.
        float sector=theta*.318309886+seconds*.00026+.5;
        float u=fract(sector);
        float v=h*1.29+.032*cos(3.*theta)*smoothstep(0.,.3,h);
        vec2 dx=vec2(fract(dFdx(sector)+.5)-.5,dFdx(v));
        vec2 dy=vec2(fract(dFdy(sector)+.5)-.5,dFdy(v));
        vec3 a=textureGrad(clouds,vec2(.075+.85*u,v),dx,dy).rgb;
        vec3 b=textureGrad(clouds,vec2(.075+.85*(u+1.),v),dx,dy).rgb;
        vec3 c=textureGrad(clouds,vec2(.075+.85*(u-1.),v),dx,dy).rgb;
        vec3 sky=mix(b,a,smoothstep(-.084,.084,u));
        sky=mix(sky,c,smoothstep(.916,1.084,u));
        sky=sRGBTransferOETF(vec4(sky,1.)).rgb;
        float sunset=smoothstep(-1.,1.,cos(theta));
        sky*=mix(vec3(.99,.86,1.),vec3(1.13,.95,.9),sunset);
        sky=mix(sky,vec3(.24,.17,.48),smoothstep(.59,1.,h));
        sky=mix(sky,vec3(1.,.45,.32),.29*exp(-7.*abs(h-.13)));
        sky+=vec3(.28,.24,.032)*scatter;
        float disc=1.-smoothstep(.057,.059,distanceSun);
        sky+=vec3(.24,.19,.095)*exp(-11.*max(.0,distanceSun-.06));
        sky=mix(sky,vec3(1.,1.,.844),disc);
        sky=mix(sky,vec3(.529,.26,.482),smoothstep(.0,.183,-h));
        // Very fine dither keeps the shallow colour gradients continuous.
        sky+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)/330.;
        gl_FragColor=vec4(sRGBTransferEOTF(vec4(sky,1.)).rgb,0.);
        #include <colorspace_fragment>
      }`
  }));
  // Render only the unoccluded sky after the solid scene.
  sky.renderOrder=100;sky.frustumCulled=false;
  scene.add(sky);
  return (camera,t)=>{
    sky.position.copy(camera.position);uniforms.seconds.value=t;
  };
}

// Heights and sun angle control the haze tint. High silhouettes retain
// contrast above the band of warm dust accumulating on the valley floor.
export function atmosphere(shader){
  shader.uniforms.sunAxis={value:solar};
  shader.vertexShader='varying vec3 airOffset;\n'+shader.vertexShader.replace(
    '#include <fog_vertex>', '#include <fog_vertex>\nairOffset=(modelMatrix*vec4(transformed,1.)).xyz-cameraPosition;');
  shader.fragmentShader='uniform vec3 sunAxis;varying vec3 airOffset;\n'+shader.fragmentShader.replace('#include <fog_fragment>',`
    float range=length(airOffset);
    float altitude=cameraPosition.y+airOffset.y;
    float backLight=pow(max(dot(normalize(airOffset),sunAxis),0.),5.);
    float basin=1.-smoothstep(-37.,18.,altitude);
    float farField=smoothstep(145.,660.,range);
    float amount=1.-exp(-.00309*max(range-28.,0.)*(.87+.61*basin+.25*backLight));
    vec3 dust=mix(vec3(.343,.116,.268),vec3(.932,.259,.136),backLight);
    dust=mix(dust,vec3(.284,.116,.292),smoothstep(.035,.4,airOffset.y/max(1.,range))*.71);
    dust=mix(dust,vec3(.731,.185,.223),basin*.47);
    dust=mix(dust,mix(vec3(.771,.244,.251),vec3(1.,.573,.222),backLight),farField*.71);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,dust,amount);
  `);
}
