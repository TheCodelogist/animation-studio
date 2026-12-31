import {cameraPath} from 'kit/camera.js';
import {captionsFromWords} from 'kit/captions.js';
import {WORDS} from './words.js';
import {hall,group,ease,cyan,gold} from './env.js';
import {figure} from './figures.js';
import {trace,contact,step} from './trace.js';
import {display} from './overlay.js';

const captions=captionsFromWords(WORDS,{tail:1,minFrames:8}), frames=captions.frames;
const opening=(pos,look,fov,set)=>({pos,look,fov,set});
// Keep the floor on the same side of the frame through both side views.
// Across the overhead move, +X is screen right and the side exit is above the trail.
const camera=cameraPath(opening([-1.86,1.45,2.82],[-.64,.759,-.04],49,'intro'))
  .key(21,opening([-1.62,1.36,2.57],[-.426,.689,-.045],48))
  .key(47,opening([-1.18,1.17,2.13],[-.187,.475,-.047],45))
  .dissolve(8,opening([3.91,1.03,1.98],[5.23,.638,-.34],39,'bench'))
  .key(86,opening([4.44,.924,1.66],[5.32,.674,-.35],37))
  .dissolve(9,opening([-.025,.738,.51],[.16,0,-.125],38,'path'))
  .key(123,opening([.069,.637,.29],[.107,0,-.067],35))
  .key(145,opening([.156,.683,.156],[.164,0,-.076],36))
  .key(176,opening([.226,.824,.103],[.232,0,-.12],38))
  .key(189,opening([.304,1.021,.159],[.311,0,-.056],39))
  .key(218,opening([.737,2.154,.602],[.749,0,.192],41))
  .key(244,opening([.747,2.957,.539],[.757,0,.211],44))
  .key(272,opening([.795,3.06,.433],[.803,0,.197],44))
  .key(317,opening([.965,2.922,.368],[.973,0,.179],43))
  .dissolve(9,opening([.088,1.072,3.14],[.601,.826,.01],37,'back'))
  .key(350,opening([.287,.853,2.67],[.614,.723,.013],38))
  .key(372,opening([.294,.409,1.49],[.399,.36,.037],37))
  .key(391,opening([.355,.189,.957],[.335,.137,.071],35))
  .key(407,opening([.315,.169,.878],[.305,.124,.086],34))
  .key(422,opening([.298,.161,.848],[.295,.119,.089],34))
  .dissolve(8,opening([-1.22,1.023,3.08],[-.939,.835,0],38,'forward'))
  .key(447,opening([-.892,.81,2.47],[-.657,.728,.009],39))
  .key(469,opening([-.618,.375,1.22],[-.507,.301,.045],38))
  .key(488,opening([-.311,.203,.943],[-.269,.155,.072],35))
  .key(509,opening([-.084,.164,.826],[-.073,.117,.081],33))
  .key(523,opening([-.048,.154,.796],[-.054,.111,.091],33))
  .key(533,opening([.042,.15,.804],[.026,.112,.091],33))
  .key(553,opening([.274,.15,.849],[.247,.113,.091],34))
  .key(570,opening([.338,.166,.837],[.307,.117,.091],34))
  .key(587,opening([.371,.192,.856],[.321,.124,.092],35))
  .dissolve(9,opening([.78,2.27,.84],[.938,0,.115],40,'direction'))
  .key(613,opening([1.045,2.492,.583],[1.107,0,.14],41))
  .key(639,opening([1.29,2.507,.445],[1.319,0,.162],41))
  .key(667,opening([1.61,2.352,.362],[1.625,0,.171],41))
  .dissolve(9,{pos:[-.51,.19,.15],yaw:-78,pitch:-1.8,fov:49,set:'return'})
  .key(696,{pos:[-.455,.186,.184],yaw:-75,pitch:-2.5,fov:49})
  .key(711,{pos:[-.327,.224,.2],yaw:-68,pitch:-13.8,fov:45})
  .key(729,{pos:[-.186,.362,.243],yaw:-56,pitch:-36.4,fov:39})
  .key(frames-1,{pos:[-.136,.402,.234],yaw:-50,pitch:-44.6,fov:35});

