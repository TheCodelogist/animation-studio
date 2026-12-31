import * as T from 'three';
import {V,group,put,mesh,egg,box,rounded,paint,ink,veil,ax,rim,curve,tube,line,section,signal,halo,steel,rubber,graphite,ice,enamel,brass,cyan,blue,gold,tau,ease,bell,span,clamp,lettering} from './env.js';
import {windowPhone} from './call.js';

function ferrule(p){
 ax(p,ice,.8,7,.402);
 for(const x of [1.07,1.18])ax(p,enamel,x,x+.071,.409);
 ax(p,graphite,.485,.81,.497);rim(p,steel,.475,.469,.031);
 ax(p,brass,.155,.487,.3,.395);
 ax(p,rubber,.047,.16,.233);rim(p,steel,.041,.204,.029);
 ax(p,ink(0xffbd5c),.014,.05,.116)
}
function screw(p,x,y,z){
 egg(p,steel,.067,.067,.034,x,y,z);
 box(p,rubber,.084,.015,.01,x,y,z+.032).rotation.z=.58
}
export function laser(ctx,root){
 const assembly=group(root,'transmitter');
 assembly.rotation.z=.066;
 const body=group(assembly,'laser');
 rounded(body,graphite,5.6,2.15,1.63,.18,-5.63);
 rounded(body,ice,4.81,2.246,1.77,.131,-5.67);
 rounded(body,enamel,.113,2.26,1.795,.05,-3.528);
 for(let i=0;i<8;i++)rounded(body,graphite,.076,1.11,.078,.038,-5.12-.152*i,0,.89);
 for(const s of [-1,1])screw(body,-3.761,s*.871,.888);
 const phone=windowPhone(body);
 phone.root.name='videoInput';phone.root.scale.setScalar(.557);phone.root.position.set(-4.342,0,.903);
 phone.root.getObjectByName('girlWave').name='thumbnailWave';
 ax(body,steel,-2.98,-2.58,.841);
 ax(body,rubber,-2.58,-1.98,.686);
 for(let i=0;i<6;i++)rim(body,graphite,-2.55+.103*i,.691,.041);
 ax(body,brass,-1.967,-1.796,.748);
 ax(body,steel,-1.797,-1.531,.674,.526);
 ax(body,rubber,-1.536,-1.474,.5);
 rim(body,steel,-1.46,.444,.045);
 const aperture=egg(body,paint(0x943e13,.28,.18,{emissive:0xff791b}),.088,.38,.38,-1.444);
 const glass=group(assembly,'focusLens',-.463);
 rim(glass,steel,0,.674,.055);rim(glass,enamel,.029,.672,.028);
 egg(glass,veil(0x85efff,.24),.137,.641,.641);
 rim(glass,veil(0xa0edff,.68),-.061,.541,.012);
 const socket=group(assembly,'socket',3.24);ferrule(socket);
 const optical=group(assembly,'laserBeam');
 ax(optical,veil(0xffb756,.153),-1.432,-.453,.253,.342);
 ax(optical,veil(0xffb756,.142),-.46,.363,.34,.036);
 ax(optical,ink(0xffde8c),-1.44,.36,.042);
 for(const i of [-1,1]){
  const ray=veil(0xffc052,.62);
  line(optical,ray,V(-1.438,.234*i,0),V(-.46,.313*i,0),.009);
  line(optical,ray,V(-.46,.313*i,0),V(.363,0,0),.009)
 }
 ax(assembly,veil(0xffb34c,.257),.36,3.29,.009);
 const hot=halo(assembly,gold,2.44,-1.278,0,.082);
 const lens=halo(assembly,gold,1.24,.352);
 const lamp=put(assembly,new T.PointLight(0xff9c36,0,3.4),-.984,.06,.65);
 const train=[99,108,115,127,134,144,150].map((start,i)=>{
  const packet=group(assembly,'pulse'+i);
  egg(packet,ink(0xfff6d3),.184,.055,.055);
  const glow=halo(packet,0xff9d26,1.037);glow.scale.y=.57;
  return {packet,start}
 });
 const guide=signal(assembly,'laserPulse',.096);
 return (f,cam)=>{
  phone.act(f);
  const fire=ease(90,100,f);
  optical.scale.set(1,Math.max(.0001,fire),Math.max(.0001,fire));
  const a=train.reduce((v,p)=>v+bell(f,p.start,1.87),0);
  hot.material.opacity=.09+fire*(.52+.39*a);
  lens.material.opacity=fire*(.42+.58*a);lamp.intensity=fire*(1.21+1.76*a);
  aperture.material.emissiveIntensity=.12+fire*(.81+a);
  train.forEach(({packet,start},i)=>{
   const u=(f-start)/26;
   packet.visible=u>=0&&u<=1;
   packet.position.x=.343+2.889*u;
   if(i===3){
    guide.o.visible=packet.visible;
    guide.at(packet.position,1,cam);
    guide.o.scale.setScalar(.93+.33*bell(f,130,3))
   }
  });
  const type=lettering(ctx,cam);
  type('PULSES',span(f,119,155,7),1255,295,assembly.localToWorld(V(1.825,0,0)))
 }
}

