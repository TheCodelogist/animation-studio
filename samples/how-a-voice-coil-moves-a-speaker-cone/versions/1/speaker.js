import * as T from 'three'
import {group,metal,mesh,oval,pipe,TAU,v,smooth,span} from './studio.js'

// Draft the sections in (axial distance, radius). All parts use world X
// as the speaker axis, including the helix and the flexible suspension.
function turn(parent,mat,points,start=0,sweep=TAU,steps=128) {
  const profile=points.map(([x,r])=>new T.Vector2(r,x))
  const geo=new T.LatheGeometry(profile,Math.ceil(steps*sweep/TAU),start-Math.PI/2,sweep)
  geo.rotateZ(-Math.PI/2)
  return mesh(parent,geo,mat)
}
function section(parent,mat,points) {
  const path=new T.Shape(points.map(([x,r])=>new T.Vector2(x,r)))
  const geo=new T.ShapeGeometry(path)
  for(const s of [1,-1]) {
    const m=mesh(parent,geo,mat)
    m.scale.y=s
  }
}
function bevel(x0,x1,r,R,b=.022) {
  b=Math.min(b,(x1-x0)*.38,(R-r)*.38)
  return [[x0+b,R],[x1-b,R],[x1,R-b],[x1,r+b],[x1-b,r],
          [x0+b,r],[x0,r+b],[x0,R-b],[x0+b,R]]
}
function torus(parent,mat,x,R,r) {
  const m=mesh(parent,new T.TorusGeometry(R,r,12,128),mat,x)
  m.rotation.y=Math.PI/2
  return m
}
const N=14, pitch=.102, first=-.958
function woundWire(parent,copper) {
  const coil=group(parent,'winding')
  // The near side of a positive turn runs downwards. With inward radial
  // flux this gives a positive axial force.
  class Helix extends T.Curve {
    getPoint(u,p=new T.Vector3()) {
      const a=TAU*u + Math.PI*.72
      return p.set(u*pitch,.802*Math.cos(a),.802*Math.sin(a))
    }
  }
  const wire=new T.TubeGeometry(new Helix(),112,.048,16,false)
  const strands=[]
  for(let i=0;i<N;i++) {
    const m=copper.clone()
    m.emissive.set('#FF801C')
    const strand=mesh(coil,wire,m,first+i*pitch)
    strand.name='turn'+i
    strands.push(m)
  }
  const lead=metal('#B56636',.64,.31)
  // The start lead runs back beneath the turn pack.
  pipe(coil,lead,.022,[[first,-.511,.618],[-1.016,-.477,.576],[-.934,-.471,.576],
    [.47,-.471,.576],[.532,-.55,.657],[.609,-.833,.681],[.78,-1.028,.59],
    [1.117,-1.05,.58]])
  pipe(coil,lead,.024,[[first+N*pitch,-.511,.618],[.535,-.601,.667],
    [.54,-.956,.608],[.674,-1.111,.54],[.93,-1.192,.527],[1.25,-1.211,.524]])
  const solder=metal('#BFC1C3',.8,.28)
  oval(coil,solder,1.117,-1.05,.58,.056,.054,.05)
  oval(coil,solder,1.25,-1.211,.524,.056,.054,.05)
  const bright=new T.Color('#FFA440')
  return f=>{
    const power=span(f,257,270,393,415)+span(f,453,467,551,575)
    const end=span(f,650,666,701,731)
    for(let i=0;i<N;i++) {
      const a=(f-259-i*2.89), b=f-465-(N-1-i)*2.02, c=f-651-i*1.88
      const flash=span(a,-2,2,3,10)+span(b,-2,2,3,9)+span(c,-2,2,4,14)
      const lit=power*(f<438?smooth(-2,3,a):smooth(-2,3,b))+end*smooth(-2,3,c)
      const m=strands[i]
      m.emissiveIntensity=flash*.88+.14*lit+.21*end*smooth(-2,3,c)
      m.color.copy(copper.color).lerp(bright,Math.min(1,lit*.28+flash*.54))
    }
  }
}

