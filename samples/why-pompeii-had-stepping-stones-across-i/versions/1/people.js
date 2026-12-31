import * as T from 'three'
import {pi,tau,group,cream,buff,wine,tile,dark,leaf,mat,brass,mesh,box,cyl,ball,lathe,rod,between,cord,shadow,ramp,ease,batch} from './forms.js'

const skin=mat(0xc27c55,'skin'), light=mat(0xe6a574,'skin'), hair=mat(0x38231f,'hair')
const strap=mat(0x73371e,'hide'),sole=mat(0x43281c,'hide')
const sides=[-1,1], mix=(a,b,s)=>a+(b-a)*s

// Local +X is the direction of a stride, the near sandal is on +Z.
function sandal(parent,name){
  const foot=group(parent,0,0,0,name)
  const parts=group(foot)
  for(const [y,r,c] of [[.012,.013,sole],[.027,.007,0xb96f38]]){
    box(parts,c,.051,y,0,.249,2*r,.105,r*.85)
    for(const x of [-.052,.153])ball(parts,c,x,y,0,.052,r,.056)
  }
  ball(parts,light,.022,.07,0,.106,.046,.05)
  ball(parts,light,.11,.056,0,.069,.03,.05)
  for(let i=0;i<5;i++)ball(parts,light,.163-.003*i,.048,-.038+i*.019,.026,.016,.012)
  for(const x of [.081,.126]){
    cord(parts,strap,[[x,.023,-.052],[x,.072,-.047],[x,.1-x*.112,0],[x,.072,.047],[x,.024,.052]],.011)
  }
  for(const s of sides){
    cord(parts,strap,[[-.057,.024,s*.045],[-.032,.112,s*.04],[.013,.135,s*.042],[.094,.027,s*.052]],.008)
    cord(parts,strap,[[.013,.042,s*.047],[.045,.071,s*.048],[.028,.127,s*.039],[-.03,.155,s*.035]],.007)
    ball(parts,brass,.014,.133,s*.048,.011)
  }
  cyl(parts,strap,0,.144,0,.048,.023,.047)
  box(parts,brass,.097,.099,0,.025,.008,.024,.003)
  batch(parts)
  return foot
}
function head(parent,feminine){
  const pivot=group(parent,0,.668,0)
  const h=group(pivot)
  ball(h,light,.006,.079,0,.125,.156,.117)
  ball(h,light,.034,.025,0,.098,.093,.095)
  ball(h,light,.133,.067,0,.022,.032,.019)
  ball(h,skin,.122,.014,0,.011,.007,.033)
  for(const s of sides){
    ball(h,light,-.015,.066,.113*s,.022,.035,.017)
    ball(h,cream,.119,.089,.048*s,.012,.013,.018)
    ball(h,dark,.129,.089,.047*s,.008,.011,.01)
    rod(h,hair,[.121,.114,.029*s],[.107,.119,.078*s],.006)
    if(feminine)ball(h,brass,-.013,.03,.126*s,.012,.021,.012)
  }
  ball(h,hair,-.034,.135,0,.147,.132,.133)
  ball(h,hair,-.087,.069,0,.079,.114,.113)
  for(const s of sides)for(let i=0;i<7;i++){
    const a=i*.35
    ball(h,mat(i%2?0x472922:0x512e21,'hair'),-.014+.118*Math.cos(a),.185-.042*Math.sin(a),s*.103*Math.sin(a),.043,.048,.036)
  }
  if(feminine){
    ball(h,hair,-.16,.11,0,.088,.087,.09)
    for(let j=0;j<10;j++)ball(h,0x4f3026,-.169,.11+.066*Math.cos(j*tau/10),.067*Math.sin(j*tau/10),.052,.029,.03)
    cord(h,brass,[[.024,.114,-.12],[.023,.225,-.091],[.023,.26,0],[.023,.225,.091],[.024,.114,.12]],.008)
    rod(h,brass,[-.143,.14,-.101],[-.143,.14,.101],.009)
  }else{
    ball(h,hair,.064,-.013,0,.084,.076,.099)
    ball(h,skin,.135,.012,0,.014,.008,.036)
  }
  batch(h)
  return pivot
}
function costume(body,feminine){
  const torso=group(body),c=feminine?mat(0xb2492a,'cloth'):mat(leaf,'cloth')
  const trim=feminine?wine:buff
  cyl(torso,light,0,.633,0,.069,.183)
  lathe(torso,c,0,0,0,[[.177,-.03],[.158,.134],[.185,.313],[.197,.422],[.18,.535],[.08,.583],[0,.583]]).scale.set(.78,1,1.09)
  for(const s of sides){
    ball(torso,c,0,.482,s*.199,.122,.101,.1)
    ball(torso,brass,.056,.554,s*.201,.025,.017,.023)
    cord(torso,trim,[[.058,.55,s*.17],[.13,.429,s*.116],[.138,.354,s*.084],[.121,.144,s*.038]],.017)
  }
  cyl(torso,trim,0,.146,0,.183,.071,.181).scale.x*=.789
  cyl(torso,brass,0,.161,0,.185,.009).scale.x*=.8
  ball(torso,brass,.145,.147,0,.016,.036,.036)
  if(feminine){
    cord(torso,cream,[[.054,.563,-.18],[.145,.475,-.066],[.159,.438,.031],[.077,.27,.175],[-.116,.217,.134]],.047)
    cord(torso,buff,[[-.116,.217,.134],[-.177,.054,.138],[-.211,-.192,.172],[-.25,-.36,.12]],.063)
    cord(torso,brass,[[.026,.588,-.079],[.136,.504,0],[.026,.588,.079]],.007)
  }
  batch(torso)
  // Pleated fabric, displaced from the hips down by the spread of the legs.
  const n=64,rows=[0,.04,.054,.113,.127,.25,.48,.74,1]
  const geo=new T.PlaneGeometry(1,1,n,rows.length-1)
  geo.clearGroups()
  for(let j=0;j<rows.length-1;j++)geo.addGroup(j*n*6,n*6,j===1||j===3?2:j===2?1:0)
  const skirt=new T.Mesh(geo,[c,mat(trim,'cloth'),mat(0xe3b960,'cloth')])
  skirt.castShadow=skirt.receiveShadow=true;body.add(skirt);skirt.frustumCulled=false
  const pos=geo.attributes.position
  return (spread,sway,raise,kneeReach)=>{
    // Allow the forward pleats to fall over the bent knee below the belt.
    const extra=Math.max(0,kneeReach+.14-(.2+.55*spread+.74*sway))
    for(let j=0;j<rows.length;j++)for(let i=0;i<=n;i++){
      const u=1-rows[j],a=tau*i/n,fold=.015*Math.sin(14*a+u*.68)+.008*Math.sin(7*a)
      const radius=.158+.11*u+fold*(.25+u)
      const drape=extra*ease(.06,.7,u)*Math.max(0,Math.cos(a))
      pos.setXYZ(j*(n+1)+i,(radius*.84+spread*u*u)*Math.cos(a)+sway*u+drape,
        .134-u*(feminine?.636:.426)+u*(.009*Math.cos(7*a)+raise*Math.max(0,Math.cos(a))),radius*1.09*Math.sin(a))
    }
    pos.needsUpdate=true;geo.computeVertexNormals()
  }
}
function person(scene,female,name){
  const body=group(scene,0,0,0,name)
  const face=head(body,female),fabric=costume(body,female)
  const limbs=sides.map(s=>{
    const foot=sandal(scene,name+(s===1?'NearFoot':'FarFoot'))
    const contact=shadow(scene,0,.324,0,.52,.224)
    const shin=cyl(scene,light,0,0,0,.044,1,.07)
    const knee=ball(scene,light,0,0,0,.07)
    const thigh=cyl(scene,light,0,0,0,.073,1,.093)
    const elbow=ball(body,light,0,0,0,.052)
    const sleeve=cyl(body,female?tile:leaf,0,0,0,.085,1,.106)
    const lower=cyl(body,light,0,0,0,.036,1,.055)
    const hand=ball(body,light,0,0,0,.061,.054,.041)
    ball(hand,skin,.28,.06,-s*.78,.46,.52,.42)
    return {foot,contact,shin,knee,thigh,elbow,sleeve,lower,hand}
  })
  return (x,y,z,yaw,feet,nod,turn,swing)=>{
    body.position.set(x,y,z);body.rotation.y=yaw
    face.rotation.set(0,turn,-nod)
    const cos=Math.cos(yaw),sin=Math.sin(yaw)
    const reach=feet.map(([fx,fy,fz])=>(fx-x)*cos-(fz-z)*sin)
    let kneeReach=0
    limbs.forEach(({foot,contact,shin,knee,thigh,elbow,sleeve,lower,hand},i)=>{
      const s=sides[i], [fx,fy,fz,rot,tilt,ground]=feet[i]
      foot.position.set(fx,fy,fz);foot.rotation.set(0,rot,tilt,'YXZ')
      contact.position.set(fx+.04*Math.cos(rot),ground+.004,fz-.04*Math.sin(rot))
      contact.rotation.set(-pi/2,rot,0,'YXZ')
      contact.material.opacity=.68*(1-ease(.012,.19,fy-ground))
      const hip=[x+sin*s*.093,y,z+cos*s*.093],ankle=[fx,fy+.088,fz]
      const d=Math.hypot(...hip.map((a,k)=>a-ankle[k]))
      const bend=Math.sqrt(Math.max(.0004,.417**2-d*d*.25))
      kneeReach=Math.max(kneeReach,reach[i]*.5+bend)
      const joint=[(hip[0]+fx)*.5+bend*cos,(hip[1]+ankle[1])*.5+bend*reach[i]/.8,(hip[2]+fz)*.5-bend*sin]
      between(shin,ankle,joint);between(thigh,joint,hip);knee.position.set(...joint)
      const e=female?[.017+s*swing*.44,.236,s*.255]:[.249,.322,s*.282]
      const h=female?[.116+s*swing,.019+Math.abs(swing)*.4,s*.254]:[.52,1.016-y,s*.31]
      between(sleeve,e,[0,.48,s*.188]);between(lower,h,e)
      elbow.position.set(...e);hand.position.set(...h)
    })
    fabric(Math.min(.28,.32*Math.abs(reach[0]-reach[1])),.058+.26*(reach[0]+reach[1]),.05+Math.max(0,...feet.map(q=>q[1]+.78-y))*.6,kneeReach)
  }
}
const A=pi/2
// Each key marks a planted sole. The swing clears the curb before the forward transfer.
const paths=[
  [[0,-1.89,2.55,0],[295,-1.89,2.55,0],[307,-1.9,2.06,A],[317,-1.9,2.06,A],[329,-1.903,.82,A],[339,-1.903,.82,A],[350,-1.79,-.104,0],[360,-1.79,-.104,0],[380,-.063,-.104,0],[392,-.063,-.104,0],[412,.842,-.104,0],[647,.842,-.104,0],[669,1.807,-.104,0]],
  [[0,-1.8,2.75,0],[17,-1.8,2.75,0],[23,-1.837,2.75,0],[47,-1.427,2.75,0],[211,-1.427,2.75,0],[234,-1.768,2.75,0],[306,-1.768,2.75,0],[318,-1.685,1.427,A],[328,-1.685,1.427,A],[340,-1.68,.232,A],[343,-1.68,.232,A],[360,-.978,.101,0],[380,-.978,.101,0],[400,.963,.104,0],[613,.963,.104,0],[640,1.085,.104,0],[666,1.085,.104,0],[685,2.033,.104,0]]
]
function womanFoot(path,f,near){
  let i=1
  while(i<path.length-1&&f>path[i][0])i++
  const [a,x,z,r]=path[i-1],[b,X,Z,R]=path[i]
  const t=ease(a,b,f),arc=Math.sin(pi*ramp(a,b,f))
  const moving=x!==X||z!==Z
  let lift=moving?.136*arc:0,tilt=moving?-.21*Math.sin(2*pi*t):0
  const pos=mix(x,X,t)
  let level=.32
  if(near&&f<245){
    const hold=ease(23,45,f)*(1-ease(211,234,f))
    lift=.062*hold+arc*(moving?.053:0)
    tilt=hold*(-.112+.038*Math.sin(f*.106))
    if(pos> -1.64)level=.035
  }
  if(near&&f>=613&&f<=640){lift=.146*arc;tilt=-.21*arc}
  if(f>340&&Math.abs(pos)<1.61&&Math.abs(pos-Math.round(pos/.96)*.96)>.29)level=.01
  return [pos,.32+lift,mix(z,Z,t),mix(r,R,t),tilt,level]
}
export function woman(scene){
  const pose=person(scene,true,'traveller')
  return f=>{
    const feet=paths.map((p,i)=>womanFoot(p,f,i))
    const walk=ease(293,305,f)*(1-ease(402,414,f))
    const x=(feet[0][0]+feet[1][0])*.5-.083*(1-ease(234,248,f))*ease(20,49,f)
    const z=(feet[0][2]+feet[1][2])*.5
    const yaw=A*ease(294,311,f)*(1-ease(331,349,f))
    const y=1.182+.023*walk*Math.cos(f*.45)-.037*ease(15,24,f)*(1-ease(24,46,f))-.042*ease(612,620,f)*(1-ease(620,646,f))
    pose(x,y,z,yaw,feet,.34-.26*ease(297,333,f)+.18*ease(612,635,f),
      .08+.97*ease(389,433,f)-1.22*ease(492,540,f),.05+.073*Math.sin(f*.098)+walk*.102*Math.sin(f*.24))
  }
}
export function driver(scene){
  const pose=person(scene,false,'driver')
  return (f,z)=>{
    const center=z-1.95
    const feet=sides.map((s,i)=>{
      const step=(center+.31)/1.24+i*.5
      const n=Math.floor(step),u=step-n
      const a=(n-i*.5)*1.24,b=a+1.24,t=ease(.5,1,u),arc=Math.sin(pi*ramp(.5,1,u))
      const at=q=>Math.abs(q)<.54?.32:0
      const footZ=mix(a,b,t)
      return [s*.103,mix(at(a),at(b),t)+arc*(at(a)!==at(b)?.29:.11),footZ,-A,arc*-.12,at(footZ)]
    })
    const rise=ease(-1.05,-.29,center)*(1-ease(.29,1.05,center))
    pose(0,.856+.02*Math.cos(center*tau/.62)+.26*rise,center,-A,feet,.143,.095*Math.cos(.064*f),0)
  }
}
