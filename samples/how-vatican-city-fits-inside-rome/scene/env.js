import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { survey, grain, paper, random, X, Y, tau, walls, arc, sand, blue } from './atlas.js'

export function ramp(a,b,t) {
  const v=Math.min(1,Math.max(0,(t-a)/(b-a)))
  return v*v*(3-2*v)
}
function texture(canvas,rx=1,ry=1) {
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.set(rx,ry); map.anisotropy=4
  return map
}
function sheet(root,w,h,z,options) {
  const m=new T.Mesh(new T.PlaneGeometry(w,h), new T.MeshLambertMaterial(options))
  root.add(m); m.position.z=z
  return m
}

function architecture(scene) {
  // Bake each run of folded card into a single draw call.
  let parts=[]
  const cube=new T.BoxGeometry(), pillar=new T.CylinderGeometry(1,1,1,16).rotateX(Math.PI/2)
  function place(model,x,y,z,w,d,h,color,turn=0) {
    const geo=model.index?model.toNonIndexed():model.clone()
    geo.scale(w,d,h).rotateZ(-turn).translate(x-X,Y-y,z+h/2)
    const rgb=new T.Color(color)
    const colors=new Float32Array(geo.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3) rgb.toArray(colors,i)
    geo.setAttribute('color',new T.BufferAttribute(colors,3))
    parts.push(geo)
  }
  function box(...args){place(cube,...args)}
  function disc(x,y,z,r,h,c){place(pillar,x,y,z,r,r,h,c)}
  function join(name) {
    const m=new T.Mesh(mergeGeometries(parts),new T.MeshLambertMaterial({vertexColors:true}))
    m.name=name; scene.add(m); parts=[]
    return m
  }
  function run(a,b,width,z,h,c) {
    const dx=b[0]-a[0],dy=b[1]-a[1]
    box((a[0]+b[0])/2,(a[1]+b[1])/2,z,Math.hypot(dx,dy)+.28,width,h,c,Math.atan2(dy,dx))
  }
  for(let i=1;i<walls.length;i++) {
    const a=walls[i-1], b=walls[i]
    run(a.map(v=>v+3),b.map(v=>v+3),9,.04,.2,'#645438')
    run(a,b,7,.2,7,'#825d3e')
    run(a,b,7.3,7.2,1.1,'#ffe9b1')
    run(a,b,3.1,8.3,.3,'#c59b65')
    if(i%2===0 || i===walls.length-1) {
      box(...b,0,10,10,9,'#896446')
      box(...b,9,11,11,1.5,sand)
      box(...b,10.5,7,7,.4,'#aa7952')
    }
  }
  join('walls')
  const ivory='#fff2cb', shade='#775739'
  for(const s of [-1,1]) {
    const line=arc(579,370,68,70,s*149,s*25,32)
    const left=[476,370+s*48]
    run(left,line[0],12,.3,10,shade); run(left,line[0],13,10.3,1.5,ivory)
    for(let i=0;i<line.length;i++) {
      const [x,y]=line[i], angle=Math.atan2(y-370,x-579)
      if(i) {
        run(line[i-1],line[i],15,.1,1.4,'#bca477')
        run(line[i-1],line[i],9.6,9,1.7,ivory)
        run(line[i-1],line[i],6,10.7,.4,'#caa66c')
        run(line[i-1],line[i],4,11.1,.2,'#ecd399')
      }
      for(const off of [-5.6,5.6]) {
        const a=x+off*Math.cos(angle),b=y+off*Math.sin(angle)
        disc(a,b,1.5,1.44,7.8,'#f9e4ae')
        disc(a,b,9.3,1.85,1.4,ivory)
        disc(a,b,10.7,1.22,.95,'#fff9e4')
      }
      if(i%16===0){
        box(x,y,0,18,9,12,'#bd9367',angle)
        box(x,y,12,19,10,1.1,ivory,angle)
        box(x,y,13.1,16,6,1.1,sand,angle)
      }
    }
    for(const [z,r,h,c] of [[.15,8,1,shade],[1.15,7.5,1,ivory],[2.15,6,.3,blue],[2.45,2.8,1,sand],[3.45,1.6,1,ivory]])
      disc(579,370+s*34,z,r,h,c)
  }
  box(579,370,.04,13,13,1,shade)
  box(579,370,1.04,11,11,1,ivory)
  box(579,370,2.04,6,6,3,shade)
  place(new T.CylinderGeometry(.4,2.6,1,4).rotateX(Math.PI/2),579,370,5.04,1,1,17,sand)
  disc(579,370,22.04,1,1,ivory)
  join('colonnades')
  // Basilica, papal apartments, museum galleries and garden villas.
  const rng=random(1546)
  function wing(x,y,w,d,h=8,turn=0) {
    box(x+3,y+4,.02,w+2,d+2,.37,'#7e704c',turn)
    box(x,y,.4,w,d,h,'#9a6849',turn)
    box(x,y,h+.4,w+1,d+1,1.2,ivory,turn)
    box(x,y,h+1.6,w-3,d-3,.8,rng()>.5?'#bc7350':'#b9835f',turn)
    if(w>d) box(x,y,h+2.4,w-4,1,1,sand,turn)
    else box(x,y,h+2.4,1,d-4,1,sand,turn)
  }
  for(const [x,y,w,d,r] of [[345,302,56,16,-.35],[296,402,18,61,.25],[235,391,77,18,.25],
    [287,281,28,18,-.6],[345,158,23,16,.1],[398,228,39,14,-.3],[414,142,14,60,.21],
    [489,267,37,16,0],[533,260,17,51,0],[572,271,53,16,0],[590,238,12,54,0],
    [353,461,58,14,.17],[421,471,47,15,0],[501,464,72,17,0],[459,440,61,12,0]]) wing(x,y,w,d,7,r)
  for(let i=0;i<3;i++) wing(474+42*i,193,14,143,9+i)
  for(let i=0;i<4;i++) wing(516,130+43*i,99,13,11+i)
  wing(435,371,113,65,12)
  wing(391,372,49,111,14)
  wing(395,371,119,30,16)
  wing(484,371,13,83,19)
  for(let i=0;i<10;i++) box(493,371-35+i*7.7,0,5,4,19,ivory)
  for(let i=0;i<6;i++) box(497+i*2,371,0,2,75+i,5-i*.8,'#ffedbc')
  for(const [x,y,r] of [[391,371,27],[440,348,10],[440,394,10]]) {
    disc(x+3,y+3,17,r+1,3,shade)
    disc(x,y,20,r,3,ivory)
    place(new T.SphereGeometry(1,32,16),x,y,22-r*.33,r*.9,r*.9,r*.66,'#72918a')
    for(let i=0;i<16;i++) {
      const a=i*tau/16
      box(x+Math.cos(a)*r*.74,y+Math.sin(a)*r*.74,23,r*.45,1,r*.15,sand,a)
    }
    disc(x,y,22+r*.62,r*.2,3,ivory)
    disc(x,y,25+r*.62,r*.1,2,'#b28138')
  }
  join('basilica')
}

