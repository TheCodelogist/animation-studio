import {WORDS} from './words.js';
import {captionsFromWords} from 'kit/captions.js';
import {cameraPath} from 'kit/camera.js';
import {buildDesk} from './env.js';
import {buildModel} from './model.js';

const captions=captionsFromWords(WORDS,{tail:1,minFrames:5});
const frames=captions.frames;
const last=frames-1;
const desk=(x,y,z,tx,ty,fov)=>({pos:[x,y,z],look:[tx,ty,1.5],fov});
const model=(r,h,roll=0)=>({pos:[0,0,r],look:[0,0,0],fov:360/Math.PI*Math.atan(h/(2*r)),roll});
const start=desk(-.16,.03,12.14,0,0,34.6);
const camera=cameraPath({...start,set:'desk'})
  .key(31,desk(-.07,-.01,12,.09,-.006,34.52))
  .key(76,desk(.13,-.04,11.84,.18,-.06,34.38))
  .key(97,desk(.26,-.165,11.67,.239,-.046,34.29))
  .key(134,desk(.49,-.412,8.38,.412,-.921,31.53))
  .key(144,desk(.533,-.389,8.24,.49,-.85,31.46))
  .dissolve(12,{...model(21.6,13.18,-4),set:'sky'})
  .key(161,model(24.1,19.15,-1.6))
  .key(181,model(27.4,21.4,0))
  .key(194,model(27.08,20.99,0))
  .key(209,model(24.3,19.62,.72))
  .key(221,model(22.15,14.28,1.25))
  .key(252,model(21.5,13.5,0))
  .key(267,model(21.9,13.82,0))
  .key(293,model(22.667,14.3,0))
  .key(327,model(21.29,12.98,0))
  .key(354,model(20.49,11.95,-1))
  .key(396,model(18.93,10.03,-2.6))
  .key(431,model(22.02,14.93,0))
  .key(463,model(22.11,14.48,0))
  .key(502,model(21.29,12.8,0))
  .key(527,model(20.4,11.97,.62))
  .key(559,model(20,10.59,0))
  .key(566,model(20,10.48,0))
  .dissolve(11,{...desk(.528,-.308,8.59,.561,-.852,31.8),set:'desk'})
  .key(592,desk(.368,-.232,9.15,.42,-.683,32.05))
  .key(620,desk(.159,-.056,11.71,.206,-.064,34.27))
  .key(650,desk(-.043,.018,11.96,.061,-.051,34.46))
  .key(last,start);

const events=[
  {id:'chalk-arch',subject:'pencil',from:26,to:68,contact:29,
    sound:{at:'contact',name:'pencil on rough paper',seconds:1.35}},
  {id:'second-thought',subject:'head',from:73,to:110},
  {id:'turn-pencil',subject:'eraser',from:77,to:102,peak:88,
    sound:{at:'peak',name:'soft wooden flick',seconds:.57}},
  {id:'hesitate',subject:'grip',from:100,to:141},
  {id:'overhead',subject:'disc',from:148,to:178,peak:162,
    sound:{at:'peak',name:'deep airy sweep',seconds:1.33,syncOffset:.35}},
  {id:'disc-caption',subject:'discLabel',chars:4,from:169,to:207},
  {id:'tilt',subject:'disc',from:194,to:225},
  {id:'imagined-arch',subject:'arch',from:220,to:268,peak:231,
    sound:{at:'peak',name:'rising glass shimmer',seconds:1.18}},
  {id:'question',subject:'guess',chars:1,from:230,to:276},
  {id:'settle-gas',subject:'disc',from:268,to:326,contact:317,effect:true,
    sound:{at:'contact',name:'low soft bass pulse',seconds:.8}},
  {id:'disc-profile',subject:'discLabel',chars:4,from:285,to:339},
  {id:'star-shift',subject:'star0',from:346,to:398,peak:368,
    sound:{at:'peak',name:'delicate crystal chimes',seconds:1.23}},
  {id:'side-view',subject:'orbit',from:395,to:441},
  {id:'light-deflection',subject:'starlight1',from:417,to:458,peak:437,effect:true,
    sound:{at:'peak',name:'resonant string glissando',seconds:1.16,syncOffset:.19}},
  {id:'illuminate-source',subject:'farSide',from:464,to:515,peak:476,effect:true,
    sound:{at:'peak',name:'single glass pluck',seconds:.93}},
  {id:'light-caption',subject:'lightLabel',chars:5,from:472,to:517},
  {id:'cross-crown',subject:'photon',from:500,to:532,peak:515,
    sound:{at:'peak',name:'high silk whoosh',seconds:1.23,syncOffset:.23}},
  {id:'reach-eye',subject:'photon',from:532,to:565,contact:558,effect:true,
    sound:{at:'contact',name:'warm bell bloom',seconds:1.65,syncOffset:.08}},
  {id:'withdraw',subject:'eraser',from:570,to:595,peak:583,
    sound:{at:'peak',name:'quick wooden flick',seconds:.54}},
  {id:'finish-arch',subject:'pencil',from:594,to:619,contact:596,
    sound:{at:'contact',name:'short pencil stroke',seconds:.76}},
  {id:'match',subject:'projection',from:613,to:659,peak:644,effect:true,
    sound:{at:'peak',name:'soft harmonic sparkle',seconds:1.42}},
  {id:'name-effect',subject:'nameplate',chars:21,from:615,to:last},
  {id:'return-pencil',subject:'pencil',from:620,to:660}
];

export const plan={
  world:'painted',fps:30,frames,camera,captions,sets:{},payoff:644,
  direction:{events,silences:[{from:546,to:558,recovery:18}]},
  async build({THREE,sets}){
    sets.desk=new THREE.Group();
    sets.sky=new THREE.Group();
    const study=buildDesk(sets.desk);
    const space=buildModel(sets.sky);
    return [{update(t,frame,camera,set){
      if(set==='desk')study(t,camera);
      else space(t,camera);
    }}];
  }
};
