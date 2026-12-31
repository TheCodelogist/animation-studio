import * as T from 'three'
import {pi,tau,group,cream,wine,tile,dark,leaf,mat,brass,mesh,box,cyl,ball,lathe,rod,cord,shadow,batch} from './forms.js'
import {driver} from './people.js'

export const cartZ=f=>(f-510)*.048
const oak=mat(0x97542d,'wood'),elm=mat(0xbb7b43,'wood'),iron=mat(0x453d38,'brass')
function wheel(parent,s){
  const pivot=group(parent,s*.49,.517,0,s>0?'eastWheel':'westWheel')
  const rim=group(pivot);rim.rotation.z=-pi/2
  lathe(rim,oak,0,0,0,[[.466,-.048],[.477,-.056],[.538,-.056],[.549,-.047],[.549,.047],[.538,.056],[.477,.056],[.466,.048],[.466,-.048]],64)
  lathe(rim,iron,0,0,0,[[.53,-.057],[.55,-.057],[.555,-.049],[.555,.049],[.55,.057],[.53,.057],[.53,-.057]],64)
  for(let i=0;i<12;i++){
    const a=tau*i/12,u=Math.cos(a),v=Math.sin(a)
    rod(rim,i%2?oak:elm,[.082*u,0,.082*v],[.486*u,0,.486*v],.032,.02)
    for(const side of [-1,1])ball(rim,brass,.509*u,side*.057,.509*v,.013,.008,.013)
  }
  cyl(rim,oak,0,0,0,.118,.224,.102)
  for(const t of [-1,1]){
    cyl(rim,iron,0,t*.089,0,.123,.023)
    cyl(rim,brass,0,t*.119,0,.068,.025)
    cyl(rim,dark,0,t*.132,0,.037,.017,.037,8)
  }
  batch(pivot)
  return pivot
}
export function handcart(scene){
  const root=group(scene,0,0,0,'cart'),bed=group(root),push=driver(scene)
  const axle=group(root)
  cyl(axle,oak,0,.517,0,.065,1.18).rotation.z=pi/2
  for(let i=0;i<5;i++)box(bed,i%2?oak:elm,i*.155-.31,.65,0,.151,.087,1.45,.009)
  for(const s of [-1,1]){
    box(bed,oak,s*.31,.588,0,.077,.114,1.46,.009)
    rod(bed,oak,[s*.31,.577,.29],[s*.31,1.039,-1.529],.054,.039)
    rod(bed,dark,[s*.31,.997,-1.37],[s*.31,1.04,-1.54],.046)
    for(let i=0;i<3;i++){
      box(bed,i%2?elm:oak,s*.357,.76+i*.117,0,.05,.099,1.418,.007)
      box(bed,i%2?elm:oak,0,.76+i*.117,s*.691,.714,.099,.063,.007)
    }
    for(const k of [-1,1]){
      box(bed,iron,s*.332,.841,k*.717,.061,.446,.036,.007)
      for(const y of [.66,.768,.885,1])ball(bed,brass,s*.332,y,k*.741,.012)
    }
  }
  for(let i=0;i<3;i++){
    const jar=group(bed,0,.688,(i-1)*.434)
    jar.rotation.z=.094*(i-1)
    const clay=[tile,0xc5764e,wine][i]
    lathe(jar,clay,0,0,0,[[.07,0],[.108,.051],[.185,.28],[.21,.426],[.194,.498],[.093,.59],[.078,.639],[.079,.729],[.114,.739],[.114,.769],[.087,.78],[.067,.757],[.069,.64]])
    for(const s of [-1,1])cord(jar,clay,[[s*.076,.69,0],[s*.171,.704,0],[s*.192,.576,0],[s*.184,.495,0]],.019)
    cyl(jar,cream,0,.452,0,.21,.027,.207)
    cyl(jar,leaf,0,.49,0,.204,.009)
    cyl(jar,dark,0,.745,0,.079,.042)
    cord(bed,0xe0b278,[[-.391,.804,jar.position.z],[-.185,1.214,jar.position.z],[0,1.292,jar.position.z],[.185,1.214,jar.position.z],[.391,.804,jar.position.z]],.011)
  }
  batch(bed)
  const wheels=[wheel(axle,-1),wheel(axle,1)]
  for(const s of [-1,1])shadow(root,s*.49,-.026,0,.39,.85,.92)
  shadow(root,0,.013,0,1.58,2.41,.42)
  return f=>{
    const z=cartZ(f)
    root.position.z=z
    root.visible=z> -21&&z<21
    axle.position.y=.0035*Math.cos(z*tau/.55)
    bed.position.y=axle.position.y+.005*Math.sin(z*6)
    bed.rotation.x=.009*Math.sin(z*5.1)
    bed.rotation.z=.008*Math.cos(z*4)
    wheels.forEach(o=>o.rotation.x=z/.555)
    push(f,z)
  }
}