const hit=(id,subject,from,to,contact,name,seconds=.75,extra={})=>({
  id,subject,from,to,contact,...extra,sound:{at:'contact',name,seconds}
});
const events=[
  hit('approach','DadRight',0,18,14,'soft step on wet tile'),
  hit('stop','DadLeft',15,42,34,'damp footstep in hall'),
  {id:'notice',subject:'witness',from:15,to:39,effect:true},
  {id:'listen',subject:'Son',from:54,to:85},
  hit('example-step','ExampleLeft',90,124,110,'bare step on tile',.6),
  {id:'outline',subject:'toeOutline',from:121,to:148,effect:true},
  hit('toe-align','axis',135,170,162,'soft glass chime',1),
  {id:'walk-past',subject:'Stride',from:183,to:245},
  hit('outward','splay2',191,225,212,'soft air swish'),
  {id:'inspect',subject:'Observer',from:233,to:270},
  hit('heel-pin','firstHeel',255,276,267,'muted glass tick',.55,{effect:true}),
  hit('join','tracer',265,315,307,'fine pencil stroke on tile',.9),
  hit('reverse-step','ReverseRight',350,420,397,'bare toes tap tile',.85),
  hit('advance','AdvanceLeft',424,466,457,'soft bare footstep',.7),
  hit('heel-strike','AdvanceRight',466,530,509,'bare heel thud on tile',1),
  {id:'roll',subject:'pressure',from:521,to:552,effect:true},
  hit('toe-off','AdvanceRight',536,585,573,'wet toes peel from tile',.74),
  {id:'read-toes',subject:'toeOutline',from:589,to:619,effect:true},
  hit('choose','onward',603,659,652,'rising glass ping',1.1),
  {id:'fade-reverse',subject:'opposite',from:613,to:636,effect:true},
  hit('share','Towel',675,710,696,'soft cloth rustle',.78),
  {id:'uncertain',subject:'questionLine',from:682,to:716,effect:true}
];

const planted=(at,yaw=0)=>({at,yaw});
const standing=[planted(.041,.16),planted(-.041,-.12)];
const pi=Math.PI;
function study(back,f,actor){
  const s=ease;
  if(back){
    // Negative pitch plants the toe pad at 397. The heel stays clear for the hold.
    const u=s(353,397,f),pre=s(345,355,f)*(1-s(355,367,f));
    const tilt=-.402*s(355,385,f)*(1-s(405,421,f));
    const feet=[planted(.426),{at:.894+.014*pre-.894*u,yaw:0,
      lift:.106*Math.sin(pi*u)+.018*pre,angle:tilt}];
    actor.pose(.662+.016*pre-.537*s(353,422,f),.91+.019*Math.sin(pi*u)-.02*pre,feet,
      {swing:-.83+1.6*u,lean:.035,nod:.094});
  }else{
    const u=s(425,457,f),v=s(463,509,f),rise=s(535,572,f),off=s(572,596,f);
    const move=s(508,545,f);
    const a=-1.204+.759*u+.88*s(523,569,f);
    const b=-.803+.803*v+.674*off;
    const feet=[{at:a,yaw:0,lift:.098*Math.sin(pi*u)+.108*Math.sin(pi*s(523,569,f)),
      angle:-.2*Math.sin(2*pi*u)*Math.sin(pi*u)},
      {at:b,yaw:0,lift:.102*Math.sin(pi*v)+.176*Math.sin(off*pi*.69),
       angle:-.221*s(460,472,f)*(1-s(473,492,f))+.276*s(478,502,f)*(1-s(515,532,f))
         -.733*rise+.34*off,flex:.032*rise}];
    actor.pose(-.998+.366*s(422,459,f)+.423*s(459,509,f)+.23*move+.305*s(545,585,f),
      .916+.025*Math.sin(pi*u)+.022*Math.sin(pi*v)+.023*rise,feet,
      {swing:-.85+1.69*u-1.7*v+1.5*rise,lean:.06,nod:.057});
  }
}

