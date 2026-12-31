import {cameraPath} from 'kit/camera.js'
import {captionsFromWords} from 'kit/captions.js'
import {WORDS} from './words.js'
import {sky,ease,span} from './light.js'
import {spiral,clusters} from './galaxies.js'
import {network,matter,gas} from './web.js'
import {annotations,labelEvents} from './annotations.js'

// Keep the short subject and verb phrases together on their spoken onsets.
const chunks=captionsFromWords(WORDS).map(c=>c.text)
const two=chunks.indexOf('Two')
if(two>=0 && chunks[two+1]==='clusters') chunks.splice(two,2,'Two clusters')
const but=chunks.indexOf('But our')
if(but>=0 && chunks[but+1]==='eyes miss' && chunks[but+2]==='the link.')
  chunks.splice(but,3,'But our eyes','miss the link.')
const captions=captionsFromWords(WORDS,{tail:1,chunks})
const frames=captions.frames
const last=frames-1
const view=(pos,look,roll=0,fov=44)=>({pos,look,roll,fov})
const opening=view([0,0,6.86],[0,-.19,0])

// A continuous perspective move through a single map. The z changes are
// smallest during the paired reveals so the same four centres stay readable.
const camera=cameraPath(opening)
  .key(5,view([.04,.03,6.78],[.018,-.17,0],.25))
  .key(32,view([.34,.15,11.98],[.08,-.21,0],-1.3))
  .key(59,view([.46,.22,12.34],[.02,-.18,0],-1.8))
  .key(92,view([.02,.34,11.88],[-.27,-.2,0],-2.4))
  .key(124,view([-.46,.26,11.67],[.13,-.16,0],-1.2))
  .key(140,view([-.57,.2,11.8],[.12,-.14,0],-1))
  .key(191,view([-.24,-.21,8.95],[0,-.06,0],1.6))
  .key(226,view([.28,-.42,8.64],[.02,-.01,0],2.3))
  .key(248,view([.49,-.38,8.47],[.01,.05,0],2))
  .key(277,view([1.69,.58,18.8],[.32,.08,0],-5.4,46))
  .key(306,view([1.42,1.13,19.21],[.22,.02,0],-6.3,46))
  .key(351,view([-.88,.92,16.74],[-.1,-.05,0],-2.2,45))
  .key(366,view([-1.48,.31,15.76],[-.27,-.55,0],.5,45))
  .key(400,view([-1.54,-2.38,7.76],[-.46,-3.53,.57],4.2))
  .key(419,view([-.67,-2.95,7.12],[-.12,-3.51,.65],5.1))
  .key(441,view([.53,-3.42,7.27],[.28,-3.41,.45],4.1))
  .key(472,view([1.24,-.55,10.59],[.08,-.17,0],-1.2))
  .key(494,view([.57,-.23,9.87],[.03,-.1,0],-.3))
  .key(530,view([-.64,.19,9.36],[-.09,-.06,0],1.8))
  .key(545,view([-1.21,.24,9.48],[-.3,-.12,0],2.2))
  .key(563,view([-1.49,.64,8.7],[-.34,-.15,.17],3.8))
  .key(577,view([-.13,.68,8.58],[.02,-.1,.19],4.3))
  .key(608,view([1.16,.39,12.12],[.13,-.28,0],-.4))
  .key(630,view([1.48,.07,12.51],[.01,-.29,0],-.8))
  .key(641,view([1.55,-.14,12.36],[.02,-.25,0],-1.5))
  .key(682,view([-.97,-1.47,28.78],[.8,-.22,0],-6.2,47))
  .key(701,view([-.87,-1.27,29.4],[.8,-.23,0],-5.7,47))
  .key(713,view([-.32,-.45,24.43],[0,-.17,0],-2.3,46))
  .key(last-10,view([-.04,-.05,7.04],[-.02,-.2,0],-.3))
  .key(last,opening)

