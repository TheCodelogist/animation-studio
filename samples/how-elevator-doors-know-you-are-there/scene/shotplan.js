import * as T from 'three';
import { cameraPath } from 'kit/camera.js';
import { captionsFromWords } from 'kit/captions.js';
import { createPhoto } from 'kit/photo.js';
import { WORDS } from './words.js';
import { elevator, group, put } from './env.js';
import { curtain, ease } from './curtain.js';
import { cast } from './cast.js';

const captions=captionsFromWords(WORDS,{tail:1}),frames=captions.frames;
const end=frames-1;
const startOf=word=>Math.round(30*WORDS.find(w=>w.word===word).start);
const block=startOf('blocks'), trigger=startOf('trigger'), pressing=startOf('Pressing');
const opening=[[.128,1.416,-.912],[-.033,1.352,0],30];
const camera=cameraPath({pos:opening[0],look:opening[1],fov:opening[2],set:'hook'});
const takes=['hook'];
function key(f,pos,look,fov){camera.key(f,{pos,look,fov});}
function cut(set,pos,look,fov){
  takes.push(set); camera.dissolve(8,{set,pos,look,fov});
}

// All views use a common threshold at Z=0. From inside, screen left is +X.
key(31,[.038,1.38,-.824],[0,1.351,-.018],29);
cut('reveal',[2.54,1.53,2.828],[-.12,1.04,.19],37);
key(84,[2.082,1.39,2.854],[-.176,1.038,.06],37);
cut('call',[-.58,1.38,.704],[-1.143,1.227,.233],29);
key(112,[-.69,1.34,.659],[-1.122,1.245,.211],28);
cut('lobby',[-3.18,1.51,3.68],[.136,1.218,.45],37);
key(157,[-2.56,1.46,3.49],[.225,1.172,.41],36);
cut('arrival',[-1.19,1.48,2.74],[.371,1.228,.294],37);
key(191,[-.878,1.45,2.55],[.13,1.27,.182],35);
key(229,[-.57,1.52,2.46],[-.168,1.309,.031],34);
// Across the car, first the passengers' eyeline, then the untouched switch.
cut('inside',[1.174,1.48,-.98],[-.423,1.352,-.364],37);
key(262,[.935,1.406,-1.158],[-.465,1.334,-.244],36);
cut('question',[-.088,1.319,-1.501],[-.77,1.287,-.141],28);
key(283,[-.039,1.3,-1.399],[-.736,1.263,-.164],28);
key(306,[.024,1.397,-1.375],[-.434,1.332,-.081],36);
key(350,[.13,1.456,-1.537],[-.363,1.365,-.062],37);
// Air between the fingers and both edges is visible from above.
cut('overhead',[.111,2.211,-.364],[-.012,1.348,.002],32);
key(418,[-.055,2.132,-.238],[-.004,1.348,-.007],31);
cut('invisible',[-.253,1.56,-1.173],[-.035,1.369,-.018],32);
key(495,[-.042,1.412,-1.129],[.012,1.356,-.049],30);
cut('heights',[-.053,1.575,-2.161],[.01,1.262,.04],35);
key(518,[.028,1.356,-2.37],[.035,1.097,0],37);
key(541,[.117,.985,-2.614],[.097,.773,-.04],37);
key(557,[.221,1.074,-2.4],[.193,1.054,0],36);
// Trace the light from transmitter to receiver, then resolve the whole grid.
cut('scan',[.299,1.107,-.772],[.476,1.175,-.047],30);
key(586,[.376,1.348,-.794],[.442,1.378,-.057],29);
key(610,[.235,1.434,-.975],[.256,1.402,-.049],32);
key(639,[-.098,1.415,-.986],[-.33,1.361,-.055],31);
key(666,[-.292,1.311,-.835],[-.479,1.332,-.061],29);
key(699,[-.378,1.25,-.755],[-.501,1.254,-.058],31);
cut('grid',[.038,1.22,-3.571],[0,1.086,-.031],37);
key(758,[.01,1.144,-3.724],[0,1.078,-.038],36);
key(808,[-.117,1.256,-3.617],[0,1.115,-.035],37);
cut('block',[.095,1.426,-1.215],[.006,1.375,-.064],33);
key(865,[-.02,1.365,-.923],[.002,1.354,-.07],30);
// A second, tighter replay shows the cell losing light at "detect".
cut('cell',[-.096,1.41,-.66],[-.153,1.346,-.08],30);
key(936,[-.179,1.37,-.604],[-.212,1.351,-.075],29);
cut('relay',[.063,1.231,-.647],[-.222,1.351,-.089],30);
key(967,[-.018,1.273,-.62],[-.241,1.355,-.091],29);
key(1003,[-.226,1.351,-.542],[-.362,1.353,-.109],28);
cut('wire',[-.09,1.57,-1.127],[-.413,1.501,-.133],32);
key(1019,[-.107,1.624,-1.198],[-.421,1.568,-.151],33);
key(1041,[-.154,2.004,-1.324],[-.364,2.155,-.168],34);
key(1058,[-.066,2.203,-1.32],[-.118,2.345,-.205],32);
cut('reverse',[.133,1.843,-2.641],[-.049,1.939,-.093],35);
key(1081,[.089,1.731,-2.71],[-.039,1.845,-.036],36);
key(1108,[.005,1.467,-2.687],[-.013,1.451,.019],37);
cut('hold',[-.157,1.303,-.833],[-.97,1.206,-.214],28);
key(1158,[-.191,1.274,-.942],[-.946,1.221,-.199],28);
cut('enter',[1.308,1.405,-1.641],[-.486,1.29,-.407],38);
key(1201,[1.207,1.478,-1.909],[-.383,1.346,-.67],37);
cut('safety',[1.874,1.512,3.305],[-.981,1.092,.561],37);
key(1252,[1.676,1.401,3.171],[-.721,1.072,.41],36);
key(1311,[1.352,1.391,2.963],[-.585,1.152,.373],36);
cut('loop',[.047,1.362,-1.731],[.01,1.193,-.05],37);
key(1355,[-.05,1.39,-1.98],[-.01,1.183,-.031],37);
key(1391,[.013,1.417,-1.826],[0,1.249,-.016],36);
key(end,...opening);

