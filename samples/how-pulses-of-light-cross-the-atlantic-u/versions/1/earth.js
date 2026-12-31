import * as T from 'three';
import {coast} from './coast.js';
import {V,group,mesh,put,egg,tube,ring,ink,veil,curve,section,halo,signal,texture,seeded,tau,ease,bell,span,gold,cyan,snow,lettering} from './env.js';
import {windowPhone} from './call.js';

function relief(){
 const rand=seeded(722);
 const tile=texture(256,256,(c,w,h)=>{
  const im=c.createImageData(w,h);
  for(let i=0;i<w*h;i++)im.data.set([0,0,Math.floor(rand()*255),255],i*4);
  c.putImageData(im,0,0)
 });
 const data=texture(4096,2048,(c,w,h)=>{
  const continent=new Path2D(coast);
  c.fillStyle='black';c.fillRect(0,0,w,h);
  c.save();c.scale(w/7200,h/3600);c.lineJoin='round';
  for(const [line,k] of [[106,14],[69,31],[36,60],[21,94],[10,146],[4,232]]){
   c.strokeStyle='rgb(0,'+k+',0)';c.lineWidth=line;c.stroke(continent)
  }
  c.fillStyle='#ffff00';c.fill(continent,'evenodd');c.restore();
  c.globalCompositeOperation='lighter';
  for(let i=0;i<6;i++){
   const d=8192/(1<<i);
   c.globalAlpha=[.24,.21,.18,.16,.126,.116][i];
   for(let x=0;x<w;x+=d)for(let y=0;y<h;y+=d)c.drawImage(tile.image,x,y,d,d)
  }
 });
 data.colorSpace=T.NoColorSpace;data.wrapS=T.RepeatWrapping;data.anisotropy=4;
 return data
}
const vertexShader=`
 varying vec3 N,view;
 varying vec2 st;
 uniform sampler2D ground;
 void main(){
  vec3 h=texture2D(ground,uv).rgb;
  vec3 p=position+normal*h.r*(.015+.061*h.b);
  vec4 q=modelViewMatrix*vec4(p,1.);
  st=uv; N=normalMatrix*normal;view=-q.xyz;
  gl_Position=projectionMatrix*q;
 }`;
const fragmentShader=`
 varying vec3 N,view;
 varying vec2 st;
 uniform sampler2D ground;
 void main(){
  vec3 n=normalize(N),v=normalize(view),sun=normalize(vec3(-.73,.9,.58));
  float face=clamp(dot(n,v),0.,1.);
  vec3 h=texture2D(ground,st).rgb;
  vec2 d=vec2(.00053,-.0008);
  vec3 slope=texture2D(ground,st+d).rgb-texture2D(ground,st-d).rgb;
  float ridge=clamp(.54+1.8*(h.b-.5),0.,1.);
  float ice=smoothstep(.37,.455,abs(st.y-.5)+ridge*.046);
  vec3 land=mix(vec3(.39,.51,.59),vec3(.91,.94,.94),ridge*.64+.36*ice);
  land+=clamp(.55*slope.b+.16*slope.r,-.19,.21);
  vec3 sea=mix(vec3(.025,.113,.218),vec3(.074,.302,.453),ridge*.83);
  sea+=vec3(.095,.43,.46)*h.g;
  float spec=pow(max(0.,dot(n,normalize(v+sun))),31.);
  sea+=spec*vec3(.22,.29,.33)*(.18+ridge);
  vec3 col=mix(sea,land,h.r);
  float day=smoothstep(-.45,.71,dot(n,sun));
  col*=mix(vec3(.17,.29,.39),vec3(1.13,1.115,1.1),day);
  col+=vec3(.012,.032,.064);
  vec2 grid=st*vec2(24.,12.);
  vec2 lines=abs(fract(grid+.5)-.5)/max(fwidth(grid),vec2(.00001));
  col+=vec3(.12,.177,.185)*(1.-smoothstep(.1,1.1,min(lines.x,lines.y)))*face*(1.-.65*h.r);
  col+=vec3(.15,.29,.39)*pow(1.-face,3.);
  col=mix(col,vec3(.78,.97,1.),pow(1.-face,10.)*(.58+.42*day));
  gl_FragColor=vec4(col,1.);
 }`;
