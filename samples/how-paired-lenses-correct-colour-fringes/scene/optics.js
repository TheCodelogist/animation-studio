import * as T from 'three'
import {group,mesh,vec,box,drum,ring,oval,rod,plane,flat,std,texture,radial,lens,red,blue,grey,ivory,ink,PI,smooth,pulse} from './env.js'

const X=-2.42, F=3.23, cobalt='#3578de'
const mix=T.MathUtils.lerp

// Leaders terminate on the projected object. Keep typography in screen
// space even as the camera tracks around the bench.
function legend(p,name,words,color){
  const g=group(p,name)
  const map=texture(1000,160,c=>{
    c.fillStyle=ink;c.font='600 86px Arial, sans-serif'
    c.textBaseline='middle';c.textAlign='center'
    c.fillText(words,500,80,950)
  })
  const paint=(color,props={})=>flat(color,{transparent:true,depthTest:false,depthWrite:false,...props})
  const text=plane(g,paint('white',{map}),0,0,0,500,80)
  const dot=mesh(g,new T.CircleGeometry(6,24),paint(color))
  const leader=plane(g,paint(grey),0,0,0,1,2.2)
  const rule=plane(g,paint(color),0,0,0,68,4)
  g.traverse(o=>o.renderOrder=20)
  return (camera,alpha,point,offset,height)=>{
    g.visible=alpha>.001
    if(!g.visible)return
    const v=vec(...point).project(camera)
    const x=v.x*960,y=v.y*540
    g.quaternion.copy(camera.quaternion)
    g.position.copy(camera.position).add(vec(0,0,-3).applyQuaternion(camera.quaternion))
    g.scale.setScalar(6*Math.tan(camera.fov*PI/360)/1080)
    const a=T.MathUtils.clamp(x+offset,-610,610),b=height-12*(1-alpha)
    alpha*=1-smooth(b-44,b,y)
    text.position.set(a,b+42,0)
    rule.position.set(a,b,0)
    dot.position.set(x,y,0)
    leader.position.set((a+x)/2,(b+y)/2,0)
    leader.rotation.z=Math.atan2(b-y,a-x)
    leader.scale.x=Math.hypot(b-y,a-x)
    for(const obj of [text,dot,leader,rule])obj.material.opacity=alpha
  }
}

function bench(p,s){
  const key=s.room(p,-2.68)
  s.shadow(p,.16,-2.669,0,13,4.6,.42)
  box(p,s.steel,0,-2.58,0,10.97,.19,2.31,.094)
  box(p,s.cream,0,-2.37,0,11.22,.38,2.59,.149)
  for(const z of [-.47,.47])rod(p,s.nickel,[-5.17,-2.08,z],[5.17,-2.08,z],.075)
  box(p,s.black,0,-2.152,0,10.34,.078,.19,.029)
  const scale=texture(2560,100,(c,w,h)=>{
    for(let i=0;i<=100;i++){
      c.fillStyle=i%10===0?ink:grey
      c.fillRect(28+i*25,0,i%5===0?5:3,i%10===0?82:i%5===0?54:29)
    }
  })
  plane(p,flat('white',{map:scale,transparent:true}),0,-2.354,1.298,10.24,.178)
  s.shadow(p,X,-2.176,0,2.26,2.45,.29)
  box(p,s.black,X,-1.959,0,.95,.142,1.42,.053)
  drum(p,s.nickel,X,-1.863,0,.28,.092,.377)
  drum(p,s.steel,X,-1.704,0,.113,.26)
  return key
}

function sensor(p,s){
  const slide=group(p,'sensor',F)
  const pane=s.glass('#cee3ed',.21)
  const plate=box(slide,pane,0,0,0,.066,2.62,1.96,.032)
  plate.renderOrder=1
  for(const k of [-1,1]){
    box(slide,s.nickel,0,k*1.303,0,.085,.04,1.98,.019)
    box(slide,s.steel,0,0,k*.975,.085,2.62,.04,.018)
  }
  box(slide,s.black,0,-1.35,0,.24,.116,2.09,.052)
  drum(slide,s.nickel,0,-1.646,0,.093,.48)
  box(slide,s.steel,0,-1.96,0,.66,.185,1.44,.068)
  s.shadow(slide,0,-2.172,0,1.58,2.32,.31)
  const pointer=group(slide,'focusMarker')
  rod(pointer,s.black,[0,-1.94,.66],[0,-2.175,1.329],.051)
  const mark=mesh(pointer,new T.ConeGeometry(.142,.236,3),s.rouge,0,-2.26,1.356)
  mark.rotation.z=PI
  for(const k of [-1,1]){
    const target=ring(slide,s.nickel,-.044,0,0,.29,.012,1.06)
    target.rotation.set(0,PI/2,k*PI/2-.53)
  }
  return slide
}

