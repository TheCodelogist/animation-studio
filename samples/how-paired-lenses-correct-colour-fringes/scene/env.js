import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

export const ink='#14161C', ivory='#FBF9F5', red='#E11D48', blue='#93C5FD', grey='#5A5E6B'
export const PI=Math.PI, tau=PI*2
export const smooth=(a,b,t)=>{const u=T.MathUtils.clamp((t-a)/(b-a),0,1);return u*u*(3-2*u)}
export const pulse=(a,b,c,d,t)=>smooth(a,b,t)*(1-smooth(c,d,t))
export const vec=(...v)=>new T.Vector3(...v)
export function group(p,name,x=0,y=0,z=0){
  const g=new T.Group()
  g.name=name
  p.add(g)
  g.position.set(x,y,z)
  return g
}
export function mesh(p,geo,mat,x=0,y=0,z=0){
  const m=new T.Mesh(geo,mat)
  m.position.set(x,y,z)
  m.castShadow=m.receiveShadow=!!mat.isMeshStandardMaterial && !mat.transparent
  p.add(m)
  return m
}
export const box=(p,m,x,y,z,w,h,d,r=.04)=>mesh(p,new RoundedBoxGeometry(w,h,d,3,r),m,x,y,z)
export const drum=(p,m,x,y,z,r,h,r2=r)=>mesh(p,new T.CylinderGeometry(r,r2,h,96),m,x,y,z)
export const ring=(p,m,x,y,z,r,w,arc=tau)=>mesh(p,new T.TorusGeometry(r,w,12,112,arc),m,x,y,z)
export function oval(p,m,x,y,z,a,b=a,c=a){
  const o=mesh(p,new T.SphereGeometry(1,40,28),m,x,y,z)
  o.scale.set(a,b,c)
  return o
}
export function line(p,m,points,r){
  return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(q=>vec(...q))),48,r,8),m)
}
export function rod(p,m,a,b,r){
  const v=vec(...b).sub(vec(...a)), obj=mesh(p,new T.CylinderGeometry(r,r,v.length(),16),m)
  obj.position.copy(vec(...a)).addScaledVector(v,.5)
  obj.quaternion.setFromUnitVectors(vec(0,1,0),v.normalize())
  return obj
}
export function texture(w,h,paint){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  paint(c.getContext('2d'),w,h)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
export const flat=(color,props={})=>new T.MeshBasicMaterial({color,...props})
export const std=(color,roughness=.42,metalness=0,props={})=>new T.MeshStandardMaterial({color,roughness,metalness,...props})
export function plane(p,m,x,y,z,w,h){return mesh(p,new T.PlaneGeometry(w,h),m,x,y,z)}
export function radial(ctx,x,y,r,stops){
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  for(const [u,c] of stops)g.addColorStop(u,c)
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)
}
export function studio(renderer){
  const room=new RoomEnvironment()
  const gen=new T.PMREMGenerator(renderer)
  const envMap=gen.fromScene(room,.025).texture
  room.dispose();gen.dispose()
  const metal=(color,r,m)=>std(color,r,m,{envMap,envMapIntensity:1.18})
  const shade=texture(256,256,c=>radial(c,128,128,128,[[0,'#241b17'],[.42,'#241b17a0'],[.8,'#241b1722'],[1,'#241b1700']]))
  const wall=texture(2048,1024,(c,w,h)=>{
    c.fillStyle='#EBE7E0';c.fillRect(0,0,w,h)
    c.save()
    c.transform(1,0,-.34,1,0,0)
    c.filter='blur(28px)'
    c.fillStyle='#fbf9f5'
    for(let x of [560,735,910,1430,1605,1780])c.fillRect(x,178,143,410)
    c.restore()
    const g=c.createLinearGradient(0,420,0,810)
    g.addColorStop(0,'#d0c6b500');g.addColorStop(1,'#d0c6b57a')
    c.fillStyle=g;c.fillRect(0,0,w,h)
  })
  return {
    nickel:metal('#c1c6c9',.21,.92), steel:metal(grey,.29,.79),
    black:metal('#272932',.34,.5), rubber:std(ink,.62), cream:std('#F1EDE5',.54),
    rouge:std(red,.3), ceramic:std(ivory,.32),
    glass(color='#a7d2e1',opacity=.32){
      return std(color,.065,.24,{transparent:true,depthWrite:false,opacity,side:T.DoubleSide,envMap,envMapIntensity:1.7})
    },
    shadow(p,x,y,z,w,d,opacity=.3){
      const m=flat('#ffffff',{map:shade,transparent:true,depthWrite:false,opacity})
      const a=plane(p,m,x,y,z,w,d)
      a.rotation.x=-PI/2
      return a
    },
    room(p,y){
      const floor=plane(p,std('#EEEAE2',.76),0,y,0,100,90)
      floor.rotation.x=-PI/2;floor.receiveShadow=true;floor.castShadow=false
      plane(p,flat('#ffffff',{map:wall}),0,y+4.8,-10,54,27)
      const soft=new T.DirectionalLight('#fffcf5',.68)
      soft.position.set(4,4,-5);p.add(soft)
      return soft
    }
  }
}

// Turn a closed radial section about X. The two negative elements share
// the positive element's rear curvature, with different outer surfaces.
export function lens(parent,s,name,kind=0){
  const g=group(parent,name)
  const R=1.48, neg=kind!==0
  const front=u=>neg?-.31*u*u:-.425+.342*u*u
  const back=u=>neg?.128+(kind===1?.32:.055)*u*u:.37-.31*u*u
  const cuts=Array.from({length:41},(_,i)=>i/40)
  const pts=cuts.map(u=>new T.Vector2(R*u,front(u)))
  pts.push(new T.Vector2(R+.014,front(1)+.022),new T.Vector2(R+.014,back(1)-.022))
  pts.push(...cuts.slice().reverse().map(u=>new T.Vector2(R*u,back(u))))
  const pane=mesh(g,new T.LatheGeometry(pts,112),s.glass(neg?'#91b8da':'#add5dc',neg?.4:.34))
  pane.rotation.z=-PI/2
  pane.renderOrder=neg?3:2
  // Polished edges, interrupted by small graphite shoes and a red index.
  for(const x of [front(1)+.012,back(1)-.012]){
    ring(g,s.nickel,x,0,0,R,.019).rotation.y=PI/2
  }
  const mid=(front(1)+back(1))/2
  for(const sign of [-1,1]){
    const shoe=ring(g,s.black,mid,0,0,R+.015,.063,.49)
    shoe.rotation.set(0,PI/2,sign*PI/2-.245)
    box(g,s.steel,mid,sign*1.53,0,back(1)-front(1)+.07,.105,.24,.05)
  }
  oval(g,s.rouge,mid,1.54,.13,.046)
  // Rim reflections follow the actual curved meridians, including on edge.
  for(const surface of [front,back]){
    const path=Array.from({length:57},(_,i)=>{
      const u=i/28-1
      return [surface(u),R*u,.022]
    })
    line(g,std('#537389',.18,.48),path,.010)
    for(const sign of [-1,1]){
      const sweep=cuts.map(u=>{
        const a=(u*.54+.37)*PI
        return [surface(.955),sign*R*.955*Math.sin(a),R*.955*Math.cos(a)]
      })
      const h=line(g,flat('#ffffff',{transparent:true,opacity:.84,depthWrite:false}),sweep,.014)
      h.renderOrder=4
    }
  }
  return g
}
