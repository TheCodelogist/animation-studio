import {CAPTION,captionsFromWords} from 'kit/captions.js'
import {cameraPath} from 'kit/camera.js'
import {WORDS} from './words.js'
import {studio,smooth,span,TAU} from './studio.js'
import {speaker} from './speaker.js'
import {listener} from './listener.js'
import {pressure,vectors,cycle} from './flow.js'
import {annotations,labels} from './annotations.js'

const captions=captionsFromWords(WORDS,{tail:1})
const frames=captions.frames
const last=frames-1

// Keep the line of action pointing right throughout. Height is measured
// at the point of interest, so the bore stays centred through the dolly.
function view(x,y,height,yaw,tilt,distance) {
  const a=yaw*Math.PI/180,b=tilt*Math.PI/180
  const r=distance*Math.cos(b)
  return {look:[x,y,0],pos:[x+r*Math.sin(a),y+distance*Math.sin(b),r*Math.cos(a)],
    fov:360/Math.PI*Math.atan(height/(2*distance))}
}
const home=view(2.72,-.19,6.94,35,8,16.8)
const camera=cameraPath(home)
  .key(49,view(2.75,-.16,6.86,31,9,16.3))
  .key(89,view(1.25,-.155,5.98,27,8,15.4))
  .key(112,view(.58,-.118,5.88,23,7,15.3))
  .key(144,view(.94,-.143,6.12,18,8,16.7))
  .key(172,view(.901,-.148,6.03,15,7,16.41))
  .key(206,view(.076,-.055,5.57,14,5,14.24))
  .key(225,view(-.07,-.126,4.98,13,4,13.58))
  .key(242,view(-.24,-.081,4.14,10,4,12.18))
  .key(308,view(-.248,-.047,4.03,7,3,11.91))
  .key(339,view(-.088,-.06,3.936,8,3,11.61))
  .key(373,view(.39,-.085,4.25,11,4,12.28))
  .key(405,view(.52,-.137,5.67,17,6,14.02))
  .key(430,view(.482,-.131,5.56,16,6,13.88))
  .key(457,view(-.113,-.09,4.29,10,4,12.17))
  .key(497,view(-.157,-.046,4.073,7,3,11.8))
  .key(523,view(-.19,-.056,4.216,8,4,12.02))
  .key(549,view(-.298,-.1,4.69,13,5,12.93))
  .key(576,view(.53,-.154,5.83,19,7,14.88))
  .key(609,view(2.78,-.158,6.87,29,8,16.51))
  .key(643,view(2.73,-.175,6.91,32,9,16.63))
  .key(682,view(2.85,-.12,6.68,23,7,15.95))
  .key(702,view(2.82,-.125,6.73,24,7,16.13))
  .key(last,home)

