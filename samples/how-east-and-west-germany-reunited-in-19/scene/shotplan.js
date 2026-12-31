import * as THREE from 'three'
import {cameraPath} from 'kit/camera.js'
import {captionsFromWords} from 'kit/captions.js'
import {WORDS} from './words.js'
import {makeMap,print,rect,type,C,ramp} from './paper.js'
import {family} from './family.js'
import {election,agreement} from './civics.js'

const captions=captionsFromWords(WORDS,{tail:1})
const frames=captions.frames
const frameAt=(word,n=0)=>Math.round(30*WORDS.filter(w=>w.word===word)[n].start)
const F={
  grandma:frameAt('Grandma'),past:frameAt('In'),marchers:frameAt('East'),
  freedom:frameAt('freedom'),travel:frameAt('travel.'),open:frameAt('opens'),
  still:frameAt('But'),separate:frameAt('separate'),election:frameAt('East',3),
  elect:frameAt('elect'),parliament:frameAt('parliament'),march:frameAt('March'),
  voteStart:frameAt('That'),votes:frameAt('votes'),join:frameAt('join'),
  agreement:frameAt('The'),sign:frameAt('sign'),both:frameAt('Both'),
  approve:frameAt('approve'),date:frameAt('On'),reunion:frameAt('reunification'),
  ends:frameAt('ends'),border:frameAt('border'),between:frameAt('between'),homes:frameAt('homes.')
}

// One projected atlas, photographed from just south of vertical. Width is
// measured on the sheet and all map and prop coordinates have south positive.
const fov=33,angle=5*Math.PI/180
function view(x,y,width,set){
  const h=width*9/32/Math.tan(fov*Math.PI/360)
  return {pos:[x,-y-h*Math.sin(angle),h*Math.cos(angle)],look:[x,-y,0],fov,...(set?{set}:{})}
}
const camera=cameraPath(view(25,-59,924,'road'))
  .key(F.grandma,view(10,-61,894))
  .key(73,view(-3,-60,852))
  .key(F.past,view(14,-65,881))
  .key(127,view(101,-61,626))
  .key(F.freedom,view(116,-61,618))
  .key(F.travel+9,view(119,-62,610))
  .key(F.open-3,view(71,-46,391))
  .key(241,view(55,-45,378))
  .key(F.still,view(32,-57,483))
  .key(281,view(28,-66,817))
  .key(F.separate,view(31,-74,951))
  .key(F.election-3,view(37,-79,1004))
  .dissolve(10,view(154,-87,570,'assembly'))
  .key(F.elect,view(140,-82,512))
  .key(F.parliament+8,view(184,-94,549))
  .key(F.march+19,view(194,-98,555))
  .key(F.votes,view(207,-100,554))
  .key(F.join,view(181,-95,539))
  .key(F.agreement-4,view(175,-96,553))
  .dissolve(10,view(41,-91,692,'document'))
  .key(F.sign,view(39,-93,664))
  .key(F.both-6,view(42,-94,658))
  .key(F.approve,view(43,-91,684))
  .key(F.date-4,view(39,-89,710))
  .dissolve(11,view(46,-67,740,'road'))
  .key(702,view(40,-85,988))
  .key(F.reunion,view(37,-94,1108))
  .key(F.ends,view(32,-91,1095))
  .key(F.border,view(30,-84,1042))
  .key(F.homes,view(23,-60,929))
  .key(frames-1,view(19,-59,918))

