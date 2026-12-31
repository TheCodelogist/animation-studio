import {cameraPath} from 'kit/camera.js';
import {captionsFromWords} from 'kit/captions.js';
import {WORDS} from './words.js';
import {theatre,PI,sin,cos,unit,ease,pulse,mix} from './env.js';
import {finger} from './anatomy.js';
import {vessels,optics} from './micro.js';
import {clippers} from './instrument.js';
import {labels} from './labels.js';

// Keep the anatomical phrases together during the layer reveal. Use shorter
// captions around the blades and the air gap so the contact stays clear.
const phrases=(from,to,maxChars)=>captionsFromWords(WORDS.slice(from,to),{maxChars}).map(c=>c.text);
const captions=captionsFromWords(WORDS,{tail:1,chunks:[
  ...phrases(0,10,9),...phrases(10,34,15),...phrases(34,WORDS.length,9)
]});
const frames=captions.frames;
const word=i=>Math.round(WORDS[i].start*30);
const clip=word(3)+4, blood=word(10), pink=word(15);
const no=word(25), stop=word(30), second=word(36)+4;
const back=word(43), base=word(53), air=word(57), bed=word(65);
const reprise=Math.round(WORDS[WORDS.length-1].end*30);
const last=frames-1;
const closing=reprise+17;

function view(x,y,width,elevation,azimuth,roll=0){
  const a=azimuth*PI/180,b=elevation*PI/180;
  const d=width*9/32/Math.tan(PI/18);
  return {pos:[x+d*sin(a)*cos(b),y+d*sin(b),d*cos(a)*cos(b)],
    look:[x,y,0],fov:20,roll};
}
const opening=view(.58,.42,8.63,33,-17,-4.5);
const pinch=view(.89,.54,7.91,30,-15,-3.6);
const release=view(1.03,.52,7.47,28,-13,-3);
const camera=cameraPath({...opening,set:'study'})
  .key(clip,pinch)
  .key(42,release)
  .key(76,view(.24,.52,6.31,42,-7,-1.6))
  .key(91,view(.04,.68,6.6,39,-6,-1))
  .key(112,view(-.14,1.04,7.93,25,-8,-1.5))
  .key(141,view(-.34,1.01,8.18,16,-9,-2))
  .key(162,view(-.32,1.06,7.85,13,-7,-1))
  // Keep the end of the capillaries to the right of the caption line.
  .key(190,view(.04,1.28,6.9,5,-3))
  .key(no,view(.18,1.33,6.62,2,-1))
  .key(245,view(.14,1.31,6.75,4,3))
  .key(stop,view(.09,1.29,6.84,5,5))
  .key(279,view(.98,.97,6.48,4,3))
  // Stage the contact on the left, with room for the clipping to fall.
  .key(296,view(2.13,.36,5.56,3,-2))
  .key(second,view(2.33,.31,5.16,4,-4))
  .key(334,view(1.93,.25,4.85,1,1))
  .key(354,view(1.52,.21,4.58,-6,8))
  .key(369,view(1.38,.26,4.89,1,4))
  .key(back+17,view(1.12,.47,5.26,15,-12,-1.5))
  .key(405,view(.56,.52,6.48,24,-12,-2))
  .key(430,view(-.36,.58,7.05,34,-10,-2))
  .key(base,view(-.58,.57,6.76,37,-7,-1))
  .key(465,view(.07,.57,6.86,29,-5,-1))
  .key(481,view(.79,.35,5.68,16,-7))
  .key(air+9,view(1.73,.4,4.68,5,-8))
  .key(523,view(1.76,.42,4.54,7,-9))
  .key(543,view(1.56,.31,5.14,14,-10,-1))
  .key(561,view(.42,.77,6.98,17,-9,-1.6))
  .key(578,view(-.12,.84,7.94,12,-6,-1.3))
  .key(reprise,view(-.09,.85,7.55,8,-4,-.6))
  .dissolve(8,{...opening,set:'return'})
  .key(closing,pinch)
  .key(last,release);