export const plan={
  world:'lit',look:'interior',frames,fps:30,camera,captions,direction:{events},
  async build({scene,sets,overlay,W,H}){
    const lights=hall(scene);
    for(const key of ['intro','bench','path','back','forward','direction','return'])sets[key]=group(scene);
    const dad=figure(sets.intro,'Dad');
    const boy=figure(sets.bench,'Son','son',.72);
    const example=figure(sets.path,'Example','memory');
    // Only the foot and lower leg enter the macro shot.
    const lower=example.limbs[0];
    example.root.children.forEach(o=>{o.visible=o===lower.foot||o===lower.shade;});
    example.root.add(lower.knee);
    lower.knee.visible=true;
    const memory=figure(sets.path,'Stride','memory',.86);
    const observer=figure(sets.path,'Observer','dad');
    const reverse=figure(sets.back,'Reverse','study');
    const advance=figure(sets.forward,'Advance','study');
    const reunion=figure(sets.return,'Father'),waiting=figure(sets.return,'Child','son',.72);
    reunion.limbs[1].fabric.name='Towel';
    const trail=group(scene),pressure=group(scene);
    const marks=trace(trail),press=contact(pressure),draw=display(overlay,W,H);
    const s=ease;
    return [{update(t,f,cam,view){
      const top=view==='path'||view==='direction',side=view==='back'||view==='forward';
      lights.ceiling.visible=!top;
      lights.returnWall.visible=view==='return';
      trail.visible=top||view==='intro'||view==='return';pressure.visible=side;
      if(trail.visible)marks(f,view);
      const {spot,rim,action}=lights;
      let focus=0,rx=-.8,power=18;
      action.color.set(cyan);action.position.set(.16,.16,-.15);action.intensity=.005;
      if(view==='intro'){
        dad.root.position.set(-1.418,0,.266);
        const phase=.3+Math.min(f,34)*.05+.28*s(34,49,f);
        dad.walk(phase,.469,{nod:.09+.48*s(12,41,f),lean:.066+.16*s(23,47,f),turn:.27*s(14,40,f)});
        rx=-1.14+.74*s(0,42,f);focus=-.97+1.04*s(5,37,f);
        action.intensity=.012+.087*s(15,34,f);
      }else if(view==='bench'){
        boy.root.position.set(5.29,0,-.351);boy.root.rotation.y=-2.21-.27*s(54,77,f);
        boy.pose(0,.946,standing,{turn:-.13-.42*s(58,79,f),nod:.062-.145*s(61,81,f),
          lean:.019,breath:Math.sin(t*3.8),swing:.12*s(62,81,f)});
        focus=5.16;rx=5.51;power=10;
      }else if(view==='path'){
        const land=s(89,110,f),settle=s(109,118,f);
        example.root.visible=f<131;
        example.skin.opacity=.52*(1-s(114,131,f));
        example.pose(.012,.91,[{at:-.335*(1-land),lift:.071*(1-land),
          angle:.205*(1-settle),yaw:.465},planted(.44)]);
        lower.shade.material.opacity*=1-s(114,131,f);
        // The isolated shin is a sibling of the foot. Anchor it at the rotated ankle.
        lower.knee.rotation.set(0,lower.foot.rotation.y,.64-.21*settle,'YXZ');
        lower.knee.position.set(.006,.069,0).applyQuaternion(lower.foot.quaternion).add(lower.foot.position);
        lower.knee.translateY(.444);
        const k=s(175,196,f)*(1-s(231,250,f));
        memory.root.visible=k>.001;memory.skin.opacity=.26*k;
        memory.walk((f-185)/11+.15,step/.86,{out:.33});
        memory.shadow.material.opacity=.34*k;
        for(const limb of memory.limbs)limb.shade.material.opacity*=k;
        const leanIn=s(231,258,f);
        observer.root.position.set(-1.59+.974*leanIn,0,.364);
        observer.root.rotation.y=.116;
        observer.pose(0,.914-.193*leanIn,[planted(-.118,.14),planted(.175,-.03)],
          {lean:.25+.63*leanIn,nod:.42,turn:-.25*s(265,309,f),point:.91*s(246,265,f)*(1-.36*s(273,307,f))});
        observer.root.visible=f>231;
        focus=.029+1.1*s(182,246,f)+.46*s(265,309,f);rx=focus-.48;
        action.position.set(f<260?.188:2.78*s(265,307,f),.153,f<260?-.18:-.092);
        action.intensity=.021+.024*s(119,142,f);if(f>=260)action.color.set(gold);
        power=14;
      }else if(side){
        const back=view==='back',actor=back?reverse:advance;
        study(back,f,actor);
        const {at,tint,on}=press(back,f);
        focus=back?.62*(1-s(350,397,f)):-.953*(1-s(422,509,f));
        rx=focus+.18;power=12;
        action.position.set(at,.052,.153);action.color.copy(tint);
        action.intensity=.009*on*(1-.48*s(back?402:545,back?419:578,f));
      }else if(view==='direction'){
        focus=.55+1.96*s(591,657,f);rx=focus-.17;power=16;
        action.position.set(focus,.18,-.092);action.intensity=.05;
      }else{
        const walk=s(662,692,f),reach=s(676,697,f);
        const yaw=-.16-1.28*s(670,693,f),phase=.53+2.47*walk,dist=(phase-.5)*.306;
        reunion.root.rotation.y=yaw;
        reunion.root.position.set(3.23+.75*walk-dist*Math.cos(yaw),0,-.672+.284*walk+dist*Math.sin(yaw));
        reunion.walk(phase,.306,{lean:.068+.082*reach,nod:.126+.221*reach,reach,turn:-.089,
          swing:Math.cos(phase*pi)*(1-reach)});
        waiting.root.position.set(3.56,0,.581);waiting.root.rotation.y=1.52;
        waiting.pose(0,.938,standing,{receive:s(674,699,f),lean:.092,nod:-.38,breath:Math.sin(t*3)});
        focus=.119;rx=4.32;power=15;
        action.intensity=.018+.05*s(692,725,f);
      }
      spot.position.set(focus-.4,2.81,.66);spot.target.position.set(focus,0,0);
      spot.intensity=power;rim.position.set(rx,1.88,-.939);
      draw(f,cam,view);
    }}];
  }
};
