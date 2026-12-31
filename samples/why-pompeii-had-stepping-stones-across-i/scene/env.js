import * as T from 'three'
import {cream,buff,tile,wine,gold,leaf,dark,pi,tau,seed,group,mat,brass,mesh,box,cyl,ball,lathe,batch,shadow,cord} from './forms.js'

const pavement=[0x807871,0x948880,0x827e7c,0x8c8580,0x797877,0x928f87]
const stucco=[cream,0xe4cfb1,0xe0bc90,0xe8d8c1]
const clay=[tile,0xc36542,0xb65839,0x92412b,0xbb6646]
const pick=(a,r)=>a[Math.floor(r()*a.length)]

// Each paver has a chiselled perimeter. A transverse section carves the two wheel channels.
function makeRoad(root,r){
  box(root,dark,0,-.155,0,3.26,.2,48)
  const section=[[-1.6,-.02],[-1.13,-.014],[-.72,0],[-.604,0],[-.58,-.007],[-.556,-.025],
    [-.531,-.033],[-.483,-.039],[-.443,-.035],[-.417,-.02],[-.4,-.007],[-.378,0],[0,.005]]
  section.push(...section.slice(0,-1).reverse().map(([x,y])=>[-x,y]))
  const points=[],uvs=[],colors=[]
  function face(a,b,c,d,color){
    for(const p of [a,b,d,b,c,d]){
      points.push(...p);uvs.push(p[0]+p[1],p[2]+p[1]);colors.push(...color.toArray())
    }
  }
  const seam=()=>section.map(([x])=>.055*Math.sin(4*x+r())+(r()-.5)*.039)
  let last=seam()
  for(let i=-42;i<42;i++){
    const next=seam(),cuts=[0, ...((i%2)?[2,12,22]:[1,11,13,23]),24]
    for(let j=1;j<cuts.length;j++){
      const lo=cuts[j-1],hi=cuts[j],color=new T.Color(pick(pavement,r))
      let prev
      for(let k=lo;k<=hi;k++){
        const [x,h]=section[k],edge=k===lo?1:k===hi?-1:0
        const y=h-.003*r(),z=i*.55+last[k],end=(i+1)*.55+next[k]
        const line=[[x+.004*edge,-.075,z+.006],[x+.004*edge,y-.014,z+.006],
          [x+.017*edge,y,z+.018],[x+.017*edge,y,end-.018],
          [x+.004*edge,y-.014,end-.006],[x+.004*edge,-.075,end-.006]]
        if(prev)for(let a=0;a<5;a++){
          const c=(Math.abs(x)>.42&&Math.abs(x)<.56)?color.clone().multiplyScalar(.53):color
          face(prev[a],prev[a+1],line[a+1],line[a],c)
        }
        if(edge){
          const f=edge>0?line:[...line].reverse()
          face(f[0],f[5],f[4],f[1],color)
          face(f[1],f[4],f[3],f[2],color)
        }
        prev=line
      }
    }
    last=next
  }
  const geo=new T.BufferGeometry()
  for(const [n,a,d] of [['position',points,3],['uv',uvs,2],['color',colors,3]])geo.setAttribute(n,new T.Float32BufferAttribute(a,d))
  geo.computeVertexNormals()
  const surface=mat(0xffffff,'wet').clone()
  surface.vertexColors=true;surface.side=T.DoubleSide
  mesh(root,geo,surface)
}
function crossing(scene,r){
  const stones=group(scene,0,0,0,'crossing')
  for(const i of [-1,0,1]){
    const x=i*.96
    const profile=[[.93,-.047],[1,.006],[1,.075],[.977,.246],[.948,.281],[.895,.306],[.81,.317],[.57,.319],[0,.32]]
    const g=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),48)
    const a=g.attributes.position
    for(let k=0;k<a.count;k++){
      const u=a.getX(k),w=a.getZ(k),angle=Math.atan2(w,u)
      const b=1+.02*Math.cos(5*angle+i)+.013*Math.sin(7*angle)
      a.setXYZ(k,.365*b*u,a.getY(k),.535*b*w)
    }
    g.computeVertexNormals()
    mesh(stones,g,[0xc3ae93,0xd5c2a4,0xcebb9e][i+1],x,0,0)
    shadow(stones,x,.011,0,1.24,1.73,.8)
    for(let k=0;k<14;k++){
      const u=r()*tau
      ball(stones,0x998571,x+.35*Math.cos(u),.11+r()*.14,.516*Math.sin(u),.007+r()*.009,.006,.009)
    }
  }
  return stones
}
function curb(p,s,r){
  const q=group(p);q.rotation.y=s===1?pi:0
  // Negative X side is the one with a stone drain under the lip.
  for(let i=-23;i<=23;i++){
    const z=i+.22
    if(s<0&&i===2){
      for(const u of [-1,1])box(q,0xbca88f,-1.8,.124,z+u*.341,.4,.27,.306,.013)
      box(q,0xc8b69e,-1.8,.271,z,.4,.098,.994,.013)
      box(q,dark,-1.71,.1,z,.025,.22,.41)
      box(q,0x7c6b54,-1.61,.022,z,.17,.04,.4,.007)
    }else box(q,pick([0xcabbab,0xb7aa99,0xd4c1a7],r),-1.8,.15,z,.4,.34,.994,.016)
    for(let j=0;j<3;j++){
      box(q,pick(stucco,r),-2.45-j*.9,.14,z,.896,.354,.995,.01)
    }
  }
  for(const x of [-2.96,-3.06,-4.26])box(q,wine,x,.319,0,.043,.004,45)
}
function archStone(j){
  const a=pi*j/15+.003,b=pi*(j+1)/15-.003,h=1.5
  const point=(t,r)=>[Math.cos(t)*r,Math.sin(t)*r]
  const outline=[point(a,1.198),point(a,1.49),[Math.cos(a)*1.49,h],[Math.cos(b)*1.49,h],point(b,1.49),point(b,1.198)]
  const shape=new T.Shape(outline.map(p=>new T.Vector2(...p)))
  const geo=new T.ExtrudeGeometry(shape,{depth:.51,bevelThickness:.008,bevelSize:.004,bevelSegments:1})
  geo.translate(0,0,-.255)
  return geo
}
const archParts=Array.from({length:15},(_,i)=>archStone(i))
function bay(p,z,r,near){
  const column=group(p,-2.46,.32,z+1.5)
  box(column,buff,0,.098,0,.747,.196,.747,.017)
  box(column,cream,0,.226,0,.697,.072,.697,.012)
  for(let k=0;k<5;k++)box(column,pick(stucco,r),0,.449+k*.376,0,.548,.374,.55,.006)
  box(column,buff,0,2.17,0,.612,.079,.612,.008)
  box(column,cream,0,2.26,0,.712,.108,.712,.011)
  const a=group(p,-2.46,2.64,z);a.rotation.y=pi/2
  const wood=mat(0x522d24,'wood')
  for(let j=0;j<15;j++){
    const t=(j+.5)*pi/15
    mesh(a,archParts[j],pick(stucco,r))
    const radial=(c,radius,depth,w,h,d)=>{
      const o=box(a,c,radius*Math.cos(t),radius*Math.sin(t),depth,w,h,d)
      o.rotation.z=t
    }
    radial(j===7?cream:buff,1.306,.279,.214,.273,.066)
    radial(cream,1.423,.267,.044,.291,.076)
    radial(cream,1.222,.276,.054,.253,.091)
    if(near){
      radial(buff,1.235,-1.165,.115,.263,1.84)
      if(j%2===0)for(let k=0;k<5;k++){
        radial(wine,1.168,-.444-k*.36,.027,.195,.293)
        ball(a,brass,1.144*Math.cos(t),1.144*Math.sin(t),-.444-k*.36,.042)
      }
    }
  }
  ball(a,brass,0,1.32,.33,.064,.079,.042)
  box(p,buff,-2.47,4.16,z,.696,.124,3)
  box(p,wine,-2.47,4.285,z,.703,.124,3)
  box(p,cream,-2.47,4.373,z,.8,.072,3)
  for(let j=-2;j<=2;j++)ball(p,brass,-2.106,4.288,z+j*.6,.03,.036,.036)
  box(p,pick(stucco,r),-4.83,2.2,z,.5,4.4,3)
  box(p,wine,-4.555,.795,z,.07,.955,3)
  box(p,buff,-4.53,1.295,z,.107,.067,3)
  for(let j=-1;j<=1;j+=2){
    const u=z+j*1.083
    box(p,gold,-4.512,.82,u,.02,.72,.68)
    box(p,wine,-4.49,.82,u,.027,.687,.646)
    box(p,buff,-4.467,.82,u,.024,.209,.209).rotation.x=pi/4
    box(p,cream,-4.5,1.56,z+j*.707,.19,2.48,.138,.01)
  }
  box(p,cream,-4.49,2.843,z,.23,.156,1.678,.013)
  box(p,dark,-4.51,1.56,z,.134,2.48,1.302)
  for(let k=-1;k<=1;k+=2)for(let j=0;j<4;j++){
    const u=z+.305*k
    box(p,wood,-4.42,.646+.594*j,u,.062,.54,.554,.013)
    if(near)ball(p,brass,-4.375,.646+.594*j,u,.039,.044,.044)
  }
  // Pitched terra-cotta pan tiles and overlapping curved cover tiles.
  const roof=group(p,-3.78,4.875,z);roof.rotation.z=-.255
  box(roof,0x743425,0,0,0,3.76,.15,3)
  if(near){
    for(let k=0;k<6;k++)box(roof,pick(clay,r),1.555-.62*k,.086+k*.003,0,.633,.037,3).rotation.z=-.04
    for(let j=0;j<14;j++){
      const u=-1.393+j*3/14
      for(let k=0;k<6;k++){
        const o=cyl(roof,pick(clay,r),1.57-.62*k,.116+k*.003,u,.077,.633,.067,12)
        o.rotation.z=pi/2
      }
      cyl(roof,0x672a20,1.89,.116,u,.049,.012).rotation.z=pi/2
    }
  }
  const upper=group(p,-6.96,4.88,z);upper.rotation.z=.255
  box(upper,tile,0,0,0,3.05,.21,3)
  box(p,buff,-6.46,2.23,z,3.04,4.58,3)
}
function jars(p,x,z){
  for(let j=0;j<2;j++){
    const q=group(p,x,.32,z+j*.414)
    q.scale.setScalar(j?.76:1)
    lathe(q,j?wine:tile,0,0,0,[[.13,0],[.136,.05],[.203,.27],[.197,.39],[.156,.46],[.09,.48],[.089,.575],[.114,.58],[.114,.612],[.07,.61],[.062,.48]])
    cyl(q,gold,0,.354,0,.206,.032)
    for(const s of [-1,1])cord(q,tile,[[0,.525,s*.09],[0,.54,s*.175],[0,.39,s*.189]],.015)
  }
}
export function street(scene){
  const r=seed(720),architecture=group(scene)
  makeRoad(scene,r)
  for(const side of [-1,1]){
    curb(architecture,side,r)
    const walk=group(architecture)
    if(side===1)walk.rotation.y=pi
    for(let i=-7;i<=7;i++)bay(walk,i*3,r,Math.abs(i)<4)
    for(const z of [-8,-3.95,2,5.35,9.85])jars(walk,-3.97,z)
  }
  for(const side of [-1,1]){
    const end=group(architecture,0,0,side*22)
    end.rotation.y=side===1?pi:0
    box(end,buff,0,2.58,0,11,5.6,.8)
    box(end,wine,0,.725,.42,11,1.53,.09)
    box(end,tile,0,5.46,0,11.4,.3,2.6)
    for(let j=-2;j<=2;j++){
      box(end,leaf,j*2,3.8,.43,.86,1.26,.13)
      box(end,cream,j*2,3.15,.48,1.01,.11,.24)
      box(end,dark,j*2,1.23,.54,1.28,2.5,.094)
    }
  }
  batch(architecture)
  return crossing(scene,r)
}