function paving(){
  const g=paper(2048),rng=random(1656)
  g.fillStyle='#403f34'; g.fillRect(0,0,2048,2048)
  g.lineJoin='round'
  for(let j=0;j<16;j++) for(let i=0;i<16;i++){
    const x=i*128+(j%2)*64,y=j*128
    const pts=[[5,6],[123,5],[123,122],[6,123]].map(([a,b])=>[a+rng()*7-3,b+rng()*7-3])
    const tint=rng()*23-11
    for(const u of [x,x-2048]) {
      if(u < -128) continue
      g.save(); g.translate(u,y)
      g.beginPath()
      for(const [a,b] of pts) g.lineTo(a,b)
      g.closePath()
      g.lineWidth=8; g.strokeStyle='#26291fc2'; g.stroke()
      const grad=g.createLinearGradient(9,4,106,128)
      grad.addColorStop(0,'#b2a480'); grad.addColorStop(.6,'#a89a77'); grad.addColorStop(1,'#857952')
      g.fillStyle=grad; g.fill()
      g.strokeStyle='#66593f'; g.lineWidth=4; g.stroke()
      g.beginPath(); g.moveTo(...pts[3]); g.lineTo(...pts[0]); g.lineTo(...pts[1])
      g.strokeStyle='#d9cca1'; g.lineWidth=3; g.stroke()
      g.fillStyle=tint>0?'#fff4cb':'#3a3a2d'
      g.globalAlpha=Math.abs(tint)*.016
      g.fillRect(7,7,113,113); g.restore()
    }
  }
  grain(g,1.12,551)
  return g.canvas
}
function stone(){
  const g=paper(256,2048),rng=random(986)
  const grad=g.createLinearGradient(0,0,256,0)
  for(const [n,c] of [[0,'#84785c'],[.025,'#FFFFFF'],[.12,'#fff6d9'],[.95,'#f3e8c6'],[1,'#ab956b']]) grad.addColorStop(n,c)
  g.fillStyle=grad;g.fillRect(0,0,256,2048)
  for(let i=0;i<110;i++) {
    const y=rng()*2048
    g.beginPath();g.moveTo(0,y);g.bezierCurveTo(64,y-14,132,y+65,256,y+17)
    g.lineWidth=1+rng()*4;g.strokeStyle='#9c865315';g.stroke()
  }
  for(let i=0;i<2048;i+=1024){
    g.fillStyle='#867456';g.fillRect(0,i,256,7)
    g.fillStyle='#ffffff';g.fillRect(0,i+7,256,5)
  }
  grain(g,.83,655)
  return g.canvas
}

export function city(scene) {
  const atlas=survey()
  sheet(scene,2560,1600,0,{map:texture(atlas)})
  architecture(scene)
  const stones=texture(paving(),64,64)
  const floor=sheet(scene,128,128,.001,{map:stones,bumpMap:stones,bumpScale:.0017,transparent:true})
  const shade=sheet(scene,.161,58,.002,{color:'#453722',transparent:true})
  shade.position.x=.005
  const travertine=texture(stone(),1,50)
  const band=sheet(scene,.14,56,.004,{map:travertine,transparent:true})
  band.name='stone'
  const fill=new T.AmbientLight('#fffaf1',1.78)
  const sun=new T.DirectionalLight('#fff4d9',3.24)
  scene.add(fill,sun)
  return {atlas, light(f,width,glow){
    const angle=-.82+.25*Math.sin(f*.023)
    sun.position.set(-Math.cos(angle),-Math.sin(angle),.55+.09*glow)
    sun.intensity=3.24+glow*.38
    // Keep the strip distinct while the street plan resolves into individual stones.
    const pavingAlpha=1-ramp(42,99,width)
    const stripAlpha=1-ramp(86,180,width)
    floor.visible=pavingAlpha>.001
    floor.material.opacity=pavingAlpha
    band.visible=shade.visible=stripAlpha>.001
    shade.material.opacity=stripAlpha*.77
    band.material.opacity=stripAlpha
    band.material.emissive.setRGB(.28*glow,.2*glow,.09*glow)
  }}
}
