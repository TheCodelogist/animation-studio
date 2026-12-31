import * as T from 'three';
import {group,put,V,ease,mix,glow,oval,ink,letters,random} from './detail.js';
import {halo} from './halo.js';

const PI=Math.PI, observer=20, pitch=.14;
const cream=0xfffdeb, gold=0xffbf52, ice=0x8eebff;

// Solve the same null orbit as the image, with the two ends constrained to
// the eye and the opposite bank of the disc. Sample in the direction of flight.
function orbit(radius,offset){
  const eye=V(0,Math.sin(pitch),Math.cos(pitch));
  const source=V(Math.sin(offset),0,-Math.cos(offset));
  const theta=eye.angleTo(source);
  const tangent=source.clone().addScaledVector(eye,-source.dot(eye)).normalize();
  const N=360,h=theta/N,accel=u=>1.5*u*u-u;
  function trace(v,points){
    let u=1/observer;
    for(let i=0;i<=N;i++){
      if(points)points.push(eye.clone().multiplyScalar(Math.cos(i*h)/u)
        .addScaledVector(tangent,Math.sin(i*h)/u));
      if(i===N||u>=1)break;
      v+=.5*h*accel(u);u+=h*v;v+=.5*h*accel(u);
    }
    return u;
  }
  let lo=0,hi=.5;
  for(let i=0;i<30;i++){
    const v=.5*(lo+hi);
    if(trace(v)<1/radius)lo=v;else hi=v;
  }
  const points=[];
  trace((lo+hi)*.5,points);
  const path=new T.CatmullRomCurve3(points.reverse());
  path.arcLengthDivisions=700;
  return path;
}