const sound=(name,seconds,at='start',syncOffset=0)=>({name,seconds,at,syncOffset});
const events=[
  {id:'reach',subject:'palm',from:0,to:19,contact:10,sound:sound('soft jacket swish',.55,'contact',.12)},
  {id:'firstReverse',subject:'senderDoor',from:24,to:77,sound:sound('elevator slides open',1.72)},
  {id:'call',subject:'callButton',from:94,to:113,contact:98,sound:sound('button click',.5,'contact',.04)},
  {id:'arrival',subject:'receiverDoor',from:113,to:151,sound:sound('elevator arrival ding',1.44)},
  {id:'board',subject:'zoe',from:131,to:221,sound:sound('office footsteps on tile',2.74)},
  {id:'hurry',subject:'maya',from:157,to:217,contact:207,sound:sound('hurried footsteps',1.75)},
  {id:'closing',subject:'senderDoor',from:197,to:305,sound:sound('sliding metal doors',3.39)},
  {id:'automatic',subject:'receiverDoor',from:311,to:351,sound:sound('elevator door motor reverse',1.45)},
  {id:'revealLight',subject:'palmBeam',from:451,to:484,effect:true,sound:sound('soft electric shimmer',1.1)},
  {id:'transmit',subject:'emitter',from:573,to:610,effect:true},
  {id:'sample',subject:'receiverCell',from:655,to:699,effect:true},
  {id:'diagonal',subject:'lightCurtain',from:766,to:807,effect:true,sound:sound('gentle glass ripple',1.25)},
  {id:'block',subject:'palm',from:813,to:837,contact:block,sound:sound('muted synth pluck',.51,'contact')},
  {id:'detect',subject:'receiverCell',from:886,to:905,effect:true},
  {id:'switch',subject:'relay',from:977,to:991,contact:trigger+2,sound:sound('tiny relay click',.55,'contact',.032)},
  {id:'send',subject:'pulse',from:1019,to:1056,contact:1055,effect:true,sound:sound('rising electronic pulse',1.24)},
  {id:'reopen',subject:'senderDoor',from:1083,to:1119,sound:sound('elevator slides open',1.26)},
  {id:'hold',subject:'openButton',from:pressing,to:1201,contact:1123,sound:sound('soft switch click',.53,'contact',.035)},
  {id:'walkIn',subject:'maya',from:1149,to:1200},
  {id:'standClear',subject:'maya',from:1202,to:1259},
  {id:'closed',subject:'receiverDoor',from:1224,to:1296,contact:1293,sound:sound('sliding door soft thud',.74,'contact',.19)},
  {id:'curtain',subject:'lightCurtain',from:1320,to:1423,effect:true}
];

