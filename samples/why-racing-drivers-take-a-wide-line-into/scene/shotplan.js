import * as THREE from 'three'
import {cameraPath} from 'kit/camera.js'
import {captionsFromWords} from 'kit/captions.js'
import {WORDS} from './words.js'
import {action,wide,PI,span,smooth,mix} from './lines.js'
import {circuit,softMap} from './env.js'
import {car} from './cars.js'
import {graphics} from './graphics.js'

const captions=captionsFromWords(WORDS,{tail:1})
const frames=captions.frames
const rad=PI/180

// Width is in metres on the plane through the focus point.
// Tilt the aim independently of the camera orbit to leave room for captions.
function lens(x,y,z,width,az,el,fov=32,tilt=0) {
  const d=width*9/32/Math.tan(fov*rad/2)
  const flat=d*Math.cos(el*rad)
  return {pos:[x+flat*Math.sin(az*rad),y+d*Math.sin(el*rad),z+flat*Math.cos(az*rad)],
    yaw:az,pitch:-el-tilt,fov}
}
function chase(f,shot,w,az,el,lead=0,side=0,tilt=0) {
  const {a}=action(f,shot)
  return lens(a.x+lead*Math.sin(a.h)+side*Math.cos(a.h),.48,
    a.z-lead*Math.cos(a.h)+side*Math.sin(a.h),w,az,el,32,tilt)
}
function duel(f,w,az,el,lead,tilt=0) {
  const {a,o}=action(f,'slide')
  return lens((a.x+o.x)/2+lead*.65,.25,(a.z+o.z)/2-lead*.76,w,az,el,27,tilt)
}
const camera=cameraPath({...chase(0,'chase',8.4,61,31,.34,0,6),set:'chase'})
for(const [f,...a] of [
  [15,9.9,45,33,.55,.5,8.1],[31,14,17,42,1.4,2.65,4.1],[45,17,5,49,2.1,3,2.6],
  [55,18,4,54,3.12,3,3.6],[72,20,12,59,3.83,2.6,4],[89,18,29,53,2.37,1.45,5],
  [109,12.3,40,40,1.02,0,5.2],[122,10.9,35,33,.69,0,5],[132,11.7,30,32,.53,0,5]
])camera.key(f,chase(f,'chase',...a))
camera.dissolve(5,{...duel(132,24,81,78,.6),set:'slide'})
for(const [f,...a] of [
  [151,27,73,79,1.3,1],[170,34,58,80,4.1,2.4],[186,38,52,79,5.5,2.4],
  [200,34,55,75,4.5,2.4],[218,26.6,68,65,1.51,1],[233,24.4,65,54,.84],
  [249,22.8,56,48,.5],[258,22.4,53,48,.35]
])camera.key(f,duel(f,...a))
camera.dissolve(7,{...chase(258,'line',26,78,60,2,0,4.7),set:'line'})
for(const [f,...a] of [
  [274,20,73,48,2,0,5.4],[285,17.5,70,43,1.31,0,5],[296,20,65,51,2.07,0,4.4],
  [309,23,58,57,2.42,0,3.4],[322,19,45,51,1,0,3.2],[335,24,39,56,-1.63,0,3],
  [344,36,38,64,-5.9]
])camera.key(f,chase(f,'line',...a))
camera.key(359,lens(-3,0,-4,57,42,70,24))
  .key(373,lens(-3.5,0,-3.5,70,45,74,24))
  .key(384,lens(-3.54,0,-3.54,71.2,46,75,24))
  .dissolve(7,{...lens(-10.05,.65,2.85,19,108,37,32,1.9),set:'grip'})
  .key(403,lens(-10.54,.63,3.1,16.6,103,40,32,1))
  .key(423,lens(-10.63,.63,3.1,15.6,99,43,32,.7))
  .key(437,lens(-10.52,.63,3.1,15.9,97,45,32,.7))
  .key(455,lens(-11,.4,2,25,76,58,29,3.2))
  .key(483,lens(-8.6,0,-5.1,43,51,70,25,3.8))
  .key(497,lens(-6.9,0,-6.3,49,45,73,25,3.8))
  .key(512,lens(-6.6,0,-6.6,50,43,75,25,3.8))
  .dissolve(7,{...lens(-10.2,.46,2.5,18.6,99,56),set:'run'})
  .key(534,lens(-10.35,.43,2.5,17.4,94,53))
  .key(560,lens(-10.44,.38,2.48,17.1,90,51))
  .key(585,lens(-10.54,.39,2.48,16.8,87,49))
  .key(595,lens(-10.69,.44,2.55,17,85,48,32,1.5))
  .key(603,lens(-11.3,.41,2.65,17.9,82,45,32,5.7))