export function speaker(scene) {
  const motor=group(scene,'magnet')
  const chassis=group(scene,'frame')
  const moving=group(chassis,'diaphragm')
  const paper=metal('#29292C',.055,.57), gasket=metal('#17171A',.08,.52)
  const ferrite=metal('#39393C',.27,.55), silver=metal('#BFC1C3',.73,.282)
  const alloy=metal('#9E9E9E',.61,.41), plate=metal('#747579',.58,.387)
  const copper=metal('#CB733B',.66,.294), bronze=metal('#98512C',.47,.39)
  const cutMetal=metal('#BFC1C3',.35,.45), cutMag=metal('#45454A',.16,.6)
  cutMag.side=cutMetal.side=T.DoubleSide
  const covers=[],faces=[]
  function cover(m) {
    m.material=m.material.clone()
    covers.push(m)
    return m
  }
  function split(parent,mat,outline,face=cutMetal) {
    turn(parent,mat,outline,Math.PI,Math.PI)
    cover(turn(parent,mat,outline,0,Math.PI))
    const caps=group(parent,'section')
    section(caps,face,outline)
    faces.push(caps)
  }
  // Pole, return yoke, annular ferrite and front plate stay put.
  turn(motor,plate,bevel(-1.96,-1.724,.185,1.521,.049))
  turn(motor,silver,bevel(-1.968,-1.9,.189,.91))
  turn(motor,alloy,bevel(-1.74,.21,.184,.649,.031))
  turn(motor,silver,bevel(.208,.227,.192,.598,.009))
  turn(motor,gasket,bevel(-1.73,.213,.158,.189,.01))
  split(motor,ferrite,bevel(-1.726,-.546,1.102,1.54,.055),cutMag)
  for(const x of [-1.595,-.7]) split(motor,gasket,bevel(x,x+.031,1.531,1.548,.006),cutMag)
  split(motor,alloy,bevel(-.55,.04,.999,1.519,.033))
  split(motor,silver,bevel(-.533,-.47,1.516,1.529,.007))
  split(motor,plate,bevel(.038,.123,1.301,1.477))
  // Eight stamped ribs, with a raised ridge down each web.
  for(let i=0;i<8;i++) {
    const a=(i+.5)*TAU/8
    const rib=group(chassis,'spoke'+i)
    rib.rotation.x=a
    const web=[[.09,1.471],[.209,1.479],[1.68,2.319],[1.91,2.369],
      [1.91,2.263],[1.73,2.233],[.25,1.377],[.09,1.369],[.09,1.471]]
    const parts=[turn(rib,alloy,web,-.124,.248)]
    const rail=[[.241,1.49],[1.69,2.319],[1.615,2.32],[.331,1.605],[.241,1.49]]
    parts.push(turn(rib,silver,rail,-.06,.12))
    for(const side of [-1,1]) {
      const shape=new T.Shape(web.map(p=>new T.Vector2(...p)))
      const cap=mesh(rib,new T.ShapeGeometry(shape),cutMetal)
      cap.rotation.x=side*.124
      parts.push(cap)
    }
    if(i<4) parts.forEach(cover)
  }
  split(chassis,alloy,bevel(.067,.17,1.309,1.473))
  turn(chassis,silver,bevel(1.847,2.05,2.19,2.42,.035))
  turn(chassis,plate,bevel(1.813,1.888,2.17,2.374,.021))
  turn(chassis,gasket,bevel(2.049,2.123,2.196,2.406,.018))
  torus(chassis,silver,2.089,2.409,.012)
  torus(chassis,alloy,2.123,2.202,.017)
  for(let i=0;i<8;i++) {
    const a=(i+.5)*TAU/8
    const bolt=group(chassis,'bolt'+i,0,2.303*Math.cos(a),2.303*Math.sin(a))
    turn(bolt,gasket,bevel(2.11,2.126,0,.092,.006),0,TAU,32)
    turn(bolt,silver,bevel(2.124,2.154,.034,.074,.009),0,TAU,32)
    turn(bolt,paper,bevel(2.123,2.15,0,.036,.004),0,TAU,6)
  }
  turn(moving,bronze,bevel(-1.071,.823,.706,.747,.01))
  turn(moving,silver,bevel(.5,.796,.726,.754,.008))
  torus(moving,bronze,.733,.754,.023)
  const animateWire=woundWire(moving,copper)
  // Curved paper diaphragm with a rolled inner seam and convex dust cap.
  const sectionPts=[]
  for(let i=0;i<=36;i++) {
    const u=i/36
    sectionPts.push([.77+1.254*u-.375*u*(1-u),.741+1.18*u])
  }
  const shell=[...sectionPts,...sectionPts.slice().reverse().map(([x,r])=>[x-.052,r]),sectionPts[0]]
  const cone=turn(moving,paper,shell)
  cone.name='cone'
  for(const i of [4,6,29,31,33,35]) torus(moving,paper,...sectionPts[i],.013)
  torus(moving,gasket,.805,.759,.057)
  const dome=[]
  for(let i=0;i<=28;i++) {
    const a=i*Math.PI/56
    dome.push([.815+.473*Math.sin(a),.755*Math.cos(a)])
  }
  turn(moving,metal('#353538',.16,.42),dome)
  torus(moving,gasket,2.018,1.91,.035)
  const roll=[]
  for(let i=0;i<=32;i++) {
    const a=i*Math.PI/32
    roll.push([2.012+.187*Math.sin(a)+.027*(1-Math.cos(a)),2.06-.155*Math.cos(a)])
  }
  const rubber=metal('#242428',.05,.466)
  rubber.side=T.DoubleSide
  const surround=turn(chassis,rubber,roll)
  const pos=surround.geometry.attributes.position, rest=pos.array.slice()
  const marks=group(chassis,'restPosition')
  const ghost=new T.MeshBasicMaterial({color:'#F2F2F2',transparent:true,
    depthWrite:false,depthTest:false})
  const edging=ghost.clone()
  edging.color.set('#29292C')
  for(const s of [-1,1]) {
    const profile=new T.CatmullRomCurve3(sectionPts.map(([x,r])=>v(x,s*r,0)))
    // Screen-readable dashes across the bright studio and the dark paper.
    for(let i=0;i<11;i++) {
      const dash=new T.LineCurve3(profile.getPointAt(i/11),profile.getPointAt((i+.61)/11))
      mesh(marks,new T.TubeGeometry(dash,1,.016,8,false),edging).renderOrder=10
      mesh(marks,new T.TubeGeometry(dash,1,.008,8,false),ghost).renderOrder=11
    }
  }
  // Detached view eases the whole front subassembly off the pole.
  return {moving,chassis,update(f,x,open,cut) {
    chassis.position.x=open
    moving.position.x=x
    for(let i=0;i<pos.count;i++) {
      const j=i*3
      const r=Math.hypot(rest[j+1],rest[j+2])
      pos.setX(i,rest[j]+x*(1-smooth(1.905,2.215,r)))
    }
    pos.needsUpdate=true
    surround.geometry.computeVertexNormals()
    animateWire(f)
    for(const m of covers) {
      m.visible=cut<.999
      m.material.transparent=cut>.001
      m.material.depthWrite=cut<=.001
      m.material.opacity=1-cut
      m.castShadow=cut<.1
    }
    for(const face of faces) face.visible=cut>.04
    ghost.opacity=.84*span(f,389,403,430,446)
    edging.opacity=.7*ghost.opacity
    marks.visible=ghost.opacity>.001
    cutMag.emissive.set('#835022')
    cutMag.emissiveIntensity=.42*span(f,125,134,158,177)
  }}
}