// Flush top tabs follow the lens, leaving the ink and models on the sheet.
function dates(scene){
  const dates=[
    ['1989',2.95,6.65,211],
    ['9 November 1989',6.66,11.23,526],
    ['March 1990',13.84,15.33,378],
    ['23 August 1990',15.34,18.59,498],
    ['31 August 1990',18.60,20.25,498],
    ['20 September 1990',20.26,22.12,597],
    ['3 October 1990',22.13,26.28,490]
  ].map(([label,a,b,w],i)=>{
    const plaque=print(scene,0,0,1,w+12,130,c=>{
      rect(c,-w/2,-64,w,121,'rgba(32,30,40,.88)',C.ink,4)
      rect(c,-w/2+3,51,w-6,4,C.gold)
      type(c,label,0,5,56,C.white,'normal')
    },1,1.7,'date'+i)
    plaque.material.depthTest=false;plaque.renderOrder=90
    return {plaque,a,b}
  })
  return (t,cam)=>{
    for(const {plaque,a,b} of dates){
      const f=ramp(t,a,a+.19)-ramp(t,b-.18,b)
      plaque.visible=f>0
      if(!plaque.visible) continue
      const s=2*100*Math.tan(cam.fov*Math.PI/360)/1080
      plaque.scale.setScalar(s)
      plaque.quaternion.copy(cam.quaternion)
      plaque.position.set(0,(612-115*f)*s,-100).applyQuaternion(cam.quaternion).add(cam.position)
    }
  }
}

function cue(id,subject,from,contact,to,name,seconds,syncOffset=0){
  return {id,subject,from,contact,to,sound:{at:'contact',name,seconds,syncOffset}}
}
const events=[
  {id:'visit',subject:'familyCar',from:1,to:42,peak:21,sound:{at:'peak',name:'small car rolling',seconds:1.4,syncOffset:.42}},
  {id:'runToGrandma',subject:'child',from:38,to:62,contact:62},
  {id:'welcome',subject:'wave',from:F.grandma-13,to:77},
  {id:'divide',subject:'frontier',from:84,to:110,effect:true},
  cue('gather','marchers',F.marchers,124,144,'soft crowd footsteps',1.6,.38),
  cue('raiseSign','travelSign',145,F.freedom,167,'paper flap',.65,.13),
  cue('openCrossing','gateArm',216,240,246,'wooden barrier clack',.82,.15),
  {id:'crossingTrip',subject:'familyCar',from:231,to:295,peak:263},
  cue('castBallot','ballot0',355,375,376,'paper slot rustle',.66,.24),
  cue('seatDelegates','eastChamber',391,403,416,'wooden taps',.84,.16),
  cue('approveEntry','easternVote',488,494,501,'rubber stamp',.57,.1),
  cue('fitRegions','eastPiece',521,540,544,'paper pieces click',.67,.12),
  {id:'layTreaty',subject:'treaty',from:560,to:584},
  {id:'signatureLeft',subject:'westPen',from:568,to:610,peak:F.sign,sound:{at:'peak',name:'fountain pen writing',seconds:.88}},
  {id:'signatureRight',subject:'eastPen',from:572,to:614},
  cue('firstApproval','westSeal',632,637,641,'stamp thump',.54,.07),
  cue('secondApproval','eastSeal',640,645,650,'stamp thump',.54,.07),
  {id:'eraseFrontier',subject:'frontier',from:719,to:781,effect:true,peak:750,sound:{at:'peak',name:'soft paper sweep',seconds:1.74,syncOffset:.7}},
  cue('oneCountry','Germany',769,781,791,'bright bell',1.55,.08),
  cue('homecoming','familyCar',750,805,810,'small car stop',1.2,.62),
  cue('lastSteps','child',802,824,828,'light running footsteps',.94,.68),
  {id:'reunionWave',subject:'wave',from:779,to:frames-1}
]

export const plan={
  world:'painted',fps:30,frames,camera,captions,payoff:781,
  direction:{events,silences:[{from:766,to:781,recovery:18}]},
  async build({scene,sets}){
    const light=makeMap(scene)
    const road=family(sets.road=new THREE.Group())
    const assembly=election(sets.assembly=new THREE.Group())
    const documentScene=agreement(sets.document=new THREE.Group())
    const tab=dates(scene)
    return [{update(t,frame,cam,set){
      light(t)
      tab(t,cam)
      if(set==='road')road(t)
      if(set==='assembly')assembly(t)
      if(set==='document')documentScene(t)
    }}]
  }
}
