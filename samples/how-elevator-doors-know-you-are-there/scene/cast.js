import { createPerson } from 'kit/people.js';
import maya from 'kit/people/maya.js';
import marcus from 'kit/people/marcus.js';
import zoe from 'kit/people/zoe.js';
import george from 'kit/people/george.js';
import { group } from './env.js';
import { ease,level } from './curtain.js';

// Keep the same four rigs for all the replays. Each dissolve samples its own
// instant of the performance, including the approach shot before the call.
export async function cast(scene,photo,env) {
  const make=(who,name,x,z,face)=>createPerson({scene,photo,who,name,at:[x,0,z],face});
  const [late,host,z,g]=await Promise.all([
    make(maya,'maya',3.58,1.39,-105),make(marcus,'marcus',-1.395,.711,152),
    make(zoe,'zoe',.008,.65,218),make(george,'george',.866,.85,-128)
  ]);
  const palm=group(scene,0,level,-.084,'palm');
  const indicator=[0,2.31,.15], gap=[0,level,0];
  late.play('idle_breathe',{offset:1.73})
    .walk({from:105,to:217,at:[-.214,.381]}).turn({from:207,to:232,face:157})
    .look(gap).look(host,{from:206}).look(palm,{from:283})
    .mood('worried',{from:107,amount:.7}).mood('surprised',{from:302,amount:.78})
    .hold({hand:'right',grip:'palm',on:palm,from:284,contact:302,release:336,to:353})
    .look(host,{from:330}).mood('happy',{from:333})
    .turn({from:1125,to:1147,face:181}).walk({from:1149,to:1200,at:[-.09,-1.36]})
    .look(z,{from:1178})
    // Separate safety take, staged back on the hall side.
    .walk({from:1220,to:1320,at:[-2.406,1.54]})
    .turn({from:1322,to:1351,face:118})
    .play('idle',{from:1350,offset:2.2})
    .mood('neutral',{from:1350}).look(gap,{from:1350})
    .walk({from:1398,to:1459,at:[-1.066,.89]})
    .turn({from:1455,to:1474,face:137})
    .look(indicator,{from:1470,fade:15}).mood('happy',{from:1481,amount:.32});
  host.play('idle',{offset:2.1})
    .look(env.call.cap).hold({grip:'point',on:env.call.cap,from:81,contact:98,release:110,to:125})
    .look(indicator,{from:107}).look(z,{from:123}).mood('happy',{from:112,amount:.54})
    .walk({from:132,to:165,at:[-.45,.308]}).walk({from:165,to:192,at:[-.468,-.67]})
    .look([0,1.55,-2],{from:142})
    .turn({from:184,to:207,face:36}).look(late,{from:193,fade:14})
    .mood('surprised',{from:209,amount:.58})
    .walk({from:218,to:234,at:[-.87,-.86]})
    .turn({from:228,to:245,face:40})
    .play('listen',{from:236,offset:2.83}).look(env.open.cap,{from:256})
    .look(late,{from:278}).look(palm,{from:299}).mood('happy',{from:327})
    .walk({from:389,to:426,at:[-1.204,-2.095]}).turn({from:422,to:441,face:35})
    .look([.45,1.48,0],{from:543}).look([-.45,1.32,0],{from:636})
    .look(palm,{from:799}).look([-.18,2.38,-.16],{from:1029})
    .walk({from:1065,to:1104,at:[-1.153,-.807]}).turn({from:1098,to:1112,face:37})
    .play('idle_breathe',{from:1090,offset:1.49}).look(env.open.cap,{from:1097})
    .hold({grip:'point',on:env.open.cap,from:1106,contact:1123,release:1212,to:1230})
    .look(late,{from:1136,fade:14}).mood('happy',{from:1151})
    .look(gap,{from:1380});
  z.play('idle_look_around',{offset:3.17}).look(host)
    .mood('happy',{amount:.57}).look(indicator,{from:114})
    .walk({from:131,to:177,at:[-.005,-1.064]})
    .look([-.95,1.5,-2.35],{from:139})
    .walk({from:177,to:234,at:[-1.192,-2.932]})
    .turn({from:227,to:251,face:27}).look(g,{from:232}).look(late,{from:269})
    .play('listen',{from:241,offset:5.41})
    .mood('surprised',{from:287,amount:.58}).mood('happy',{from:326})
    .look(host,{from:347}).look(late,{from:1102})
    .play('wave',{from:1143,offset:.22}).play('idle',{from:1220});
  g.play('listen',{offset:.89}).look(z).look(indicator,{from:123})
    .walk({from:145,to:190,at:[.362,-.968]})
    .look([1.16,1.5,-2.24],{from:151})
    .walk({from:190,to:234,at:[1.193,-2.326]}).turn({from:225,to:253,face:-24})
    .look(z,{from:238}).look(palm,{from:283})
    .play('idle_breathe',{from:255,offset:2.61}).mood('worried',{from:288,amount:.6})
    .mood('happy',{from:331}).look(late,{from:330});
  const actors=[late,host,z,g];
  return {actors,palm,update(t,f,camera,view){
    let time=f, action=f;
    let depth=-.084, y=level, x=.006;
    const loop=view==='loop',hook=view==='hook'||view==='reveal';
    if(hook)time=action=295+f*.73;
    if(view==='overhead')time=action=294+11*ease(350,387,f)+5*ease(387,425,f);
    if(view==='safety')time=action=f+200;
    if(view==='invisible'){
      action=313+8*ease(419,500,f);
      depth+=.207*ease(431,467,f);
    }
    if(['heights','scan','grid','block','cell','relay','wire','reverse'].includes(view)){
      action=308+(f-495)*.032;
      const back=view==='cell'?1-ease(886,904,f):1-ease(813,830,f);
      depth+=.204*back;
      y+=.049*ease(495,511,f)-.194*ease(511,537,f)+.145*ease(537,568,f);
      x+=.021*Math.sin((f-554)*.031)*back;
      if(view==='reverse')action+=17*ease(1088,1119,f);
    }
    if(loop){
      time=action=294+12*ease(1311,1349,f)+13*ease(1349,1396,f)-24*ease(1396,1431,f);
    }
    palm.position.set(x,y,depth);
    // The demonstration runs in slow motion through the optical plane.
    const inPath=(view==='loop'?action>=300:depth<=-.061);
    for(const person of actors){
      const clock=person===late?action:time;
      person.update(clock/30,clock,camera);
    }
    return inPath;
  }};
}
