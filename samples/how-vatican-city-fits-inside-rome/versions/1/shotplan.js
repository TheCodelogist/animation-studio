import { cameraPath, pchip } from 'kit/camera.js'
import { captionsFromWords } from 'kit/captions.js'
import { WORDS } from './words.js'
import { city, ramp } from './env.js'
import { walkers } from './walk.js'
import { register } from './ink.js'

const captions=captionsFromWords(WORDS,{tail:1})
const frames=captions.frames
const last=frames-1

// Frame, field width at the pin, clockwise bank. The map stays in one set.
// Interpolate the field in stops so each scale gets time on screen.
const views=[
  [0,1.32,-5],[10,1.23,-4.6],[40,1.34,-3.2],
  [51,1.31,-3],[69,2.65,-1],[87,4.7,1],[108,5.95,1.8],
  [138,7.45,1.3],[148,11,1],[169,310,-1.2],[187,1390,-2.2],
  [201,1530,-2],[229,1470,-.8],[255,1430,.3],[284,1445,1.4],
  [318,1500,.8],[343,1480,0],[352,1320,-.6],
  [373,544,-2.6],[390,357,-3],[407,338,-2.7],[415,310,-2],
  [429,27,0],[443,2.45,2],[453,1.88,2.4],[470,1.77,2],
  [478,2.4,1.5],[491,123,-.5],[503,1440,-2.2],[519,2090,-2.4],
  [542,2150,-1.4],[555,2050,-.7],[564,361,-1.3],[575,5.2,-3.9],
  [582,1.46,-5],[590,1.23,-4.6],[606,1.30,-3.9],[630,1.34,-3.2],
  [last,1.34,-3.2]
]
const times=views.map(v=>v[0])
const stops=pchip(times,views.map(v=>Math.log(v[1])))
const bank=pchip(times,views.map(v=>v[2]))
const fov=36, slope=8*Math.PI/180
const field=2*Math.tan(fov*Math.PI/360)*1920/1080
function view(f) {
  const d=Math.exp(stops(f))/field
  return {pos:[0,-d*Math.sin(slope),d*Math.cos(slope)],look:[0,0,0],fov,roll:bank(f)}
}
const camera=cameraPath(view(0))
for(let f=2;f<last;f+=2)camera.key(f,view(f))
camera.key(last,view(last))

const sound=(at,name,seconds,syncOffset=0)=>({at,name,seconds,syncOffset})
const events=[
  {id:'first-step',subject:'leadingShoe',from:0,to:16,contact:10,
    sound:sound('contact','shoe on stone',.7,.06)},
  {id:'find-strip',subject:'stone',from:52,to:80,effect:true,peak:68,
    sound:sound('peak','soft bell tick',.65,.03)},
  {id:'open-crossing',subject:'visitor0',from:76,to:126,contact:91,
    sound:sound('contact','walking footsteps on cobbles',2,.11)},
  {id:'lift-to-walls',subject:'walls',from:144,to:200,peak:163,
    sound:sound('peak','rising air rush',1.3,.46)},
  {id:'follow-walls',subject:'wallTrace',from:179,to:242,contact:242,
    sound:sound('start','pencil tracing on paper',2.1)},
  {id:'find-gap',subject:'lens',from:235,to:258,peak:247,
    sound:sound('peak','soft glass pop',.65,.07)},
  {id:'register-sheet',subject:'treaty',from:285,to:312,effect:true,
    sound:sound('start','vellum paper rustle',1.1)},
  {id:'complete-border',subject:'borderInk',from:300,to:341,contact:341,
    sound:sound('start','fountain pen on paper',1.4)},
  {id:'treaty-caption',subject:'mapLabel',from:285,to:364,chars:17},
  {id:'square-approach',subject:'colonnades',from:345,to:408,peak:368,
    sound:sound('peak','gentle air sweep',1.3,.46)},
  {id:'lift-sheet',subject:'treaty',from:415,to:442,effect:true,peak:430,
    sound:sound('peak','thin paper lifting',1.1,.4)},
  {id:'stone-reveal',subject:'stone',from:437,to:482,effect:true},
  {id:'rome-reveal',subject:'rome',from:475,to:519,peak:492,
    sound:sound('peak','deep airy whoosh',1.45,.52)},
  {id:'rome-label',subject:'romeLabel',from:489,to:566,chars:4},
  {id:'return-to-crossing',subject:'stone',from:555,to:586,peak:569,
    sound:sound('peak','short descending whoosh',1,.38)},
  {id:'return-step',subject:'leadingShoe',from:573,to:597,contact:590,
    sound:sound('contact','shoe on stone',.7,.06)},
  {id:'name-reveal',subject:'countryLabel',from:606,to:last,chars:12,peak:618,
    sound:sound('peak','clear warm chime',1.4,.09)}
]

export const plan={
  world:'painted',fps:30,frames,camera,captions,direction:{events},payoff:618,
  async build({scene,overlay,W,H}){
    const {atlas,light}=city(scene)
    const walk=walkers(scene)
    const draw=register(overlay,W,H,atlas)
    return [{
      update(t,f,cam){
        const distance=cam.position.length(),width=distance*field
        // Retain precision from millimetres at street level to the city view.
        cam.near=distance*.08;cam.far=distance*3
        cam.updateProjectionMatrix()
        const pulse=(a,b,c)=>ramp(a,b,f)*(1-ramp(b,c,f))
        const glow=pulse(0,11,33)+pulse(53,68,82)+pulse(180,220,261)+
          pulse(308,341,388)+pulse(435,454,483)+pulse(496,521,555)+pulse(582,608,637)
        light(Math.min(630,f),width,glow)
        walk(f)
        draw(f,cam,width,glow)
      }
    }]
  }
}