const sound=(at,name,seconds,syncOffset=0)=>({at,name,seconds,syncOffset})
const events=[
  {id:'leaveDisc',subject:'spiral',from:4,to:37,peak:18,
    sound:sound('peak','soft deep space whoosh',1.7,.42)},
  {id:'resolveClusters',subject:'pairs',from:10,to:40,effect:true},
  {id:'eraseGuide',subject:'guide',from:35,to:72,contact:65,
    sound:sound('contact','faint reversed glass shimmer',.9,.52)},
  {id:'leftPair',subject:'cluster2',from:78,to:121,contact:90,effect:true,
    sound:sound('contact','soft low glass ping',1.1)},
  {id:'rightPair',subject:'cluster3',from:99,to:148,contact:112,effect:true,
    sound:sound('contact','soft high glass ping',1.2)},
  {id:'intoGap',subject:'pairs',from:140,to:205,peak:165,
    sound:sound('peak','airy passing wind',1.9,.57)},
  {id:'loseLine',subject:'guide',from:212,to:231,effect:true},
  {id:'mapOpens',subject:'galaxyMap',from:248,to:306,peak:263,effect:true,
    sound:sound('peak','deep resonating swell',2.2,.39)},
  {id:'traceStrands',subject:'strands',from:269,to:325,effect:true},
  {id:'approachStrand',subject:'foregroundStrand',from:361,to:408,peak:384,
    sound:sound('peak','soft rushing air',1.6,.5)},
  {id:'densityAppears',subject:'darkMatter',from:390,to:426,contact:410,effect:true,
    sound:sound('contact','low magnetic hum',1.8,.31)},
  {id:'lightGas',subject:'strandGas',from:422,to:453,effect:true},
  {id:'xrayExposure',subject:'gasBridge',from:463,to:527,contact:506,effect:true,
    sound:sound('contact','rising crystalline resonance',2.5,1.15)},
  {id:'spanGap',subject:'connection',from:548,to:591,contact:578,effect:true,
    sound:sound('contact','soft luminous chime',1.6,.16)},
  {id:'pullWide',subject:'galaxyMap',from:635,to:700,peak:662,effect:true,
    sound:sound('peak','expansive airy swell',2.4,.7)},
  {id:'returnToDisc',subject:'spiral',from:703,to:last,contact:721,effect:true,
    sound:sound('contact','gentle glass harmonic',.68,.16)},
  ...labelEvents
]

export const plan={
  world:'painted',fps:30,frames,camera,captions,direction:{events},
  async build({scene,renderer,overlay,W,H}){
    const height=renderer.domElement.height
    const field=sky(scene,height)
    const disc=spiral(scene,height)
    const pairs=clusters(scene,height)
    const map=network(scene,height)
    const dark=matter(scene)
    const plasma=gas(scene,height)
    const draw=annotations(overlay,W,H)
    return [{update(t,f,cam){
      const closing=ease(703,724,f)
      const localTime=f>700?(f-last)/30:t
      const wide=span(f,248,277,364,401)+span(f,636,680,701,719)
      const detail=span(f,362,401,439,470)
      const xray=span(f,452,480,637,683)
      const endFade=1-ease(701,722,f)
      field(t,1-.57*wide-.48*detail-.23*xray,2*Math.PI*f/last)

      // Match the departing nucleus to the lower left cluster. At the
      // return dissolve the disc keeps its angular size as the lens settles.
      const zoom=span(f,5,34,672,699)
      const scale=f>700?cam.position.z/6.86*(.74+.26*ease(704,730,f)):1
      disc(localTime,zoom,1-ease(19,36,f)+closing,scale)
      const optical=span(f,11,31,371,403)+span(f,447,466,701,720)
      const left=span(f,78,90,98,124),right=span(f,99,112,122,148)
      pairs(t,optical*(1-.35*wide-.16*xray),left,right)

      // Galaxies appear first, then the strands fill in across the field.
      const survey=span(f,249,274,440,462)
      const finalMap=span(f,631,670,702,720)
      const front=f<500?-.13+1.54*ease(253,326,f):1.6
      map(t,1.42*survey+1.82*finalMap,front,detail)
      dark(t,span(f,389,406,440,459),-.09+1.33*ease(389,426,f))

      const cold=span(f,422,435,442,459)
      const heat=ease(463,484,f)
      const exposure=-.39+1.65*ease(464,519,f)
      const tracing=span(f,548,563,584,615)
      plasma(t,cold,heat*endFade,exposure,tracing,-.08+1.24*ease(548,583,f))
      draw(f,cam)
    }}]
  }
}