for(const [f,...a] of [
  [610,20.7,74,44,-2.22,1.9,7.2],[616,21,66,48,-3.25,1.49,5.7],
  [621,21.4,56,51,-3.6,1.5,3.6],[628,21.8,40,48,-4.15,1.3,1.3],
  [632,22.2,33,45,-5,1.3,.7],[636,22.6,25,42,-5.5,1.5,.7],
  [642,18.6,5,39,-3.2,.8,2.4],[649,12,-20,32,.3,0,5.4],
  [658,9.3,-28,30,.38,0,6],[668,8.55,-29,31,.34,0,6],
  [frames-1,8.4,-29,31,.34,0,6]
]) camera.key(f,chase(f,'run',...a))

const events=[
  {id:'roll-in',subject:'redCar',from:0,to:29,sound:{at:'start',name:'formula engine high revs',seconds:2.45}},
  {id:'move-left',subject:'redCar',from:8,to:51,peak:29},
  {id:'turn-right',subject:'redCar',from:51,to:131,peak:116,sound:{at:'peak',name:'racing engine rising pitch',seconds:2,syncOffset:1.48}},
  {id:'apex-key',subject:'apexLight',from:89,to:129,effect:true},
  {id:'inside-entry',subject:'blueCar',from:132,to:218,sound:{at:'start',name:'twin race engines passing',seconds:2.8}},
  {id:'understeer',subject:'blueCar',from:218,to:256,peak:242,sound:{at:'peak',name:'rubber tyre screech',seconds:1.16,syncOffset:.49}},
  {id:'freeze',subject:'redCar',from:247,to:257,contact:254,sound:{at:'contact',name:'shutter snap',seconds:.5}},
  {id:'wide-entry',subject:'redCar',from:258,to:284,contact:284,sound:{at:'contact',name:'soft low click',seconds:.5}},
  {id:'clip-apex',subject:'redCar',from:285,to:339,contact:321,sound:{at:'contact',name:'bright click',seconds:.5}},
  {id:'track-out',subject:'redCar',from:340,to:383,contact:370,sound:{at:'contact',name:'soft low click',seconds:.5}},
  {id:'raise-red',subject:'redCar',from:385,to:411,peak:394,sound:{at:'peak',name:'soft reverse whoosh',seconds:.8,syncOffset:.4}},
  {id:'raise-blue',subject:'blueCar',from:385,to:411},
  {id:'trace-bend',subject:'apexLight',from:439,to:505,effect:true,peak:483,sound:{at:'peak',name:'airy accelerating sweep',seconds:1.4,syncOffset:.86}},
  {id:'set-down',subject:'redCar',from:590,to:604,contact:603,sound:{at:'contact',name:'soft suspension thud',seconds:.53}},
  {id:'pull-away',subject:'redCar',from:603,to:668,peak:631,sound:{at:'peak',name:'formula car accelerates past',seconds:2.97,syncOffset:1.02}},
  {id:'slower-exit',subject:'blueCar',from:603,to:668}
]

export const plan={
  world:'lit',frames,captions,camera,fps:30,payoff:631,direction:{events},
  look:{sun:{az:-38,el:58},hemi:{sky:'#9daac3',ground:'#8e94a2'}},
  async build({scene,overlay,W,H,sets}) {
    // Each dissolve renders two instants of the same circuit.
    for(const id of ['chase','slide','line','grip','run']){
      const g=new THREE.Group()
      g.name=id+'View'
      scene.add(g)
      sets[id]=g
    }
    const soft=softMap(), track=circuit(scene,soft)
    const drive=car(scene,true,soft), opponent=car(scene,false,soft)
    const hud=graphics(overlay.getContext('2d'),W,H)
    const key=new THREE.PointLight(0xfff4eb,10,12,2)
    scene.add(key)
    return [{update(t,f,cam,shot){
      const m=action(f,shot)
      const {r,b,lift,slip,a,o}=m
      track(f,shot,m)
      const steer=wide(r+3.25).h-wide(r).h
      drive(a,r,lift,0,steer,m.spin+steer*.069)
      opponent(m.twin?o:{x:128,z:120,h:0},b,lift,slip,.23*smooth(-3,1,b),slip*.05)
      const follow=shot==='slide'?span(f,132,162,255,269):0
      key.position.set(mix(a.x,o.x,follow)+1.5,5.2+lift,mix(a.z,o.z,follow)-1.8)
      key.intensity=10+9*span(f,388,409,430,465)+6*span(f,589,612,637,663)
      hud(f,shot,m,cam)
    }}]
  }
}
