import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {group,put,oval,line,ink,V,random,texture,glow,mix,ease} from './detail.js';

const PI=Math.PI;
const curve=u=>[1.86*Math.cos(PI*u),1.156*Math.pow(Math.max(0,Math.sin(PI*u)),1.76)-.015];
const W=5.5,H=3.06,S=320;

function paper(c,w,h){
  const rand=random(532);
  c.fillStyle='#0b0b21';c.fillRect(0,0,w,h);
  const haze=c.createRadialGradient(w*.56,h*.45,20,w*.56,h*.45,w*.49);
  haze.addColorStop(0,'#34213f');haze.addColorStop(.66,'#181939');haze.addColorStop(1,'#101129');
  c.fillStyle=haze;c.fillRect(0,0,w,h);
  c.fillStyle='#8eebff37';
  for(let i=0;i<32;i++)for(let j=0;j<17;j++){
    c.beginPath();c.arc(41+i*54,59+j*54,1.74,0,2*PI);c.fill();
  }
  for(let i=0;i<37000;i++){
    c.fillStyle=rand()<.45?'#00011224':'#b0baff0e';
    c.fillRect(rand()*w,rand()*h,1+rand()*3,1+rand()*2);
  }
  c.translate(w/2,h/2);c.scale(S,-S);
  c.lineCap='round';
  for(let i=0;i<68;i++){
    const x=(rand()-.5)*5.36,y=(rand()-.5)*2.9;
    c.strokeStyle=i%5?'#8eebff98':'#fffdeb';c.lineWidth=.004;
    const r=.012+rand()**7*.056;
    c.beginPath();c.moveTo(x-r,y);c.lineTo(x+r,y);c.moveTo(x,y-r);c.lineTo(x,y+r);c.stroke();
  }
  const ellipse=(rx,ry,y,start,end,color,lw,glow=0)=>{
    c.beginPath();c.strokeStyle=color;c.shadowColor=color;c.shadowBlur=glow;c.lineWidth=lw;
    for(let j=0;j<=180;j++){
      const a=mix(start,end,j/180),r=1+.005*Math.sin(7*a)+.003*rand();
      c.lineTo(rx*r*Math.cos(a),y+ry*r*Math.sin(a)+.004*Math.sin(a*5));
    }
    c.stroke();
  };
  for(let i=0;i<12;i++)ellipse(1.41+i*.085,.159+.02*i,-.04,0,PI,'#ffbf5265',.006);
  c.shadowBlur=0;
  c.beginPath();c.arc(0,0,.805,0,2*PI);c.fillStyle='#060419';c.fill();
  ellipse(.817,.817,0,0,2*PI,'#fffdeb',.012,11);
  ellipse(.846,.829,.004,.24,5.23,'#8eebff8a',.005,4);
  for(let i=0;i<5;i++)ellipse(1.06+i*.032,.96+i*.043,0,PI,PI*2,'#8eebff68',.005,4);
  for(let i=0;i<20;i++){
    const r=1.21+i*.067;
    ellipse(r,.163+.014*i,-.008,PI-rand()*.1,2*PI+rand()*.1,
      i===5?'#fffdeb':i%4===1?'#ffbf52':i%3?'#ff5321b5':'#ffd790ad',i===5?.024:.006+rand()*.009,9);
  }
  for(let i=0;i<12;i++)ellipse(1.39+rand()*.99,.26+rand()*.197,-.01,5.11+rand()*.79,6.28,'#8eebffbb',.008,8);
}

function drawStroke(c,u){
  const rand=random(405);
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W*S,H*S);
  c.translate(W*S/2,H*S/2);c.scale(S,-S);
  c.lineCap='round';c.lineJoin='round';
  for(let k=0;k<11;k++){
    c.beginPath();c.lineWidth=k===5?.034:.006+rand()*.007;
    const dye=k===5?'#fffdeb':k%2?'#ffbf52':'#ff5321';
    c.strokeStyle=dye;c.shadowColor=k===5?'#ffbf52':'#ff5321';c.shadowBlur=k===5?24:9;
    for(let j=0;j<=220;j++){
      const v=Math.min(u,j/220),[x,y]=curve(v),d=(k-5)*.022;
      c.lineTo(x*(1+.66*d)+.005*rand(),y*(1+d)+.009*Math.sin(v*47+k)+.004*rand());
      if(v>=u) break;
    }
    c.stroke();
  }
}