function beam(parent,color,r){
  const m=flat(color,{transparent:true,depthWrite:false})
  const core=mesh(parent,new T.CylinderGeometry(r,r,1,12),m)
  const halo=mesh(parent,new T.CylinderGeometry(r*3,r*3,1,12),flat(color,{transparent:true,depthWrite:false}))
  core.renderOrder=6;halo.renderOrder=5
  const up=vec(0,1,0)
  return (a,b,alpha,width=1)=>{
    const d=b.clone().sub(a),length=d.length()
    for(const o of [core,halo]){
      o.position.copy(a).lerp(b,.5)
      o.scale.set(width,length,width)
      o.quaternion.setFromUnitVectors(up,d.normalize())
    }
    core.material.opacity=alpha;halo.material.opacity=alpha*.094
  }
}

function patch(parent,name,hue){
  const g=group(parent,name)
  const map=texture(256,256,c=>{
    radial(c,128,128,128,[[0,'white'],[.12,'#ffffffe4'],[.32,'#ffffff81'],[.69,'#ffffff24'],[1,'#ffffff00']])
  })
  const glow=new T.Sprite(new T.SpriteMaterial({map,color:hue,transparent:true,depthWrite:false}))
  g.add(glow);glow.renderOrder=8
  const bead=oval(g,std(hue,.16,.1,{emissive:hue,emissiveIntensity:.27,transparent:true,depthWrite:false}),0,0,0,.106)
  bead.renderOrder=9
  return (x,y,z,size,opacity)=>{
    g.visible=opacity>.001
    g.position.set(x,y,z)
    glow.scale.setScalar(size)
    bead.scale.setScalar(.106*size)
    glow.material.opacity=opacity*.91
    bead.material.opacity=opacity
  }
}

function arrow(p,color,sign){
  const g=group(p,sign===1?'shiftRight':'shiftLeft')
  const m=flat(color,{transparent:true,depthWrite:false})
  rod(g,m,[-.32,0,0],[.24,0,0],.021)
  const tip=mesh(g,new T.ConeGeometry(.075,.176,20),m,.312)
  tip.rotation.z=-PI/2
  g.rotation.z=sign===1?0:PI
  return a=>{
    g.visible=a>.001
    g.position.set(X+.21-sign*(.58-.14*a),1.81,0)
    m.opacity=a
  }
}