export function receive(ctx,root){
 const deck=group(root,'receiver');
 deck.rotation.z=.049;
 const inlet=group(deck,'incoming',-3.016);inlet.rotation.y=Math.PI;ferrule(inlet);
 rounded(deck,graphite,10.5,.41,1.75,.11,3.826,-1.086,-.116);
 rounded(deck,steel,10.43,.089,1.701,.04,3.826,-.864,-.114);
 rounded(deck,paint(0x115360,.35,.38),10.48,.103,1.665,.035,3.826,-.787,-.096);
 rounded(deck,ice,1.43,1.723,1.248,.142,-.443,-.063,-.171);
 rounded(deck,rubber,1.117,1.239,.134,.099,-.421,0,.49);
 rounded(deck,graphite,.933,1.06,.103,.047,-.421,0,.586);
 for(const s of [-1,1]){
  screw(deck,-.872,s*.517,.571);screw(deck,.012,s*.517,.571);
  for(let i=0;i<8;i++)box(deck,brass,.068,.108,.095,-.793+i*.107,s*.565,.485)
 }
 const chip=paint(0x102944,.43,.25,{emissive:0x35dfff});
 const diode=rounded(deck,chip,.667,.733,.064,.032,-.413,0,.66);diode.name='photodiode';
 for(let i=0;i<6;i++)box(deck,steel,.019,.589,.008,-.678+.105*i,0,.694);
 ax(deck,steel,-1.581,-1.094,.486);
 ax(deck,brass,-1.662,-1.562,.447);rim(deck,steel,-1.676,.42,.04);
 egg(deck,paint(0x357894,.51,.18),.103,.383,.383,-1.669);
 ax(deck,veil(0xff9f37,.29),-3.1,-1.69,.018);
 const pulse=signal(deck,'receivedPulse',.088);
 const flare=halo(deck,gold,2.67,-1.818);
 const flash=put(deck,new T.PointLight(gold,0,3),-1.906,.184,.278);
 const output=put(deck,new T.PointLight(cyan,0,2.95),-.36,0,1.18);
 const shine=halo(deck,cyan,1.84,-.406,0,.827);
 for(let i=0;i<20;i++){
  const x=.648+i*.354;
  box(deck,brass,.056,.065,.978,x,-.71,-.048);
  box(deck,rubber,.229,.163,.294,x,-.614,-.154);
  box(deck,steel,.18,.049,.225,x,-.523,-.154);
  box(deck,graphite,.067,.122,.146,x,-.769,.692)
 }
 // Continuous copper conductor from the chip to the right side of the board.
 const trace=new T.CatmullRomCurve3([V(-.075,0,.682),V(.34,0,.68),V(.636,-.405,.637),V(.977,-.409,.551),V(4,-.409,.551),V(9,-.409,.551)],false,'catmullrom',.24);
 tube(deck,brass,trace,.059,140);
 const pulseTrain=x=>{
  const y=Math.sin(5.85*x-.28)+.18*Math.sin(2.96*x);
  return .06+.373*Math.tanh(y*7)*ease(0,.27,x)
 };
 const wave=curve(640,u=>V(.14+7.5*u,pulseTrain(7.5*u),.716));
 const core=tube(deck,ink(0xc4fcff),wave,.026,980,8);
 const aura=tube(deck,veil(cyan,.275),wave,.068,980,8);
 const point=group(deck,'electricalSignal');
 egg(point,ink(0xe5ffff),.056,.056,.056);
 halo(point,cyan,1.27);
 const light=put(point,new T.PointLight(cyan,2.92,2.9),0,.12,.35);
 return (f,cam)=>{
  const h=ease(583,615,f),on=ease(611,621,f);
  pulse.o.visible=f<616;pulse.at(V(-4.1+2.357*h,0,.01+.433*(1-ease(588,600,f))),1,cam);
  flare.material.opacity=bell(f,615,4.5);flash.intensity=4*bell(f,615,4);
  chip.emissiveIntensity=.012+.76*on+.994*bell(f,620,3);
  output.intensity=on*1.29;shine.material.opacity=on*(.355+.53*bell(f,620,4));
  const u=clamp((f-617)/50);
  section(core,0,u);section(aura,0,u);
  point.visible=u>0;point.position.copy(wave.getPointAt(u));
  light.intensity=1.36+bell(f,632,5);
 }
}
