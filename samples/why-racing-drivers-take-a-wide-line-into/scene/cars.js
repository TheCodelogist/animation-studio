import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {PI,red,blue,white,gold,ink} from './lines.js'
import {mesh,material,canvasMap} from './env.js'

const group=(parent,x=0,y=0,z=0)=>{
  const g=new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}
const V=(...p)=>new T.Vector3(...p)
function box(g,m,x,y,z,w,h,d,b=.018) {
  return mesh(g,new RoundedBoxGeometry(w,h,d,2,b),m,x,y,z)
}
function egg(g,m,x,y,z,w,h,d) {
  const o=mesh(g,new T.SphereGeometry(1,32,18),m,x,y,z)
  o.scale.set(w,h,d)
  return o
}
function strut(g,m,r,a,b) {
  const p=V(...a),q=V(...b), mid=p.clone().lerp(q,.5)
  const o=mesh(g,new T.CylinderGeometry(r,r,p.distanceTo(q),10),m,...mid.toArray())
  o.quaternion.setFromUnitVectors(V(0,1,0),q.sub(p).normalize())
  return o
}
// A series of superelliptical cross sections, including asymmetric ducts.
function loft(g,m,rows,n=.58) {
  const v=[],ix=[],uv=[], segments=32
  const shape=t=>Math.sign(t)*Math.pow(Math.abs(t),n)
  rows.forEach(([z,x,w,lo,hi],i)=>{
    for(let j=0;j<segments;j++){
      const a=2*PI*j/segments
      v.push(x+w*shape(Math.cos(a)),(lo+hi+(hi-lo)*shape(Math.sin(a)))/2,z)
      uv.push(i/rows.length,j/segments)
      if(i){
        const k=i*segments+j, l=i*segments+(j+1)%segments
        ix.push(k-segments,l-segments,k,k,l-segments,l)
      }
    }
  })
  const end=(rows.length-1)*segments
  for(let j=1;j<segments-1;j++)ix.push(0,j+1,j,end,end+j,end+j+1)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(ix);geo.computeVertexNormals()
  return mesh(g,geo,m)
}
function batch(g) {
  const groups=new Map()
  for(const o of [...g.children]) {
    if(!o.isMesh)continue
    o.updateMatrix()
    const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
    geo.applyMatrix4(o.matrix)
    if(!groups.has(o.material))groups.set(o.material,[])
    groups.get(o.material).push(geo)
    g.remove(o)
  }
  for(const [m,geos] of groups){
    const obj=mesh(g,mergeGeometries(geos),m)
    obj.castShadow=obj.receiveShadow=true
    geos.forEach(o=>o.dispose())
  }
}
function print(text,fg,bg) {
  const map=canvasMap(512,176,(c,w,h)=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h)
    c.font='italic 1000 152px Arial, sans-serif'
    c.textAlign='center';c.fillStyle=fg
    c.fillText(text,247,142,449)
  })
  return material(white,.34,.04,map)
}

