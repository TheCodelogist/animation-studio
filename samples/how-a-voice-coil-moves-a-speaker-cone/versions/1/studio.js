import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const TAU = Math.PI * 2
export const v = (x,y,z) => new T.Vector3(x,y,z)
export function smooth(a,b,f) {
  let x = Math.min(1, Math.max(0, (f-a)/(b-a)))
  return x*x*(3-2*x)
}
export const span = (f,a,b,c,d) => smooth(a,b,f)*(1-smooth(c,d,f))
export function group(parent,name,x=0,y=0,z=0) {
  const g = new T.Group()
  g.name = name
  parent.add(g)
  g.position.set(x,y,z)
  return g
}
export function metal(color,metalness=.45,roughness=.35) {
  return new T.MeshStandardMaterial({color, metalness, roughness})
}
export function mesh(parent,geometry,mat,x=0,y=0,z=0) {
  const m = new T.Mesh(geometry,mat)
  m.castShadow = m.receiveShadow = !!mat.isMeshStandardMaterial
  m.position.set(x,y,z)
  parent.add(m)
  return m
}
export function block(parent,mat,x,y,z,w,h,d,b=.04) {
  return mesh(parent,new RoundedBoxGeometry(w,h,d,3,b),mat,x,y,z)
}
export function oval(parent,mat,x,y,z,w,h,d) {
  const a = mesh(parent,new T.SphereGeometry(1,40,28),mat,x,y,z)
  a.scale.set(w,h,d)
  return a
}
export function pipe(parent,mat,r,points) {
  const path = new T.CatmullRomCurve3(points.map(p=>v(...p)))
  return mesh(parent,new T.TubeGeometry(path,points.length*8,r,12,false),mat)
}

// Two broad reflected strips and a dark flag define the edges of turned parts.
export function studio(scene) {
  const w=256,h=128,data=new Float32Array(w*h*4)
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
    const u=i/w, y=j/h
    let k=.14+.37*y
    if(y>.77) k=1.18
    if(y>.36 && y<.425) k=.035
    if(y>.39 && y<.84 && ((u>.53 && u<.61)||(u>.8 && u<.86))) k=3.1
    if(y>.5 && y<.58 && u<.45) k=1.6
    data.set([k,k,k*1.02,1],4*(i+w*j))
  }
  const env=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
  env.mapping=T.EquirectangularReflectionMapping
  env.needsUpdate=true
  scene.environment=env
  scene.environmentIntensity=.72
  const back = mesh(scene,new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 p;
    void main(){p=position.xy;gl_Position=vec4(p,0.999,1.);}`,
    fragmentShader:`varying vec2 p;
    void main(){
      float r=length(p*vec2(.79,.61));
      float k=.97-.12*smoothstep(.0,.7,r)-.48*smoothstep(.57,1.05,r);
      gl_FragColor=vec4(vec3(k),1.);
    }`
  }))
  back.renderOrder=-90
  back.frustumCulled=false
  const rim=new T.DirectionalLight('#F2F2F2',1.14)
  rim.position.set(4,3,-6)
  scene.add(rim)
  const light = new T.PointLight('#FFB476',0,3,2)
  scene.add(light)
  const table=metal('#BFC1C3',.04,.69)
  // The back edge passes between the seated listener and her wrist.
  block(scene,table,1,-2.64,3.43,32,.44,10,.075).rotation.y=-.38
  const c=document.createElement('canvas')
  c.width=c.height=256
  const ctx=c.getContext('2d'), grad=ctx.createRadialGradient(128,128,1,128,128,127)
  for(const [offset,opacity] of [[0,.55],[.24,.4],[.6,.12],[1,0]])
    grad.addColorStop(offset,'rgba(28,28,32,'+opacity+')')
  ctx.fillStyle=grad
  ctx.fillRect(0,0,256,256)
  const shadowMap = new T.CanvasTexture(c)
  function contact(x,z,sx,sz) {
    const m=mesh(scene,new T.PlaneGeometry(sx,sz),new T.MeshBasicMaterial({
      map:shadowMap,transparent:true,depthWrite:false
    }),x,-2.415,z)
    m.rotation.x=-Math.PI/2
    return m
  }
  const foot=contact(1.95,0,1.9,3)
  contact(-1.22,0,3.5,3.4)
  const hand=contact(5.5,1,2.2,1.6)
  const base=metal('#47474A',.35,.42)
  block(scene,base,-1.22,-2.31,0,1.32,.22,2.02,.085)
  block(scene,metal('#BFC1C3',.67),-1.22,-1.83,0,.99,.81,1.17,.11)
  return {foot,hand,light}
}
