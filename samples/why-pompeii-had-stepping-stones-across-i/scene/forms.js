import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const cream=0xf0e3cb, buff=0xcbb494, tile=0xaa5032, wine=0x762f2b, gold=0xc99c51, leaf=0x394638, dark=0x342924
export const pi=Math.PI, tau=2*pi, v=(...a)=>new T.Vector3(...a)
export const unit=x=>Math.min(1,Math.max(0,x))
export const ramp=(a,b,f)=>unit((f-a)/(b-a))
export function ease(a,b,f){const q=ramp(a,b,f);return q*q*(3-2*q)}
export function seed(k){return ()=>((k=Math.imul(k,1664525)+1013904223>>>0)/4294967296)}
export function group(parent,x=0,y=0,z=0,name=''){
  const o=new T.Group()
  parent.add(o);o.position.set(x,y,z);o.name=name;return o
}
const materials=new Map(), shapes=new Map()
function cached(id,make){if(!shapes.has(id)) shapes.set(id,make());return shapes.get(id)}
function grain(wood){
  const size=256, data=new Uint8Array(size*size*4), random=seed(125)
  const fields=[4,8,16,32,64,128].map(n=>{
    const a=Float32Array.from({length:n*n},()=>random()-.5)
    return (x,y)=>{
      x*=n;y*=n
      const i=Math.floor(x),j=Math.floor(y),u=x-i,w=y-j
      const read=(p,q)=>a[(p+n*64)%n+((q+n*64)%n)*n]
      return (read(i,j)*(1-u)+read(i+1,j)*u)*(1-w)+(read(i,j+1)*(1-u)+read(i+1,j+1)*u)*w
    }
  })
  for(let j=0,i=0;j<size;j++) for(let k=0;k<size;k++,i+=4){
    const u=k/size,w=j/size,n=fields.reduce((s,fn)=>s+fn(u,w),0)
    let c=wood?214+16*n+23*Math.sin(tau*(u*24+.72*fields[0](u,w)+.13*n)):233+15*n+21*(random()-.5)
    data[i]=data[i+1]=data[i+2]=Math.min(255,c);data[i+3]=255
  }
  const map=new T.DataTexture(data,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter; map.generateMipmaps=true; map.needsUpdate=true
  return map
}
const mineral=grain(false),timber=grain(true)
export function mat(color,type='stone'){
  if(color.isMaterial) return color
  const id=color+'-'+type
  if(!materials.has(id)){
    const tex=type==='wood'?timber:type==='stone'||type==='wet'?mineral:null
    materials.set(id,new T.MeshStandardMaterial({color,map:tex,bumpMap:tex,bumpScale:type==='wood'?.003:.005,
      roughness:type==='wet'?.37:type==='brass'?.33:.8,metalness:type==='brass'?.38:0}))
  }
  return materials.get(id)
}
export const brass=mat(gold,'brass')
export function mesh(p,geo,c,x=0,y=0,z=0){
  const o=new T.Mesh(geo,mat(c));p.add(o);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;return o
}
export function box(p,c,x,y,z,w,h,d,r=0){
  const g=cached(r?['box',w,h,d,r].join():'unit',()=>r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry())
  const o=mesh(p,g,c,x,y,z);if(!r)o.scale.set(w,h,d);return o
}
export function cyl(p,c,x,y,z,r,h,top=r,n=28){
  const g=cached('c'+n+':'+top/r,()=>new T.CylinderGeometry(top/r,1,1,n))
  const o=mesh(p,g,c,x,y,z);o.scale.set(r,h,r);return o
}
export function ball(p,c,x,y,z,a,b=a,d=a){
  const o=mesh(p,cached('ball',()=>new T.SphereGeometry(1,20,14)),c,x,y,z);o.scale.set(a,b,d);return o
}
export function lathe(p,c,x,y,z,profile,n=40){
  const g=cached('lathe'+n+'-'+profile.join(),()=>new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),n))
  return mesh(p,g,c,x,y,z)
}
export function between(o,a,b){
  const dir=v(...b).sub(v(...a));o.position.copy(v(...a).addScaledVector(dir,.5))
  o.scale.y=dir.length();o.quaternion.setFromUnitVectors(v(0,1,0),dir.normalize());return o
}
export function rod(p,c,a,b,r,r2=r){return between(cyl(p,c,0,0,0,r,1,r2,16),a,b)}
export function cord(p,c,pts,r,loop=false){
  const path=new T.CatmullRomCurve3(pts.map(a=>v(...a)),loop)
  return mesh(p,new T.TubeGeometry(path,pts.length*5,r,8,loop),c)
}
// Batch rigid architecture, retaining the local transforms of the individual pieces.
export function batch(parent){
  parent.updateWorldMatrix(true,true)
  const inv=parent.matrixWorld.clone().invert(), sets=new Map()
  parent.traverse(o=>{
    if(!o.isMesh)return
    const id=o.material.uuid+o.geometry.uuid
    if(!sets.has(id)) sets.set(id,[])
    sets.get(id).push(o)
  })
  parent.clear()
  for(const parts of sets.values()){
    const {geometry,material}=parts[0]
    const o=new T.InstancedMesh(geometry,material,parts.length)
    parts.forEach((m,i)=>o.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,m.matrixWorld)))
    o.castShadow=o.receiveShadow=true;parent.add(o)
  }
}
const shadeTex=(()=>{
  const a=new Uint8Array(64*64*4)
  for(let i=0;i<4096;i++){
    const d=((i%64-31.5)**2+(Math.floor(i/64)-31.5)**2)/1024
    a.set([255,255,255,Math.round(255*Math.max(0,1-d)**2)],i*4)
  }
  const t=new T.DataTexture(a,64,64);t.magFilter=T.LinearFilter;t.needsUpdate=true;return t
})()
export function shadow(p,x,y,z,w,d,opacity=.54){
  const m=new T.MeshBasicMaterial({map:shadeTex,color:0x291b18,transparent:true,depthWrite:false,opacity})
  const o=mesh(p,cached('plane',()=>new T.PlaneGeometry()),m,x,y,z)
  o.scale.set(w,d,1);o.rotation.x=-pi/2;o.castShadow=o.receiveShadow=false;return o
}
