import * as T from 'three'
import {pi,tau,seed,group,mat,mesh,ball,box,ramp,ease,unit} from './forms.js'

const frac=t=>t-Math.floor(t)
const wave=(x,z,t)=>.005*Math.sin(z*14-t*12+Math.cos(x*12))+.003*Math.sin(x*45-z*4+t*6)+.002*Math.cos(z*31+x*11-t*16)
const drain=(d,u,t)=>{
  const k=1-Math.exp(-6*d)
  const w=.127+.062*k+.025*Math.sin(8*d-t*3)
  return [-1.62+.263*k+u*w*k+.028*k*Math.sin(4*d-t*2),.042+wave(u*.17-1.36,d+2.22,t)+.055*Math.exp(-17*d),2.22+d-.148*u*(1-k)]
}
function surface(p,dirty,side){
  const n=dirty?14:22,m=dirty?88:278
  const geo=new T.PlaneGeometry(1,1,n,m)
  const color=new T.Float32BufferAttribute(new Float32Array((n+1)*(m+1)*3),3)
  geo.setAttribute('color',color)
  const material=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,side:T.DoubleSide,
    transparent:true,depthWrite:false,opacity:dirty?.93:.83,roughness:.2,metalness:.07})
  const sheet=mesh(p,geo,material);sheet.castShadow=false;sheet.frustumCulled=false
  sheet.renderOrder=dirty?2:1;sheet.name=dirty?'outflow':side<0?'runoff':'farRunoff'
  const pos=geo.attributes.position
  const a=new T.Color(dirty?0x72623c:0x597a80),b=new T.Color(dirty?0xa79c69:0xb6d1ce),c=new T.Color()
  return (f,t)=>{
    const flow=ramp(260,410,f)*6.6
    sheet.visible=!dirty||flow>.008
    if(!sheet.visible)return
    for(let j=0,k=0;j<=m;j++)for(let i=0;i<=n;i++,k++){
      const u=i/n,q=j/m
      let x,y,z
      if(dirty){
        ;[x,y,z]=drain(q*flow,(u*2-1)*(1-.79*ease(.83,1,q)),t)
        y-=.02*ease(.93,1,q)
      }else{
        z=(side<0?q:1-q)*26-13
        const w=.62+.043*Math.sin(z*3-t*4)+.018*Math.sin(z*13-t*9)
        x=side*(1.606-u*w)
        y=.028+wave(x,z,t)-.044*ease(.67,1,u)
      }
      const eddy=.41+.165*Math.sin(u*21+Math.sin(z*7-t*6)+z*1.2-t*1.24)+.1*Math.sin(u*45+z*4-t*6)+.16*Math.cos(z*11-t*9+u*6)
      c.copy(a).lerp(b,eddy)
      pos.setXYZ(k,x,y,z);color.setXYZ(k,c.r,c.g,c.b)
    }
    pos.needsUpdate=color.needsUpdate=true;geo.computeVertexNormals()
  }
}
function highlights(p,r,dirty){
  const n=dirty?67:388
  const m=new T.MeshBasicMaterial({color:dirty?0xe8d496:0xd3f1ec,transparent:true,opacity:dirty?.41:.64,depthWrite:false})
  const streaks=new T.InstancedMesh(new T.SphereGeometry(1,7,4),m,n)
  streaks.renderOrder=3;streaks.frustumCulled=false;p.add(streaks)
  const drops=Array.from({length:n},()=>[r(),r(),.54+r()*.5,.003+r()*.009,.012+r()**3*.13,r()*tau])
  const o=new T.Object3D()
  return (f,t)=>{
    drops.forEach(([u,start,speed,w,l,a],i)=>{
      const d=frac(start+t*speed/(dirty?6:15))*(dirty?6:15)
      let x,y,z
      if(dirty){
        ;[x,y,z]=drain(d,1.7*u-.85,t)
        o.rotation.y=.89*Math.exp(-5*d)
      }else{
        z=d-7
        x=(i%3===0?1:-1)*(1.589-.445*u+.012*Math.sin(z*7+a))
        y=.029+wave(x,z,t)-.044*ease(.67,1,u*.72)
        o.rotation.y=.055*Math.sin(7*z+a)
      }
      const show=dirty?1-ease(-.1,.05,d-ramp(260,410,f)*6.6):1
      o.position.set(x,y+.001,z)
      o.scale.set(w,.0018,l*(.66+.33*Math.sin(t*5+a))).multiplyScalar(show)
      o.updateMatrix();streaks.setMatrixAt(i,o.matrix)
    })
    streaks.instanceMatrix.needsUpdate=true
  }
}
function shower(p,r){
  const n=1550,geo=new T.BufferGeometry()
  const lines=new T.Float32BufferAttribute(new Float32Array(n*6),3)
  geo.setAttribute('position',lines)
  const rain=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xd8efff,transparent:true,opacity:.45,depthWrite:false}))
  rain.frustumCulled=false;rain.name='rain';rain.renderOrder=5;p.add(rain)
  const particles=Array.from({length:n},()=>[4*r()-2,r(),r()*17-8,.092+r()*.109,1+.45*r()])
  const nRings=176
  const rings=new T.InstancedMesh(new T.RingGeometry(.955,1,24),new T.MeshBasicMaterial({color:0xdaf5fd,transparent:true,opacity:.58,side:T.DoubleSide,depthWrite:false}),nRings)
  p.add(rings);rings.renderOrder=4;rings.frustumCulled=false
  const o=new T.Object3D()
  const sources=Array.from({length:nRings},(_,i)=>[(i%2?1:-1)*(1.08+.5*r()),r()*9-3,r(),.5+r()])
  return (f,t)=>{
    const rainLevel=1-ease(157,233,f)
    rain.visible=rainLevel>0;rings.visible=f<247
    if(!rings.visible)return
    rain.material.opacity=.43*rainLevel
    particles.forEach(([x,a,z,len,speed],i)=>{
      const y=frac(a-t*speed)*6.12
      lines.setXYZ(i*2,x+y*.055,y+.03,z)
      lines.setXYZ(i*2+1,x+(y+len)*.055,y+len+.03,z-.012)
    })
    lines.needsUpdate=true
    const amount=1-ease(194,247,f)
    sources.forEach(([x,z,a,speed],i)=>{
      const u=frac(a+t*speed*1.86)
      o.position.set(x,.035+wave(x,z,t),z+.11*u)
      o.rotation.x=-pi/2
      o.scale.setScalar(amount*(.009+.09*u))
      o.updateMatrix();rings.setMatrixAt(i,o.matrix)
    })
    rings.instanceMatrix.needsUpdate=true
    rings.material.opacity=.55*amount
  }
}
export function water(scene){
  const r=seed(820),p=group(scene),updates=[surface(p,false,-1),surface(p,false,1),surface(p,true,-1),highlights(p,r,false),highlights(p,r,true),shower(p,r)]
  const splash=group(p,-1.529,.04,2.21,'drainSplash')
  const foam=Array.from({length:20},()=>[ball(splash,0xc7b884,0,0,0,.011),r(),r(),r()])
  return f=>{
    const t=f/30
    for(const update of updates)update(f,t)
    splash.visible=f>260
    foam.forEach(([o,a,b,c])=>{
      const u=frac(a+t*2.78)
      o.position.set(u*.118,.064*(1-u)+.043*Math.sin(pi*u),b*.29-.143+u*.073)
      o.scale.setScalar((.004+.009*c)*Math.sin(pi*u))
    })
  }
}
