import { cameraPath } from 'kit/camera.js'
import { captionsFromWords } from 'kit/captions.js'
import { WORDS } from './words.js'
import { studio } from './env.js'
import { photograph } from './photo.js'
import { optics } from './optics.js'

const captions=captionsFromWords(WORDS,{tail:1,chunks:[
  'This camera','gives a','white star','a red ring.',
  'The ring','blurs her photo.',
  'She adjusts','the focus.',
  'But the ring','turns blue.',
  'The lens','focuses','blue light','closer than','red light.',
  'So she','adds a lens','that spreads','light.',
  'But the light','still needs','to meet.',
  'The weaker','lens closes','the gap.',
  'Now one','shade of','red and','one of blue','share a','focus.',
  'Her star','looks sharper','through this','achromatic','doublet.'
]})
const frames=captions.frames
const view=(pos,look,fov=30)=>({pos,look,fov})
const open=view([-5.04,2.76,10.18],[-.36,-.27,0],30.5)
const camera=cameraPath({...open,set:'photograph'})
  .key(45,view([-4.38,2.34,9.34],[-.41,-.22,.28]))
  .key(69,view([-3.81,1.97,8.51],[-.45,-.22,.57]))
  .key(98,view([-2.49,1.07,6.61],[-.5,-.27,.89],29))
  .key(110,view([-2.76,1.28,6.93],[-.51,-.26,.81]))
  .key(124,view([-6.3,2.76,7.65],[-1.12,-.34,-.12],31.5))
  .key(140,view([-8.11,3.41,6.59],[-.36,-.22,-.51],29))
  .key(155,view([-8.48,3.18,6.38],[-.4,-.12,-.58],29))
  .key(177,view([-5.61,2.43,7.47],[-.37,-.18,.43],28))
  .key(195,view([-3.99,1.64,7.34],[-.48,-.31,.74],27))
  .dissolve(9,{set:'bench',...view([-5.88,2.05,10.03],[-.48,-.62,0],29)})
  .key(221,view([-4.19,1.54,9.79],[.025,-.635,0]))
  .key(244,view([-2.58,1.32,9.87],[.15,-.62,0]))
  .key(275,view([-.87,1.16,9.66],[.23,-.56,0]))
  .key(309,view([1.53,1.52,9.91],[.10,-.72,0],31))
  .key(338,view([3.74,2.1,10.35],[.28,-.675,0],30))
  .key(380,view([5.65,2.14,9.47],[1.25,-.68,0],30))
  .key(392,view([5.07,1.97,9.21],[1.03,-.70,0],30.5))
  .key(416,view([.53,1.12,10.48],[.46,-.62,0],31))
  .key(445,view([-1.44,1.33,10.54],[.44,-.52,0],30))
  .key(477,view([.13,1.67,10.55],[.51,-.52,0],30))
  .key(505,view([1,2,10.78],[.62,-.52,0],30))
  .key(538,view([1.48,1.64,10.26],[.8,-.51,0],29))
  .dissolve(10,{set:'photograph',...view([-3.79,1.58,7.41],[-.5,-.18,.8],27)})
  .key(565,view([-3.1,1.26,6.76],[-.51,-.10,.83],27))
  .key(585,view([-3.74,1.64,7.78],[-.47,-.15,.63],29))
  .key(619,view([-4.84,2.6,9.92],[-.39,-.26,.09],30.5))
  .key(frames-1,open)

const accent=(name,seconds,syncOffset=0)=>({at:'contact',name,seconds,syncOffset})
const events=[
  {id:'star-glimmer',subject:'starImage',from:28,to:56,peak:41,effect:true},
  {id:'red-bloom',subject:'starImage',from:73,to:96,effect:true},
  {id:'turn-dial',subject:'focusDial',from:111,to:150,peak:134,sound:{at:'peak',name:'soft camera dial ratchet',seconds:1.2,syncOffset:.47}},
  {id:'extend-glass',subject:'focusBarrel',from:119,to:189},
  {id:'last-detent',subject:'focusDial',from:163,to:196,contact:188,sound:accent('small mechanical click',.55,.06)},
  {id:'blue-bloom',subject:'starImage',from:165,to:192,effect:true},
  {id:'turn-crown',subject:'convexLens',from:197,to:233,contact:223,sound:accent('soft glass tick',.65,.055)},
  {id:'near-crossing',subject:'bluePatch',from:215,to:241,effect:true},
  {id:'far-crossing',subject:'redPatch',from:248,to:268,effect:true},
  {id:'lower-spreader',subject:'spreadingLens',from:285,to:324,contact:315,sound:accent('lens mount click',.85,.1)},
  {id:'slide-detector',subject:'sensor',from:310,to:362,contact:352,sound:accent('sliding rail stop',1.15,.75)},
  {id:'lift-spreader',subject:'spreadingLens',from:393,to:411,peak:402,sound:{at:'peak',name:'quick airy swish',seconds:.68,syncOffset:.24}},
  {id:'seat-weak-lens',subject:'weakerLens',from:397,to:435,contact:424,sound:accent('precision metal snap',.75,.09)},
  {id:'converge-red',subject:'redPatch',from:422,to:447,contact:447},
  {id:'converge-blue',subject:'bluePatch',from:422,to:447,contact:447,sound:accent('delicate glass chime',1.35,.06)},
  {id:'select-red',subject:'redPatch',from:470,to:498,peak:482,effect:true},
  {id:'select-blue',subject:'bluePatch',from:495,to:521,peak:505,effect:true},
  {id:'coincidence',subject:'sharedPatch',from:511,to:541,peak:525,effect:true},
  {id:'sharp-star',subject:'starImage',from:542,to:585,contact:566,effect:true,sound:accent('gentle camera shutter',.88,.075)},
  ...[
    ['blueTag',227,285,10],['redTag',252,287,9],['spreadTag',306,349,14],
    ['weakTag',405,449,11],['meetTag',509,544,12]
  ].map(([subject,from,to,chars])=>({id:'show-'+subject,subject,from,to,chars}))
]

export const plan={
  world:'lit',fps:30,captions,frames,camera,direction:{events},
  look:{sun:{az:-39,el:49},hemi:{sky:'#c6c7ca',ground:'#c6bfb7'}},
  shadow:{size:2048,softness:.145,distance:34,normalBias:.013},
  async build({set,renderer}){
    const s=studio(renderer)
    const photo=photograph(set('photograph'),s)
    const side=optics(set('bench'),s)
    return [{update(t,frame,camera,place){
      if(place==='bench')side(frame,camera)
      else photo(frame)
    }}]
  }
}
