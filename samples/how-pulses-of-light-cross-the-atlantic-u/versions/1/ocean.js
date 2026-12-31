import * as T from 'three';
import {V,put,group,mesh,egg,box,ink,paint,veil,curve,ax,rim,tube,signal,halo,section,steel,rubber,graphite,brass,ice,enamel,cyan,gold,seeded,clamp,ease,bell,span,tau,lettering} from './env.js';

// Integrate a speed ramp during the pull back from the magnified fibre.
export function distance(f){
 const t=f-370;
 return .12*(f-244)+.115*(t<0?0:t<26?t*t/52:t-13)
}
const height=x=>.408*Math.sin(.446*x-1.2)*(1-ease(12,19,x));
const thickness=x=>.127+.661*(1-ease(14,21,x));
const core=x=>.81*thickness(x);
const turns=[262,280,298,316,334,352,370,388];
// TubeGeometry indexes by distance, whereas the head is keyed in time.
// Sample both against the same arc length table, including the turns at the wall.
function progress(path,start,end){
 const count=(end-start)*4;
 path.arcLengthDivisions=count;
 const lengths=path.getLengths(count);
 return frame=>lengths[Math.round(clamp((frame-start)/(end-start))*count)]/lengths[count]
}
function ray(f){
 const i=(f-244)/18;
 const y=(1-2*Math.abs(i-2*Math.floor((i+1)/2)))*core(distance(f))*(1-ease(363,394,f));
 const x=distance(f);
 return V(x,height(x)+y,.02+.145*ease(368,397,f))
}
function glass(root){
 // Sections are vertical so that the reflection points and the bore share a boundary.
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`varying vec3 N,V;
   varying vec2 st;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    N=normalMatrix*normal; V=-p.xyz; st=uv;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec3 N,V;
   varying vec2 st;
   void main(){
    vec3 n=normalize(N),v=normalize(V);
    float facing=abs(dot(n,v));
    float fresnel=pow(1.-facing,2.7);
    float stripe=pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.16,.86,-.45)))),18.);
    float small=pow(max(0.,dot(reflect(-v,n),normalize(vec3(.1,-.85,.55)))),68.);
    float mark=abs(fract(st.x*26.)-.5);
    float k=.175*(1.-smoothstep(.001,.007,mark));
    vec3 color=mix(vec3(.072,.39,.61),vec3(.58,.92,.99),fresnel);
    gl_FragColor=vec4(color+vec3(.43,.42,.36)*(stripe+small),.102+.57*fresnel+.24*stripe+.23*small+k);
   }`
 });
 const g=new T.PlaneGeometry(1,1,270,56),pos=g.attributes.position;
 for(let i=0;i<pos.count;i++){
  const x=34*g.attributes.uv.getX(i)-11,a=tau*g.attributes.uv.getY(i),r=thickness(x);
  pos.setXYZ(i,x,height(x)+r*Math.sin(a),r*Math.cos(a))
 }
 g.computeVertexNormals();mesh(root,g,mat);
 for(const s of [-1,1]){
  for(const [q,r,o] of [[1,.011,.83],[.81,.012,.78],[.936,.004,.36]]){
   const path=curve(190,u=>{
    const x=-11+34*u;return V(x,height(x)+s*q*thickness(x),0)
   });
   tube(root,veil(q===1?0xbbefff:cyan,o),path,r,256,6)
  }
 }
}
function bottom(root){
 const rand=seeded(421);
 const bed=new T.PlaneGeometry(68,27,340,130).rotateX(-Math.PI/2).translate(18,0,-6);
 const p=bed.attributes.position,tones=[];
 const y=(x,z)=>{
  const rise=ease(16,22,x);
  const ripple=.11*Math.sin(x*.94+z*.8)+.037*Math.sin(6*z+2*x+Math.sin(1.81*x));
  return -1.77+.948*rise+ripple*(1-.89*rise*Math.exp(-z*z))+
   ease(2,10,-z)*(.76+.49*Math.cos(.65*x+z*.28)+.39*Math.sin(1.7*z+.93*x))
 };
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i);
  p.setY(i,y(x,z)+.052*rand());
  const l=(.43+.47*rand())*(1-.59*Math.exp(-z*z*1.06));tones.push(l,l,l)
 }
 bed.setAttribute('color',new T.Float32BufferAttribute(tones,3));bed.computeVertexNormals();
 mesh(root,bed,paint(0x325069,.02,.95,{vertexColors:true,flatShading:true}));
 const rock=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),paint(0x263c50,.07,.85),780);
 root.add(rock);
 const obj=new T.Object3D();
 for(let i=0;i<780;i++){
  const x=rand()*53-7,z=rand()*16-12,s=(.025+.516*rand()**5)*(Math.abs(z)<2.5?.32:1);
  obj.position.set(x,y(x,z),z);obj.scale.set(s,.46*s,.81*s);obj.rotation.set(rand(),tau*rand(),rand()*.75);
  obj.updateMatrix();rock.setMatrixAt(i,obj.matrix)
 }
 const specks=[];
 for(let i=0;i<1850;i++)specks.push(rand()*58-9,rand()*9-1.6,rand()*13-10);
 const points=new T.BufferGeometry();
 points.setAttribute('position',new T.Float32BufferAttribute(specks,3));
 return put(root,new T.Points(points,new T.PointsMaterial({color:0x95e1ef,size:.024,transparent:true,opacity:.37,depthWrite:false})))
}
function repeater(root,f,index){
 const x=distance(f),o=group(root,'repeater'+index,x);
 // Split pressure shell with machined lips and a visible internal optical path.
 const sh=new T.Shape();
 sh.absarc(0,0,.788,-1.09,1.09,false);
 sh.absarc(0,0,.716,1.09,-1.09,true);sh.closePath();
 const shell=new T.ExtrudeGeometry(sh,{depth:2.38,curveSegments:36,bevelSize:.012,bevelThickness:.012,bevelSegments:2});
 mesh(o,shell.rotateY(Math.PI/2),ice,-1.19);
 box(o,graphite,2.49,1.14,.21,0,0,-.185);
 box(o,paint(0x165161,.34,.34),2.42,.99,.08,0,0,-.045);
 for(let i=-7;i<=7;i++){
  box(o,brass,.079,.112,.042,i*.152,-.406,.012);
  box(o,steel,.051,.073,.059,i*.152,.419,.018)
 }
 for(const s of [-1,1]){
  box(o,ice,2.44,.137,.48,0,s*.679,-.095);
  box(o,enamel,2.42,.035,.045,0,s*.677,.141);
  const end=group(o,'gland');if(s<0)end.rotation.y=Math.PI;
  ax(end,ice,1.18,1.58,.787);
  ax(end,enamel,1.235,1.366,.792);
  ax(end,enamel,1.399,1.439,.792);
  ax(end,brass,1.527,1.672,.794);
  ax(end,steel,1.666,1.82,.804);
  rim(end,steel,1.827,.768,.036);
  ax(end,graphite,1.82,2.006,.604);
  ax(end,rubber,2,2.86,.551,.137);
  for(let i=0;i<8;i++)ax(end,rubber,2.054+i*.098,2.11+i*.098,.572-i*.047,.545-i*.047);
  for(let i=0;i<16;i++){
   const bolt=ax(end,steel,1.822,1.864,.046,.046,6);
   bolt.position.y=.707*Math.sin(tau*i/16);bolt.position.z=.707*Math.cos(tau*i/16)
  }
  box(o,rubber,.457,.522,.231,s*.858,0,.119);
  for(let i=-2;i<=2;i++)box(o,steel,.047,.411,.052,s*.858+.078*i,0,.242)
 }
 const spool=group(o,'amplifier'+index,0,0,.176);
 ax(spool,graphite,-.49,.49,.263);
 for(const s of [-1,1])rim(spool,steel,s*.51,.293,.046);
 const coil=paint(0xd68834,.54,.29,{emissive:0xff881a});
 for(let i=-6;i<=6;i++)rim(spool,coil,i*.068,.264,.029);
 const lamp=put(spool,new T.PointLight(gold,0,2.78),0,.16,.81);
 const flare=halo(spool,gold,2.85,0,0,.536);
 return t=>{
  const u=bell(t,f,3.38);
  coil.emissiveIntensity=.091+2.43*u;lamp.intensity=4.9*u;flare.material.opacity=.93*u
 }
}
export function ocean(ctx,root){
 const dust=bottom(root);glass(root);
 const hits=[414,442],boosts=hits.map((f,i)=>repeater(root,f,i));
 ax(root,graphite,22,50,.139);
 const marked=signal(root,'guidedPulse',.09);
 const flashes=turns.map(f=>halo(root,0xffbc57,.87,...ray(f).toArray()));
 const bouncePath=curve(176,(_,i)=>ray(220+i));
 const travel=progress(bouncePath,220,396);
 const tail=tube(root,veil(gold,.91),bouncePath,.017,1032,8);
 const track=tube(root,veil(0xffcb67,.52),bouncePath,.008,1032,6);
 const through=f=>{
  const p=ray(f);
  for(const h of hits){
   const dx=Math.abs(p.x-distance(h));
   p.z+=.708*(1-ease(1.79,2.84,dx))-.321*(1-ease(1.06,1.2,dx))
  }
  return p
 };
 const trace=curve(276,u=>through(387+u*92));
 const pulsePosition=progress(trace,387,479);
 tube(root,ink(0xad7141),trace,.013,340);
 const streak=tube(root,ink(0xffe1a0),trace,.028,460);
 const fog=new T.FogExp2(0x103046,.054);
 return (f,cam)=>{
  ctx.scene.fog=fog;
  dust.position.set(-.0021*f,.19*Math.sin(f*.03),0);
  const power=1-.925*ease(341,389,f)+.925*ease(412,416,f)-.79*ease(418,438,f)+.79*ease(440,444,f);
  marked.at(through(f),power,cam);
  marked.o.scale.setScalar(1+.27*ease(376,410,f));
  flashes.forEach((q,i)=>q.material.opacity=bell(f,turns[i],2.1)*power);
  boosts.forEach(act=>act(f));
  const u=travel(f);
  section(tail,travel(f-2-power*9),u);section(track,travel(f-50),u);
  tail.material.opacity=power;track.material.opacity=.52*power;
  track.visible=tail.visible=f<392;
  streak.visible=f>=392;section(streak,pulsePosition(f-.37-power*5),pulsePosition(f));
  streak.material.color.setRGB(1,.78,.35).multiplyScalar(power);
  const type=lettering(ctx,cam);
  type('GLASS FIBRE',span(f,247,296),510,79,V(distance(f)-1.05,height(distance(f)-1.05)+.756,0));
  type('REPEATERS',span(f,395,466,9),960,156,null,33)
 }
}