const snip={at:'contact',name:'single crisp nail clipper snip',seconds:.65,syncOffset:.04};
const liftSound={at:'peak',name:'soft airy sweep',seconds:.8,syncOffset:.22};
const events=[
  {id:'approach',subject:'clippers',from:0,to:clip-4},
  {id:'first-snip',subject:'blade',from:clip-8,to:clip+6,contact:clip,sound:snip},
  {id:'first-fall',subject:'firstChip',from:clip,to:clip+24},
  {id:'shell-rise',subject:'plate',from:blood-3,to:117,peak:99,sound:liftSound},
  {id:'tissue-rise',subject:'bed',from:109,to:140,peak:123,sound:liftSound},
  {id:'perfusion',subject:'vessels',from:111,to:139,peak:pink,
    sound:{at:'peak',name:'soft heartbeat',seconds:1.1,syncOffset:.08}},
  {id:'possible-loops',subject:'projection',from:177,to:no+5},
  {id:'limit',subject:'boundary',from:no,to:stop+18,peak:no+4,
    sound:{at:'peak',name:'muted glass tick',seconds:.55}},
  {id:'return-tissue',subject:'bed',from:259,to:286},
  {id:'lower-shell',subject:'plate',from:268,to:295,contact:293,
    sound:{at:'contact',name:'soft padded tap',seconds:.6}},
  {id:'insert-blade',subject:'clippers',from:285,to:second-4},
  {id:'safe-snip',subject:'blade',from:second-7,to:second+5,contact:second,sound:snip},
  {id:'second-fall',subject:'secondChip',from:second,to:second+21},
  {id:'retract',subject:'clippers',from:second+3,to:339},
  {id:'reveal-air',subject:'air',from:334,to:375},
  {id:'root-fold',subject:'cuticle',from:411,to:456,peak:427,sound:liftSound},
  {id:'formation',subject:'growth',from:421,to:486,peak:base,
    sound:{at:'peak',name:'gentle rising shimmer',seconds:1.4,syncOffset:.3}},
  {id:'reflections',subject:'rays',from:499,to:551,peak:535,effect:true,
    sound:{at:'peak',name:'delicate crystal ping',seconds:.95,syncOffset:.035}},
  {id:'final-lift',subject:'plate',from:bed,to:578,peak:bed+11,sound:liftSound},
  {id:'bed-reveal',subject:'bed',from:558,to:585},
  {id:'bed-label',subject:'legend',from:552,to:reprise,chars:8},
  {id:'final-snip',subject:'blade',from:closing-6,to:closing+5,contact:closing,sound:snip},
  {id:'last-fall',subject:'firstChip',from:closing,to:last}
];

// A small preload, quick upward travel and a damped landing on each plane.
function open(f,a,b){
  return -.024*pulse(a-5,a,a,a+6,f)+1.038*ease(a,b-5,f)-.038*ease(b-6,b+2,f);
}
function snipMotion(delta){
  const squeeze=-.085*pulse(-10,-6,-6,-3,delta)+ease(-5,0,delta)
    -.075*pulse(0,2,2,4,delta)-ease(4,13,delta);
  const travel=.29*(1-ease(-23,-7,delta))+.028*pulse(-8,-4,-4,0,delta);
  return {squeeze,travel};
}
function falling(obj,station,delta){
  obj.visible=delta>=0&&delta<31;
  if(!obj.visible)return;
  const t=delta/30;
  // Lateral ejection clears the jaw before gravity turns the crescent over.
  obj.position.set(station+.58*t+1.76*t*t,.79+1.31*t-10.8*t*t,4.35*t);
  obj.rotation.set(2.6*t+3.9*t*t,-1.21*t,-5.17*t);
}

export const plan={
  world:'lit',fps:30,camera,captions,frames,direction:{events},payoff:closing,
  look:{
    sun:{az:-32,el:51,intensity:.82,tint:'#fff3e9'},
    hemi:{sky:'#9d999e',ground:'#915852'},
    grade:{shadeAmount:.12,exposure:.965},
    ao:{radius:.21,intensity:.78,tint:'#512433'},
    haze:{density:0,max:0},sky:{clouds:0,hills:0,towers:0}
  },
  async build({scene,overlay,W,H,set}){
    // Both camera passes use the same physical model during the match dissolve.
    const light=theatre(scene),model=finger(scene),vascular=vessels(scene,no,stop);
    const instrument=clippers(scene),rays=optics(scene),type=labels(scene,overlay,W,H,frames);
    // Register the camera passes after building the shared anatomy and lighting.
    set('study');
    set('return');
    return [{update(t,frame,camera,set){
      const again=set==='return'||frame>=reprise+8||(frame>=reprise&&camera.position.y>5);
      const f=again?(frame-reprise)*clip/(closing-reprise):frame;
      const first=f<160;
      const delta=f-(first?clip:second);
      const {travel,squeeze}=snipMotion(delta);
      const withdraw=travel+7.6*ease(3,first?36:29,delta)
        +(first?0:7.55*(1-ease(283,306,f)));
      instrument(first?2.36:1.82,withdraw,squeeze,.064*ease(4,22,delta));
      falling(model.chips[0],2.36,f-clip);
      falling(model.chips[1],1.82,f-second);

      const high=open(f,blood+2,116)*(1-ease(269,294,f));
      const tissue=open(f,113,138)*(1-ease(259,286,f));
      const finish=open(f,552,578);
      const lift=.669*tissue+.56*open(f,561,584);
      const raise=1.46*high+1.28*finish;
      const show=pulse(111,134,260,283,f)+pulse(561,581,629,650,f);
      const flush=pulse(83,pink,162,203,f)+pulse(220,243,264,284,f)+.85*ease(552,585,f);
      const opening=pulse(411,434,453,473,f);
      const growth=ease(421,486,f);
      let extent=f<clip?2.68:2.36;
      if(f>=second)extent=1.82+.24*ease(373,409,f)+.62*ease(443,489,f);
      const shine=.44*pulse(19,33,44,65,f)+pulse(514,537,542,562,f);
      model.update({raise,lift,extent,flush,opening,travel:growth,shine,
        white:1-pulse(482,501,517,538,f)});
      vascular(f,show,flush);
      rays(f);
      const focus=2.12-2.37*ease(39,94,f)+1.98*ease(148,207,f)
        -3.44*ease(389,433,f)+3.81*ease(446,486,f)-2.1*ease(541,580,f);
      light(focus,.55+.66*raise,.53+.53*flush+.56*shine+.65*opening,unit(raise/1.46));
      type(frame,camera,lift,again);
    }}];
  }
};
