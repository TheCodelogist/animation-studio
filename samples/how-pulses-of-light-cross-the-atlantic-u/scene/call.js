import * as T from 'three';
import {V,paint,ink,veil,steel,rubber,ice,brass,enamel,cyan,navy,snow,blue,gold,group,mesh,egg,rounded,box,tube,halo,ease,bell,texture} from './env.js';

function panel(p,m,w,h,r,z){
 const s=new T.Shape(),x=w/2,y=h/2;
 s.moveTo(r-x,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,r-y);
 s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);s.lineTo(r-x,y);
 s.quadraticCurveTo(-x,y,-x,y-r);s.lineTo(-x,r-y);s.quadraticCurveTo(-x,-y,r-x,-y);
 return mesh(p,new T.ShapeGeometry(s,10),m,0,0,z)
}
function stroke(p,m,r,...points){return tube(p,m,new T.CatmullRomCurve3(points.map(v=>V(...v))),r,24)}
const hair=paint(0x301d27), curl=paint(0x442834), pupil=ink(0x201622), shine=ink(snow), lips=paint(0x853934);
function person(p,dad){
 const skin=paint(dad?0xb76846:0xe4976c,.02,.65),peach=paint(dad?0xa9563e:0xd87156);
 const fabric=paint(dad?blue:0xf39b36,.01,.79),trim=paint(dad?0x70dbe3:0xffdb88);
 const body=group(p,'bust',dad?.08:-.11,-.72,.29);
 egg(body,fabric,.674,.515,.305,0,-.22,0);
 egg(body,trim,.39,.167,.287,0,.045,.02);
 egg(body,skin,.205,.235,.18,0,.16,.015);
 const head=group(body,'portrait',0,.713,0);
 egg(head,hair,.558,.606,.396,0,.118,-.1);
 if(!dad){
  for(const s of [-1,1]){
   egg(head,hair,.252,.25,.23,s*.427,.53,-.08);
   egg(head,paint(cyan),.166,.06,.165,s*.386,.432,-.04).rotation.z=s*.78;
   for(let i=0;i<3;i++)egg(head,curl,.154,.157,.146,s*(.32+.1*i),.624-.04*i*i,-.016);
  }
 }else{
  egg(head,hair,.491,.38,.38,0,-.245,.012);
  for(const s of [-1,1])egg(head,hair,.115,.262,.14,.418*s,-.13,.005);
 }
 egg(head,skin,.502,.556,.41,0,.015,.02);
 for(const side of [-1,1]){
  egg(head,skin,.108,.143,.092,side*.501,-.044,.02);
  egg(head,peach,.053,.078,.032,side*.523,-.051,.094);
  if(!dad)egg(head,brass,.038,.038,.036,side*.52,-.17,.077);
  const bang=egg(head,hair,side<0?.393:.273,.175,.175,side*(side<0?.166:.322),side<0?.446:.406,.219);
  bang.rotation.z=side<0?.35:-.74;
  egg(head,curl,.26,.115,.145,side*.197,.538,.149).rotation.z=-side*.28;
  stroke(head,hair,.022,[side*.086,.168,.403],[side*.19,.204,.391],[side*.294,.168,.337]);
  if(!dad)egg(head,peach,.078,.037,.022,.313*side,-.127,.33).rotation.y=side*.49;
 }
 const eyes=[];
 for(const side of [-1,1]){
  const eye=group(head,'eye',side*.186,.018,.401);
  eye.rotation.y=side*.25;
  egg(eye,pupil,.052,.074,.028);egg(eye,shine,.015,.018,.011,-.012,.028,.027);
  eyes.push(eye);
  if(dad){
   const lens=group(head,'glasses',side*.208,.021,.438);
   const frame=paint(0x162337,.33,.31);
   const edge=new T.TorusGeometry(.148,.016,8,56);
   mesh(lens,edge,frame).scale.set(1.12,.88,1);
   egg(lens,veil(cyan,.085),.158,.125,.016);
   stroke(head,frame,.015,[side*.37,.048,.445],[side*.466,.069,.235],[side*.48,.07,.02])
  }
 }
 if(dad)box(head,rubber,.117,.032,.043,0,.042,.44);
 egg(head,skin,.068,.069,.093,0,-.072,.426);
 if(dad){
  egg(head,hair,.365,.205,.164,0,-.325,.189);
  for(const s of [-1,1]){
   egg(head,hair,.125,.043,.058,.101*s,-.166,.41).rotation.z=-s*.191
  }
 }
 const y=dad?-.244:-.187;
 stroke(head,lips,.029,[-.132,y,.392],[0,y-.054,.403],[.132,y,.392]);
 stroke(head,shine,.012,[-.102,y-.008,.419],[0,y-.043,.428],[.102,y-.008,.419]);
 // Shoulder, elbow, wrist and individually modelled fingers.
 const arm=group(body,dad?'dadWave':'girlWave',dad?-.57:.57,-.206,.15);
 egg(arm,fabric,.155,.325,.157,0,.206,0);
 egg(arm,trim,.159,.082,.16,0,.428,0);
 const hand=group(arm,'hand',0,.493,.02);
 egg(hand,skin,.14,.177,.089,0,.111,0);
 for(let i=0;i<4;i++){
  const a=(i-1.5)/1.5;
  egg(hand,skin,.036,.136-.032*Math.abs(a),.043,a*.118,.27-.038*Math.abs(a),0).rotation.z=-a*.31
 }
 egg(hand,skin,.051,.108,.051,dad?.132:-.132,.122,.026).rotation.z=dad?-.68:.68;
 if(dad){
  const phone=group(body,'handset',.296,.015,.57);
  phone.rotation.set(-.21,-.29,-.17);
  rounded(phone,steel,.36,.646,.068,.034);
  rounded(phone,rubber,.137,.195,.027,.013,-.087,.185,.033);
  for(let i=0;i<2;i++) egg(phone,enamel,.035,.035,.014,-.087,.144+.082*i,.051);
  for(let i=0;i<3;i++)egg(phone,skin,.066,.037,.047,.169,-.086*i-.033,.026)
 }
 return f=>{
  // Return to the first pose at the end of the wide shot.
  const t=(f>=650?f-749:f)/30,up=dad?ease(690,708,f):.83+.17*ease(0,12,f)*(1-ease(735,749,f));
  const swing=Math.sin(t*8.1+.35);
  arm.position.x=(dad?-1:1)*(.408+.162*up);
  arm.rotation.z=(dad?1:-1)*(.22*(1-up)+.116+.081*swing);
  hand.rotation.z=(dad?1:-1)*up*(.1+.347*Math.sin(t*8.1-.45));
  head.rotation.z=.06*Math.sin(t*4)+(dad?-.056:.063);
  head.rotation.y=(dad?.19:-.08)+.08*Math.sin(t*2);
  head.rotation.x=dad?.24-.12*ease(696,711,f):.035*Math.sin(t*5);
  head.position.y=.713+.021*Math.sin(t*5);
  const blink=bell(f,dad?700:37,1.6)+bell(f,722,1.34);
  eyes.forEach(e=>e.scale.y=1-.945*blink);
 }
}
export function windowPhone(p,dad=false){
 const root=group(p,dad?'dadPhone':'girlPhone');
 const edge=dad?cyan:gold;
 panel(root,steel,2.04,3.13,.267,-.052);
 panel(root,rubber,2,3.09,.25,-.031);
 const tex=texture(320,512,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,dad?'#24517a':'#17657d');g.addColorStop(.55,dad?'#6699bd':'#7cbdc6');g.addColorStop(1,'#15283f');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  c.fillStyle='#ecf2f61c';c.beginPath();c.arc(57,209,166,0,Math.PI*2);c.fill()
 });
 // Map the planar face to its own 0..1 texture coordinates.
 const screen=panel(root,ink(0xffffff,{map:tex}),1.9,2.984,.216,0);
 const uv=screen.geometry.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,.5+uv.getX(i)/1.9,.5+uv.getY(i)/2.984);
 const act=person(root,dad);
 rounded(root,rubber,.382,.085,.042,.021,0,1.348,.018);
 egg(root,steel,.027,.027,.018,.126,1.348,.045);
 egg(root,ink(edge),.042,.042,.014,-.732,1.287,.015);
 for(let j=0;j<4;j++)box(root,shine,.03,.04+.023*j,.02,.601+.052*j,1.26+.0115*j,.017);
 rounded(root,shine,.52,.029,.016,.008,0,-1.378,.093);
 return {root,act}
}
