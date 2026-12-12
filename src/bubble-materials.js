import * as T from 'three'

// All passes use the same display-space colors. The first pass is captured
// through the tank, so the bubbles can refract the actual maze behind them.
const surface = `
  varying vec2 tex;
  varying vec3 n, world;
  void main() {
    tex = uv;
    n = normalMatrix*normal;
    world = (modelMatrix*vec4(position,1.)).xyz;
    gl_Position = projectionMatrix*viewMatrix*vec4(world,1.);
  }`

export function water(clock) {
  return new T.ShaderMaterial({
    uniforms:{time:clock},vertexShader:surface,
    fragmentShader:`
      varying vec2 tex;
      uniform float time;
      vec2 hash(vec2 p) {
        vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.xx+a.yz)*a.zy);
      }
      // Distort the boundaries of slowly moving cells for refracted light.
      float caustics(vec2 p,float t) {
        p += .15*sin(p.yx*2.6+t)+.10*cos(p*4.-t);
        vec2 nearest=vec2(10.);
        for (int x=-1;x<=1;x++) for (int y=-1;y<=1;y++) {
          vec2 tile=vec2(float(x),float(y));
          vec2 seed=hash(floor(p)+tile);
          vec2 pos=tile+.5+.33*sin(6.28*seed+t)-fract(p);
          float d=dot(pos,pos);
          nearest=vec2(min(nearest.x,d),min(nearest.y,max(nearest.x,d)));
        }
        return exp(-13.*(nearest.y-nearest.x));
      }
      void main() {
        float t=time*.34;
        vec2 p=tex*vec2(8.,12.);
        float rays=sin(tex.x*27.+tex.y*11.+t)+sin(tex.x*57.+tex.y*21.-t);
        vec3 c=mix(vec3(.075,.095,.36),vec3(.005,.51,.72),tex.y);
        c+=vec3(.01,.065,.09)*sin(p.y*.58+p.x*.33+t*.3);
        c+=vec3(.01,.04,.04)*rays*tex.y;
        float pools=caustics(p,t);
        c+=vec3(.15,.75,.9)*pools*(.10+.16*pow(tex.y,4.)+.08*cos(p.y*.95+t));
        vec2 edge=min(tex,1.-tex)*vec2(12.,16.);
        float d=min(edge.x,edge.y);
        c*=.59+.41*smoothstep(.1,1.7,d);
        c+=vec3(.15,.74,1.)*exp(-5.*d);
        gl_FragColor=vec4(c,1.);
      }`
  })
}

export function glass(color,clock) {
  return new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Vector3(...color)},time:clock},
    vertexShader:surface,
    fragmentShader:`
      varying vec3 n, world;
      uniform vec3 tint;
      uniform float time;
      void main() {
        vec3 N=normalize(n);
        float edge=1.-max(0.,N.z);
        float band=world.x*.95+world.z*.61+time*.19;
        float light=.5+.5*cos(band);
        float bevel=exp(-64.*(edge-.33)*(edge-.33));
        float glare=pow(light,14.);
        vec3 c=tint*(.76+.12*light)+vec3(.12,.14,.16)*glare;
        c=mix(c,tint*.34,edge*.92);
        c+=vec3(.53,.60,.62)*bevel;
        c+=vec3(.48,.61,.74)*pow(max(0.,dot(N,normalize(vec3(-.5,.7,.8)))),8.);
        c+=vec3(.09,.25,.42)*smoothstep(.75,.99,edge);
        gl_FragColor=vec4(c,1.);
      }`
  })
}

export function film(map,clock) {
  return new T.ShaderMaterial({
    uniforms:{pool:{value:map},time:clock,motion:{value:new T.Vector3()},phase:{value:0}},
    vertexShader:`
      varying vec3 eye,normalV;
      varying vec4 screen;
      uniform float time,phase;
      uniform vec3 motion;
      void main(){
        vec3 p=position;
        float t=time*4.4+phase;
        float wave=.015+.062*motion.z;
        float flow=dot(p.xz,motion.xy);
        // Surface oscillation and a bow wave on the leading face.
        p*=1.+wave*(sin(3.*p.x+2.*p.z+t)*cos(3.*p.z-t*.5)+.5*sin(t*1.6)*(p.x*p.x-p.z*p.z))
             +.047*(flow*flow-.45);
        vec4 v=modelViewMatrix*vec4(p,1.);
        normalV=normalMatrix*normalize(normal+wave*sin(p.zxy*4.+t));
        eye=-v.xyz;
        screen=projectionMatrix*v;
        gl_Position=screen;
      }`,
    fragmentShader:`
      varying vec3 eye,normalV;
      varying vec4 screen;
      uniform sampler2D pool;
      uniform float time;
      float spot(vec2 p,vec2 center,vec2 scale) {
        vec2 v=(p-center)/scale;
        return exp(-dot(v,v));
      }
      void main() {
        vec3 N=normalize(normalV);
        vec3 V=normalize(eye);
        float facing=clamp(dot(N,V),0.,1.);
        vec2 p=N.xy-.13*V.xy;
        vec2 uv=screen.xy/screen.w*.5+.5;
        // The water-to-air interface bends the floor outward. Near the
        // critical angle, reflection takes over from the transmitted view.
        vec3 ray=refract(-V,N,1.333);
        vec2 offset=(ray.xy+V.xy)*.083;
        vec3 transmitted=texture2D(pool,clamp(uv+offset,.04,.96)).rgb;
        vec3 reflected=texture2D(pool,clamp(uv-N.xy*.09,.04,.96)).rgb;
        vec3 c=mix(reflected*.68+vec3(.028,.03,.19),transmitted,smoothstep(.54,.8,facing));
        c=mix(c,vec3(.08,.84,1.),.10*facing);
        float rim=1.-facing;
        float phase=18.*facing+6.*N.y+3.*N.x+sin(time*.9);
        vec3 iridescence=.53+.47*cos(phase+vec3(.0,2.1,4.2));
        c+=iridescence*(.035+.82*smoothstep(.15,.65,rim));
        c+=vec3(.035,.08,.13)*(1.-smoothstep(0.,.12,rim));
        c+=vec3(.5,.95,1.)*pow(rim,3.);
        c+=vec3(.57,.91,1.)*exp(-235.*(facing-.28)*(facing-.28));
        float shine=spot(p,vec2(-.37,.67),vec2(.26,.096));
        shine+=spot(p,vec2(-.54,.55),vec2(.108,.092));
        c+=vec3(.83,.95,1.)*shine*1.6;
        c+=vec3(.94,1.,1.)*spot(p,vec2(-.16,.71),vec2(.061,.048))*1.8;
        c+=vec3(.57,.9,1.)*spot(p,vec2(.4,-.64),vec2(.25,.056))*1.4;
        c+=vec3(.75,.78,1.)*spot(p,vec2(.58,.31),vec2(.06,.08));
        gl_FragColor=vec4(c,1.);
      }`
  })
}
