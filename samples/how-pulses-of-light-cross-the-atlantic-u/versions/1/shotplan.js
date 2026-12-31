import * as T from 'three';
import { cameraPath } from 'kit/camera.js';
import { captionsFromWords } from 'kit/captions.js';
import { WORDS } from './words.js';
import { studio } from './env.js';
import { globe } from './earth.js';
import { cutaway } from './cable.js';
import { laser,receive } from './stations.js';
import { ocean,distance } from './ocean.js';

const captions=captionsFromWords(WORDS,{tail:1});
const frames=captions.frames;
const word=i=>Math.round(30*WORDS[i].start);
const view=(pos,look,fov,set)=>({pos,look,fov,set});
const wide=view([0,.18,11.83],[0,-.075,0],34,'earth');
// Keep the lower reflection points and the repeater coils above the captions.
const follow=(frame,z,y,lead,offset,lookY)=>{
 const x=distance(frame);
 return view([x+offset,y,z],[x+lead,lookY,0],34,'ocean')
};
// Leave a few frames either side of each sentence for the change of scale.
const camera=cameraPath(wide)
 .key(36,view([-.36,.232,11.26],[-.31,-.04,.54],34))
 .key(52,view([-.64,.25,10.95],[-.61,-.032,1.25],34))
 .key(word(8)-6,view([-1.41,.39,8.38],[-1.12,.13,2.56],33))
 .dissolve(10,view([1.73,1.06,10.52],[-1.08,-.09,0],32,'laser'))
 .key(110,view([1.32,.81,9.8],[-.79,-.09,0],32))
 .key(129,view([1.06,.62,8.75],[-.066,-.094,0],32))
 .key(word(17)-6,view([1.73,.34,6.34],[1.31,-.067,0],31))
 .dissolve(10,view([-.94,1.2,10.45],[0,-.54,0],32,'cable'))
 .key(180,view([-.79,.87,10.02],[.203,-.64,0],32))
 .key(208,view([-.47,.48,9.36],[-.115,-.69,0],32))
 .key(219,view([-.89,.315,8.68],[-.62,-.69,.21],32))
 .key(word(25)-5,view([-2.08,.527,5.43],[-2.06,-.51,1.18],32))
 .dissolve(10,follow(239,7.76,.78,.62,-.63,-.98))
 .key(268,follow(268,7.48,.532,.23,-.46,-.78))
 .key(307,follow(307,7.12,.2,.04,-.07,-.35))
 .key(335,follow(335,6.81,.04,-.12,.269,-.86))
 .key(369,follow(369,7.2,.46,.135,.613,-.89))
 .key(396,follow(396,9.21,1.03,1.4,.425,-.66))
 .key(414,follow(414,9.045,.955,.68,-.09,-.63))
 .key(442,follow(442,8.54,.743,-.286,-1.104,-.62))
 .key(word(49)-5,follow(467,9.13,1.63,-1.4,-2.176,-.59))
 .dissolve(9,view([-.72,.48,9.8],[-.47,.045,0],35,'earth'))
 .key(503,view([-.56,.39,8.524],[-.32,.066,1.123],35))
 .key(540,view([.096,.28,7.89],[.066,.032,1.8],35))
 .key(word(60)-6,view([.77,.28,7.124],[.43,.112,2.49],35))
 .dissolve(10,view([-2.37,1.46,9.43],[-.26,-.126,0],33,'receiver'))
 .key(597,view([-2.16,1.09,8.214],[-.51,-.33,0],33))
 .key(617,view([-1.83,.91,7.432],[-.36,-.49,.12],33))
 .key(640,view([-.31,.611,7.062],[1.126,-.47,.32],33))
 .key(word(69)-6,view([2.27,.416,6.908],[3.155,-.435,.41],33))
 .dissolve(11,view([-.4,.12,12.91],[-.32,-.04,.18],34,'earth'))
 .key(688,view([.06,.2,12.392],[.046,-.048,.124],34))
 .key(713,view([.11,.214,11.992],[.079,-.064,.063],34))
 .key(frames-1,wide);

function action(id,subject,from,to,contact,name,seconds,effect=false){
 const event={id,subject,from,to};
 if(effect)event.effect=true;
 if(contact!=null)event.contact=contact;
 if(name)event.sound={at:contact==null?'start':'contact',name,seconds};
 return event
}
const events=[
 action('wave-hello','girlWave',0,word(6)),
 action('send','videoPacket',word(5)+1,58,57,'gentle message pop',.68),
 action('enter-sea','oceanPulse',58,86,null,'soft underwater rush',1.32),
 action('laser-ignition','laserBeam',word(9),108,word(10),'laser hum',1.25,true),
 action('encode','laserPulse',word(14)-1,153,130,'short laser chirps',.74,true),
 action('peel','jacket',155,183,180,'metal sleeve slide',.82),
 action('wires','armor',164,194,191,'muted steel click',.59,true),
 action('sleeve','copperSleeve',176,202),
 action('find-glass','fibrePulse',184,221),
 action('dive','divePulse',222,246,null,'soft air sweep',.94),
 action('reflection','guidedPulse',244,334,280,'clear glass tap',.67,true),
 action('reflection-return','guidedPulse',301,328,316,'high glass tap',.53,true),
 action('attenuation','guidedPulse',word(34),394,null,null,null,true),
 action('first-boost','amplifier0',402,423,414,'warm electric ping',.84,true),
 action('second-boost','amplifier1',430,454,442,'bright electric ping',.89,true),
 action('crossing','oceanPulse',484,558,word(59),'soft sonar ping',1.09),
 action('detection','receivedPulse',583,616,615,'optical click',.6,true),
 action('conversion','electricalSignal',617,664,630,'soft electronic trill',.87,true),
 action('incoming-call','dadPhone',672,696,691,'gentle video call chime',1.28),
 action('wave-back','dadWave',690,frames-1)
];
export const plan={
 world:'painted',frames,fps:30,captions,camera,direction:{events},payoff:711,
 async build(ctx){
  // The painted stage keeps the custom relief shader and studio lights in one colour space.
  const background=studio(ctx.scene);
  const sets={earth:globe,laser,cable:cutaway,ocean,receiver:receive};
  const updates={};
  for(const [key,make] of Object.entries(sets)){
   const root=new T.Group();root.name=key+'Set';ctx.sets[key]=root;
   updates[key]=make(ctx,root)
  }
  return [{update(t,frame,camera,set){
   ctx.scene.fog=null;
   background(set);
   updates[set](frame,camera)
  }}]
 }
}