function ray(parent,name,path,size,color){
  const count=240;
  const strip=put(parent,new T.TubeGeometry(path,count,size,8,false),
    new T.MeshBasicMaterial({color,transparent:true,depthWrite:false}));
  const soft=put(parent,new T.TubeGeometry(path,count,size*3.4,8,false),
    new T.MeshBasicMaterial({color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  const head=group(parent,name);
  oval(head,ink(cream),[0,0,0],[size*4,size*4,size*4]);
  glow(head,color,size*68);
  glow(head,cream,size*23);
  return (step,a,taper=1)=>{
    const u=Math.min(.99,Math.max(0,step));
    soft.visible=strip.visible=a>.005 && u>0;
    if(!strip.visible){head.visible=false;return;}
    strip.material.opacity=a;
    soft.material.opacity=.14*a;
    for(const o of [strip,soft])o.geometry.setDrawRange(0,48*Math.floor(u*count));
    head.visible=taper>.001;
    head.position.copy(path.getPointAt(u));
    head.scale.setScalar(Math.sqrt(a)*taper);
  };
}

function pointer(parent,id,text,side){
  const label=letters(parent,id,text,.064);
  const g=group(parent,id+'Guide');
  const material=new T.LineBasicMaterial({color:cream,transparent:true,depthTest:false,depthWrite:false});
  const line=new T.Line(new T.BufferGeometry().setFromPoints([V(),V(),V()]),material);
  line.renderOrder=21;line.frustumCulled=false;g.add(line);
  const dot=oval(g,new T.MeshBasicMaterial({color:cream,transparent:true,depthTest:false,depthWrite:false}),[0,0,0],[1,1,1]);
  dot.renderOrder=22;
  return (cam,h,x,y,alpha)=>{
    g.visible=alpha>.001;
    label(cam,.63*side,.302-.01*(1-alpha),alpha);
    if(!g.visible)return;
    const pos=line.geometry.attributes.position;
    pos.setXYZ(0,x,y,0);pos.setXYZ(1,.54*h*side,.257*h,0);pos.setXYZ(2,.72*h*side,.257*h,0);
    pos.needsUpdate=true;
    dot.position.set(x,y,0);dot.scale.setScalar(.006*h*alpha);
    material.opacity=dot.material.opacity=alpha;
  };
}

export function buildModel(parent){
  const lens=halo(parent);
  const tilt=group(parent,'disc');
  const system=group(tilt,'orbit');
  const mask=oval(parent,new T.MeshBasicMaterial({colorWrite:false}),[0,0,0],[2.55,2.55,2.55]);
  mask.renderOrder=-10;
  const discName=pointer(parent,'discLabel','DISC',1);
  const lightName=pointer(parent,'lightLabel','LIGHT',-1);
  const question=letters(parent,'guess','?',.13,'#ffbf52');
  const guess=group(tilt,'arch');
  const plasma=new T.MeshBasicMaterial({color:gold,transparent:true,depthWrite:false});
  const dots=Array.from({length:47},(_,i)=>{
    const th=PI*i/46;
    const o=oval(guess,plasma,[5.35*Math.cos(th),0,-1.7],[.055,.055,.055]);
    o.userData.altitude=4.6*Math.pow(Math.sin(th),1.53);
    return o;
  });
  const rand=random(51423);
  const emberMat=new T.MeshBasicMaterial({color:0xffde91,transparent:true,depthWrite:false});
  const embers=Array.from({length:124},(_,i)=>{
    let r=3.42+4.7*rand();
    const o=oval(system,emberMat,[0,0,0],[.055+rand()*.155,.018,.023]);
    return {o,r,phase:rand()*PI*2};
  });
  const stars=group(parent,'stars');
  const starMat=new T.MeshBasicMaterial({color:ice,transparent:true,depthWrite:false});
  const marks=[[2.65,1.94],[-3.4,1.55],[-1.16,2.91],[1.96,-2.64],[-3.82,-2.33],[4.86,2.24],[-5.82,.95]].map(([x,y],i)=>{
    const dot=group(stars,'star'+i);
    oval(dot,ink(cream),[0,0,0],[.046,.046,.046]);
    glow(dot,ice,.89);glow(dot,0x3865fc,1.68,[0,0,0],.69);
    for(const s of [[.145,.011,.01],[.012,.178,.01]])oval(dot,ink(ice),[0,0,0],s);
    const ring=put(stars,new T.TorusGeometry(.115,.012,6,32),starMat,[x,y,0]);
    const trace=put(stars,new T.CylinderGeometry(.009,.009,1,6),starMat);
    trace.rotation.z=Math.atan2(-x,y);
    return {dot,ring,x,y,trace};
  });

  const bundle=[-1,0,1].map((j,i)=>{
    const y=[-3.22,3.06,3.9][i];
    const sign=Math.sign(y);
    const pts=[[-11,y-sign*2.85,-.45],[-5,y-sign*.89,-.2],[0,y,0],[4,y-sign*.74,.32],[11,y-sign*3.47,.59]];
    const path=new T.CatmullRomCurve3(pts.map(p=>V(...p)));
    const seed=group(parent,'origin'+i,...pts[0]);
    oval(seed,ink(cream),[0,0,0],[.065,.065,.065]);glow(seed,ice,1.8);
    return {seed,move:ray(parent,'starlight'+i,path,i===1?.022:.014,gold)};
  });
  const flight=orbit(6,0);
  const main=ray(system,'photon',flight,.026,gold);
  const echoes=[-.105,.105,-.22,.22].map((a,i)=>ray(system,'parallel'+i,orbit(6,a),.012,0xffbf52));
  const source=group(system,'farSide',0,0,-6);
  glow(source,0xff5321,3.7);glow(source,cream,1);
  const wake=put(source,new T.TorusGeometry(1,.025,8,72),new T.MeshBasicMaterial({color:gold,transparent:true}));
  wake.rotation.x=PI/2;
  const flare=glow(parent,0xffbf52,5.8);
  const impact=flight.getPointAt(.5).applyAxisAngle(V(1,0,0),pitch);
  const crown=impact.y*observer/(observer-impact.z);

  return (t,cam)=>{
    const R=cam.position.z,h=2*R*Math.tan(cam.fov*PI/360);
    const go=(a,b)=>ease(a,b,t);
    const pulse=(a,b,c,d)=>go(a,b)*(1-go(c,d));
    const top=go(4.96,5.83)-go(6.47,7.48);
    const flat=pulse(9.25,10.62,10.91,11.64);
    const final=go(17.72,18.67);
    const pitchNow=mix(.174+1.394*top-.145*flat+.05*pulse(13.25,14.3,16.4,17.4),pitch,final);
    const yaw=.34*pulse(5.03,6.5,7.2,9.4)+PI*.5*pulse(13.12,14.67,17.33,18.64);
    const warp=1-go(5.14,5.89)+pulse(11.79,13.08,13.32,14.22)+go(17.99,18.63);
    const heat=.07+.38*pulse(10.06,10.57,10.94,11.35)+.43*pulse(14.41,14.92,15.27,15.62)+.89*pulse(18.24,18.6,18.7,19.21);
    lens.update(t,R,pitchNow,yaw,warp,heat,h,cam.aspect);
    tilt.rotation.x=pitchNow;system.rotation.y=yaw;

    const rise=go(7.36,8.05)*(1-go(8.93,9.48));
    guess.visible=rise>.001;
    plasma.opacity=go(7.24,7.57)*(1-go(9.04,9.46));
    for(const d of dots)d.position.y=d.userData.altitude*rise;
    question(cam,.158,.31+.042*rise,pulse(7.66,8.05,8.92,9.22));
    emberMat.opacity=.88*pulse(5.54,6.12,11.48,11.98);
    for(const {o,r,phase} of embers){
      o.visible=emberMat.opacity>.01;
      const a=phase-t*5.3*.7071/Math.pow(r,1.5);
      o.position.set(Math.sin(a)*r,.024,Math.cos(a)*r);
      o.rotation.y=a;
    }
    discName(cam,h,4.89,-1.96*Math.sin(pitchNow),Math.max(pulse(5.62,5.95,6.49,6.91),pulse(9.51,9.92,10.96,11.31)));
    const a=pulse(11.34,11.71,13.24,13.73);
    stars.visible=a>.001;starMat.opacity=.63*a;
    for(const {dot,x,y,trace} of marks){
      const r=Math.hypot(x,y),k=(1+Math.sqrt(1+4*warp*.89*6.54/(r*r)))*.5;
      dot.position.set(k*x,k*y,0);dot.scale.setScalar(a*(1+.6*Math.sin(PI*warp)));
      trace.position.set(x*(k+1)/2,y*(k+1)/2,0);trace.scale.y=Math.max(.001,r*(k-1));
    }
    bundle.forEach(({seed,move},i)=>{
      const u=go(13.82+i*.095,15.15+i*.095);
      const alpha=pulse(13.6,14,15.25,15.8);
      seed.scale.setScalar(alpha);seed.visible=alpha>.001;
      move(u,alpha*(i===1?1:.71));
    });
    const ready=pulse(15.46,15.92,17.05,17.65);
    source.visible=ready>.001;source.scale.setScalar(ready);
    const ping=go(15.74,16.92);
    wake.scale.setScalar(.1+1.23*ping);wake.material.opacity=1-ping;
    lightName(cam,h,-6,0,pulse(15.74,16.1,16.89,17.23));
    // Arc length is measured from the emitting patch on the back rim.
    const travel=go(16.65,17.69)*.254+.36*go(17.51,18.58);
    const strength=pulse(16.6,16.89,18.49,18.83);
    main(travel,strength,1-go(18.45,18.78));
    echoes.forEach((move,i)=>move(travel-.015*(i+1),.56*strength*go(17.28,17.9),.69));
    flare.position.set(0,crown,0);
    flare.material.opacity=.92*pulse(18.23,18.58,18.64,19.1);
  };
}
