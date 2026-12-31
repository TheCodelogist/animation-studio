import * as T from 'three'
import {group,mesh,v,smooth,span,TAU} from './studio.js'

const ink=(color,top=false)=>new T.MeshBasicMaterial({
  color,transparent:true,depthWrite:false,depthTest:!top
})
function vector(parent,path,body,tip,r,len,layer) {
  const shaft=mesh(parent,new T.TubeGeometry(path,32,r,12,false),body)
  const end=mesh(parent,new T.ConeGeometry(r*2.46,len,24),tip)
  const tangent=path.getTangent(1)
  end.position.copy(path.getPoint(1)).addScaledVector(tangent,len*.44)
  end.quaternion.setFromUnitVectors(v(0,1,0),tangent)
  shaft.renderOrder=end.renderOrder=layer
}
export function vectors(scene,moving) {
  const field=group(scene,'field')
  const green=ink('#00C848',true),lemon=ink('#FFED16',true)
  for(const s of [-1,1]) {
    for(let i=0;i<3;i++) {
      const x=-.461+i*.205
      vector(field,new T.LineCurve3(v(x,s*1.039,.02),v(x,s*.736,.02)),
        green,lemon,.016,.107,4)
    }
  }
  const current=group(moving,'current')
  const sets=[1,-1].map(sign=>{
    const layer=group(current,sign>0?'forward':'reverse')
    const traces=[]
    for(let i=0;i<4;i++) {
      const x=-.82+i*.405
      const arm=group(layer,'arc'+i,x)
      const path=Array.from({length:25},(_,k)=>{
        let a=Math.PI/2+sign*(-.53+k*.84/24)
        return v(.016*(a-Math.PI/2),.905*Math.cos(a),.905*Math.sin(a))
      })
      const cyan=ink('#00F2FA')
      vector(arm,new T.CatmullRomCurve3(path),cyan,cyan,.026,.192,6)
      traces.push({arm,cyan})
    }
    const thrust=group(moving,sign>0?'outward':'inward')
    const gold=ink('#F4AC19',true)
    for(const s of [-1,1]) {
      vector(thrust,new T.LineCurve3(v(0,s*.394,.91),v(sign*.745,s*.394,.91)),
        gold,gold,.042,.247,8)
    }
    return {sign,traces,thrust,layer,gold}
  })
  return f=>{
    const b=span(f,196,206,551,575)
    green.opacity=lemon.opacity=b*(.68+.32*(1-smooth(229,245,f)+
      span(f,310,328,342,361)+span(f,501,515,531,542)))
    field.visible=b>.002
    for(const {sign,traces,thrust,layer,gold} of sets) {
      const pos=sign>0
      const drive=pos?span(f,259,267,463,470):span(f,470,477,549,568)
      layer.visible=drive>.001
      for(let i=0;i<traces.length;i++) {
        const {arm,cyan}=traces[i]
        const j=pos?i:3-i
        const start=(pos?259:470)+j*(pos?11.4:6.2)
        const a=f-start
        const phase=((a/29)%1+1)%1
        arm.rotation.x=sign*(phase-.5)*.831
        cyan.opacity=drive*smooth(0,5,a)*(.16+.84*span(phase,0,.165,.81,1))
        arm.visible=cyan.opacity>.01
      }
      const force=pos?span(f,334,346,375,387):span(f,517,528,552,564)
      gold.opacity=force
      thrust.visible=force>.003
      thrust.position.x=(pos?.535:-1.041)+sign*.105*force
      thrust.scale.x=.1+.9*force
    }
  }
}

// Compression travels away from the cone. Each parcel of air only
// oscillates locally, at a phase delayed by its distance from the rim.
export const cycle=23
export function pressure(scene) {
  const air=group(scene,'pressure')
  const sheets=[]
  const lambda=1.49
  for(let i=0;i<3;i++) {
    const sheet=group(air,'wave'+i)
    const arc=new T.CatmullRomCurve3(Array.from({length:55},(_,k)=>{
      const a=(k/54-.5)*1.4
      return v(2.53*(Math.cos(a)-1),2.53*Math.sin(a),0)
    }))
    const edge=ink('#159BAE'), haze=ink('#00F2FA')
    mesh(sheet,new T.TubeGeometry(arc,60,.018,10,false),edge)
    mesh(sheet,new T.TubeGeometry(arc,60,.066,10,false),haze)
    sheets.push({sheet,edge,haze})
  }
  let seed=3225
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const pts=Array.from({length:580},()=>{
    const y=3.32*random()-1.66,z=(random()-.5)*1.63
    return {x:random()*3.68,y,z,bend:.161*(y*y+z*z),size:.009+random()*.014}
  })
  const beads=new T.InstancedMesh(new T.SphereGeometry(1,8,6),ink('#288799'),pts.length)
  beads.frustumCulled=false
  air.add(beads)
  const mat=new T.Matrix4()
  return (f,phase)=>{
    const strength=span(f,-13,4,103,118)+span(f,583,600,647,666)+smooth(718,735,f)
    air.visible=strength>.001
    if(!air.visible) return
    beads.material.opacity=strength*(.39+.43*span(f,65,87,102,111)+.35*span(f,593,610,637,650))
    pts.forEach(({x,y,z,bend,size},i)=>{
      const d=x+bend
      const a=TAU*(phase-d/lambda)
      const dx=.197*Math.sin(a)
      const scale=strength*size*span(x,0,.29,2.59,3.67)*(1+.215*Math.cos(a))
      mat.makeScale(scale,scale,scale)
      mat.setPosition(2.255+x+dx,y,z)
      beads.setMatrixAt(i,mat)
    })
    beads.instanceMatrix.needsUpdate=true
    sheets.forEach(({sheet,edge,haze},i)=>{
      const d=((phase%1+1)%1+i)*lambda
      const opacity=strength*span(d,.16,.71,2.39,3.81)
      sheet.visible=opacity>.001
      sheet.position.x=2.255+d
      sheet.scale.y=.79+.123*d
      edge.opacity=.77*opacity
      haze.opacity=.139*opacity
    })
  }
}
