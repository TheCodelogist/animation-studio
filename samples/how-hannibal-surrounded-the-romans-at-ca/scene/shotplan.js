import * as T from 'three';
import {captionsFromWords} from 'kit/captions.js';
import {cameraPath} from 'kit/camera.js';
import {WORDS} from './words.js';
import {battlefield,ease,mix} from './env.js';
import {makeArmy} from './counters.js';
import {deploy,windowAt} from './movement.js';
import {makeInk} from './ink.js';

const captions=captionsFromWords(WORDS,{tail:1});
const frames=captions.frames;
const rad=Math.PI/180;

// Width on the table at the optical axis, elevation and azimuth in degrees.
function view(x,z,width,elevation,azimuth) {
  const fov=29, range=width*9/32/Math.tan(fov*rad/2);
  const arm=range*Math.cos(rad*elevation);
  return {
    pos:[x+arm*Math.sin(azimuth*rad),.15+range*Math.sin(rad*elevation),z+arm*Math.cos(azimuth*rad)],
    look:[x,.15,z],fov
  };
}
const camera=cameraPath(view(0,1.06,18.9,52,-5));
for(const [frame,...pose] of [
  [44,-.14,.72,17.85,54,-4.1],
  [82,.03,.91,16.95,56,-2.5],
  [115,.17,1.69,11.62,52,-1.8],
  [157,.05,1.53,11.76,63,1.2],
  [181,0,.63,12.06,60,3.4],
  [209,-.19,-.28,12.86,52,4.4],
  [242,-.12,-.87,13.39,51,4.1],
  [274,0,-.52,16.7,61,1.4],
  [314,.11,-.58,16.45,64,-.6],
  [344,.02,-.89,15.59,62,-2.4],
  [390,-.08,-1,14.31,59,-3.6],
  [417,0,-.7,17.24,65,-1.5],
  [450,.05,-.7,16.94,66,.3],
  [477,.36,-.66,15.89,62,1.6],
  // Keep the retreating file to the right of the caption as it exits.
  [514,5.55,.03,9.35,54,4.8],
  [539,5.73,.36,8.64,52,5.6],
  [563,5.64,1.05,8.87,55,4.5],
  [584,5.31,1.57,9.42,59,1.9],
  [606,2.16,1.63,11.45,62,-1.6],
  [628,.15,1.03,12.73,65,-3.3],
  [646,0,-.19,15.62,61,-4.4],
  [670,0,-.74,18.68,55,-5],
  [695,-.06,-.72,17.54,59,-4],
  [730,0,-.76,15.32,64,-2],
  [frames-1,.07,-.8,14.86,65,-1.2]
]) camera.key(frame,view(...pose));

