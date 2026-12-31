import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export const navy=0x142235, slate=0x344a61, snow=0xecf2f6, blue=0x1761ab, cyan=0x65cedd, gold=0xffad52;
export const tau=2*Math.PI, V=(...p)=>new T.Vector3(...p);
export const clamp=x=>Math.max(0,Math.min(1,x));
export function ease(a,b,f){const x=clamp((f-a)/(b-a)); return x*x*(3-2*x)}
export const bell=(f,c,r)=>Math.exp(-(((f-c)/r)**2));
export const span=(f,a,b,d=8)=>ease(a,a+d,f)*(1-ease(b-d,b,f));
export function seeded(s){return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)}
export function put(parent,obj,x=0,y=0,z=0){parent.add(obj);obj.position.set(x,y,z);return obj}
export function group(parent,name,...p){const o=put(parent,new T.Group(),...p);o.name=name;return o}
export const mesh=(parent,geo,m,...p)=>put(parent,new T.Mesh(geo,m),...p);
export const paint=(color,metalness=.09,roughness=.48,extra={})=>new T.MeshStandardMaterial({color,metalness,roughness,...extra});
export const ink=(color,extra={})=>new T.MeshBasicMaterial({color,...extra});
export const veil=(color,opacity,extra={})=>ink(color,{transparent:true,opacity,depthWrite:false,...extra});
export const ice=paint(snow,.17,.34), enamel=paint(blue,.27,.31), steel=paint(0xbbccdc,.73,.28), rubber=paint(0x101b2b,.08,.65),
 graphite=paint(slate,.54,.38), brass=paint(0xf7af57,.62,.29), copper=paint(0xd87743,.63,.34), wire=ink(cyan), white=ink(0xfff5cd);
