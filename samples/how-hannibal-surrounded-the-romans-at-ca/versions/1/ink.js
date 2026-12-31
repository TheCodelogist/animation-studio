import * as T from 'three';
import {gold,ink,ivory,teal,blue,red,mix,ease,seed} from './env.js';
import {emblem} from './counters.js';
import {ring,cavalry,windowAt} from './movement.js';

const {PI,sin,cos,hypot,abs}=Math;
const serif='Georgia, "Times New Roman", serif';
function stroke(g,pts,color,width,fill) {
  g.beginPath();
  pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
  if(fill) { g.closePath(); g.fillStyle=fill; g.fill(); }
  if(width) { g.strokeStyle=color; g.lineWidth=width; g.stroke(); }
}
function dot(g,x,y,r,color) {
  g.beginPath(); g.arc(x,y,r,0,2*PI); g.fillStyle=color; g.fill();
}
function glow(g,x,y,r,color) {
  const shade=g.createRadialGradient(x,y,0,x,y,r);
  shade.addColorStop(0,color); shade.addColorStop(1,color.slice(0,7)+'00');
  g.fillStyle=shade; g.fillRect(x-r,y-r,2*r,2*r);
}
function ribbon(g,x,y,label,color,opacity,size=1) {
  if(opacity<.002) return;
  g.save(); g.globalAlpha=opacity;
  g.translate(x,y-10*(1-opacity)); g.scale(size,size);
  g.font='bold 32px '+serif; g.textBaseline='middle'; g.textAlign='center';
  g.letterSpacing='2px';
  const w=Math.ceil(g.measureText(label).width/2+53);
  const dark=color===red?'#580f21':color===blue?'#112855':'#153d42';
  g.shadowColor='#32150273'; g.shadowOffsetY=6; g.shadowBlur=8;
  for(const s of [-1,1]) {
    stroke(g,[[s*(w-15),-21],[s*(w+34),-21],[s*(w+21),7],
      [s*(w+35),36],[s*(w-15),36]],gold,1.3,dark);
  }
  const silk=g.createLinearGradient(0,-30,0,30);
  silk.addColorStop(0,color); silk.addColorStop(1,dark);
  g.fillStyle=silk; g.fillRect(-w,-31,2*w,62);
  g.shadowColor='transparent'; g.strokeStyle=gold; g.lineWidth=2;
  g.strokeRect(-w,-31,2*w,62);
  for(const s of [-1,1]) stroke(g,[[-w+6,s*25],[w-6,s*25]],gold,1);
  emblem(g,color===red,-w+30,0,20);
  g.fillStyle=ivory; g.fillText(label,21,2);
  g.restore();
}
function compass(g,a) {
  g.save(); g.translate(1772,139); g.rotate(-a);
  glow(g,0,0,117,'#fff4d7f5');
  for(const r of [41,51,55]) {
    g.strokeStyle=ink; g.lineWidth=r===51?2:1.2;
    g.beginPath(); g.arc(0,0,r,0,PI*2); g.stroke();
  }
  for(let i=0;i<32;i++) {
    g.rotate(PI/16);
    stroke(g,[[0,-42],[0,-49]],ink,1.2);
  }
  for(let i=0;i<8;i++) {
    g.rotate(PI/4);
    const d=i%2?72:37,w=i%2?9:6;
    stroke(g,[[-w,0],[0,-d],[0,0]],ink,1.5,ink);
    stroke(g,[[w,0],[0,-d],[0,0]],ink,1.5,ivory);
  }
  dot(g,0,0,9,ink); dot(g,0,0,5,gold); g.restore();
}
function frame(g,W,H) {
  const v=g.createRadialGradient(W/2,H*.43,W*.265,W/2,H*.43,W*.61);
  v.addColorStop(0,'#471a0000'); v.addColorStop(.71,'#60370b21'); v.addColorStop(1,'#3017039e');
  g.fillStyle=v; g.fillRect(0,0,W,H);
  const shade=g.createLinearGradient(0,810,0,H);
  shade.addColorStop(0,'#230f0300'); shade.addColorStop(.64,'#26120264'); shade.addColorStop(1,'#180c03cc');
  g.fillStyle=shade; g.fillRect(0,810,W,H-810);
  g.strokeStyle='#35200d9c'; g.lineWidth=2; g.strokeRect(24,24,W-48,H-48);
  g.strokeStyle='#ffe2a2ba'; g.lineWidth=1; g.strokeRect(28,28,W-56,H-56);
  for(const sx of [-1,1]) for(const sy of [-1,1]) {
    g.save(); g.translate(sx>0?26:W-26,sy>0?26:H-26); g.scale(sx,sy);
    const ornament=[[0,74],[0,31],[14,31],[14,14],[31,14],[31,0],[74,0]];
    stroke(g,ornament,ink,4); stroke(g,ornament,gold,2);
    stroke(g,[[25,25],[35,29],[46,46],[29,35]],ink,1.6,gold);
    dot(g,8,8,4,ink); dot(g,8,8,2,gold); g.restore();
  }
}
function banner(g,u,project,f,alpha) {
  if(alpha<=.01) return;
  const [x,y]=project(u.x-.18*u.w,u.z,.27);
  const [right]=project(u.x+.82*u.w,u.z,.27);
  const phase=f*.132+u.i*1.5, ripple=sin(phase)*4;
  const size=Math.min(1.22,(right-x)/111)*(u.hero?1.18:.88);
  g.save(); g.translate(x,y); g.scale(size,size); g.globalAlpha=alpha;
  stroke(g,[[0,0],[0,-94]],ink,6); stroke(g,[[-1,0],[-1,-94]],gold,2.6);
  dot(g,0,-94,5,ink); dot(g,-1,-95,3.8,gold);
  const silk=g.createLinearGradient(0,0,58,0);
  const c=u.roman?red:blue;
  silk.addColorStop(0,c); silk.addColorStop(.34,u.roman?'#d03438':'#3369b9');
  silk.addColorStop(.78,u.roman?'#771022':'#092855'); silk.addColorStop(1,c);
  g.beginPath(); g.moveTo(2,-87);
  g.bezierCurveTo(24,-95+ripple,38,-78-ripple,63,-86+ripple);
  g.lineTo(55,-65+ripple); g.lineTo(63,-43+ripple);
  g.bezierCurveTo(38,-36-ripple,24,-52+ripple,2,-44);
  g.closePath(); g.fillStyle=silk; g.fill(); g.strokeStyle=u.hero?gold:ivory;
  g.lineWidth=u.hero?3:1.35; g.stroke();
  emblem(g,u.roman,26,-65+ripple*.36,17); g.restore();
}

