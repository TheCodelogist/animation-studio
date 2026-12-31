import * as THREE from 'three'
import {cameraPath} from 'kit/camera.js'
import {captionsFromWords} from 'kit/captions.js'
import {WORDS} from './words.js'
import {street} from './env.js'
import {woman} from './people.js'
import {handcart,cartZ} from './cart.js'
import {water} from './water.js'
import {ease,v} from './forms.js'

const captions=captionsFromWords(WORDS,{tail:1})
const frames=captions.frames
const on=i=>Math.round(WORDS[i].start*30)
const view=(pos,look,fov)=>({pos,look,fov})
const opening=view([2.62,6.48,6.13],[-1.64,1.06,2.79],36)
const camera=cameraPath(opening)
  // Drop over the eastern eaves. The eye follows the forward foot as it lifts.
  .key(12,view([1.03,3.92,5.37],[-1.68,1.17,2.67],40))
  .key(25,view([.16,1.93,4.71],[-1.732,1.09,2.655],43))
  .key(43,view([-.485,.98,3.96],[-1.57,.551,2.69],39))
  .key(66,view([-.854,.679,3.674],[-1.476,.308,2.715],38))
  .key(on(10)-3,view([-1.045,.613,3.698],[-1.438,.281,2.708],39))
  // Travel beneath the portico. The piers wipe across the street in perspective.
  .dissolve(8,view([3.94,1.96,8.35],[-1.52,.91,3.21],36))
  .key(105,view([3.95,1.851,7.12],[-1.525,.862,3.115],35))
  .key(141,view([3.95,1.63,6.16],[-1.448,.767,2.946],34))
  .key(165,view([3.95,1.577,4.3],[-1.541,.793,2.77],32))
  .key(on(19)-3,view([3.93,1.49,3.571],[-1.538,.818,2.75],31))
  // Follow the gutter upstream to the drain after she pulls back.
  .dissolve(8,view([-.45,1.003,3.921],[-1.5,.32,2.75],36))
  .key(208,view([-.723,.718,3.63],[-1.481,.29,2.72],38))
  .key(235,view([-.783,.643,3.354],[-1.52,.245,2.628],39))
  .key(259,view([-.797,.511,3.142],[-1.492,.151,2.49],39))
  .key(285,view([-.689,.516,2.984],[-1.458,.129,2.38],38))
  .key(on(32)-3,view([-.539,.579,2.88],[-1.403,.133,2.398],38))
  // Third pier, then the tread tops and the matching curb height.
  .dissolve(7,view([3.95,1.626,2.663],[-1.65,1.06,1.404],33))
  .key(323,view([3.95,1.584,1.751],[-1.6,.925,.839],33))
  .key(337,view([3.76,1.43,.582],[-1.137,.74,.219],32))
  .dissolve(7,view([.73,1.604,4.03],[-.33,.72,.041],38))
  .key(362,view([.382,1.051,3.68],[-.251,.496,.025],37))
  .key(383,view([.017,.742,3.66],[.002,.427,.004],37))
  .key(404,view([-.276,.765,3.911],[.075,.49,-.162],36))
  // Lift the sight line to the approaching handcart.
  .key(429,view([-.65,1.475,3.926],[.121,1.035,-1.161],34))
  .key(452,view([-.491,1.217,3.511],[.055,.84,-.995],35))
  .key(on(50)-3,view([-.116,.921,3.279],[.026,.675,-.603],35))
  .dissolve(4,view([.067,.358,2.788],[0,.428,-.42],32))
  .key(494,view([.002,.351,2.346],[0,.386,-.215],32))
  .key(510,view([-.035,.416,2.163],[0,.39,0],34))
  .key(528,view([-.219,.496,2.96],[.013,.415,.656],36))
  .key(on(58)-2,view([-.547,.563,3.862],[.084,.413,1.142],37))
  // Track out from behind a column and rake across the open ruts.
  .dissolve(5,view([3.41,1.012,.29],[.297,.426,1.92],34))
  .key(559,view([2.99,.946,.32],[.386,.377,2.28],36))
  .key(566,view([1.89,.831,.98],[.38,.274,2.68],38))
  .key(574,view([1.646,.73,2.014],[.375,.198,3.022],40))
  .key(594,view([1.106,.577,2.158],[.249,.052,3.55],41))
  .key(on(66)-2,view([.902,.483,2.222],[.202,.024,3.811],40))
  // Match the sandal in the opening. The ground beneath it has changed.
  .dissolve(7,view([1.497,.914,1.151],[1.019,.439,.075],34))
  .key(633,view([1.364,.671,1.047],[1.079,.434,.065],35))
  .key(645,view([1.263,.642,1.082],[1.097,.397,.06],36))
  .key(663,view([.846,1.096,1.872],[1.34,.521,.018],37))
  .key(682,view([.621,2.029,3.31],[1.745,1.025,.017],39))
  .key(694,view([.822,3.52,4.347],[1.32,.85,.014],38))
  .key(699,view([.974,4.22,4.89],[.98,.782,.011],38))
  .key(704,view([1.16,4.96,5.57],[.64,.699,0],37))
  .dissolve(6,view([2.18,5.91,6.25],[-1.61,1.038,2.722],36))
  .key(716,view([2.47,6.31,6.165],[-1.631,1.049,2.76],36))
  .key(frames-1,opening)

