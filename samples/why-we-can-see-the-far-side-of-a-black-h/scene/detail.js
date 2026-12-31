import * as T from 'three';

export const V=(...xyz)=>new T.Vector3(...xyz);
export const mix=(a,b,u)=>a+(b-a)*u;
export function ease(a,b,x){
  let u=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return u*u*(3-2*u);
}
export function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
export function group(parent,name,...pos){
  const g=new T.Group(); parent.add(g);g.name=name;
  if(pos.length)g.position.set(...pos);
  return g;
}
export function put(parent,geo,mat,p=[0,0,0],s=[1,1,1]){
  const o=new T.Mesh(geo,mat);
  o.position.set(...p);o.scale.set(...s);parent.add(o);return o;
}
const ball=new T.SphereGeometry(1,40,28);
export const oval=(g,m,p,s)=>put(g,ball,m,p,s);
export const ink=color=>new T.MeshBasicMaterial({color});
export function line(g,m,points,r=.01,segments=42){
  const path=new T.CatmullRomCurve3(points.map(p=>V(...p)));
  return put(g,new T.TubeGeometry(path,segments,r,7,false),m);
}
export function texture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;return tex;
}
let bloom;
export function glow(g,color,r,p=[0,0,0],opacity=1){
  if(!bloom)bloom=texture(128,128,c=>{
    const gradient=c.createRadialGradient(64,64,0,64,64,64);
    for(const [u,v] of [[0,1],[.08,.85],[.19,.42],[.42,.115],[.7,.04],[1,0]])
      gradient.addColorStop(u,'rgba(255,255,255,'+v+')');
    c.fillStyle=gradient;c.fillRect(0,0,128,128);
  });
  const sprite=new T.Sprite(new T.SpriteMaterial({map:bloom,transparent:true,color,opacity,
    blending:T.AdditiveBlending,depthWrite:false}));
  sprite.scale.set(r,r,1);sprite.position.set(...p);
  sprite.renderOrder=6;g.add(sprite);return sprite;
}

// A small type plate in the film gate. Its height is a fraction of frame height.
export function letters(g,name,words,height,color='#fffdeb'){
  const spaced=words.split('').join('\u2009');
  const width=Math.max(144,Math.ceil(spaced.length*65));
  const map=texture(width,144,(c,w,h)=>{
    c.font='600 92px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.shadowColor='#090519';c.shadowBlur=14;c.fillStyle=color;
    c.fillText(spaced,w*.5,h*.52,w-18);
  });
  const m=new T.MeshBasicMaterial({map,transparent:true,depthTest:false,depthWrite:false});
  const o=put(g,new T.PlaneGeometry(width/144,1),m);
  o.renderOrder=120;o.name=name;o.frustumCulled=false;
  return (cam,x,y,a)=>{
    o.visible=a>.001;
    if(!o.visible)return;
    const h=4*Math.tan(cam.fov*Math.PI/360);
    o.position.set(x*h,y*h,-2).applyQuaternion(cam.quaternion).add(cam.position);
    o.quaternion.copy(cam.quaternion);o.scale.setScalar(h*height);
    m.opacity=a;
  };
}