export function sketch(parent,m){
  const pad=group(parent,'sketchpad',.54,-1.084,1.54);
  pad.rotation.set(-.367,-.063,-.048);
  function caseLayer(material,width,height,d,z){
    return put(pad,new RoundedBoxGeometry(width,height,d,4,.086),material,[0,0,z]);
  }
  caseLayer(m.night,5.885,3.443,.211,-.226);
  caseLayer(ink(0x3865fc),5.814,3.391,.098,-.129);
  caseLayer(m.hair,5.773,3.355,.137,-.085);
  caseLayer(ink(0x8eebff),5.529,3.091,.021,-.014);
  const base=texture(W*S,H*S,paper);
  put(pad,new T.PlaneGeometry(W,H),new T.MeshBasicMaterial({map:base}));
  const stroke=texture(W*S,H*S,()=>{});
  const ctx=stroke.image.getContext('2d');
  const arch=put(pad,new T.PlaneGeometry(W,H),new T.MeshBasicMaterial({map:stroke,transparent:true,depthWrite:false}),[0,0,.006]);
  arch.name='drawing';arch.renderOrder=2;
  for(let n=0;n<12;n++){
    const y=(n-5.5)*.245;
    oval(pad,m.night,[-2.616,y,.003],[.047,.047,.006]);
    put(pad,new T.TorusGeometry(.177,.021,9,35),m.gold,[-2.785,y,-.021]).rotation.x=PI/2;
  }
  for(let n=0;n<4;n++){
    const color=[0xff5321,0xffbf52,0x8eebff,0x3865fc][n];
    put(pad,new RoundedBoxGeometry(.157,.304,.064,2,.03),ink(color),[2.905,.915-.37*n,-.14]);
  }
  const grip=group(pad,'grip');
  const tool=group(grip,'pencil');
  const length=1.836;
  function shaft(a,b,ra,rb,material,edges=24){
    return put(tool,new T.CylinderGeometry(rb,ra,b-a,edges),material,[0,(a+b)/2,0]);
  }
  shaft(0,.098,.006,.028,m.white);
  shaft(.098,.295,.028,.074,m.gold);
  shaft(.295,1.524,.074,.074,m.red,8);
  shaft(1.502,1.68,.079,.079,m.gold);
  for(let i=0;i<3;i++)shaft(1.518+.048*i,1.54+.048*i,.082,.082,m.night);
  const eraser=shaft(1.68,1.812,.079,.079,ink(0xff807e));
  eraser.name='eraser';
  oval(tool,ink(0xff807e),[0,1.812,0],[.079,.024,.079]);
  tool.children.forEach(o=>o.position.y-=length/2);
  const hand=group(grip,'hand');
  const fingers=m.skin;
  oval(hand,fingers,[-.32,-.106,.073],[.367,.285,.217]).rotation.z=.38;
  const knuckle=(pts,r)=>{
    line(hand,fingers,pts,r,24);
    for(const p of [pts[0],pts.at(-1)])oval(hand,fingers,p,[r,r,r]);
  };
  knuckle([[-.416,.02,.12],[-.288,.169,.121],[-.045,.165,.05],[.09,.065,-.022]],.091);
  knuckle([[-.382,-.113,.105],[-.23,-.076,.1],[-.059,-.113,.011],[.034,-.165,-.025]],.088);
  knuckle([[-.369,-.219,.035],[-.238,-.228,.09],[-.123,-.263,.022]],.078);
  knuckle([[-.404,-.299,.032],[-.286,-.32,.073],[-.214,-.374,.042]],.071);
  knuckle([[-.49,-.062,.164],[-.274,-.016,.267],[-.079,.029,.211],[.019,-.019,.117]],.109);
  oval(hand,m.nose,[.023,-.014,.201],[.071,.05,.03]).rotation.z=-.245;
  const wrist=group(hand,'wrist',-.544,-.19,.084);
  oval(hand,fingers,[-.558,-.212,.073],[.26,.185,.171]).rotation.z=.56;
  const shine=glow(pad,0xffbf52,.8);
  const bevel=glow(pad,0x3865fc,3.58,[.277,-1.58,.033],.21);
  const dir=V(),antipode=V();
  const yAxis=V(0,1,0);
  let previous=-1;
  return t=>{
    const go=(a,b)=>ease(a,b,t);
    const reveal=go(.885,2.223);
    const finish=go(19.84,20.52);
    const u=.042+.845*reveal+.113*finish;
    if(u!==previous){
      drawStroke(ctx,u);stroke.needsUpdate=true;previous=u;
    }
    const pause=go(2.675,3.737)-go(19.09,19.84);
    const flip=go(2.558,3.322)-go(19.11,19.78);
    const reset=go(20.68,21.985);
    const lift=go(2.214,2.86)-go(3.135,4.174)+go(18.99,19.4)-go(19.4,19.84);
    // The return stroke travels below the disc, leaving the crown unobstructed.
    const [sx,sy]=curve(mix(u,.697,pause));
    const [x0,y0]=curve(.042);
    const x=mix(sx,x0,reset),y=mix(sy,y0,reset)-.68*Math.sin(PI*reset);
    const roll=.53-1.19*Math.max(1-go(.941,1.545),ease(.04,.77,reset));
    dir.set(-.902*Math.cos(roll),.902*Math.sin(roll),.431).normalize();
    antipode.set(Math.sin(roll),Math.cos(roll),0);
    const land=go(.41,.965);
    const depth=.022+.242*(1-land)+.102*pause+.537*lift+.242*go(20.53,20.92)+.21*Math.sin(PI*reset);
    const tip=V(x+.39*lift,y+.099*lift,depth);
    // Turn over the page, keeping the shaft in profile through the flick.
    const axis=dir.clone().applyAxisAngle(antipode,PI*flip).applyAxisAngle(dir,.62);
    grip.position.copy(tip).addScaledVector(dir,length*.5);
    tool.quaternion.setFromUnitVectors(yAxis,axis);
    shine.position.copy(tip);shine.material.opacity=.98*land*(1-go(2.214,2.51))+.89*(go(19.68,19.88)-go(20.52,20.82));
    bevel.material.opacity=.2+.16*finish;
    m.bounce.value=.22+.48*shine.material.opacity+.34*finish;
    return wrist.getWorldPosition(V());
  };
}
