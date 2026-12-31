import { cameraPath } from 'kit/camera.js'
import { captionsFromWords } from 'kit/captions.js'
import { WORDS } from './words.js'
import { workshop } from './env.js'
import { moveRig } from './motion.js'
import { illustrator } from './annotations.js'

const captions = captionsFromWords(WORDS,{tail:1})
const frames = captions.frames
const end = frames-1

// Angles in degrees, width measured in the plane through the subject.
function lens(x,y,width,elevation,azimuth,set,z=0) {
  const rad=Math.PI/180, fov=32
  const d=width*9/32/Math.tan(fov*rad/2), h=d*Math.cos(elevation*rad)
  return {pos:[x+h*Math.sin(azimuth*rad),y+d*Math.sin(elevation*rad),z+h*Math.cos(azimuth*rad)],
    look:[x,y,z],fov,...(set?{set}:{})}
}
const opening=set=>lens(-.49,1.75,7.44,17,-10,set)
const release=set=>lens(-4.63,3.65,5.02,15,-18,set)
const camera=cameraPath(opening('question'))
  .key(23,lens(-.42,1.76,7.28,16,-8))
  .key(54,lens(-.05,1.84,7.94,18,-5))
  .dissolve(8,lens(-.07,1.99,8.66,15,-5,'routes'))
  .key(82,lens(-.19,1.97,8.46,14,-2))
  .key(110,lens(.14,1.92,8.26,16,4))
  .key(130,lens(.2,1.89,8.18,17,6))
  .dissolve(7,release('together'))
  .key(154,lens(-4.49,3.68,4.86,17,-14))
  .key(183,lens(-3.77,3.66,5.02,20,-8))
  .key(205,lens(-2.56,3.35,4.68,16,-4))
  .key(219,lens(-1.62,3.04,5.02,13,-1))
  .key(232,lens(-.94,2.54,6.74,12,3))
  .key(243,lens(-.26,2.12,8.31,14,7))
  .key(255,lens(.44,2.08,8.54,18,10))
  .key(267,lens(.52,2.06,8.58,20,12))
  .dissolve(6,release('separate'))
  .key(290,lens(-4.49,3.68,4.86,17,-14))
  .key(310,lens(-4.19,3.59,5.49,21,-9))
  .key(330,lens(-3.71,3.49,6.15,26,-4))
  .dissolve(6,lens(-3.22,3,6.65,87,0,'compare',.34))
  .key(355,lens(-2.16,3,6.06,88,0,null,.34))
  .key(379,lens(-.25,3.1,5.46,86,0,null,.34))
  .key(390,lens(-.18,3.12,5.38,85,0,null,.34))
  .dissolve(7,lens(-2.63,3,6.59,39,-9,'fit'))
  .key(415,lens(-1.71,2.98,5.86,30,-7))
  .key(425,lens(-.73,2.72,6.37,22,-5))
  .key(438,lens(.26,2.12,8.37,16,-3))
  .key(449,lens(.06,2.05,8.42,17,0))
  .key(461,lens(-.45,2.78,6.12,27,6))
  .key(479,lens(-.41,3.15,4.64,41,15))
  .key(500,lens(-.24,3.11,4.37,46,20))
  .key(519,lens(.19,3.03,4.73,43,18))
  .key(533,lens(.56,2.78,5.05,34,12))
  .key(541,lens(.47,2.31,6.14,26,9))
  .key(552,lens(.04,1.84,7.89,19,6))
  .key(563,lens(.14,1.76,7.75,17,4))
  .dissolve(9,opening('result'))
  .key(587,lens(-.32,1.78,7.69,18,-8))
  .key(611,lens(-.08,1.83,8.06,21,-6))
  .key(633,lens(0,1.81,7.98,23,-3))
  .key(end,lens(.024,1.8,7.87,24,-1))

function action(id,subject,from,to,contact,name,seconds=.7,syncOffset=.04) {
  return {id,subject,from,to,contact,sound:{at:'contact',name,seconds,syncOffset}}
}
const events=[
  {id:'suspended',subject:'blueBead',from:0,to:54},
  action('firstRoute','blueBead',55,112,95,'tiny glass marble in brass bowl'),
  action('secondRoute','clearBead',56,129,114,'low glass clink in brass bowl',.86),
  action('openTogether','frontGate',139,159,153,'brass latch click'),
  {id:'rearOpen',subject:'backGate',from:139,to:158},
  {id:'tandemRoll',subject:'clearBead',from:152,to:219,
    sound:{at:'start',name:'glass marbles rolling on metal',seconds:2.19}},
  action('collision','blueBead',152,223,219,'two glass marbles collide',.58,.025),
  action('wrongCup','blueBead',223,267,251,'marble rattles in brass dish',.78),
  action('singleRelease','frontGate',270,294,284,'brass latch click',.58),
  action('closeBehind','frontGate',305,325,315,'soft gate snap',.51),
  action('secondRelease','backGate',305,329,319,'brass hinge tick',.52),
  {id:'clearFront',subject:'frontGate',from:330,to:349},
  {id:'firstPass',subject:'blueBead',from:283,to:377,contact:373},
  {id:'nextPass',subject:'clearBead',from:318,to:390,contact:379},
  action('smallDeflection','blueBead',390,441,438,'delicate glass tick',.5),
  action('smallLanding','blueBead',438,463,447,'bright marble plink',.65),
  {id:'bridgeGap',subject:'clearBead',from:390,to:499,contact:462},
  {id:'wideningRails',subject:'clearBead',from:499,to:540,
    sound:{at:'start',name:'single glass marble rolling',seconds:1.35}},
  action('largeDeflection','clearBead',540,555,552,'glass taps brass',.5),
  action('largeLanding','clearBead',552,570,559,'low glass clink in brass bowl',.84),
  {id:'cupLight',subject:'followLight',from:591,to:623,effect:true},
  action('sorted','blueBead',563,636,612,'bright resonant brass plink',1.42),
]

export const plan={
  world:'lit', fps:30, camera, frames, captions, direction:{events}, payoff:612,
  look:{
    sun:{az:-38,el:49,tint:'#fff9ed'},
    hemi:{sky:'#D6D8DF',ground:'#C9BEAF'},
    ao:{radius:.31,intensity:.89,tint:'#473629'},
    grade:{shadeAmount:.11,exposure:.98}
  },
  shadow:{size:2048,softness:.085,distance:21,normalBias:.012,bias:-.00012},
  async build(ctx) {
    // All shots reuse the same machine. The camera's set selects its
    // time during each of the two passes of a replay dissolve.
    const rig=workshop(ctx)
    const draw=illustrator(ctx)
    for(const shot of ['question','routes','together','separate','compare','fit','result']) ctx.set(shot)
    return [{
      update(t,frame,view,set) {
        const positions=moveRig(rig,set,frame)
        draw(view,set,frame,positions)
      }
    }]
  }
}