// The taper is measured in screen pixels after projection. The tip stays
// sharp on short arrows as the viewing angle changes.
function arrow(g,project,path,color,k,alpha,width=11) {
  if(k<.05||alpha<.01) return;
  const points=[];
  for(let j=0;j<=36;j++) points.push(project(...path(j*k/36),.46));
  const end=points[36],a=[],b=[];
  const r=Math.min(width,hypot(end[0]-points[0][0],end[1]-points[0][1])/5.6);
  for(let j=0;j<36;j++) {
    const [x,y]=points[j],dx=points[j+1][0]-x,dy=points[j+1][1]-y;
    const base=hypot(x-end[0],y-end[1])<3.65*r;
    const w=(base?2.08:.18+.76*Math.sqrt(j/36))*r/Math.max(.001,hypot(dx,dy));
    a.push([x+dy*w,y-dx*w]); b.push([x-dy*w,y+dx*w]);
    if(base) break;
  }
  g.save(); g.globalAlpha=alpha; g.shadowColor='#341604b0'; g.shadowBlur=7; g.shadowOffsetY=4;
  const shape=[...a,end,...b.reverse()];
  stroke(g,shape,ink,6,color); g.shadowColor='transparent';
  stroke(g,shape,ivory,2.6,color); g.restore();
}