export function car(scene,isRed,soft) {
  const paint=isRed?red:blue, line=isRed?white:gold, id=isRed?'27':'08'
  const body=material(paint,.28,.17),trim=material(line,.32,.11)
  const graphite=material(ink,.42,.19),metal=material('#94a2b3',.26,.62)
  const rubber=material('#171923',.75,.01),side=material('#222631',.52,.02)
  const visor=material('#183550',.17,.52),amber=material(gold,.34,.24)
  const chalk=material(white), label=print(id,white,paint)
  const signature=print(isRed?'RAPID 1':'AERO',ink,line)
  const base=group(scene),suspension=group(base),frame=group(suspension)
  suspension.name=isRed?'redCar':'blueCar'
  const shadows=[]
  function foot(x,z,w,l,opacity) {
    const mat=new T.MeshBasicMaterial({color:0x050812,map:soft,transparent:true,depthWrite:false})
    const o=mesh(base,new T.PlaneGeometry(w,l),mat,x,.043,z)
    o.rotation.x=-PI/2;o.renderOrder=42
    shadows.push({o,opacity})
  }
  foot(0,0,3.28,6.55,.9)
  foot(0,-2.19,2.82,1.12,.77)
  // Layered undertray, raised monocoque, contrasting tapered spine.
  loft(frame,graphite,[[-1.29,0,.21,.073,.154],[-.79,0,.84,.054,.15],
    [.7,0,.82,.06,.145],[1.91,0,.45,.13,.24]],.32)
  loft(frame,body,[[-2.55,0,.072,.146,.253],[-2.43,0,.12,.14,.34],
    [-2.05,0,.137,.22,.45],[-1.32,0,.211,.23,.587],[-.77,0,.313,.158,.69],
    [-.46,0,.35,.139,.73],[.35,0,.385,.126,.69],[1.22,0,.255,.134,.496],[1.92,0,.122,.188,.4]])
  loft(frame,trim,[[-2.538,0,.033,.236,.262],[-2.43,0,.049,.319,.351],
    [-2.05,0,.075,.42,.462],[-1.32,0,.14,.55,.6],[-.77,0,.205,.655,.699],[-.62,0,.21,.663,.714]],.35)
  box(frame,label,0,.618,-1.19,.28,.017,.43,.006).rotation.x=-.186
  loft(frame,body,[[.134,0,.145,.626,.968],[.26,0,.195,.47,1.084],
    [.463,0,.223,.36,1.058],[1.21,0,.193,.279,.806],[1.93,0,.113,.263,.482]])
  loft(frame,trim,[[.26,0,.09,1.023,1.094],[.46,0,.103,1,1.07],[1.22,0,.087,.76,.818],[1.92,0,.022,.45,.499]])
  egg(frame,graphite,0,.912,.123,.13,.083,.04)
  box(frame,graphite,0,1.101,.352,.31,.055,.081)
  box(frame,amber,0,1.14,.352,.171,.035,.074)
  for(const k of [-1,1]){
    loft(frame,body,[[-.773,k*.5,.195,.237,.515],[-.633,k*.512,.278,.14,.604],
      [-.21,k*.508,.316,.124,.615],[.296,k*.48,.312,.144,.557],
      [.89,k*.386,.25,.13,.44],[1.43,k*.208,.12,.142,.296]])
    loft(frame,trim,[[-.702,k*.698,.034,.23,.476],[-.41,k*.778,.048,.18,.53],
      [.15,k*.75,.074,.15,.514],[.84,k*.581,.073,.149,.417],[1.45,k*.29,.033,.143,.27]])
    egg(frame,graphite,k*.51,.392,-.772,.185,.104,.025)
    box(frame,signature,k*.524,.611,-.413,.376,.019,.17,.005)
    for(let j=0;j<6;j++) {
      const fin=box(frame,graphite,k*(.531-j*.008),.607-.008*j,-.147+j*.073,.2,.016,.032,.007)
      fin.rotation.y=k*.23;fin.rotation.x=.123
    }
    strut(frame,graphite,.022,[k*.296,.61,-.53],[k*.509,.718,-.65])
    box(frame,trim,k*.529,.735,-.649,.203,.083,.103,.035)
    box(frame,metal,k*.529,.734,-.594,.158,.051,.009)
    for(let j=0;j<3;j++){
      const w=box(frame,j===1?trim:body,k*.517,.109+.063*j,-2.417+.155*j,.858,.048,.199)
      w.rotation.x=-.29
    }
    box(frame,graphite,k*.945,.185,-2.256,.044,.257,.534)
    box(frame,trim,k*.962,.216,-2.25,.024,.082,.439).rotation.x=-.2
    strut(frame,graphite,.032,[k*.088,.267,1.713],[k*.094,.834,1.963])
    box(frame,body,k*.624,.837,1.947,.057,.43,.608,.026)
    const sideNo=mesh(frame,new T.PlaneGeometry(.422,.219),label,k*.654,.855,1.967)
    sideNo.rotation.y=k*PI/2
    for(let j=0;j<3;j++)box(frame,graphite,k*(.16+j*.149),.172,1.818,.025,.205,.521).rotation.x=-.15
  }
  box(frame,graphite,0,.767,1.843,1.225,.074,.435).rotation.x=-.18
  box(frame,trim,0,.961,2.022,1.225,.089,.389).rotation.x=-.24
  mesh(frame,new T.PlaneGeometry(1.089,.293),signature,0,1.011,2.011).rotation.x=-PI/2-.24
  mesh(frame,new T.PlaneGeometry(1.159,.169),print(isRed?'RAPID 1':'AERO',white,ink),0,.944,2.238)
  box(frame,graphite,0,.314,1.998,.155,.241,.151)
  for(let j=0;j<5;j++)box(frame,new T.MeshBasicMaterial({color:0xff2823}),0,.238+j*.035,2.079,.112,.018,.018)
  // Driver, open visor, rim, gloves and the three legs of the halo.
  egg(frame,graphite,0,.702,-.195,.291,.056,.401)
  const head=group(suspension,0,.849,-.151)
  head.name=isRed?'driver':'comparisonDriver'
  egg(head,isRed?amber:chalk,0,0,0,.178,.176,.193)
  egg(head,body,0,.071,.002,.174,.134,.187)
  egg(head,trim,0,.119,.004,.068,.089,.164)
  egg(head,graphite,0,.009,-.079,.186,.092,.153)
  egg(head,visor,0,.009,-.093,.184,.068,.148)
  egg(head,metal,0,.05,-.176,.143,.009,.045)
  for(const k of [-1,1]){
    egg(head,metal,k*.184,.006,-.095,.012,.024,.024)
    egg(frame,trim,k*.134,.761,-.438,.058,.049,.065)
  }
  const loop=[[.282,.705,.168],[.296,.872,-.16],[.221,.876,-.412],
    [0,.869,-.548],[-.221,.876,-.412],[-.296,.872,-.16],[-.282,.705,.168]]
  mesh(frame,new T.TubeGeometry(new T.CatmullRomCurve3(loop.map(p=>V(...p))),36,.023,10),graphite)
  strut(frame,graphite,.022,[0,.7,-.593],[0,.87,-.55])
  const wheels=[]
  for(const k of [-1,1])for(const front of [true,false]){
    const z=front?-1.572:1.476, w=front?.335:.407
    const pivot=group(suspension,k*.841,.352,z), hub=group(pivot)
    for(const dh of [.205,.418])for(const dz of [-.342,.375])
      strut(frame,graphite,.023,[k*.139,dh,z+dz],[k*.801,dh+.031,z])
    strut(frame,metal,.021,[k*.229,.492,z+.241],[k*.765,.225,z])
    // Revolved shoulder and rolled outer lip on the slicks.
    const prof=[[.19,-.5],[.288,-.5],[.329,-.47],[.349,-.37],[.352,0],[.349,.37],[.329,.47],[.288,.5],[.19,.5],[.19,-.5]]
    const tyre=mesh(hub,new T.LatheGeometry(prof.map(([a,b])=>new T.Vector2(a,b*w)),48),rubber)
    tyre.rotation.z=PI/2
    const face=k*(w/2+.002)
    mesh(hub,new T.CylinderGeometry(.216,.216,w+.001,44),graphite).rotation.z=PI/2
    for(const [r,m,t] of [[.304,side,.009],[.276,amber,.007],[.214,metal,.015],[.182,metal,.007]]){
      mesh(hub,new T.TorusGeometry(r,t,7,48),m,face,0,0).rotation.y=PI/2
    }
    for(let j=0;j<10;j++){
      const a=PI*j/5
      strut(hub,metal,.013,[face,.059*Math.cos(a),.059*Math.sin(a)],[face,.19*Math.cos(a+.17),.19*Math.sin(a+.17)])
    }
    mesh(hub,new T.CylinderGeometry(.06,.06,.043,8),amber,face,0,0).rotation.z=PI/2
    foot(k*.84,z,w*2.36,.98,.98)
    wheels.push({pivot,hub,front})
    batch(hub)
  }
  batch(frame);batch(head)
  return (pose,s,lift,slip,steer,roll)=>{
    base.position.set(pose.x,0,pose.z)
    base.rotation.y=-pose.h-slip*.263
    suspension.position.y=lift
    frame.rotation.z=roll
    head.rotation.y=-steer*.87
    head.rotation.z=-steer*.31+roll
    for(const {pivot,hub,front} of wheels){
      pivot.rotation.y=front?-steer+slip*.19:0
      hub.rotation.x=-s/.352
    }
    for(const {o,opacity} of shadows){
      o.material.opacity=opacity/(1+lift*1.48)
      o.scale.setScalar(1+lift*.42)
    }
  }
}