function width(view,f) {
  switch(view){
    case 'hook':case 'reveal':return .395-.193*ease(0,21,f)+.546*ease(24,77,f);
    case 'call':case 'lobby':case 'arrival':case 'inside':case 'question':
      return .001+.747*ease(113,151,f)-.546*ease(197,305,f)+.546*ease(311,351,f);
    case 'overhead':return .318-.112*ease(350,387,f);
    case 'invisible':return .206+.208*ease(429,498,f);
    case 'heights':return .414+.128*ease(495,557,f);
    case 'scan':case 'grid':return .542;
    case 'block':return .542-.25*ease(809,848,f);
    case 'cell':case 'relay':case 'wire':return .292;
    case 'reverse':return .292+.456*ease(1083,1119,f);
    case 'safety':return .748-.747*ease(1224,1293,f);
    case 'loop':return .62-.416*ease(1311,1348,f)+.191*ease(1350,1408,f);
    default:return .748;
  }
}

export const plan={
  world:'painted',frames,captions,camera,direction:{events},
  async build(ctx){
    const {scene}=ctx;
    const photo=await createPhoto(ctx,{background:'#387979',env:.83,key:[-2,3.07,2.84],target:[0,1.15,0],
      keyPower:2.68,keyColor:'#fff1dc',area:2.73,rim:1.74,exposure:1.1,aperture:.007});
    plan.render=photo.render;
    const keyLight=scene.children.find(o=>o.isDirectionalLight&&o.castShadow);
    const rim=scene.children.find(o=>o.isDirectionalLight&&!o.castShadow);
    const pool=put(scene,new T.PointLight('#ffe0bb',.93,3.65),0,2.457,-1.307);
    const env=await elevator(scene), optics=curtain(scene,env);
    const company=await cast(scene,photo,env);
    // Focus marks are local to each angle. The physical set and rigs are shared.
    for(const view of takes){
      const mark=ctx.sets[view]=new T.Group(); mark.name=view+'Focus';
      const markAt=(x,y,z)=>photo.focusOn(group(mark,x,y,z));
      if(view==='call')markAt(-1.12,1.24,.2);
      if(view==='hold'||view==='question')markAt(-.97,1.214,-.203);
      if(view==='scan')for(const x of [-.546,.546])markAt(x,1.35,-.063);
      if(view==='cell'||view==='relay')markAt(-.357,1.35,-.105);
      if(view==='wire'){
        markAt(-.45,1.52,-.18);markAt(-.39,2.17,-.18);markAt(-.114,2.38,-.221);
      }
      if(['hook','invisible','overhead','block','loop','question','heights','grid','reverse'].includes(view))markAt(0,1.35,-.064);
    }
    const action={update(t,f,camera,set){
      const view=set||'hook', gap=width(view,f);
      const lobby=['reveal','call','lobby','arrival','safety'].includes(view);
      const detail=['cell','relay','wire','scan','grid','block','invisible','loop','heights'].includes(view)
        ? 1-(view==='loop'?ease(1395,1423,f):0) : 0;
      photo.aperture=['hold','call','cell','relay'].includes(view)?.011:
        ['hook','overhead','scan','block'].includes(view)?.008:view==='loop'?.008-.004*detail:.004;
      keyLight.position.set(...(lobby?[-2.02,3.05,2.88]:[1.34,2.62,-2.51]));
      rim.position.set(...(lobby?[2.03,2.413,-2.35]:[-1.57,2.54,2.65]));
      keyLight.intensity=lobby?2.84:2.51-1.09*detail;
      pool.intensity=1.04-.49*detail;
      scene.environmentIntensity=.83-.16*detail;
      env.doors[0].position.x=gap;env.doors[1].position.x=-gap;
      const push=ease(98,101,f)*(1-ease(110,114,f));
      env.call.press(push,ease(98,101,f)*(1-ease(124,133,f)));
      env.arrow.emissiveIntensity=.45+2.25*ease(110,115,f)*(1-ease(192,202,f));
      const hold=ease(1123,1126,f)*(1-ease(1209,1214,f));
      env.open.press(hold,hold);
      const interrupted=company.update(t,f,camera,view);
      optics.update(f,view,gap,company.palm.position.x,interrupted);
    }};
    return [action,photo];
  }
};