const sound=(at,name,seconds,syncOffset=0)=>({at,name,seconds,syncOffset})
const events=[
  {id:'first-note',subject:'diaphragm',from:0,to:52,peak:20,
    sound:sound('peak','warm bass note',1.15,.05)},
  {id:'finger-tap',subject:'tappingHand',from:22,to:45,contact:34,
    sound:sound('contact','soft finger tap on wood',.53,.045)},
  {id:'move-air',subject:'diaphragm',from:56,to:109,peak:89,
    sound:sound('peak','soft air puff',.73,.14)},
  {id:'open-basket',subject:'frame',from:108,to:149,peak:126,
    sound:sound('peak','smooth metal slide',1.09,.39)},
  {id:'fixed-ring',subject:'magnet',from:125,to:177,effect:true},
  {id:'return-to-gap',subject:'frame',from:176,to:210,contact:202,
    sound:sound('contact','muted mechanism click',.68,.07)},
  {id:'flux',subject:'field',from:196,to:226,effect:true},
  {id:'current-on',subject:'winding',from:257,to:308,effect:true,
    sound:sound('start','ascending electric shimmer',1.48)},
  {id:'outward-stroke',subject:'diaphragm',from:333,to:380,peak:357,
    sound:sound('peak','short soft bass swell',.95,.31)},
  {id:'remember-position',subject:'restPosition',from:389,to:446,effect:true},
  {id:'reverse-current',subject:'current',from:463,to:504,effect:true,
    sound:sound('start','descending electric shimmer',1.15)},
  {id:'inward-stroke',subject:'diaphragm',from:518,to:562,peak:541,
    sound:sound('peak','short low suction swoosh',.91,.26)},
  {id:'pressure-waves',subject:'diaphragm',from:568,to:658,peak:616,
    sound:sound('peak','resonant bass guitar pluck',1.36,.04)},
  {id:'last-tap',subject:'tappingHand',from:618,to:641,contact:630,
    sound:sound('contact','soft finger tap on wood',.58,.04)},
  {id:'copper-reveal',subject:'winding',from:649,to:720,effect:true,peak:679,
    sound:sound('peak','gentle bright bell',1.36,.062)},
  ...labels.map(l=>({id:'label-'+l.id,subject:'caption-'+l.id,chars:l.text.length,
    from:l.start,to:Math.min(last,l.end)}))
]

// All mechanical positions are sampled directly, including spring overshoot.
function motion(f) {
  const phase=(f+3-(f<300?0:last))/cycle
  const amplitude=.189*(1-smooth(98,108,f))+.056*span(f,68,84,95,104)
    +.222*span(f,574,591,643,660)+.189*smooth(717,last,f)
  const open=2.105*span(f,112,140,177,203)-.068*span(f,106,112,112,120)
    +.063*span(f,133,140,140,150)-.037*span(f,196,203,203,211)
  const x=amplitude*Math.sin(phase*TAU)
    -.035*span(f,332,341,341,351)
    +.339*span(f,342,371,526,555)+.024*span(f,363,371,371,381)
    +.026*span(f,518,525,525,534)
    -.302*span(f,526,555,565,585)-.026*span(f,546,555,555,563)
  const cut=span(f,109,132,577,603)+span(f,646,665,706,last)
  return {x,open,cut,phase}
}

export const plan={
  world:'lit',fps:30,frames,camera,captions,direction:{events},
  shadow:{size:2048,distance:32,softness:.105,normalBias:.007,bias:-.00012},
  look:{
    sun:{az:34,el:49,tint:'#FFF9F2',intensity:1.08},
    hemi:{sky:'#B9BBBF',ground:'#969598'},
    sky:{zenith:'#F2F2F2',mid:'#F2F2F2',horizon:'#F2F2F2',clouds:0,hills:0,towers:0},
    grade:{shadeAmount:0},haze:{density:0},
    ao:{radius:.233,intensity:1.13,tint:'#29292C'}
  },
  async build({scene,overlay,W,H}) {
    // Keep the default caption line below the winding and both force arrows.
    if(CAPTION.baseline===Math.round(H*.62)) CAPTION.baseline=Math.round(H*.875)
    const {foot,hand,light}=studio(scene)
    const rig=speaker(scene)
    const listen=listener(scene,hand)
    const air=pressure(scene)
    const arrows=vectors(scene,rig.moving)
    const annotate=annotations(overlay,W,H,rig.moving)
    return [{update(t,f,cam) {
      const {x,open,cut,phase}=motion(f)
      rig.update(f,x,open,cut)
      foot.position.x=1.96+open
      listen(f)
      air(f,phase)
      arrows(f)
      const scan=smooth(259,300,f)-smooth(465,493,f)+smooth(651,679,f)
      light.position.set(open+x-1+1.49*scan,.42,1.61)
      light.intensity=.82*span(f,254,268,373,393)+.86*span(f,455,472,543,571)
        +1.38*span(f,648,666,701,last)
      annotate(f,cam)
    }}]
  }
}