export function makeInk(overlay,W,H,units) {
  const g=overlay.getContext('2d'),p=new T.Vector3();
  const rng=seed(132);
  const dust=Array.from({length:110},()=>[rng(),rng(),rng(),rng()]);
  const lead=units.find(u=>u.hero),wings=units.filter(u=>u.kind==='wing');
  const flags=units.filter(u=>u.kind==='center'&&u.i%3===0||u.kind==='legion'&&u.row===1&&u.i%3===0);
  return function drawInk(f,camera) {
    function project(x,z,y=0) {
      p.set(x,y,z).project(camera); return [(p.x+1)*W/2,(1-p.y)*H/2];
    }
    g.save(); g.lineJoin=g.lineCap='round';
    frame(g,W,H);
    const [hx,hy]=project(lead.x,lead.z,.26);
    const shine=1-ease(38,78,f)+windowAt(f,690,718,732,762);
    if(shine>0) {
      g.save(); g.globalAlpha=.66*shine; g.globalCompositeOperation='screen';
      glow(g,hx,hy,94,'#ffbb4266'); g.restore();
    }
    // Dust scuffed up by the hooves, sampled behind the moving horses.
    if(f>=535&&f<647) for(const s of [-1,1]) {
      g.save();
      for(const [a,b,c,d] of dust) {
        const t=f-22*a,u=cavalry(s*(9+Math.floor(c*4)),t,ring(s*9,0));
        if(t>608) continue;
        const [x,y]=project(u.x+(b-.5)*(.4+a),u.z+(d-.5)*(.5+a),.08);
        g.globalAlpha=.31*a*windowAt(f,535,557,603,631);
        dot(g,x,y,2+10*b,ivory);
      }
      g.restore();
    }
    for(const u of flags) {
      const closeUp=u.roman?windowAt(f,175,193,245,268):windowAt(f,84,105,242,269);
      const returnFlag=!u.roman&&u.i===0?ease(643,670,f):0;
      const alpha=u.hero?1:(1-closeUp)*(1-ease(408,451,f))+returnFlag;
      banner(g,u,project,f,alpha);
    }
    for(const s of [-1,1]) {
      // The question foreshadows the empty route along both flanks.
      arrow(g,project,t=>[s*(5.58-.43*t-1.65*t*t*t),.2+3.94*sin(t*PI*.5)],
        blue,ease(58,86,f),windowAt(f,57,70,89,101),9);
      arrow(g,project,t=>[s*(1.62-.35*t),2.43-2.9*t],
        red,ease(13,38,f),windowAt(f,13,22,43,55));
      arrow(g,project,t=>[s*(2.2-.5*t),lead.z+1.68-2.78*t],
        red,ease(178,206,f),windowAt(f,178,186,227,243),12);
      arrow(g,project,t=>[s*(1.87-.53*t),lead.z+1.8-2.6*t],
        red,ease(334,365,f),windowAt(f,335,347,376,393));
      arrow(g,project,t=>[s*(5.92-2.46*t),-.32-.77*sin(PI/2*t)],
        '#196b70',ease(434,467,f),windowAt(f,434,447,471,484),12);
      arrow(g,project,t=>[s*(3.75-2.16*t),2.63-.22*t-1.99*t*t],
        blue,ease(591,622,f),windowAt(f,591,604,627,640),11);
    }
    // Fine gold brackets mark the narrow intervals between adjacent ranks.
    const measure=windowAt(f,103,119,158,172);
    if(measure>0) {
      g.save(); g.globalAlpha=measure;
      for(let j=0;j<4;j++) {
        const k=ease(102+6*j,126+6*j,f);
        const unit=units.find(u=>u.kind==='legion'&&u.i===0&&u.row===j);
        const z=unit.z+.398;
        const a=project(-4.59,z,.16),b=project(mix(-4.59,4.59,k),z,.16);
        stroke(g,[a,b],'#5e310663',5); stroke(g,[a,b],'#ffea96',2.3);
        for(const [x,y] of [a,b]) dot(g,x,y,4,gold);
      }
      g.restore();
    }
    const flank=windowAt(f,258,271,311,327)+windowAt(f,398,414,434,448);
    if(flank>0) for(const u of wings) {
      const [x,y]=project(u.x,u.z,.22);
      g.save(); g.globalCompositeOperation='screen'; g.globalAlpha=.44*flank;
      glow(g,x,y,100,'#9dffea72'); g.restore();
      if(abs(u.i)===5) {
        // Keep the silk above the mounted files and point to the first teal rank.
        const labelX=u.i<0?400:1520;
        const line=[[labelX,155],[x,y-70]];
        g.save(); g.globalAlpha=flank;
        stroke(g,line,ink,5); stroke(g,line,gold,2);
        dot(g,x,y-70,7,ink); dot(g,x,y-70,4,gold);
        g.restore();
        ribbon(g,labelX,130,'AFRICAN',teal,flank,.9);
      }
    }
    ribbon(g,960,119,'HANNIBAL',blue,1-ease(63,92,f)+windowAt(f,177,193,226,242));
    const [rx,ry]=project(-6.38,3.04);
    ribbon(g,Math.max(247,rx),Math.min(805,ry),'ROMANS',red,1-ease(52,78,f));
    const chase=windowAt(f,503,518,540,558);
    if(chase>0) {
      const [x,y]=project(7.16,1.1);
      ribbon(g,Math.min(1610,x+326),y,'RIDERS',red,chase,.96);
    }
    ribbon(g,960,128,'RIDERS',blue,windowAt(f,565,579,599,610));
    const reveal=ease(641,655,f);
    if(reveal>0) {
      g.save(); g.globalAlpha=reveal;
      glow(g,238,118,313,'#fff1ccef');
      g.font='bold 67px '+serif; g.letterSpacing='3px'; g.fillStyle=ink;
      g.textBaseline='middle'; g.textAlign='center'; g.fillText('CANNAE',263,124);
      stroke(g,[[99,170],[427,170]],ink,2);
      stroke(g,[[250,170],[263,163],[276,170],[263,177]],ink,1.5,gold);
      g.restore();
    }
    compass(g,camera.rotation.y);
    g.restore();
  };
}
