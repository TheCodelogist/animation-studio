import * as T from 'three'
import {PI,arc,offset,inside,wide,slide,rearAxle,length,red,blue,white,ink,grey,gold,smooth,span,clamp} from './lines.js'

export function canvasMap(w,h,paint) {
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  paint(canvas.getContext('2d'),w,h)
  const m=new T.CanvasTexture(canvas)
  m.colorSpace=T.SRGBColorSpace
  m.wrapS=m.wrapT=T.RepeatWrapping
  m.anisotropy=8
  return m
}
export function material(color,roughness=.45,metalness=.1,map=null) {
  return new T.MeshStandardMaterial({color,roughness,metalness,map})
}
export function mesh(parent,geo,mat,x=0,y=0,z=0) {
  const o=new T.Mesh(geo,mat)
  o.position.set(x,y,z)
  parent.add(o)
  return o
}
export function softMap() {
  return canvasMap(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'white')
    g.addColorStop(.38,'#ffffffc4')
    g.addColorStop(.77,'#ffffff36')
    g.addColorStop(1,'#ffffff00')
    c.fillStyle=g
    c.fillRect(0,0,128,128)
  })
}
function layer(color,opacity=1,map=null) {
  return new T.MeshBasicMaterial({color,map,transparent:true,opacity,depthWrite:false,side:T.DoubleSide})
}
function seeded(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

// Continuous ribbons use distance UVs so the aggregate and kerb joints
// turn with the circuit. Animated ribbons are clipped by index count.
function ribbon(root,path,from,to,profile,mat,period=5,step=.14) {
  const pts=[],uv=[],ix=[],count=Math.ceil((to-from)/step),n=profile.length
  for(let i=0;i<=count;i++){
    const s=from+(to-from)*i/count, p=path(s)
    for(let j=0;j<n;j++){
      const [w,y]=profile[j], a=offset(p,w), k=i*n+j
      pts.push(a.x,y,a.z)
      uv.push(j/(n-1),s/period)
      if(i&&j) ix.push(k-n-1,k-n,k-1,k-1,k-n,k)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(ix)
  geo.computeVertexNormals()
  mat.side=T.DoubleSide
  const obj=mesh(root,geo,mat)
  obj.receiveShadow=true
  obj.cut=(s,begin=from)=>{
    const index=a=>Math.floor(clamp((a-from)/(to-from))*count)*6*(n-1)
    geo.setDrawRange(index(begin),Math.max(0,index(s)-index(begin)))
  }
  return obj
}
function grain(seed) {
  const rand=seeded(seed)
  return canvasMap(1024,1024,(c,w,h)=>{
    const img=c.createImageData(w,h)
    for(let i=0;i<w*h;i++){
      const x=i%w, y=i>>10
      const v=(rand()+rand()-1)*48+5*Math.sin(x*.06136)+
        3*Math.sin(x*.02454+y*.01227)+2*Math.sin(x*.264)
      img.data.set([97+v,99+v,103+v,255],4*i)
    }
    c.putImageData(img,0,0)
    for(let i=0;i<6200;i++) {
      c.fillStyle='rgba(15,17,19,'+rand()*.12+')'
      c.fillRect(rand()*w,rand()*h,.5+rand()*2,rand()*100)
    }
  })
}
function kerbTexture() {
  const rand=seeded(127)
  return canvasMap(256,512,(c,w,h)=>{
    c.fillStyle=white;c.fillRect(0,0,w,h)
    c.fillStyle=red;c.fillRect(0,0,w,h/2)
    for(let i=0;i<3600;i++) {
      c.fillStyle='rgba(30,24,28,'+rand()*.17+')'
      c.fillRect(rand()*w,rand()*h,rand()*3,rand()*20)
    }
    for(let y=0;y<h;y+=64) {
      c.fillStyle='#161a2166';c.fillRect(0,y,w,3)
      c.fillStyle='#ffffff66';c.fillRect(0,y+3,w,3)
    }
  })
}

export function circuit(scene,soft) {
  const road=s=>arc(s,14)
  const surface=grain(37), kerb=kerbTexture()
  const asphalt=material('#ffffff',.92,0,surface)
  asphalt.bumpMap=surface;asphalt.bumpScale=.003
  const deck=surface.clone()
  deck.repeat.set(42,42)
  const base=mesh(scene,new T.PlaneGeometry(360,360),material('#545e70',.98,0,deck),0,-.09)
  base.rotation.x=-PI/2
  base.receiveShadow=true
  const band=(a,b,y,mat,rep=10)=>ribbon(scene,road,-98,139,[[a,y],[b,y]],mat,rep,.23)
  band(-5.66,5.66,0,asphalt)
  const strip=material(white,.74,0), blocks=material('#ffffff',.69,0,kerb)
  blocks.bumpMap=kerb;blocks.bumpScale=.009
  for(const k of [-1,1]) {
    band(k*5.42,k*5.65,.009,strip)
    ribbon(scene,road,-98,139,[[k*5.65,.004],[k*5.83,.066],[k*6.54,.08],[k*6.7,.005]],blocks,3.6)
    band(k*6.7,k*7.43,.001,material('#53687c',.8,0,surface),4)
    band(k*7.43,k*7.49,.003,material(grey))
    band(k*7.49,k*7.61,.003,strip)
    // Recessed drainage strip.
    band(k*7.61,k*7.9,-.014,material(ink,.8,.15,canvasMap(16,32,(c,w,h)=>{
      c.fillStyle=grey;c.fillRect(0,0,w,h)
      c.fillStyle='white';c.fillRect(0,0,w,6)
    })),.16)
  }
  // The apex is one yellow kerb segment with an infield pointer.
  ribbon(scene,road,9.57,12.42,[[5.65,.014],[5.83,.077],[6.54,.092],[6.7,.016]],material(gold))
  const apex=offset(road(14*PI/4),7.5)
  const target=mesh(scene,new T.CircleGeometry(.61,3,PI*.5),new T.MeshBasicMaterial({color:gold}),apex.x,.055,apex.z)
  target.rotation.order='YXZ';target.rotation.set(-PI/2,PI/4,0)
  const pool=new T.PointLight(0xffdd91,0,6,2)
  scene.add(pool)
  pool.name='apexLight'
  pool.position.set(apex.x,1.65,apex.z)

  const rub=canvasMap(128,512,(c,w,h)=>{
    const rand=seeded(621)
    for(let i=0;i<w;i++) {
      c.fillStyle='rgba(255,255,255,'+(.28+rand()*.68)*Math.pow(Math.sin(i*PI/w),.45)+')'
      c.fillRect(i,0,1,h)
    }
    c.globalCompositeOperation='destination-out'
    for(let i=0;i<1400;i++) {
      c.fillStyle='#0003';c.fillRect(rand()*w,rand()*h,rand()*2,rand()*34)
    }
  })
  const marks=(path,from,to,d,y,width,color,alpha,map=null,period=4)=>{
    const line=ribbon(scene,path,from,to,[[d-width/2,y],[d+width/2,y]],layer(color,alpha,map),period,.066)
    line.renderOrder=Math.round(y*1000)
    return line
  }
  for(const x of [-1.25,-.75,.75,1.25]) marks(wide,-45,105,x,.012,.56,ink,.23,rub)
  const dash=canvasMap(8,64,c=>{c.fillStyle='white';c.fillRect(0,0,8,39)})
  const planned=marks(inside,-31,40,0,.022,.20,'#78b7ff',1,dash,1.22)
  const tight=marks(inside,-31,40,0,.020,.36,blue,.9)
  const sweep=marks(wide,-39,99,0,.025,.32,red,1)
  const core=marks(wide,-39,99,0,.027,.067,'#fff4e9',.9)
  const highlight=marks(wide,-39,99,0,.029,.37,gold,1)
  const pairs=[wide,slide,inside].map(route=>s=>rearAxle(route,s)).map((path,i)=>[-1,1].flatMap(k=>[
    marks(path,-45,104,k*.84,.015,.43,ink,.79,rub),
    marks(path,-45,104,k*.84,.014,.55,ink,.18,rub),
    marks(path,-45,104,k*.84,.017,.065,i?'#7bc6ff':'#ff6256',.75)
  ]))
  const rand=seeded(981)
  const smoke=Array.from({length:32},(_,i)=>{
    const o=new T.Sprite(new T.SpriteMaterial({map:soft,color:0xe1e6f0,depthWrite:false,transparent:true}))
    o.renderOrder=50
    scene.add(o)
    return {o,start:226+i*.69,dx:rand()-.5,dz:rand()-.5,side:i%2?1:-1}
  })
  return (f,shot,m)=>{
    const skid=shot==='slide', demo=shot==='line', compare=shot==='grip'||shot==='run'
    const draw=demo ? m.r+2 : length*smooth(439,499,f)
    const reveal=span(f,439,455,507,532)
    const before=skid ? -20+45*smooth(133,182,f) : 33
    planned.visible=tight.visible=skid||compare
    planned.cut(before);tight.cut(before)
    planned.material.opacity=skid?1:.7
    tight.material.opacity=skid?.88:.62
    sweep.visible=core.visible=highlight.visible=demo||compare
    sweep.cut(demo ? draw : Math.max(m.r,draw))
    core.cut(demo ? draw : Math.max(m.r,draw))
    highlight.cut(draw,draw-5)
    highlight.material.opacity=demo?.9:reveal
    pool.intensity=1+8*(span(f,89,107,112,129)+span(f,303,319,333,349)+span(f,451,467,493,505)+span(f,607,620,626,636))
    pairs.forEach((pair,i)=>pair.forEach((o,j)=>{
      o.visible=i===0||(i===1?skid:compare)
      o.cut(i?m.b:m.r)
      if(j%3===2) o.material.opacity=compare?.9:skid?.66:.23
    }))
    smoke.forEach(({o,start,dx,dz,side})=>{
      const age=Math.min(253,f)-start
      o.visible=skid&&age>0&&age<29
      if(!o.visible)return
      const p=offset(rearAxle(slide,1.95+(start-226)*.35),side*.84)
      o.position.set(p.x+age*.055*dx,.34+age*.026,p.z+age*.055*dz)
      o.scale.setScalar(.55+age*.095)
      o.material.opacity=.32*span(age,0,4,9,29)
    })
  }
}