const cues=[
  ['rain-on-tiles','rain',0,174,0,'light rain on tile roofs',4],
  ['test-step','travellerNearFoot',17,49,31,'soft leather sandal scuff',.7],
  ['run-along-curb','runoff',90,178,112,'rain flowing down stone gutter',3],
  ['step-back','travellerNearFoot',211,238,234,'sandal on paving',.65],
  ['drain-opens','drainSplash',260,310,264,'small drain water gurgle',1.8],
  ['turn-to-cross','traveller',294,347,318,'quick steps on pavement',1.2],
  ['first-stone','travellerNearFoot',343,362,360,'light sandal footstep on stone',.55],
  ['middle-stone','travellerFarFoot',360,382,380,'leather step on stone',.5],
  ['last-stone','travellerNearFoot',380,402,400,'sandal taps rock',.6],
  ['approach','cart',417,474,424,'creaky wooden handcart rolling',2.3],
  ['pass-gap','eastWheel',474,546,510,'wooden wheel clacks on cobbles',1.6],
  ['depart','cart',547,610,565,'cart rolling away on stone',1.8],
  ['dry-landing','travellerNearFoot',613,647,640,'soft dry leather footfall',.7],
  ['reach-curb','travellerFarFoot',647,672,669,'footstep on paving slab',.62],
  ['return-eaves','rain',709,frames-1,710,'gentle rain on clay tiles',.6]
]
const events=cues.map(([id,subject,from,to,contact,name,seconds])=>({
  id,subject,from,to,contact,sound:{at:from===contact?'start':'contact',name,seconds,syncOffset:from===0?0:.045}
}))
events.push({id:'light-the-crossing',subject:'crossing',from:328,to:398,effect:true},
  {id:'raking-light',subject:'rutLight',from:555,to:611,effect:true})

const notes=[
  ['Curbs',101,147,[-1.592,.249,4.35],.184,.422],
  ['Rainwater',192,238,[-1.26,.033,2.48],.799,.274],
  ['Wastewater',273,309,[-1.54,.094,2.1],.797,.237],
  ['Sidewalk',364,406,[1.727,.325,.018],.783,.253]
]
for(const [name,from,to] of notes)events.push({id:'label-'+name,subject:name,from,to,chars:name.length})

