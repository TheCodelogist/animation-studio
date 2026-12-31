import * as T from 'three';
import {V,group,egg,paint,ink,veil,mesh,ax,rim,tube,curve,section,signal,put,halo,steel,graphite,enamel,rubber,brass,copper,ice,cyan,gold,ease,bell,span,tau,lettering} from './env.js';

export function cutaway(ctx,root){
 const cable=group(root,'section'),jacket=group(cable,'jacket'),armor=group(cable,'armor'),sleeve=group(cable,'copperSleeve');
 ax(jacket,ice,0,13,1.056);
 rim(jacket,ice,0,1.034,.028);
 for(const [a,b] of [[.051,.08],[.165,.346],[.405,.444]])ax(jacket,enamel,a,b,1.063);
 for(let x=1.14;x<9;x+=.936)ax(jacket,steel,x,x+.012,1.059);
 for(const a of [.18,.316]){
  const stripe=new T.CylinderGeometry(1.062,1.062,12,8,1,true,a,a===.18?.091:.025);
  mesh(jacket,stripe,enamel,6.45).rotation.z=Math.PI/2
 }
 ax(armor,rubber,0,5,.853);
 rim(armor,graphite,0,.824,.026);
 rim(armor,steel,-.003,.769,.011);
 const mats=[steel,paint(0x738999,.64,.33),paint(0xd0dae3,.66,.26)];
 for(let i=0;i<42;i++){
  const path=curve(20,u=>{
   const x=u*3,a=tau*i/42+.795*x;
   return V(x,.918*Math.cos(a),.918*Math.sin(a))
  });
  tube(armor,mats[i%3],path,.0582,48,10);
  const end=ax(armor,steel,-.012,.012,.0582,.0582,16);
  end.position.copy(path.getPoint(0));end.quaternion.setFromUnitVectors(V(0,1,0),path.getTangent(0))
 }
 ax(sleeve,copper,0,4,.739);
 ax(sleeve,brass,-.013,.027,.74);
 rim(sleeve,copper,-.002,.723,.022);
 rim(sleeve,brass,-.018,.655,.009);
 ax(sleeve,graphite,-.024,-.013,.608);
 for(let i=0;i<7;i++)ax(sleeve,copper,.173+i*.192,.193+i*.192,.745);
 ax(cable,rubber,-1.54,5,.581);
 rim(cable,graphite,-1.54,.563,.021);
 for(let i=0;i<3;i++)ax(cable,graphite,-1.46+i*.072,-1.446+i*.072,.585);
 ax(cable,ice,-2.19,1,.46);
 ax(cable,enamel,-2.095,-2.048,.462);
 rim(cable,ice,-2.18,.45,.014);
 ax(cable,steel,-2.44,1,.376);
 rim(cable,steel,-2.438,.348,.026);
 ax(cable,rubber,-2.448,-2.43,.326);
 ax(cable,brass,-2.47,-2.447,.111);
 ax(cable,graphite,-2.478,-2.47,.084);
 let main;
 const colors=[cyan,gold,0xb0c8eb,0x3478b8,0xd5e7fc,0x568fa5,0xa57152,0xe8f6ff,0x4775bd];
 colors.forEach((color,i)=>{
  const a=tau*i/9;
  rim(cable,steel,-2.45,.062,.01).position.set(-2.45,Math.sin(a)*.235,Math.cos(a)*.235);
  const path=curve(40,u=>{
   const k=ease(0,.49,u);
   return V(-2.421-u*9,Math.sin(a)*(.235+.77*k)+k*.11*Math.sin(8*u+a*3),Math.cos(a)*(.235+.64*k)+k*.15*Math.sin(6*u+i))
  });
  tube(cable,paint(color,.19,.27,{emissive:color,emissiveIntensity:i===1?.32:.094}),path,i===1?.051:.036,112,12);
  if(i===1)main=path
 });
 const packets=['fibrePulse','divePulse'].map(name=>({
  dash:tube(cable,ink(0xfff1af),main,.055,180,12),
  head:signal(cable,name,.074)
 }));
 const light=put(armor,new T.PointLight(0xc2efff,0,3),.56,.834,1.52);
 const lip=rim(armor,veil(cyan,.7),-.026,.844,.009);
 return (f,cam)=>{
  const u=ease(154,225,f),dive=ease(216,251,f);
  jacket.position.x=.35+1.83*ease(155,183,f)-.095*bell(f,158,3);
  armor.position.x=-.45+1.015*ease(164,194,f);
  sleeve.position.x=-1.28+.51*ease(176,202,f);
  cable.rotation.set(-.31+.42*u,.28+.193*u-.213*dive,.125+.054*u-.135*dive,'ZYX');
  cable.position.set(.52+.21*u,-.045,0);
  lip.material.opacity=.85*span(f,167,201,8);
  light.intensity=2.2*bell(f,177,10);
  packets.forEach(({dash,head},i)=>{
   // The visible strand occupies the first quarter of the curve, measured from the ferrule.
   const x=i ? .256-.0063*(f-222) : .0059*(222-f);
   section(dash,x,x+.067);
   head.o.visible=x>=0&&x<=1;
   dash.visible=x>=-.067&&x<=1;
   head.at(main.getPointAt(Math.max(0,Math.min(1,x))),1,cam);
  });
  const type=lettering(ctx,cam);
  type('STEEL WIRES',span(f,161,218,8),1306,99,armor.localToWorld(V(.46,.58,.775)));
  type('GLASS FIBRE',span(f,190,236,7),405,323,cable.localToWorld(main.getPointAt(.117)));
 }
}