export function optics(p,s){
  const key=bench(p,s)
  const crown=lens(p,s,'convexLens')
  crown.position.x=X
  const extra=lens(p,s,'spreadingLens',1), weak=lens(p,s,'weakerLens',2)
  for(const q of [extra,weak]){
    drum(q,s.nickel,0,-1.71,0,.076,.26)
    drum(q,s.steel,0,-1.854,0,.19,.092,.218)
  }
  const slide=sensor(p,s)
  for(let i=-11;i<=8;i++){
    rod(p,flat('#989898'),[i*.51,-.001,0],[i*.51+.222,-.001,0],.006)
  }
  const blueTag=legend(p,'blueTag','Blue focus',cobalt)
  const redTag=legend(p,'redTag','Red focus',red)
  const spreadTag=legend(p,'spreadTag','Spreading lens',grey)
  const weakTag=legend(p,'weakTag','Weaker lens',grey)
  const meetTag=legend(p,'meetTag','Shared focus',ink)
  const redShift=arrow(p,red,1),blueShift=arrow(p,cobalt,-1)
  const rays=[]
  const white=flat(ivory)
  for(const sign of [-1,1]){
    const y=sign*1.14
    rod(p,s.nickel,[-6.4,y,0],[X,y,0],.026)
    rod(p,white,[-6.4,y,.016],[X,y,.016],.017)
    for(const isBlue of [false,true]){
      const color=isBlue?cobalt:red
      const hit=patch(p,(isBlue?'blue':'red')+(sign>0?'Upper':'Lower'),color)
      rays.push({sign,isBlue,hit,into:beam(p,color,.017),out:beam(p,color,.019),after:beam(p,color,.014)})
    }
  }
  const rSpot=patch(p,'redPatch',red), bSpot=patch(p,'bluePatch',cobalt)
  const aligned=patch(p,'sharedPatch','#ffffff')
  const green=patch(p,'residual','#78bb91')
  const wash=new T.PointLight(blue,0,4.3)
  p.add(wash)
  return (f,camera)=>{
    const turn=smooth(197,223,f),drop=smooth(285,315,f)
    const spread=smooth(313,338,f),remove=smooth(393,411,f)
    const enter=smooth(397,424,f),close=smooth(422,447,f)
    const settle=pulse(422,427,427,435,f)
    const shared=smooth(440,449,f)
    crown.rotation.y=.67*(1-turn)-.053*pulse(219,224,224,233,f)
    extra.visible=f>=282&&f<=414
    extra.position.set(X+.398+1.1*(1-drop)+1.25*remove,5.3*(1-drop)+5.9*remove,-1.8*(1-drop)-1.1*remove)
    extra.rotation.y=1.49*(1-drop)-1.29*remove+.033*pulse(314,318,318,324,f)
    weak.visible=f>=394
    weak.position.set(X+.398+1.43*(1-enter),5.1*(1-enter)-.027*settle,2.8*(1-enter))
    weak.rotation.y=-1.42*(1-enter)+.034*settle
    // The first element leaves the blue crossing nearer the glass.
    // Strong negative power carries both crossings beyond the detector.
    const replace=smooth(410,424,f)
    const farBlue=mix(.57,13,spread)+9*smooth(326,341,f)
    const fb=mix(farBlue,mix(1.82,F,close),replace)
    const fr=mix(mix(2.43,10.5,spread),mix(4.64,F,close),replace)
    const detector=smooth(310,352,f)
    slide.position.x=7.7-4.47*detector-.075*pulse(350,355,355,362,f)
    const redAccent=pulse(470,482,487,498,f)
    const blueAccent=pulse(495,505,511,521,f)
    const flash=pulse(511,525,527,541,f)
    const blueOn=smooth(211,227,f),redOn=smooth(243,259,f)
    const blueStrength=blueOn*(1-.57*redAccent)
    const redStrength=redOn*(1-.57*blueAccent)
    const stage2=smooth(303,315,f)*(1-remove)+replace
    for(const r of rays){
      const {sign,isBlue,into,out,after}=r
      const power=isBlue?blueStrength:redStrength
      const visibility=isBlue?smooth(211,227,f):smooth(243,260,f)
      const crossing=isBlue?smooth(226,241,f):smooth(259,268,f)
      const x=isBlue?fb:fr
      const y=sign*1.14
      const start=vec(X,y,0)
      const bend=.535*stage2
      const exit=vec(X+bend,y*(1-bend/((isBlue?.57:2.43)-X))-(isBlue?sign*.118:0)*replace,0)
      const focus=vec(x,0,0)
      const tail=focus.clone().lerp(exit,-Math.min(.47,1.38/(x-exit.x)))
      const weight=1+.54*(isBlue?blueAccent:redAccent)
      into(start,exit,power,weight)
      out(exit,exit.clone().lerp(focus,visibility),power,weight)
      after(focus,tail,power*crossing*.56*(1-shared),weight)
      const hitY=exit.y*(x-slide.position.x)/(x-exit.x)
      r.hit(slide.position.x,hitY,0,.59,pulse(334,353,430,444,f))
    }
    const contact=pulse(434,447,449,461,f)
    const flare=1+.33*contact
    const size=flare*(1-.27*shared)
    rSpot(fr,0,0,size*(1+.7*redAccent),smooth(257,265,f)*(1-.65*blueAccent))
    bSpot(fb,0,.006,size*(1+.7*blueAccent),smooth(224,231,f)*(1-.65*redAccent))
    green(F,.018,.017,1.18,shared*.36)
    aligned(F,0,.038,.59+flash*.57,shared*(1-.92*(redAccent+blueAccent)))
    wash.position.set(mix(X,F,smooth(424,449,f)),.65,1.24)
    wash.intensity=.21+1.1*pulse(282,313,318,338,f)+.89*pulse(394,417,421,438,f)+1.44*(flash+contact)
    wash.color.set(f<449?blue:ivory)
    key.intensity=.48+.38*drop+.3*flash
    camera.updateMatrixWorld()
    blueTag(camera,pulse(227,238,274,285,f),[fb,.135,0],-117,272)
    redTag(camera,pulse(252,263,276,287,f),[fr,.135,0],141,272)
    spreadTag(camera,pulse(306,317,340,349,f),[extra.position.x+.24,extra.position.y+.86,extra.position.z],390,370)
    weakTag(camera,pulse(405,416,438,449,f),[weak.position.x+.15,weak.position.y+.86,weak.position.z],385,352)
    meetTag(camera,pulse(509,521,537,544,f),[F,.159,0],-115,253)
    const shift=pulse(417,426,443,454,f)
    redShift(shift);blueShift(shift)
  }
}