function labels(canvas,W,H){
  const ctx=canvas.getContext('2d')
  const project=(p,c)=>{
    const a=v(...p).project(c)
    return [(1+a.x)*W*.5,(1-a.y)*H*.5]
  }
  return (f,camera)=>{
    for(const [name,from,to,point,lx,ly] of notes){
      if(f<from||f>to)continue
      const [x,y]=project(point,camera)
      const t=ease(from,from+7,f),end=1-ease(to-6,to,f)
      const X=lx*W,Y=ly*H+14*(1-t),left=lx<.5
      ctx.save()
      ctx.font='600 48px "Helvetica Neue", Arial, sans-serif'
      ctx.lineJoin=ctx.lineCap='round'
      ctx.textAlign='center';ctx.textBaseline='bottom'
      const w=ctx.measureText(name).width/2+8
      const corner=X+(left?1:-1)*w
      ctx.shadowColor='rgba(27,15,10,.7)';ctx.shadowBlur=7
      for(const ink of [true,false]){
        ctx.globalAlpha=end*t
        ctx.fillStyle=ctx.strokeStyle=ink?'#342924':'#ffe2a3'
        ctx.lineWidth=ink?6:2.4
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(corner-x)*t,y+(Y-y)*t)
        if(t>.99)ctx.lineTo(X*2-corner,Y)
        ctx.stroke()
        ctx.beginPath();ctx.moveTo(x,y-7);ctx.lineTo(x+7,y);ctx.lineTo(x,y+7);ctx.lineTo(x-7,y);ctx.closePath();ctx.fill();ctx.stroke()
        ctx.globalAlpha=end*ease(from+2,from+9,f)
        if(ink){ctx.lineWidth=7;ctx.strokeText(name,X,Y-9)}
        else {ctx.fillStyle='#fff4de';ctx.fillText(name,X,Y-9)}
      }
      ctx.restore()
    }
    if(f>=366&&f<406){
      ctx.save()
      ctx.globalAlpha=.94*ease(366,373,f)*(1-ease(399,406,f))
      ctx.setLineDash([13,10]);ctx.lineCap='round'
      const a=project([-1.73,.33,.18],camera),b=project([1.73,.33,.18],camera)
      const k=ease(366,381,f)
      for(const dark of [true,false]){
        ctx.strokeStyle=dark?'#5a3625':'#ffdb8c';ctx.lineWidth=dark?5:2
        ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k);ctx.stroke()
      }
      ctx.restore()
    }
  }
}
function lighting(scene,lit){
  const bounce=new THREE.PointLight(0xffdfad,1,4.3,2)
  const rake=new THREE.PointLight(0xffcb84,0,4,2)
  rake.name='rutLight';scene.add(bounce,rake)
  // Catch the inner bevels with a narrow travelling reflection, below road level.
  const gleam=new THREE.MeshBasicMaterial({color:0xffdea1,transparent:true,depthWrite:false})
  const glints=[-1,1].map(s=>{
    const edge=new THREE.Mesh(new THREE.PlaneGeometry(.012,1),gleam)
    edge.rotation.x=-Math.PI/2
    edge.position.set(.414*s,-.012,0)
    scene.add(edge)
    return edge
  })
  return f=>{
    const clear=ease(290,399,f)*(1-ease(681,707,f))
    const cross=ease(307,373,f),cart=ease(405,475,f)*(1-ease(537,580,f))
    const dry=ease(596,623,f)
    lit.setLook({sun:{az:14,el:57-6*clear,intensity:.79+clear*.21},
      grade:{exposure:1.01+.055*clear}})
    bounce.position.set(-.97+1.51*cross+.97*dry,1.69+.42*cart,3.275-2.27*cross+cart*cartZ(f))
    bounce.intensity=1.03+.69*cross+.4*cart
    const reveal=ease(551,579,f)*(1-ease(602,619,f))
    rake.position.set(.71,.34,2.06+2.15*ease(550,609,f))
    rake.intensity=.84*reveal
    gleam.opacity=.7*ease(571,581,f)*(1-ease(599,611,f))
    const start=2.43+ease(595,611,f)*2.33
    const end=Math.min(cartZ(f),2.44+ease(571,597,f)*2.76)
    for(const edge of glints){
      edge.visible=gleam.opacity>0&&end>start
      edge.position.z=(start+end)/2
      edge.scale.y=Math.max(.01,end-start)
    }
  }
}

export const plan={
  world:'lit',fps:30,frames,camera,captions,direction:{events},payoff:669,
  shadow:{size:3072,softness:.085,distance:26,normalBias:.014},
  look:{
    sun:{az:14,el:57,tint:'#fff0dc'},
    hemi:{sky:'#a0abba',ground:'#ac917f'},
    sky:{zenith:'#8199a4',mid:'#b7c4c4',horizon:'#ece1c8',cloud:'#fbf1de',cloudShade:'#c5cccb',clouds:.72,hills:0},
    ao:{radius:.345,intensity:1.18,tint:'#3e2a25'},
    grade:{shadeAmount:.14,shadeTint:'#606a74',lift:'#0a0603'}
  },
  async build({scene,overlay,W,H,lit}){
    const stones=street(scene)
    const walk=woman(scene),roll=handcart(scene),flow=water(scene)
    const illuminate=lighting(scene,lit),annotate=labels(overlay,W,H)
    return [{update(t,frame,camera){
      const f=frame>=707?frame-(frames-1):frame
      stones.visible=f>=310
      walk(f);roll(f);flow(f);illuminate(f);annotate(f,camera)
    }}]
  }
}