const ball=new T.SphereGeometry(1,32,20),cube=new T.BoxGeometry();
export function egg(p,m,a,b,c,...xyz){const s=mesh(p,ball,m,...xyz);s.scale.set(a,b,c);return s}
export function box(p,m,w,h,d,...xyz){const s=mesh(p,cube,m,...xyz);s.scale.set(w,h,d);return s}
export function rounded(p,m,w,h,d,r,...xyz){return mesh(p,new RoundedBoxGeometry(w,h,d,4,r),m,...xyz)}
export function ax(p,m,a,b,r,s=r,n=64){
 const o=mesh(p,new T.CylinderGeometry(r,s,b-a,n),m,(a+b)*.5);o.rotation.z=Math.PI/2;return o
}
export const ring=(p,m,r,d,...xyz)=>mesh(p,new T.TorusGeometry(r,d,10,80),m,...xyz);
export function rim(p,m,x,r,d){const o=ring(p,m,r,d,x);o.rotation.y=Math.PI/2;return o}
export const curve=(n,fn)=>new T.CatmullRomCurve3(Array.from({length:n+1},(_,i)=>fn(i/n,i)));
export const tube=(p,m,path,r,n=64,k=10)=>mesh(p,new T.TubeGeometry(path,n,r,k,false),m);
export const line=(p,m,a,b,r)=>tube(p,m,new T.LineCurve3(a,b),r,1);
export function section(o,a,b){
 const n=o.geometry.parameters.tubularSegments, k=o.geometry.parameters.radialSegments*6;
 const start=Math.round(clamp(a)*n);
 o.geometry.setDrawRange(start*k,Math.max(0,Math.round(clamp(b)*n)-start)*k)
}
export function texture(w,h,draw){
 const c=document.createElement('canvas'); c.width=w;c.height=h;
 draw(c.getContext('2d'),w,h);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map
}
let bloom;
function makeBloom(){return texture(128,128,c=>{
 const g=c.createRadialGradient(64,64,0,64,64,64);
 for(const [p,a] of [[0,1],[.09,.84],[.25,.39],[.58,.081],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+a+')');
 c.fillStyle=g;c.fillRect(0,0,128,128)
})}
export function halo(p,color,size,...xyz){
 bloom??=makeBloom();
 const o=put(p,new T.Sprite(new T.SpriteMaterial({map:bloom,color,depthWrite:false,blending:T.AdditiveBlending,transparent:true})),...xyz);
 o.scale.set(size,size,1);o.renderOrder=8;return o
}
// The thin marker remains visible when the signal itself is almost gone.
export function signal(p,name,r=.075){
 const o=group(p,name),dot=egg(o,ink(0xfff7de),r,r,r);
 const glow=halo(o,0xff8d1d,r*15);
 const loop=ring(o,veil(gold,.95),r*2.45,r*.095);
 const lamp=put(o,new T.PointLight(0xff9934,1,r*19),0,0,r*1.7);
 return {o,at(point,power,camera,mark=1){
  o.position.copy(point);
  o.getWorldQuaternion(loop.quaternion).invert().multiply(camera.quaternion);
  loop.visible=mark>.01;loop.material.opacity=mark*.93;
  dot.scale.setScalar(r*(.42+.58*power));
  dot.material.color.setRGB(1,.88,.6).multiplyScalar(power);
  lamp.intensity=power*power*150*r*r;glow.material.opacity=power;
  glow.scale.setScalar(r*(7+9*power))
 }}
}
export function studio(scene){
 const env=texture(512,256,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);
  ['#b2cee6','#465a74','#0a182b','#627b94','#1c2633'].forEach((s,i)=>g.addColorStop(i/4,s));
  c.fillStyle=g;c.fillRect(0,0,w,h);
  c.fillStyle='#fffcf7';c.fillRect(18,24,188,63);c.fillRect(304,50,57,96);
  c.fillStyle='#acd9ff';c.fillRect(145,161,240,9)
 });
 env.mapping=T.EquirectangularReflectionMapping;scene.environment=env;
 put(scene,new T.DirectionalLight(0xfff3e2,2.06),-4,7,4);
 put(scene,new T.DirectionalLight(0xb8e0ff,3.65),3,4,-7);
 put(scene,new T.HemisphereLight(0xe3f1ff,0x617793,.63));
 const background=(inner,outer,deep=false)=>texture(1536,864,(c,w,h)=>{
  const rand=seeded(499);
  const g=c.createRadialGradient(w*.52,h*.4,0,w*.5,h*.41,w*.62);
  g.addColorStop(0,inner);g.addColorStop(1,outer);
  c.fillStyle=g;c.fillRect(0,0,w,h);
  if(deep){
   c.transform(1,0,-.45,1,0,0);
   for(let i=0;i<13;i++){
    let x=rand()*w*1.35,d=45+rand()*210;
    const ray=c.createLinearGradient(x,0,x+d,0);
    ray.addColorStop(0,'#65cedd00');ray.addColorStop(.45,'#88edff0a');ray.addColorStop(1,'#65cedd00');
    c.fillStyle=ray;c.fillRect(x,0,d,h)
   }
   c.resetTransform()
  }
  const shade=c.createLinearGradient(0,0,0,h);
  shade.addColorStop(0,'#08142258');shade.addColorStop(.31,'#06122500');
  shade.addColorStop(.66,'#06122500');shade.addColorStop(1,'#020b19e3');
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  const im=c.getImageData(0,0,w,h);
  for(let i=0;i<im.data.length;i+=4){const n=rand()*5-2.5;for(let j=0;j<3;j++)im.data[i+j]+=n}
  c.putImageData(im,0,0)
 });
 const space=background('#284864','#060f1f'),lab=background('#536b84','#101d30'),sea=background('#18536b','#091929',true);
 return set=>{scene.background=set==='ocean'?sea:set==='earth'?space:lab}
}
export function lettering(ctx,cam){
 const c=ctx.overlay.getContext('2d');
 return (text,alpha,x,y,point,size=31,color='#ecf2f6')=>{
  if(alpha<=.002)return;
  c.save();c.globalAlpha=clamp(alpha);y+=8*(1-alpha);
  c.shadowColor='#03101f';c.shadowBlur=10;c.shadowOffsetY=2;
  if(point){
   const v=point.clone().project(cam),a=(1+v.x)*960,b=(1-v.y)*540,l=y+Math.sign(b-y)*28;
   c.beginPath();c.moveTo(a,b);c.lineTo(x,l);c.moveTo(x-33,l);c.lineTo(x+33,l);
   c.lineWidth=2;c.strokeStyle='#dcecf5ce';c.stroke();
   c.beginPath();c.arc(a,b,5,0,tau);c.fillStyle='#ffad52';c.fill();c.stroke()
  }
  c.font='bold '+size+'px "Helvetica Neue", Arial, sans-serif';
  c.textAlign='center';c.textBaseline='middle';c.letterSpacing=size*.145+'px';
  c.lineWidth=4;c.strokeStyle='#06172970';c.strokeText(text,x,y);
  c.fillStyle=color;c.fillText(text,x,y);c.restore()
 }
}