const rad=Math.PI/180;
function geo(lon,lat,r=3.068){
 const a=lon*rad,b=lat*rad;
 return V(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(r)
}
export function globe(ctx,root){
 const earth=group(root,'reliefGlobe');
 const ground=relief();
 mesh(earth,new T.SphereGeometry(3,384,224).rotateY(-Math.PI/2),
  new T.ShaderMaterial({uniforms:{ground:{value:ground}},vertexShader,fragmentShader}));
 const air=mesh(root,new T.SphereGeometry(3.22,160,96),new T.ShaderMaterial({
  side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec3 n,v;
    void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}`,
  fragmentShader:`varying vec3 n,v;
    void main(){float a=dot(normalize(n),normalize(v));
    float f=clamp((3.22-3.22*sqrt(max(0.,1.-a*a)))/.22,0.,1.);
    gl_FragColor=vec4(.38,.72,1.,.76*pow(f,4.6));}`
 }));air.renderOrder=-3;
 const route=new T.CatmullRomCurve3([[-75.98,36.85],[-73.65,36.51],[-68,36.72],[-60,37.36],[-48,38.68],[-37,40.71],[-26,42.54],[-16,44.6],[-9.74,44.78],[-5.4,44.26],[-2.99,43.39]].map(p=>geo(...p)));
 const way=curve(100,u=>route.getPointAt(u).setLength(3.068));
 const base=tube(earth,veil(0x96dce4,.7),way,.009,150);
 const trail=tube(earth,ink(gold),way,.014,240);
 const flash=tube(earth,ink(0xfff6cc),way,.017,240);
 const beacon=signal(earth,'oceanPulse',.042);
 const pins=[0,1].map(i=>{
  const o=group(earth,i?'bilbao':'virginia');o.position.copy(way.getPoint(i));
  egg(o,ink(gold),.045,.045,.045);
  halo(o,gold,.46);
  ring(o,ink(snow),.08,.006);
  const ping=ring(o,veil(gold,.9),.087,.0048);
  return {o,ping}
 });
 const girl=windowPhone(root),dad=windowPhone(root,true);
 const links=[girl,dad].map((phone,i)=>{
  const s=i?1:-1;
  phone.root.position.set(s*3.29,.055,3.08);phone.root.rotation.y=-s*.146;
  const path=tube(root,veil(cyan,.79),new T.LineCurve3(V(),V(1,0,0)),.009,1);
  const a=phone.root.localToWorld(V(-s*.994,0,0));
  const dot=egg(root,ink(gold),.042,.042,.042,...a.toArray());
  halo(dot,gold,7);
  return {path,a,dot,phone}
 });
 const send=signal(root,'videoPacket',.057);
 return (f,cam)=>{
  const intro=f<200,cross=f>200&&f<630,last=f>=630;
  const turn=intro?ease(-16,90,f):cross?ease(457,578,f):ease(648,739,f);
  earth.rotation.set(rad*(intro?34+4*turn:cross?35+5*turn:38-4*turn),
   rad*(intro?43+8*turn:cross?46-14*turn:35+8*turn),0);
  const p=intro?.235*ease(57,92,f):cross?ease(484,558,f):1;
  base.visible=!intro;trail.visible=p>0;
  section(trail,0,p);section(flash,p-.086,p);
  const arrival=cross ? 1-ease(558,569,f) : 1;
  beacon.o.visible=p>0&&!last&&arrival>0;
  beacon.at(way.getPointAt(p),arrival,cam,arrival);
  const parents=earth.getWorldQuaternion(new T.Quaternion()).invert();
  pins.forEach(({o,ping},i)=>{
   o.quaternion.copy(parents).multiply(cam.quaternion);
   const pulse=ease(0,22,f-(i?(last?685:554):(intro?50:472)));
   ping.scale.setScalar(1+2.9*pulse);ping.material.opacity=.99*(1-pulse);
   o.visible=!i||!intro;
  });
  links.forEach(({path,a,dot,phone},i)=>{
   const present=i?ease(672,691,f):1;
   phone.root.visible=path.visible=dot.visible=!cross&&present>.001;
   if(!phone.root.visible)return;
   phone.root.scale.setScalar(.86+.14*present+.016*bell(f,691,4));
   phone.root.position.x=(i?1:-1)*(3.29+1.7*(1-present));
   phone.act(f);
   const pos=pins[i].o.getWorldPosition(V());
   const axis=pos.clone().sub(a);path.position.copy(a);path.scale.x=axis.length();
   path.quaternion.setFromUnitVectors(V(1,0,0),axis.normalize());
   dot.visible=path.visible=present>.9;
   if(intro&&!i)send.at(a.clone().lerp(pos,ease(42,58,f)),1,cam);
   if(last&&i)send.at(pos.clone().lerp(a,ease(681,692,f)),1,cam)
  });
  send.o.visible=(intro&&f>=42&&f<58)||(last&&f>=681&&f<693);
  const type=lettering(ctx,cam);
  if(cross){
   type('ATLANTIC',span(f,482,566,11),960,738,null,35,'#9cdde6');
   type('UNITED STATES',span(f,498,569),388,238,pins[0].o.getWorldPosition(V()),30);
   type('SPAIN',span(f,531,569),1552,205,pins[1].o.getWorldPosition(V()),30)
  }
  if(last)type('MAREA',ease(698,712,f),960,335,earth.localToWorld(way.getPointAt(.5)),42,'#ffca81')
 }
}
