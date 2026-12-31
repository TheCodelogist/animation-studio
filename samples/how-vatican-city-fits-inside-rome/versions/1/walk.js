import * as T from 'three'
import { paper, grain, blue } from './atlas.js'
import { ramp } from './env.js'

// A cut-paper print. The toe points west and the heel is a separate block.
function print(shadow) {
  const g=paper(768,384)
  const sole=new Path2D('M381 99C309 91 266 60 181 75C78 93 44 157 77 222C110 290 213 296 286 268C344 246 360 260 399 264L411 101Z M446 106L435 269Q581 306 647 266C707 228 702 141 643 116Q590 94 446 106Z')
  if(shadow) {
    g.shadowColor='#261908'; g.shadowBlur=27; g.fillStyle='#291d11'; g.fill(sole)
  } else {
    g.save();g.translate(5,8)
    g.fillStyle='#090f12';g.fill(sole);g.restore()
    g.lineWidth=9; g.strokeStyle='#fff0c4';g.stroke(sole)
    g.fillStyle=blue; g.fill(sole)
    g.clip(sole)
    g.lineJoin='round'; g.lineCap='round'
    g.strokeStyle='#dbc999'; g.lineWidth=11
    for(let i=0;i<5;i++){
      const x=167+i*51
      g.beginPath();g.moveTo(x,105+i*4);g.lineTo(x-32,179)
      g.lineTo(x,253-i*3);g.stroke()
    }
    for(let i=0;i<4;i++){
      const x=477+i*46
      g.beginPath();g.moveTo(x,131);g.lineTo(x-7,245);g.stroke()
    }
    g.beginPath();g.arc(584,190,78,-1,1);g.stroke()
    grain(g,.9,437)
  }
  const map=new T.CanvasTexture(g.canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}

export function walkers(scene) {
  const maps=[print(true),print(false)]
  const card=new T.PlaneGeometry(.397,.1985)
  function shoe(name) {
    const pair=maps.map((map,i)=>{
      const m=new T.Mesh(card,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide}))
      m.name=i?name:name+'Shade'; m.renderOrder=i+3;scene.add(m)
      return m
    })
    return (x,y,sign,side,angle,h,opacity,size=1)=>{
      pair.forEach((m,i)=>{
        m.visible=opacity>.002
        m.material.opacity=opacity*(i?1:.57-h*3)
        const offset=i?0:h*.56+.006
        m.position.set(x+offset,-y-offset,i?.014+h:.008)
        m.rotation.set(0,i?sign*h*3.1:0,angle+(sign===1?Math.PI:0))
        m.scale.set(size,side*size,1)
      })
    }
  }
  const left=shoe('leadingShoe'),right=shoe('trailingShoe')
  const visitors=[[-1,-.96,91,1.27],[1,1.16,102,1.16],[-1,.72,114,1.1],
    [1,-.49,125,1.12],[1,-1.65,141,1.22],[-1,1.65,134,1.2],[-1,-.1,151,.98]]
    .map(([sign,y,at,size],i)=>({sign,y,at,size,feet:[shoe('visitor'+i),shoe('partner'+i)]}))
  return f=>{
    const reprise=f>400, landing=reprise?590:10
    const p=reprise?ramp(landing-17,landing,f):.71+.29*ramp(0,landing,f)
    const exit=ramp(79,98,f)
    const visible=reprise?ramp(564,576,f):1-ramp(98,112,f)
    const shift=reprise?0:exit*.96
    const h=.086*Math.sin(Math.PI*p)
    const bounce=.004*Math.sin(Math.PI*ramp(landing,landing+5,f))
    left(.368-.648*p-shift,.165+.025*Math.sin(Math.PI*p),-1,1,-.073+h,h+bounce,visible)
    const other=reprise?0:ramp(66,83,f)
    right(.285-other*1.13,-.122,-1,-1,.09,.067*Math.sin(other*Math.PI),visible)
    for(const {feet,sign,y,at,size} of visitors){
      for(let i=0;i<2;i++){
        const stride=(f-at)/26+.5*i
        const count=Math.floor(stride), phase=stride-count
        const u=ramp(.52,1,phase)
        const x=sign*(count+u-.5*i)*1.24*size
        const a=ramp(73,89,f)*(1-ramp(142,160,f))*(1-ramp(2.5,4.3,Math.abs(x)))
        feet[i](x,y+(i-.5)*.19,sign,i?1:-1,(i-.5)*.17,.06*Math.sin(u*Math.PI),a*.89,size)
      }
    }
  }
}
