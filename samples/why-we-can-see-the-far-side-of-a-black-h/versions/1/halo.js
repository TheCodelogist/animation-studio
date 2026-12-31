import * as T from 'three';

// Film-plane coordinates are in Schwarzschild radii at the centre of the model.
// Between the two views, continuously change the ray map from a straight
// projection of the gas to the geodesics seen by the observer.
const fragment = `
varying vec2 film;
uniform float clockTime, rangeRs, elevation, azimuth, lens, flare, miniature;
uniform vec2 gate;
const float PI = 3.141592654;
float sq(float a){return a*a;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise2d(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
vec3 sky(vec2 p,float rho){
  vec2 a = p/max(.001,length(p));
  // Radial magnification stretches the stars tangentially around the shadow.
  vec2 st=p*(1.-lens*.89/max(1.,rho*rho));
  st+=vec2(.17*azimuth+.035*clockTime,.82*elevation);
  float w=noise2d(.35*st)*.52+noise2d(st*.93)*.32+noise2d(st*2.96)*.16;
  float haze=exp(-sq((st.y+.34*st.x+3.-6.*w)*.24));
  vec3 col=vec3(.032,.017,.090)+mix(vec3(.036,.12,.38),vec3(.38,.094,.26),w)*haze*sq(w);
  col+=lens*vec3(.065,.027,.091)*exp(-sq(1.38*(rho-2.25)));
  for(int i=0;i<3;i++){
    float fi=float(i);
    vec2 v=st*(2.7+fi*4.)+19.67*fi;
    vec2 id=floor(v);
    vec2 f=fract(v)-.5+.76*(vec2(hash(id+1.),hash(id+3.))-.5);
    float s=hash(id);
    float r2=dot(f,f);
    float shine=exp(-r2*(230.-fi*47.))+.15*exp(-r2*47.);
    col+=mix(vec3(.24,.45,1.),vec3(.87,.97,1.),hash(id+21.))*shine*
         smoothstep(.775,1.,s)*(1.39-.45*fi);
  }
  return col;
}
vec4 gas(float u,vec2 node,float impact){
  float r=1./max(.001,u);
  float edge=smoothstep(3.,3.23,r)*(1.-smoothstep(6.,9.75,r));
  if(edge<=0.) return vec4(0.);
  float omega=.707107*u*sqrt(u);
  float beta=impact*omega;
  float doppler=sqrt(1.-.5/(r-1.))/(1.-beta);
  vec2 orbit=rot(azimuth-clockTime*omega*5.3+2.1*log(r))*node;
  float z=log(r)*28.;
  float warp=noise2d(orbit*3.+z*.34);
  float eddy=noise2d(orbit*5.-z*.49+warp*2.);
  z+=1.22*warp+.52*eddy;
  float flow=noise2d(orbit*6.+z);
  float grain=noise2d(orbit*18.+z*3.5);
  float ripple=.5+.5*sin(z*3.2+flow*2.6+grain);
  float struc=.27+.66*flow+.34*grain+.34*ripple+.16*noise2d(orbit*37.+z*7.);
  struc*=.82+.46*eddy;
  float power=edge*pow(3.15/r,2.18)*pow(struc,2.25);
  float shift=smoothstep(-.28,.32,beta)*lens;
  vec3 amber=mix(vec3(1.1,.135,.034),vec3(1.57,.8,.26),smoothstep(.065,.95,power));
  vec3 blue=mix(vec3(.09,.18,1.),vec3(.26,.72,1.18),smoothstep(.08,.84,power));
  vec3 hue=mix(amber,blue,shift);
  hue=mix(hue,vec3(1.,.95,.88),(.22+.24*lens)*exp(-sq((r-3.32)*2.6)));
  hue+=vec3(.19,.24,.32)*smoothstep(.65,1.65,power);
  float beam=mix(1.02,doppler*doppler*doppler*mix(1.85,.97,shift),lens);
  vec3 color=hue*power*beam;
  color+=mix(vec3(.19,.035,.009),vec3(.02,.08,.32),shift)*edge*4./r;
  return vec4(color,.95*edge);
}
vec2 slope(vec2 v){return vec2(v.y,1.5*lens*sq(v.x)-v.x);}
void main(){
  vec2 p=film*gate;
  float len=max(.0001,length(p));
  vec2 axis=p/len;
  float u0=1./rangeRs;
  float v0=sqrt(1.-lens*u0)/len;
  float b=inversesqrt(sq(v0)+sq(u0)*(1.-lens*u0));
  float rho=len*sqrt(1./6.75-sq(u0)*(1.-u0))/sqrt(1.-u0);
  float s=sin(elevation),c=cos(elevation);
  float crossing=atan(s,-axis.y*c);
  vec2 node=vec2(axis.x*sin(crossing),c*cos(crossing)-s*axis.y*sin(crossing));
  vec3 hits=vec3(0.);
  int n=0;
  if(lens<.0001){
    hits.x=u0*cos(crossing)+v0*sin(crossing);
    n=1;
  }else{
    // Null orbit u'' = 3/2 u^2 - u. Successive crossings are pi apart.
    vec2 state=vec2(u0,v0);
    const float h=.136;
    float angle=0.;
    for(int i=0;i<70;i++){
      vec2 k1=slope(state);
      vec2 k2=slope(state+.5*h*k1);
      vec2 k3=slope(state+.5*h*k2);
      vec2 k4=slope(state+h*k3);
      vec2 nextV=state+h/6.*(k1+2.*k2+2.*k3+k4);
      if(angle+h>=crossing){
        float f=(crossing-angle)/h;
        hits[n]=mix(state.x,nextV.x,f)-.5*h*h*f*(1.-f)*k2.y;
        n++;
        if(n==3)break;
        crossing+=PI;
      }
      if(nextV.x>=1. || nextV.x<=0.)break;
      angle+=h;
      state=nextV;
    }
  }
  vec3 light=vec3(0.);
  float front=1.,trans=1.;
  for(int j=0;j<3;j++){
    if(j>=n)break;
    vec4 band=gas(hits[j],node,b*c*axis.x);
    if(rho<1. && (j>0 || node.y<=0.))band=vec4(0.);
    light+=trans*band.rgb;
    trans*=1.-band.a;
    if(j==0)front=trans;
    node=-node;
  }
  float d=abs(rho-1.);
  float side=smoothstep(-.78,.72,axis.x);
  vec3 tint=mix(vec3(1.,.29,.09),vec3(.13,.4,1.),side);
  if(rho>1.)light+=trans*sky(p,rho);
  else light+=vec3(.007,.003,.018);
  float rim=exp(-sq(d/.008))+.27*exp(-d*23.);
  light+=mix(tint,vec3(1.),.8)*rim*(1.55+flare)*(.072+.928*front);
  light+=tint*(.13+.14*flare)*exp(-d*6.2)*(.26+.74*front);
  vec3 hot=mix(vec3(1.,.24,.055),vec3(.09,.28,1.),side*lens);
  light+=hot*exp(-sq(p.y/(.56+3.*s))-.018*sq(p.x))*.21*smoothstep(.92,1.6,rho);
  light+=hot*exp(-sq((rho-1.52)*2.6))*.087*lens;
  vec3 col=1.-exp(-light*(1.18+.35*flare));
  col*=1.03-.45*dot(film,film);
  col+=(hash(floor(gl_FragCoord.xy))-.5)*.019;
  float alpha=mix(1.,1.-smoothstep(.31,.5,length(film)),miniature);
  gl_FragColor=vec4(col,alpha);
}`;

export function halo(parent,small=false){
  const uniforms={};
  for(const k of ['clockTime','rangeRs','elevation','azimuth','lens','flare','miniature','gate'])
    uniforms[k]={value:0};
  uniforms.gate.value=new T.Vector2();
  uniforms.miniature.value=Number(small);
  const mat=new T.ShaderMaterial({
    uniforms, transparent:small,depthWrite:false,depthTest:small,
    vertexShader:`varying vec2 film;
      void main(){
        film=uv-.5;
        gl_Position=${small?'projectionMatrix*modelViewMatrix*vec4(position,1.)':'vec4(position.xy*2.,.9999,1.)'};
      }`,fragmentShader:fragment
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1),mat);
  mesh.name=small?'projection':'shadow';
  mesh.frustumCulled=false;
  mesh.renderOrder=small?0:-100;
  parent.add(mesh);
  function update(t,r,e,a,l,b,h,aspect){
    const u=uniforms;
    u.clockTime.value=t;u.rangeRs.value=r;u.elevation.value=e;
    u.azimuth.value=a;u.lens.value=l;u.flare.value=b;
    u.gate.value.set(h*aspect,h);
  }
  return {mesh,update};
}
