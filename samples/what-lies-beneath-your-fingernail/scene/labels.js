import * as T from 'three';
import {group,mesh,ink,ease,unit,pulse} from './env.js';
import {floor} from './anatomy.js';

const chapters=[
  [0,'White tip'],[84,'Blood vessels'],[224,'Air gap'],
  [369,'Growth'],[489,'White tip'],[552,'Nail bed']
];

// Camera-space type is composited into the scene before the app's captions.
export function labels(scene,overlay,W,H,frames){
  const ctx=overlay.getContext('2d');
  // Only the reticle belongs to the 3D scene. It follows the lifted nail bed.
  const marker=group(scene,'legend');
  marker.renderOrder=1000;
  const ring=ink(0x98efe1),dot=ink(0xfff6e9);
  ring.depthTest=dot.depthTest=false;
  mesh(marker,new T.RingGeometry(10.8,13.2,48),ring);
  mesh(marker,new T.CircleGeometry(5,32),dot);
  const mint='#98efe1';
  return (frame,camera,lift,reprise)=>{
    const f=reprise?0:frame;
    let i=0;
    while(i+1<chapters.length&&f>=chapters[i+1][0])i++;
    const [start,title]=chapters[i];
    ctx.save();
    const wash=ctx.createLinearGradient(0,0,0,H);
    for(const [k,a] of [[0,.25],[.23,0],[.72,0],[.89,.56],[1,.94]]){
      wash.addColorStop(k,'rgba(2,26,36,'+a+')');
    }
    ctx.fillStyle=wash;ctx.fillRect(0,0,W,H);
    const shade=ctx.createRadialGradient(0,0,0,0,0,.36*W);
    shade.addColorStop(0,'rgba(2,25,35,.79)');
    shade.addColorStop(1,'rgba(2,25,35,0)');
    ctx.fillStyle=shade;ctx.fillRect(0,0,W,H);
    const x=.062*W,y=.105*H;
    ctx.save();
    ctx.fillStyle=mint;
    ctx.fillRect(x,y-10,49,4);
    ctx.font='bold 24px Arial, sans-serif';
    ctx.letterSpacing='3.5px';
    ctx.fillText('FINGERNAIL    /    0'+(i+1),x+68,y);
    ctx.letterSpacing='-2px';
    ctx.font='bold 68px Arial, sans-serif';
    ctx.shadowColor='rgba(0,14,24,.54)';
    ctx.shadowOffsetY=3;ctx.shadowBlur=15;
    ctx.fillStyle='#fff6e9';
    const into=i?ease(start,start+7,f):1;
    ctx.globalAlpha=into*(i<chapters.length-1?ease(chapters[i+1][0],chapters[i+1][0]-5,f):1);
    ctx.fillText(title,x,y+78+10*(1-into));
    ctx.restore();

    // Keep the leader in the clear space to the left of the raised shells.
    const callout=pulse(559,574,608,618,f);
    marker.visible=callout>0;
    if(marker.visible){
      camera.updateMatrixWorld();
      marker.position.set(-1.63,floor(-1.63,.68)+.15+lift,.68*1.21);
      marker.quaternion.copy(camera.quaternion);
      const q=marker.position.clone().applyMatrix4(camera.matrixWorldInverse);
      marker.scale.setScalar(-2*q.z*Math.tan(camera.fov*Math.PI/360)/H);
      ring.opacity=dot.opacity=callout;
      q.applyMatrix4(camera.projectionMatrix);
      const px=(q.x+1)*W/2,py=(1-q.y)*H/2;
      ctx.save();
      ctx.globalAlpha=callout;
      ctx.strokeStyle=mint;ctx.lineWidth=2.4;ctx.fillStyle='#fff6e9';
      ctx.beginPath();ctx.moveTo(x+25,y+108);ctx.lineTo(x+25,py-72);
      ctx.lineTo(x+97,py);ctx.lineTo(px-13,py);ctx.stroke();
      ctx.restore();
    }
    const total=W-2*x;
    for(let j=0;j<chapters.length;j++){
      const a=chapters[j][0],b=chapters[j+1]?.[0]??frames;
      const left=x+total*a/frames,w=total*(b-a)/frames-10;
      ctx.fillStyle='rgba(221,250,245,.33)';
      ctx.fillRect(left,.925*H,w,5);
      ctx.fillStyle=mint;
      ctx.fillRect(left,.925*H,w*unit((frame-a)/(b-a)),5);
    }
    ctx.restore();
  };
}