const sound=(at,name,seconds,syncOffset=0)=>({at,name,seconds,syncOffset});
// Frames are the spoken word boundaries on the 30 fps narration track.
const events=[
  {id:'advance',subject:'standard',from:10,to:55,peak:30,
    sound:sound('peak','wood pieces slide on paper',.98,.32)},
  {id:'narrow-files',subject:'legionL4r2',from:33,to:91,peak:62},
  {id:'close-ranks',subject:'legionR4r4',from:119,to:157,contact:151,
    sound:sound('contact','wooden counters rattle',.91,.54)},
  {id:'first-contact',subject:'legionR0r0',from:174,to:202,contact:194,
    sound:sound('contact','shield clash',.78,.06)},
  {id:'bow-reverses',subject:'centerR0r0',from:193,to:253,peak:223,
    sound:sound('peak','low wood scrape',1.62,.62)},
  {id:'wing-light',subject:'wingLight',from:254,to:328,effect:true},
  {id:'into-gap',subject:'standard',from:320,to:391,peak:360,
    sound:sound('peak','many counters sliding',1.72,.73)},
  {id:'left-turn',subject:'wingL6r0',from:422,to:452,peak:442,
    sound:sound('peak','swift wooden shuffle',.65,.18)},
  {id:'right-turn',subject:'wingR6r0',from:422,to:452,peak:442},
  {id:'left-impact',subject:'wingL7r0',from:448,to:484,contact:473,
    sound:sound('contact','heavy wooden clack',.71,.04)},
  {id:'right-impact',subject:'wingR7r0',from:448,to:484,contact:474},
  {id:'cavalry-rout',subject:'fleeR1r0',from:493,to:571,peak:559,
    sound:sound('peak','retreating horse hooves',2.22,1.23)},
  {id:'cavalry-wheel',subject:'rideR12r0',from:541,to:619,peak:581,
    sound:sound('peak','galloping horses',2.34,.81)},
  {id:'rear-impact',subject:'rideR11r0',from:604,to:641,contact:632,
    sound:sound('contact','solid wooden thud',.92,.06)},
  {id:'encircle',subject:'wingL6r0',from:667,to:689,contact:689,
    sound:sound('contact','deep drum hit',1.8,.055)},
  {id:'packed',subject:'standard',from:699,to:726,contact:723,
    sound:sound('contact','soft wood click',.59,.05)},
  {id:'identify-rome',subject:'romansRibbon',from:0,to:78,chars:6},
  {id:'identify-hannibal',subject:'hannibalRibbon',from:0,to:92,chars:8},
  {id:'identify-center',subject:'hannibalRibbon',from:177,to:242,chars:8},
  {id:'identify-wings',subject:'africanRibbons',from:258,to:327,chars:7},
  {id:'recall-wings',subject:'africanRibbons',from:398,to:448,chars:7},
  {id:'identify-red-riders',subject:'romanHorseRibbon',from:503,to:558,chars:6},
  {id:'identify-blue-riders',subject:'blueHorseRibbon',from:565,to:610,chars:6},
  {id:'name-field',subject:'placeName',from:641,to:frames-1,chars:6}
];

export const plan={
  world:'lit',fps:30,frames,camera,captions,
  look:{
    sun:{az:-62,el:36,tint:'#fff6e6',intensity:1.07},
    hemi:{sky:'#b1a7a2',ground:'#a0806b'},
    ao:{radius:.18,intensity:.7,tint:'#452424'}
  },
  shadow:{size:3072,softness:.024,distance:38,normalBias:.009,bias:-.00008},
  direction:{events},payoff:722,
  async build({scene,overlay,W,H}) {
    battlefield(scene);
    const army=makeArmy(scene);
    const ink=makeInk(overlay,W,H,army.units);
    const standard=army.units.find(u=>u.hero);
    const horse=army.units.find(u=>u.kind==='ride'&&u.i===11);
    const light=new T.PointLight('#fff2cd',4,7,2);
    light.name='keyLight'; scene.add(light);
    const sidelights=[-1,1].map(s=>{
      const lamp=new T.PointLight('#fffde2',0,5,2);
      lamp.name=s<0?'wingLight':'eastLight'; scene.add(lamp); return lamp;
    });
    const wings=army.units.filter(u=>u.kind==='wing'&&Math.abs(u.i)===6);
    return [{
      update(t,frame,camera) {
        deploy(army.units,frame);
        army.draw();
        const battle=windowAt(frame,156,201,240,273), chase=windowAt(frame,474,514,615,650);
        const reveal=ease(635,690,frame);
        const z=mix(standard.z-.84,-1.22,reveal);
        light.position.set(mix(-.47,horse.x-.4,chase),2.99+reveal,mix(z-battle,horse.z+.35,chase));
        light.intensity=5.8+4*battle+2*chase+7*reveal-4*windowAt(frame,250,272,314,338);
        for(let j=0;j<2;j++) {
          const lamp=sidelights[j], unit=wings[j];
          lamp.position.set(unit.x-.25,2.36,unit.z+.46);
          lamp.intensity=6.8*windowAt(frame,254,273,310,328)+
            7.4*windowAt(frame,404,436,471,489)+3*reveal;
        }
        ink(frame,camera);
      }
    }];
  }
};
